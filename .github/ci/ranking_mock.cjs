const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {client, game} = JSON.parse(fs.readFileSync(0,'utf8'));
const start=game.indexOf('async function showResultRanking(result)');
const end=game.indexOf('rankingRetry.addEventListener',start);
assert.ok(start>=0 && end>start);
const events={};
const storage = new Map();
const calls=[], transport=[];
let now=1796923200000;
let offline=false, i=1, failBoard=false, boardMode='oni_hard';
const makeID=()=> '00000000-0000-4000-8000-'+String(i++).padStart(12,'0');
const element=(tag='')=>({tag,textContent:'',hidden:false,children:[],applyHTML:false,
  append(ch){this.children.push(ch)},replaceChildren(){this.children=[]},
  set innerHTML(v){this.applyHTML=true;throw Error('should render text nodes');}});
const rankingList=element(), rankingRetry=element(), rankingStatus=element();
const state={phase:'result',rankingResult:null};
const window={addEventListener(k,l){events[k]=l}};
const doc={createElement:tag=>element(tag),addEventListener(k,l){events[k]=l},hidden:false};
const sketch='<strong>fixture only</strong>';
const ctx=vm.createContext({window,document:doc,state,rankingList,rankingRetry,rankingStatus,t:k=>k,
  localStorage:{get length(){return storage.size},key(i){return [...storage.keys()][i]},getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  crypto:{randomUUID:makeID}, AbortSignal, Date:{now:()=>now},
  async fetch(url,opts) {
    const path=new URL(url).pathname.split('/').at(-1);
    transport.push({path,method:opts.method,credentials:opts.credentials,redirect:opts.redirect});
    const args=JSON.parse(opts.body);
    calls.push([path,args]);
    if(offline || failBoard && path.endsWith('_board_v1')) throw Error('offline fixture');
    return {ok:true,json:async()=>path.endsWith('_board_v1')?[{rank:1,display_name:sketch,score:32}]:true};
  }});
vm.runInContext(client+'\nconst ranking = window.JungleRanking;\n'+game.slice(start,end),ctx,{timeout:1500});
const ranking=window.JungleRanking;
const show=async run=>{const result={run,mode:boardMode,score:32};state.rankingResult=result;await ctx.showResultRanking(result);};

async function checkBatchRecovery() {
  const prefix='jungle_gym_tag_batch_v2:';
  const player='00000000-0000-4000-8000-000000000101';
  const valid='00000000-0000-4000-8000-000000000102';
  const held='00000000-0000-4000-8000-000000000103';
  const bad=prefix+'damaged:finish';
  const row=(id,mode)=>JSON.stringify({run:{p_run_id:id,p_player_key:player,p_mode:mode},score:32});
  const data=new Map([[prefix+'used','1'],[bad,'{"bad":true}'],
    [prefix+valid+':finish',row(valid,'hard')],[prefix+held+':finish',row(held,'oni_hard')]]);
  let tick,warned=0;const sent=[];
  const box={addEventListener(){},dispatchEvent(){warned++;},JungleStartReceiptOutbox:{
    createReceiptOutbox:()=>({}),
    createReceiptBatchClient:()=>({flush:async()=>{},getStatus:async id=>({accepted:id===valid})})
  }};
  vm.runInNewContext(client,{window:box,document:{addEventListener(){}},navigator:{onLine:true},
    localStorage:{get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k),
      setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
    indexedDB:{},IDBKeyRange:{},Event:class{},AbortSignal,
    setInterval:fn=>{tick=fn;},
    async fetch(url,opts){sent.push([new URL(url).pathname.split('/').at(-1),JSON.parse(opts.body)]);
      return {ok:true,json:async()=>true};}
  },{timeout:1500});
  assert.equal(typeof tick,'function');
  tick();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(sent,[['junglegym_finish_v1',{p_run_id:valid,p_player_key:player,p_score:32}]]);
  assert.ok(warned>0 && data.has(bad),'Malformed journal remains available for recovery');
  assert.ok(!data.has(prefix+valid+':finish'),'Acknowledged finish cleared');
  assert.ok(data.has(prefix+held+':finish'),'Unacknowledged finish retained');
}

async function checkReceiptCursor() {
  const box = {};
  const outboxSource = fs.readFileSync(require('node:path').join(__dirname,'../../assets/js/start-receipt-outbox.js'),'utf8');
  vm.runInNewContext(outboxSource,{window:box});
  const { createReceiptOutbox } = box.JungleStartReceiptOutbox;
  const meta = new Map([['s', {owner:'sender-a', last:2, ack:0, leaseUntil:20_000, failures:0}]]);
  const request = operation => {
    const result = {};
    queueMicrotask(() => {
      result.result = operation();
      result.onsuccess();
    });
    return result;
  };
  const indexedDB = {
    open: () => request(() => ({
      transaction() {
        const tx = {
          objectStore: () => ({
            get: key => request(() => structuredClone(meta.get(key))),
            getAll: (minimum, limit) => request(() => [{seq:2}].filter(row=>row.seq>=minimum).slice(0,limit)),
            put: (value, key) => request(() => {
              meta.set(key, structuredClone(value));
            }),
          }),
        };
        setImmediate(() => tx.oncomplete());
        return tx;
      },
    })),
  };
  const outbox = createReceiptOutbox({indexedDB,keyRange:{lowerBound:n=>n}});
  const sent = {owner:'sender-a', rows:[{seq:1}]};
  assert.equal(await outbox.settle(sent, {status:'accepted', accepted_through:2}, 60_000, () => 0.5), true);
  assert.equal(meta.get('s').ack, 1);
  assert.equal(meta.get('s').last, 2);
  assert.equal(meta.get('s').due, 120_000);

  // The same stored starts can be retried and acknowledged by a request that actually contains them.
  assert.equal(await outbox.claim(60_001,true,'second-tab-close'),null);
  assert.equal(await outbox.claim(119_999,true,'before-boundary'),null);
  const expedited=await outbox.claim(60_002,'named-result','named-result');
  assert.equal(expedited.first,2);
  meta.get('s').owner=null;meta.get('s').leaseUntil=0;
  const next=await outbox.claim(120_000,true,'sender-b');
  assert.equal(next.first,2);
  assert.equal(await outbox.settle(next,
    {status:'accepted', accepted_through:2}, 120_000, () => 0.5), true);
  assert.equal(meta.get('s').ack, 2);
}

(async()=>{
  await checkBatchRecovery();
  await checkReceiptCursor();
  const guest=ranking.start(boardMode,'');
  await show(guest);
  assert.equal(calls[0][0],'junglegym_start_v1');
  assert.deepEqual(calls[0][1],{p_run_id:guest.p_run_id,p_player_key:guest.p_player_key,p_mode:boardMode,p_display_name:null});
  const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  assert.match(guest.p_run_id,uuidPattern);
  assert.match(guest.p_player_key,uuidPattern,'Player key must be a nonblank UUID');
  assert.ok(calls.every(([path])=>path!=='junglegym_finish_v1'),'Guest unexpectedly sent junglegym_finish_v1');
  assert.equal(calls.filter(([p])=>p==='junglegym_start_v1').length,1);
  assert.deepEqual(calls.find(([p])=>p==='junglegym_board_v1')[1],{p_mode:'oni_hard',p_offset:0,p_limit:30});
  assert.equal(rankingList.children[0].children[1].textContent,sketch);
  assert.ok(!rankingList.children[0].children[1].applyHTML);
  calls.length=0;
  const named=ranking.start(boardMode,'Fixture');
  await show(named);
  assert.match(named.p_run_id,uuidPattern);
  assert.notEqual(named.p_run_id,guest.p_run_id);
  assert.equal(named.p_player_key,guest.p_player_key);
  const starts=calls.filter(([p])=>p==='junglegym_start_v1');
  const ends=calls.filter(([p])=>p==='junglegym_finish_v1');
  assert.ok(starts.length>=1);
  assert.equal(ends.length,1);
  const [end]=ends;
  assert.ok(calls.indexOf(starts[0])<calls.indexOf(end));
  for(const [,args] of starts)assert.deepEqual(args,{p_run_id:named.p_run_id,p_player_key:named.p_player_key,p_mode:boardMode,p_display_name:'Fixture'});
  assert.deepEqual(end[1],{p_run_id:named.p_run_id,p_player_key:named.p_player_key,p_score:32});
  for(const [p,b] of calls.filter(([p])=>p==='junglegym_start_v1'))assert.equal(b.p_run_id,named.p_run_id);
  calls.length=0;failBoard=true;
  await show(guest);
  assert.equal(rankingStatus.textContent,'boardFailed');assert.equal(rankingRetry.hidden,false);
  failBoard=false;offline=true;calls.length=0;
  const lost=ranking.start(boardMode,'');
  assert.equal(lost.p_player_key,guest.p_player_key);
  await new Promise(resolve=>setImmediate(resolve));
  const pending=[...storage.keys()].find(k=>k.endsWith(lost.p_run_id+':start'));assert.ok(pending);
  offline=false;
  await events.online();
  assert.equal(calls.filter(([p,b])=>p==='junglegym_start_v1'&&b.p_run_id===lost.p_run_id).length,1,'restored connection does not bypass the retry delay');
  now+=60000;
  await events.online();
  assert.equal(calls.filter(([p,b])=>p==='junglegym_start_v1'&&b.p_run_id===lost.p_run_id).length,2);
  assert.ok(!storage.has(pending));
  assert.ok(transport.length>0);
  const allowed=new Set(['junglegym_start_v1','junglegym_finish_v1','junglegym_board_v1']);
  for(const {path,method,credentials,redirect} of transport) {
    assert.ok(allowed.has(path), 'unexpected RPC '+path);
    assert.deepEqual({method,credentials,redirect},{method:'POST',credentials:'omit',redirect:'error'});
  }
  console.log('Guest result is not submitted; named completion, first-30 board, text-only name cell, offline retry and stable identifiers passed (stub fetch only)');
})().catch(e=>{console.error(e);process.exitCode=1;});
