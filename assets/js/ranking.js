(() => {
  'use strict';

  const endpoint = 'https://mlpnjgezrnhdxsxolyzj.supabase.co/rest/v1/rpc/';
  const publicKey = 'sb_publishable_drzcy0v97knU6FgjqSgBHw_0A9XPdFM';
  const playerKeyName = 'jungle_gym_tag_ranking_player_v1';
  const outboxPrefix = 'jungle_gym_tag_ranking_pending_v1:';
  const legacyHoldPrefix = 'jungle_gym_tag_legacy_hold_v1:';
  const batchEnabled = false; // Enable new ingress only after verified server staging.
  const batchDiagnosticsEnabled = false; // Requires the verified diagnostics receiver.
  const batchPrefix = 'jungle_gym_tag_batch_v2:';
  const batchUsed = batchPrefix+'used';
  const modes = ['normal','hard','oni_hard'];
  const retryDue = new Map();
  const legacyHolds = new Map();
  const legacyFailures = new Map();
  let legacyTimer, storageRetryTimer, batchPumpBound=false;
  let legacyAckDb;
  const legacyAckLimit = 256;
  const batches = new Map();
  const memory = new Map();
  const uuid = () => crypto.randomUUID();
  let pumping;
  let nextModeProbeAt = 0;
  const report = () => window.dispatchEvent(new Event('junglegym-start-batch-warning'));
  const pending = new Map();
  const persistedLegacy = new Set();
  const conflictedPrimary = new Set();
  const fallbackLegacy = new Set();
  const storingLegacy = new Map();
  let fallbackStorage;
  let fallbackOpening;
  let fallbackCreating=false;
  const legacyStartTimes=new WeakMap();
  const fallbackName='jungle_gym_tag_legacy_fallback_v1';
  const sending = new Map();
  let playerKey;

  // null: API is absent. undefined: the browser refused the read and a
  // durable receipt or cooldown may still exist behind it.
  function storageFactory() {
    try { return globalThis.indexedDB ?? null; }
    catch { return undefined; }
  }
  function retryStorageLater() {
    if(storageRetryTimer!==undefined)return;
    storageRetryTimer=setTimeout(()=>{
      storageRetryTimer=undefined;
      bindBatchPump();
      void retryPending();
    },30_000);
  }

  try {
    playerKey = localStorage.getItem(playerKeyName);
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(outboxPrefix)) continue;
      try {
        const entry=JSON.parse(localStorage.getItem(key));
        if (entry?.run) {pending.set(key,entry);persistedLegacy.add(key);}
      } catch (error) {}
    }
  } catch (error) {}

  function overloadDelay(raw) {
    const value = raw?.trim();
    if (!value) return;
    const date = /^(?:[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT|[A-Za-z]+, \d{2}-[A-Za-z]{3}-\d{2} \d{2}:\d{2}:\d{2} GMT|[A-Za-z]{3} [A-Za-z]{3} {1,2}\d{1,2} \d{2}:\d{2}:\d{2} \d{4})$/;
    const seconds = /^\d+$/.test(value) ? Number(value) :
      date.test(value) ? Math.ceil((Date.parse(value.endsWith(' GMT') ? value : value+' GMT')-Date.now())/1000) : NaN;
    if (Number.isFinite(seconds)) return Math.min(3600,Math.max(0,seconds));
  }

  async function request(name, args = {}, keepalive = false) {
    const native = globalThis.AbortSignal?.timeout?.(8000);
    const controller = !native && typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(()=>controller.abort(),8000) : undefined;
    try {
      const startV1 = name === 'junglegym_start_v1';
      const response = await fetch(endpoint + name, {
        method: 'POST',
        headers: { apikey: publicKey, 'Content-Type': 'application/json' },
        credentials: 'omit',
        keepalive,
        redirect: 'error',
        body: JSON.stringify(args),
        signal: native ?? controller?.signal,
      }).catch(cause => {
        if(!startV1)throw cause;
        throw Object.assign(new Error('Legacy start transport failed',{cause}),{retryable:true});
      });
      if ((name === 'junglegym_start_batch_v1' || name === 'junglegym_start_v1') && (response.status===429 || response.status===503)) {
        const delay = overloadDelay(response.headers.get('Retry-After'));
        if (delay !== undefined) {
          void response.body?.cancel().catch(()=>{});
          if (name === 'junglegym_start_batch_v1') return {status:'retry',retry_after_seconds:delay};
          throw Object.assign(new Error('Legacy start temporarily deferred'), {retryable:true,retryAt:Date.now()+delay*1000});
        }
      }
      if (!response.ok) throw Object.assign(new Error('Ranking request failed'),{
        retryable:startV1 && (response.status===408 || response.status===429 || response.status>=500),
      });
      return await response.json().catch(cause=>{
        if(!startV1 || !(native??controller?.signal)?.aborted)throw cause;
        throw Object.assign(new Error('Legacy start response interrupted',{cause}),{retryable:true});
      });
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  function runKey(run, ending) {
    return outboxPrefix + run.p_run_id + (ending ? ':finish' : ':start');
  }

  function legacyHold(mode) {
    if (!modes.includes(mode)) return 0;
    let disk = 0;
    try {
      const value = Number(localStorage.getItem(legacyHoldPrefix+mode));
      if (Number.isSafeInteger(value) && value >= 0) disk = value;
    } catch { /* In this tab the receipt remains subject to the local hold. */ }
    return Math.max(disk, legacyHolds.get(mode) ?? 0);
  }

  function scheduleLegacyRetry() {
    globalThis.clearTimeout?.(legacyTimer);
    const now=Date.now();
    const times=[...pending.values()].map(entry=>legacyHold(entry?.run?.p_mode)).filter(due=>due>now);
    if (times.length && globalThis.navigator?.onLine!==false && typeof globalThis.setTimeout==='function') {
      legacyTimer=setTimeout(()=>void retryPending(),Math.min(...times)-now);
    }
  }

  // A second process may briefly see the old LocalStorage value even after
  // the browser lock is free. Consult committed ACKs for recovered receipts.
  function legacyAck(key, mode, write = false) {
    if (!storageFactory() || !modes.includes(mode)) return Promise.resolve(false);
    legacyAckDb ??= new Promise(resolve => {
      try {
        const req = storageFactory().open('jungle_gym_tag_legacy_accepted_v1', 1);
        let blocked = false;
        req.onupgradeneeded = () => req.result.createObjectStore('accepted');
        req.onblocked = () => { blocked = true; resolve(null); };
        req.onerror = () => resolve(null);
        req.onsuccess = () => {
          const db = req.result;
          if (blocked) { db.close(); return; }
          db.onversionchange = () => { db.close(); legacyAckDb = undefined; };
          resolve(db);
        };
      } catch { resolve(null); }
    });
    return legacyAckDb.then(db => {
      if (!db) return false;
      return new Promise(resolve => {
        try {
          const tx = db.transaction('accepted', write ? 'readwrite' : 'readonly');
          const store = tx.objectStore('accepted'), req = store.get(mode);
          let exists = false;
          req.onsuccess = () => {
            const recent = Array.isArray(req.result) ? req.result : [];
            exists = recent.includes(key);
            if (write && !exists) store.put([...recent.slice(1 - legacyAckLimit),key],mode);
          };
          tx.oncomplete = () => resolve(write || exists);
          tx.onabort = tx.onerror = () => resolve(false);
        } catch { resolve(false); }
      });
    });
  }

  function fallbackDb(create) {
    if (!storageFactory()) return Promise.resolve(null);
    if(fallbackStorage) return fallbackStorage;
    if(fallbackOpening) return create&&!fallbackCreating?fallbackOpening.then(db=>db??fallbackDb(true)):fallbackOpening;
    fallbackCreating=create;
    fallbackOpening=new Promise(resolve=>{
      try {
        const req=storageFactory().open(fallbackName);
        let blocked=false;
        req.onupgradeneeded=()=>{if(create)req.result.createObjectStore('outbox');else req.transaction.abort();};
        req.onblocked=()=>{blocked=true;resolve(null);};
        req.onerror=()=>resolve(null);
        req.onsuccess=()=>{
          const db=req.result;
          if(blocked||!db.objectStoreNames.contains('outbox')) {db.close();resolve(null);return;}
          db.onversionchange=()=>{db.close();fallbackStorage=undefined;};
          fallbackStorage=Promise.resolve(db);
          resolve(db);
        };
      } catch {resolve(null);}
    }).finally(()=>{fallbackOpening=undefined;});
    return fallbackOpening;
  }
  async function fallbackTx(mode,create,work) {
    const db=await fallbackDb(create);
    if(!db)return undefined;
    return new Promise(resolve=>{
      try {
        const tx=db.transaction('outbox',mode);
        let value;
        work(tx.objectStore('outbox'),v=>{value=v;});
        tx.oncomplete=()=>resolve(value);
        tx.onabort=tx.onerror=()=>resolve(undefined);
      } catch {resolve(undefined);}
    });
  }
  function reserveLegacy(key,row) {
    return fallbackTx('readwrite',true,(store,done)=>{
      const id='receipt:'+key;
      const q=store.get(id);
      q.onsuccess=()=>{
        const prior=q.result;
        if(!prior)store.add(row,id);
        done(!prior || (prior.createdAt===row.createdAt && prior.score===row.score &&
          ['p_run_id','p_player_key','p_display_name','p_mode'].every(k=>prior.run?.[k]===row.run[k])));
      };
    });
  }
  function fallbackHold(mode,due) {
    return fallbackTx('readwrite',true,store=>{
      const id='hold:'+mode,q=store.get(id);
      q.onsuccess=()=>store.put({mode,due:Math.max(q.result?.due??0,due)},id);
    });
  }
  async function readFallback() {
    const entries=await fallbackTx('readonly',false,(store,done)=>{
      const q=store.getAll();q.onsuccess=()=>done(q.result);
    });
    if(!Array.isArray(entries))return;
    for(const item of entries){
      if(modes.includes(item?.mode)&&Number.isSafeInteger(item.due)){
        legacyHolds.set(item.mode,Math.max(legacyHold(item.mode),item.due));
        continue;
      }
      if(!item?.run||!modes.includes(item.run.p_mode)||typeof item.run.p_run_id!=='string'||
        typeof item.run.p_player_key!=='string'||!Number.isSafeInteger(item.createdAt))continue;
      const key=runKey(item.run,item.score!==undefined);
      fallbackLegacy.add(key);
      if(!pending.has(key))pending.set(key,item);
    }
  }
  function readDurableHold(mode){
    return fallbackTx('readonly',false,(store,done)=>{
      const req=store.get('hold:'+mode);
      req.onsuccess=()=>done(req.result?.due);
    });
  }
  function fallbackRow(key,remove=false){
    return fallbackTx(remove?'readwrite':'readonly',false,(store,done)=>{
      const req=remove?store.delete('receipt:'+key):store.get('receipt:'+key);
      req.onsuccess=()=>done(remove?true:req.result??null);
    });
  }

  function send(key) {
    if (sending.has(key)) return sending.get(key);
    const entry = pending.get(key);
    if (!entry) return Promise.resolve(true);
    if (conflictedPrimary.has(key)) { retryStorageLater(); return Promise.resolve(false); }
    if(storageFactory()===undefined){retryStorageLater();return Promise.resolve(false);}
    if(globalThis.navigator?.onLine===false)return Promise.resolve(false);
    if (legacyHold(entry.run?.p_mode)>Date.now()) {
      scheduleLegacyRetry();
      return Promise.resolve(false);
    }
    const work = async () => {
      const mode=entry.run?.p_mode;
      const saving=storingLegacy.get(key);
      if(saving)await saving;
      if(fallbackLegacy.has(key)) {
        if(await fallbackRow(key)===null){pending.delete(key);fallbackLegacy.delete(key);return true;}
        const due=await readDurableHold(mode);
        if(Number.isSafeInteger(due))legacyHolds.set(mode,Math.max(legacyHold(mode),due));
      }
      if (storageFactory() && (persistedLegacy.has(key)||fallbackLegacy.has(key)) && await legacyAck(key,mode)) {
        pending.delete(key);persistedLegacy.delete(key);
        if(fallbackLegacy.delete(key))await fallbackRow(key,true);
        try { localStorage.removeItem(key); } catch { /* Already accepted. */ }
        return true;
      }
      // Recheck after acquiring the per-record browser lock. Another tab may
      // already have acknowledged this persisted copy or installed a delay.
      if (persistedLegacy.has(key)) {
        try {
          if (localStorage.getItem(key)===null) {pending.delete(key);persistedLegacy.delete(key);return true;}
        } catch { /* Keep the exact already-held receipt if storage cannot be read. */ }
      }
      if (legacyHold(entry.run?.p_mode)>Date.now()) {scheduleLegacyRetry();return false;}
      try {
        const { run, score } = entry;
        if (await request('junglegym_start_v1', run) !== true) throw new Error('Start rejected');
        legacyFailures.delete(mode);
        if (score !== undefined) {
          const { p_run_id, p_player_key } = run;
          if (await request('junglegym_finish_v1', { p_run_id, p_player_key, p_score: score }) !== true) {
            throw new Error('Result rejected');
          }
        }
        if (storageFactory() && (persistedLegacy.has(key)||fallbackLegacy.has(key))) await legacyAck(key,mode,true);
        if(fallbackLegacy.delete(key))await fallbackRow(key,true);
        pending.delete(key);
        persistedLegacy.delete(key);
        try { localStorage.removeItem(key); } catch (error) {}
        return true;
      } catch (error) {
        const mode=entry.run?.p_mode;
        if (modes.includes(mode) && error?.retryable === true) {
          const failures = Math.min(5,(legacyFailures.get(mode)??0)+1);
          legacyFailures.set(mode,failures);
          const delay = Math.min(900_000,60_000*2**(failures-1));
          const server = Number.isSafeInteger(error.retryAt) ? error.retryAt : 0;
          const due=Math.max(legacyHold(mode),server,Date.now()+delay);
          legacyHolds.set(mode,due);
          try { localStorage.setItem(legacyHoldPrefix+mode,String(due)); }
          catch { if(storageFactory())await fallbackHold(mode,due); }
          scheduleLegacyRetry();
        }
        return false;
      }
    };
    const locks=globalThis.navigator?.locks;
    const task=(locks?.request ? locks.request(key, work) : work())
      .catch(()=>false).finally(()=>sending.delete(key));
    sending.set(key, task);
    return task;
  }

  function stageLegacy(key, entry) {
    if(persistedLegacy.has(key)||fallbackLegacy.has(key))return Promise.resolve(true);
    if(storingLegacy.has(key))return storingLegacy.get(key);
    if(!storageFactory())return Promise.resolve(false);
    const stage=reserveLegacy(key,entry).then(ok=>{
      if(ok)fallbackLegacy.add(key);
      return ok===true;
    }).finally(()=>storingLegacy.delete(key));
    storingLegacy.set(key,stage);
    return stage;
  }

  function enqueue(run, score) {
    const key = runKey(run, score !== undefined);
    const entry = { run, score, createdAt:legacyStartTimes.get(run)??Date.now() };
    pending.set(key, entry);
    try { localStorage.setItem(key, JSON.stringify(entry)); persistedLegacy.add(key); }
    catch {
      void stageLegacy(key,entry).then(ok=>{if(!ok){report();retryStorageLater();}});
    }
    return send(key);
  }

  // Primary recovery is synchronous and independent of the IndexedDB
  // getter/open. Save only locally queued entries that lack a durable copy.
  function recoverLegacyPrimary(key, entry) {
    if (persistedLegacy.has(key)||fallbackLegacy.has(key)) return 'saved';
    const json=JSON.stringify(entry);
    try {
      const prior=localStorage.getItem(key);
      if (prior!==null&&prior!==json) {
        conflictedPrimary.add(key);
        return 'conflict';
      }
      if (prior===null) localStorage.setItem(key,json);
      persistedLegacy.add(key);
      conflictedPrimary.delete(key);
      return 'saved';
    } catch { return 'unavailable'; }
  }
  function preservePendingBeforeClose() {
    for (const [key,entry] of pending) recoverLegacyPrimary(key,entry);
  }
  async function retryPending() {
    preservePendingBeforeClose();
    const factory=storageFactory();
    if(factory===undefined){retryStorageLater();return;}
    if(factory)await readFallback();
    for (const [key, entry] of pending) {
      const primary=recoverLegacyPrimary(key,entry);
      if(primary==='conflict')retryStorageLater();
      if(primary==='unavailable'&&!await stageLegacy(key,entry))retryStorageLater();
    }
    if(globalThis.navigator?.onLine===false)return;
    for (const key of pending.keys()) await send(key);
    scheduleLegacyRetry();
  }
  window.addEventListener('pagehide',preservePendingBeforeClose);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)preservePendingBeforeClose();});
  window.addEventListener('online', retryPending);
  window.addEventListener('pageshow', retryPending);

  function getBatch(mode) {
    const api=window.JungleStartReceiptOutbox;
    if (!modes.includes(mode)||!api||!storageFactory()||!globalThis.IDBKeyRange) return null;
    if (!batches.has(mode)) {
      batches.set(mode,api.createReceiptBatchClient({
        outbox:api.createReceiptOutbox({indexedDB:storageFactory(),keyRange:IDBKeyRange,uuid,
          dbName:batchPrefix+mode,diagnosticsEnabled:batchDiagnosticsEnabled,onUpgradeBlocked:report}),uuid,
        transport:args=>request('junglegym_start_batch_v1',{...args,p_mode:mode},true),
        online:()=>navigator.onLine!==false,onError:report
      }));
    }
    return batches.get(mode);
  }
  function journal(key,entry) {
    memory.set(key,entry);
    try { localStorage.setItem(batchUsed,'1');localStorage.setItem(key,JSON.stringify(entry)); }
    catch { report(); } // still attempt IndexedDB; never resend the same UUID through legacy.
  }
  function removeJournal(key) {
    memory.delete(key);
    try {localStorage.removeItem(key);} catch { report(); }
  }
  function journalEntries() {
    const all=new Map(memory);
    try {
      for(let i=0;i<localStorage.length;i++) {
        const key=localStorage.key(i);
        if(key?.startsWith(batchPrefix)&&key!==batchUsed&&!all.has(key)) {
          try {const row=JSON.parse(localStorage.getItem(key)); if(row)all.set(key,row);} catch {report();}
        }
      }
    } catch {report();}
    return [...all];
  }
  async function persistStarts() {
    for(const [key,entry] of journalEntries()) {
      if(!key.endsWith(':start'))continue;
      try {
        const b=getBatch(entry.run.p_mode);
        if(b) {await b.append(entry.run.p_run_id,entry.at,entry.run);removeJournal(key);}
      } catch {report();}
    }
  }
  async function deliverFinishes() {
    for(const [key,entry] of journalEntries()) {
      if(!key.endsWith(':finish')||entry.terminal||navigator.onLine===false)continue;
      const backoff=retryDue.get(key);
      if(backoff?.due>Date.now())continue;
      try {
        const run=entry.run;
        if(!run||typeof run.p_run_id!=='string'||key!==batchPrefix+run.p_run_id+':finish'||
            typeof run.p_player_key!=='string'||!modes.includes(run.p_mode)||!Number.isFinite(entry.score)){
          // A damaged row must not block the recovery of later results.
          report();continue;
        }
        const b=getBatch(run.p_mode);
        if(!b)continue;
        const status=await b.getStatus(run.p_run_id);
        if(status.held){
          journal(key,{...entry,terminal:true});report();continue;
        }
        if(!status.accepted)continue;
        const {p_run_id,p_player_key}=run;
        if(await request('junglegym_finish_v1',{p_run_id,p_player_key,p_score:entry.score})!==true){
          journal(key,{...entry,terminal:true});report();continue;
        }
        retryDue.delete(key);removeJournal(key);
      } catch {
        const attempt=(backoff?.attempt??0)+1;
        retryDue.set(key,{due:Date.now()+Math.min(900_000,15_000*2**Math.min(6,attempt)),attempt});
      }
    }
  }
  function modeHasStoredStarts(mode) {
    return new Promise(resolve=>{
      let opening;
      try { opening=storageFactory().open(batchPrefix+mode); } catch { resolve(false); return; }
      opening.onupgradeneeded=()=>opening.transaction.abort();
      opening.onerror=opening.onblocked=()=>resolve(false);
      opening.onsuccess=()=>{
        const db=opening.result;
        if(!db.objectStoreNames.contains('meta')) { db.close(); resolve(false); return; }
        let tx;
        try { tx=db.transaction('meta','readonly'); } catch { db.close(); resolve(false); return; }
        const query=tx.objectStore('meta').get('s');
        tx.onerror=tx.onabort=()=>{ db.close(); resolve(false); };
        tx.oncomplete=()=>{
          const row=query.result;
          db.close();
          resolve(Number.isSafeInteger(row?.last)&&Number.isSafeInteger(row?.ack)&&row.last>row.ack&&!row.terminal);
        };
      };
    });
  }
  function pump(urgentMode=null) {
    if(pumping)return pumping;
    pumping=(async()=>{
      await persistStarts();
      if(!batchEnabled&&!recovering&&navigator.onLine!==false&&Date.now()>=nextModeProbeAt){
        // The LocalStorage marker may be unavailable even after a start reached IndexedDB.
        // Inspect existing mode databases without creating empty databases or changing enrollment.
        nextModeProbeAt=Date.now()+60_000;
        await Promise.all(modes.filter(mode=>!batches.has(mode)).map(async mode=>{
          if(await modeHasStoredStarts(mode))getBatch(mode);
        }));
      }
      const sendModes=batchEnabled||recovering?modes:[...batches.keys()];
      await Promise.all(sendModes.map(mode=>getBatch(mode)?.flush(urgentMode===mode?'named-result':urgentMode==='*')));
      await deliverFinishes();
    })().catch(report).finally(()=>pumping=undefined);
    return pumping;
  }
  let recovering = false;
  try { recovering=localStorage.getItem(batchUsed)==='1'; } catch {}
  function bindBatchPump() {
    const factory=storageFactory();
    if(factory===undefined){retryStorageLater();return;}
    if(batchPumpBound||!factory||!globalThis.IDBKeyRange)return;
    batchPumpBound=true;
    setInterval(()=>void pump(),5000);
    window.addEventListener('online',()=>void pump());
    window.addEventListener('pageshow',()=>void pump());
    window.addEventListener('pagehide',()=>void pump('*'));
    document.addEventListener('visibilitychange',()=>{if(document.hidden)void pump('*');else void pump();});
  }

  bindBatchPump();
  window.JungleRanking = {
    start(mode, name) {
      if (!globalThis.crypto?.randomUUID) return null;
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(playerKey || '')) {
        playerKey = crypto.randomUUID();
        try { localStorage.setItem(playerKeyName, playerKey); } catch (error) {}
      }
      const run = { p_run_id: crypto.randomUUID(), p_player_key: playerKey,
        p_mode: mode, p_display_name: name || null };
      if(batchEnabled&&getBatch(mode)) {
        const routed={...run,batchV2:true};
        journal(batchPrefix+run.p_run_id+':start',{run,at:Date.now()});
        void pump();
        return routed;
      }
      legacyStartTimes.set(run,Date.now());
      enqueue(run);
      return run;
    },
    async finish(run, score) {
      if(!run?.batchV2)return enqueue(run,score);
      if(!run.p_display_name||!Number.isInteger(score)||score<1||score>1000)return false;
      const key=batchPrefix+run.p_run_id+':finish';
      const waiting=()=>journalEntries().find(([id])=>id===key)?.[1];
      if(waiting()?.terminal) return false;
      journal(key,{run,score});
      if(pumping)await pumping;
      if(waiting()&&!waiting().terminal)await pump(run.p_mode);
      return !waiting();
    },
    stats: () => request('junglegym_stats_v1'),
    board: mode => request('junglegym_board_v1', { p_mode: mode, p_offset: 0, p_limit: 30 })
  };
})();
