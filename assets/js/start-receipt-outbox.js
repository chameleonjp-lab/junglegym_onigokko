// Sequence and lease designs adapted from the Chinchiro receipt client.
(() => {
'use strict';
const uuidV4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const max = 2147483647;
const minute = 60_000;
const request = q => new Promise((yes,no)=>{q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error);});
function playDayJst(t) {
  if (!Number.isFinite(t) || t<0 || t>253402214399999) throw new TypeError('Invalid start timestamp');
  return new Date(t + 9*60*minute).toISOString().slice(0,10);
}
function createReceiptOutbox({indexedDB, keyRange, uuid, dbName='junglegym-start-receipts:v2',diagnosticsEnabled=false,onUpgradeBlocked=()=>{}}) {
  let opening;
  const open = async () => {
    if (!opening) {
      opening = (async () => {
        // Reading with diagnostics off must not downgrade an existing database.
        const q = diagnosticsEnabled ? indexedDB.open(dbName,2) : indexedDB.open(dbName);
        if (diagnosticsEnabled) q.onblocked=()=>onUpgradeBlocked();
        q.onupgradeneeded=event=>{
          const db=q.result;
          if (event.oldVersion===1) {
            const meta=q.transaction.objectStore('meta');
            const current=meta.get('s');
            current.onsuccess=()=>{
              const state=current.result;
              if (state?.terminal!=='before_rollout') return;
              delete state.terminal;
              state.failures=Math.max(state.failures,1);
              meta.put(state,'s');
            };
            return;
          }
          db.createObjectStore('meta');
          db.createObjectStore('entries',{keyPath:'seq'}).createIndex('id','id',{unique:true});
        };
        const db=await request(q);
        db.onversionchange=()=>{db.close();opening=undefined;};
        return db;
      })();
    }
    try { return await opening; } catch (e) { opening=undefined; throw e; }
  };
  async function tx(work) {
    const transaction=(await open()).transaction(['meta','entries'],'readwrite');
    const done=new Promise((yes,no)=>{
      transaction.oncomplete=yes;
      transaction.onabort=()=>no(transaction.error??new Error('Start transaction aborted'));
    });
    const action=work(transaction.objectStore('meta'),transaction.objectStore('entries'))
      .catch(e=>{try {transaction.abort();} catch {} throw e;});
    return (await Promise.all([action,done]))[0];
  }
  return {
    append(id, startedAt, payload) {
      if (typeof id!=='string' || !uuidV4.test(id)) throw new TypeError('Invalid receipt UUID');
      const day=playDayJst(startedAt);
      return tx(async(m,e)=>{
        const old=await request(e.index('id').get(id)); if(old) return old;
        const meta=await request(m.get('s'))??{producer:uuid(),last:0,ack:0,due:0,failures:0};
        if(!uuidV4.test(meta.producer)||meta.last>=max) throw new Error('Invalid or exhausted receipt stream');
        if(meta.last===meta.ack) meta.due=meta.failures>0?Math.max(meta.due,startedAt+minute):startedAt+minute;
        const row={seq:++meta.last,id,day,payload};
        await request(e.add(row));await request(m.put(meta,'s'));return row;
      });
    },
    getStatus(id) {
      return tx(async (m,e)=>{
        const row=await request(e.index('id').get(id)); if(!row) return {known:false,accepted:false};
        const meta=await request(m.get('s'));return {known:true,accepted:row.seq<=meta.ack&&!row.held,held:row.held??null};
      });
    },
    claim(now,force,owner) {
      return tx(async(m,e)=>{
        const meta=await request(m.get('s'));
        if(!meta || meta.last<=meta.ack || meta.terminal || meta.leaseUntil>now ||
            (meta.due>now && (!force || meta.failures>0))) return null;
        // Closing/background flushes must not shorten the shared interval after receipt.
        if(force!=='named-result' && Number.isSafeInteger(meta.lastAcceptedAt) && now<meta.lastAcceptedAt+minute) return null;
        const first=meta.ack+1;
        const range=meta.retryPrefixThrough===undefined ? keyRange.lowerBound(first) :
          keyRange.bound(first,meta.retryPrefixThrough);
        const rows=await request(e.getAll(range,30));
        if(rows.length===0 || rows[0].seq!==first ||
            rows.some((row,i)=>row.seq!==first+i)) throw new Error('Start journal has a sequence gap');
        meta.owner=owner;meta.leaseUntil=now+20_000;
        await request(m.put(meta,'s'));return {owner,producer:meta.producer,first,slotBase:meta.slotBase??0,rows};
      });
    },
    settle(sent, data, now, random) {
      return tx(async(m,e)=>{
        const s=await request(m.get('s'));if(!s||s.owner!==sent.owner||s.producer!==sent.producer) return false;
        s.owner=null;s.leaseUntil=0;
        const wireSlot=value=>Number.isSafeInteger(value)&&value>=0&&value<=max?value+(s.slotBase??0):NaN;
        const serverAck=wireSlot(data?.accepted_through);
        const rejected=wireSlot(data?.rejected_slot);
        const dayRejected=diagnosticsEnabled && data?.status==='invalid' &&
          data.reason==='before_rollout' && data.rejection_kind==='day_before_rollout';
        if (dayRejected && serverAck===s.ack && rejected===s.ack+1 && sent.rows[0]?.seq===rejected) {
          // Preserve the rejected receipt without using it as proof of accepted play.
          await request(e.put({...sent.rows[0],held:'day_before_rollout'}));
          s.slotBase=rejected;s.ack=rejected;s.producer=uuid();delete s.retryPrefixThrough;
          s.failures=1;s.due=Math.max(now+minute,retryAt(now,1,data,random));
          await request(m.put(s,'s'));
          return false;
        }
        if (dayRejected && Number.isSafeInteger(rejected) && rejected>s.ack+1 &&
            rejected<=sent.rows.at(-1).seq && Number.isSafeInteger(serverAck) && serverAck>=s.ack && serverAck<rejected) {
          // The invalid reply does not move the cursor; first resend the exact valid prefix.
          s.retryPrefixThrough=rejected-1;
          s.failures=1;s.due=Math.max(now+minute,retryAt(now,1,data,random));
          await request(m.put(s,'s'));
          return false;
        }
        if(data?.status==='accepted' && Number.isSafeInteger(serverAck) && serverAck>=s.ack && serverAck<=max) {
          // A retry can return a newer server cursor, but confirms only rows in this request.
          const ack=Math.min(serverAck,sent.rows.at(-1).seq);
          const progressed=ack>s.ack; const complete=ack>=s.last;
          const partial=ack<sent.rows.at(-1).seq;
          if(progressed) s.lastAcceptedAt=now;
          s.ack=ack;
          if(s.retryPrefixThrough===ack) delete s.retryPrefixThrough;
          s.failures=partial?(progressed?1:s.failures+1):0;
          s.due=complete?0:partial?retryAt(now,s.failures,data,random):now+minute;
          await request(m.put(s,'s'));return progressed;
        }
        if(data?.status==='invalid'&&['invalid_input','slot_conflict','receipt_conflict',
          'invalid_receipt','before_rollout'].includes(data.reason)) {
          s.terminal=data.reason;await request(m.put(s,'s'));return false;
        }
        s.failures++;s.due=retryAt(now,s.failures,data,random);
        await request(m.put(s,'s'));return false;
      });
    },
  };
}
function retryAt(now, attempt, data, random) {
  const jitter=0.75+Math.max(0,Math.min(1,random()))*0.5;
  const given=Number(data?.retry_after_seconds);
  return now+Math.max(jitter*Math.min(15*minute,15_000*2**Math.min(6,attempt)),
    Number.isFinite(given)?Math.min(3600,Math.max(0,given))*1000:0,
    data?.status==='disabled'?5*minute:0);
}
function createReceiptBatchClient({outbox,transport,uuid,now=Date.now,online=()=>true,random=Math.random,onError=()=>{}}) {
  let active;
  async function flush(force=false) {
    if(active||!online()) return active;
    active=(async()=>{
      const sent=await outbox.claim(now(),force,uuid()); if(!sent) return false;
      let reply;
      try {
        reply=await transport({
          p_producer_id:sent.producer,p_from:sent.first-sent.slotBase,
          p_run_ids:sent.rows.map(x=>x.id),p_days:sent.rows.map(x=>x.day),
          p_player_keys:sent.rows.map(x=>x.payload.p_player_key),p_names:sent.rows.map(x=>x.payload.p_display_name)
        });
      } catch { reply={status:'retry'}; }
      return outbox.settle(sent,reply,now(),random);
    })().catch(error=>{onError(error);return false;}).finally(()=>{active=undefined;});
    return active;
  }
  return {
    append:outbox.append,getStatus:outbox.getStatus,flush,
    async ensureReceipt(id) {
      for(let i=0;i<2;i++){
        const status=await outbox.getStatus(id);
        if(status.accepted || !status.known || status.held) return status.accepted;
        if(!await flush(true)) break;
      }
      return (await outbox.getStatus(id)).accepted;
    }
  };
}

window.JungleStartReceiptOutbox={createReceiptOutbox,createReceiptBatchClient};
})();
