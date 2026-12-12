import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const engines=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine=process.argv[2]||'chromium';
const source=await readFile(new URL('../../assets/js/ranking.js',import.meta.url),'utf8');
const isolatedRpc='https://jungle-rpc.test';
const reader=source.replace(/https:\/\/[a-z0-9]+\.supabase\.co/g,isolatedRpc);
assert.ok(reader!==source && !reader.includes('.supabase.co'));
const outbox=await readFile(new URL('../../assets/js/start-receipt-outbox.js',import.meta.url),'utf8');
const staged=reader.replace('const batchEnabled = false;', 'const batchEnabled = true;');
assert.notEqual(staged,reader);
const origin='https://jungle-recovery.test';
const at=Date.parse('2026-12-10T14:59:59Z');
const prefix='jungle_gym_tag_batch_v2:';
const modes=['normal','hard','oni_hard'];
const browser=await engines[engine].launch(engine==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:undefined);
let active=true;
let releaseReceipts;
const permitReceipt=new Promise(resolve=>{releaseReceipts=resolve;});
const packets=[];
async function until(check,message){for(let i=0;i<100;i++){const v=await check();if(v)return v;await new Promise(r=>setTimeout(r,25));}assert.fail(message);}
async function setup(ctx,time){
 await ctx.addInitScript(({time,prefix})=>{
   window.fixtureNow=time+(location.search.includes('restore')?180000:0);
   Object.defineProperty(AbortSignal,"timeout",{configurable:true,value:undefined});
   Date.now=()=>fixtureNow;
   const old=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,val){
    if(key.startsWith(prefix))throw new DOMException('fixture blocks journal marker','QuotaExceededError');
    return old.call(this,key,val);
   };
   const set=window.setInterval;
   window.setInterval=(fn,delay,...args)=>delay===5000?0:set(fn,delay,...args);
 },{time,prefix});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin===origin){
   if(u.pathname==='/ranking.js')return r.fulfill({contentType:'text/javascript',body:active?staged:reader});
   if(u.pathname==='/outbox.js')return r.fulfill({contentType:'text/javascript',body:outbox});
   return r.fulfill({contentType:'text/html',body:'<script src="/outbox.js"></script><script src="/ranking.js"></script>'});
  }
  if(u.origin===isolatedRpc && u.pathname.endsWith('/junglegym_start_batch_v1')){
   const body=r.request().postDataJSON();
   packets.push(body);
   await permitReceipt;
   return r.fulfill({json:{status:'accepted',accepted_through:body.p_from+body.p_run_ids.length-1}});
  }
  return r.abort('blockedbyclient');
 });
}
const state=(page,mode)=>page.evaluate(name=>new Promise((yes,no)=>{
 const req=indexedDB.open(name);
 req.onupgradeneeded=()=>req.transaction.abort();
 req.onerror=()=>no(req.error);
 req.onsuccess=()=>{
   const db=req.result,q=db.transaction('meta','readonly').objectStore('meta').get('s');
   q.onerror=()=>{db.close();no(q.error);};
   q.onsuccess=()=>{db.close();yes(q.result);};
 };
}),prefix+mode);
try{
 const old=await browser.newContext({serviceWorkers:'block'});
 await setup(old,at);
 const a=await old.newPage();
 await a.goto(origin+'/');
 const starts=await a.evaluate(modes=>modes.map((mode,i)=>{
   if(i===2)fixtureNow+=2000;
   return JungleRanking.start(mode,'');
 }),modes);
 for(const mode of modes)await until(async()=>{
  await a.evaluate(()=>dispatchEvent(new Event('online')));
  return (await state(a,mode).catch(()=>null))?.last===1;
 },'start saved under '+mode);
 assert.equal(await a.evaluate(key=>localStorage.getItem(key),prefix+'used'),null);
 // Do not let the first document's close handler send the staged receipts.
 await a.evaluate(()=>Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true}));
 await a.close();
 assert.equal(packets.length,0);
 active=false;
 const [b,c]=await Promise.all([old.newPage(),old.newPage()]);
 await Promise.all([b.goto(origin+'/?restore'),c.goto(origin+'/?restore')]);
 await Promise.all([b,c].map(p=>p.evaluate(()=>{dispatchEvent(new Event('online'));})));
 await until(()=>packets.length>=3,'OFF could not discover three IndexedDB-only modes');
 // Keep replies pending while a second tab tries to send the same receipts.
 await Promise.all([b,c].map(p=>p.evaluate(()=>dispatchEvent(new Event('online')))));
 await new Promise(r=>setTimeout(r,150));
 assert.equal(packets.length,3,'two tabs must not send a second copy for any mode');
 releaseReceipts();
 const want=starts.map(({p_mode,p_run_id},i)=>[p_mode,p_run_id,i===2?'2026-12-11':'2026-12-10']).sort();
 assert.deepEqual(packets.map(p=>[p.p_mode,p.p_run_ids[0],p.p_days[0]]).sort(),want);
 for(const mode of modes)await until(async()=> (await state(b,mode)).ack===1,'must acknowledge '+mode);
 await b.reload();
 await b.evaluate(()=>{dispatchEvent(new Event('online'));});
 const empty=await browser.newContext({serviceWorkers:'block'});
 await setup(empty,at+240000);
 const idle=await empty.newPage();
 await idle.goto(origin+'/');
 await idle.evaluate(()=>dispatchEvent(new Event('online')));
 await new Promise(r=>setTimeout(r,150));
 assert.deepEqual(await idle.evaluate(()=>indexedDB.databases()),[]);
 assert.equal(packets.length,3,'empty or accepted queues must not send');
 // Exercise the adapter's old entry with its actual fetch API and a controlled response.
 const compat=await browser.newContext({serviceWorkers:'block'});
 await compat.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin!==origin)return r.abort('blockedbyclient');
  if(u.pathname==='/ranking.js')return r.fulfill({contentType:'text/javascript',body:reader});
  return r.fulfill({contentType:'text/html',body:'<script src="/ranking.js"></script>'});
 });
 await compat.addInitScript(at=>{
   const elapsed=location.search==='?headers'?0:location.search==='?body'?60000:120000;
   Date.now=()=>at+elapsed;
  Object.defineProperty(AbortSignal,'timeout',{configurable:true,value:undefined});
  let fired=0;
  const nativeTimer=window.setTimeout;
  window.setTimeout=(fn,delay,...args)=>delay===8000
   ? nativeTimer(()=>{fired++;fn(...args);},250) : nativeTimer(fn,delay,...args);
  window.deadlines=()=>fired;
  window.oldRequests=[];
  window.fetch=async (input, init)=>{
   if(!String(input).endsWith('/junglegym_start_v1'))throw Error('unplanned request');
   if(!init?.signal)throw Error('missing deadline');
   window.oldRequests.push(JSON.parse(init.body));
   if(location.search==='?headers')return new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true}));
   if(location.search==='?body')return new Response(new ReadableStream({
    start(stream){init.signal.addEventListener('abort',()=>stream.error(init.signal.reason),{once:true});}
   }));
   return Response.json(true);
  };
 },at);
 const slow=await compat.newPage();
 await slow.goto(origin+'/?headers');
 const original=await slow.evaluate(()=>JungleRanking.start('normal',''));
 const pendingKey='jungle_gym_tag_ranking_pending_v1:'+original.p_run_id+':start';
 await slow.waitForFunction(()=>deadlines()===1);
 assert.deepEqual(await slow.evaluate(()=>oldRequests),[original]);
 assert.ok(await slow.evaluate(k=>localStorage.getItem(k),pendingKey));
 await slow.goto(origin+'/?body');
 await slow.waitForFunction(()=>deadlines()===1);
 assert.deepEqual(await slow.evaluate(()=>oldRequests),[original]);
 assert.ok(await slow.evaluate(k=>localStorage.getItem(k),pendingKey));
 await slow.goto(origin+'/?ready');
 await slow.waitForFunction(k=>localStorage.getItem(k)===null,pendingKey);
 assert.deepEqual(await slow.evaluate(()=>oldRequests),[original]);
 await new Promise(r=>setTimeout(r,300));
 assert.equal(await slow.evaluate(()=>deadlines()),0);
 await compat.close();
 console.log(engine+': fallback cancels stalled old start headers and body, preserves the same ID and clears its timer on ACK.');
 const congestion=await browser.newContext({serviceWorkers:'block'});
 let stagedNew=true;
 const sends=[];
 await congestion.addInitScript(at=>{
  window.fixtureNow=at;Date.now=()=>fixtureNow;Math.random=()=>0.5;
  const nativeInterval=window.setInterval;
  window.setInterval=(fn,delay,...args)=>delay===5000?0:nativeInterval(fn,delay,...args);
 },at);
 await congestion.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin===origin){
   if(u.pathname==='/ranking.js')return r.fulfill({contentType:'text/javascript',body:stagedNew?staged:reader});
   if(u.pathname==='/outbox.js')return r.fulfill({contentType:'text/javascript',body:outbox});
   return r.fulfill({contentType:'text/html',body:'<script src="/outbox.js"></script><script src="/ranking.js"></script>'});
  }
  if(u.origin===isolatedRpc && u.pathname.endsWith('/junglegym_start_batch_v1')){
   const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST,OPTIONS',
    'access-control-allow-headers':'apikey,content-type','access-control-expose-headers':'Retry-After'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   const body=r.request().postDataJSON();
   sends.push(body);
   const count=sends.filter(p=>p.p_mode===body.p_mode).length;
   if(count===1&&body.p_mode==='normal')return r.fulfill({status:429,headers:{...headers,'Retry-After':'600'},body:'busy'});
   if(count===1&&body.p_mode==='hard')return r.fulfill({status:503,headers:{...headers,
    'Retry-After':new Date(at+660000+999).toUTCString()},body:'busy'});
   return r.fulfill({headers,json:{status:'accepted',accepted_through:body.p_from+body.p_run_ids.length-1}});
  }
  return r.abort('blockedbyclient');
 });
 const startAll=await congestion.newPage();
 await startAll.goto(origin+'/');
 await startAll.evaluate(modes=>modes.forEach(mode=>JungleRanking.start(mode,'')),modes);
 for(const mode of modes)await until(async()=>{await startAll.evaluate(()=>dispatchEvent(new Event('online')));return (await state(startAll,mode).catch(()=>null))?.last===1;},'start queue persists '+mode);
 const wake=(p,time)=>p.evaluate(t=>{fixtureNow=t;dispatchEvent(new Event('online'));},time);
 assert.equal(sends.length,0,'batch sends nothing before its due time');
 // Intervals are disabled in this fixture. Drain the fake lifecycle at the
 // same deadline: the previous asynchronous pump may still be finishing.
 await until(async()=>{
  await wake(startAll,at+60000);
  return sends.length>=3;
 },'each starting mode sends once');
 assert.equal(sends.length,3);
 await until(async()=>(await state(startAll,'oni_hard')).ack===1&&
  (await state(startAll,'normal')).failures===1&&(await state(startAll,'hard')).failures===1,'unaffected mode accepted; overloaded modes wait');
 await startAll.evaluate(()=>Object.defineProperty(navigator,'onLine',{value:false,configurable:true}));
 await startAll.close();
 stagedNew=false;
 const [again,alongside]=await Promise.all([congestion.newPage(),congestion.newPage()]);
 await Promise.all([again.goto(origin+'/'),alongside.goto(origin+'/')]);
 await Promise.all([wake(again,at+659999),wake(alongside,at+659999)]);
 await new Promise(r=>setTimeout(r,150));
 assert.equal(sends.length,3);
 await until(async()=>{
  await Promise.all([wake(again,at+660000),wake(alongside,at+660000)]);
  return sends.length>=5;
 },'only the two overloaded modes resume at expiry');
 assert.equal(sends.length,5);
 for(const mode of ['normal','hard']){
  const retry=sends.filter(p=>p.p_mode===mode);
  assert.deepEqual(retry[0],retry[1]);
  assert.equal(retry[1].p_days[0],'2026-12-10');
  await until(async()=>(await state(again,mode)).ack===1,'retry accepted '+mode);
 }
 await Promise.all([wake(again,at+900000),wake(alongside,at+900000)]);
 await new Promise(r=>setTimeout(r,150));
 assert.equal(sends.length,5,'neither reopened tab repeats an accepted batch');
 assert.equal(sends.filter(p=>p.p_mode==='oni_hard').length,1);
 await congestion.close();
 console.log(engine+': 429 seconds and 503 date survive OFF/reopen in two tabs and JST midnight; the unaffected mode is not blocked.');
 console.log(engine+': OFF recovers all three modes without their LocalStorage markers, preserving JST date and ID.');
 for (const scenario of ['steady','close writer','stale LocalStorage read','LocalStorage writes refused']) {
const closeWriter=scenario==='close writer';
const base='https://jungle-legacy.test',rpc='https://jungle-rpc.test';
const start=Date.parse('2026-12-10T14:59:59Z');
const localHold='jungle_gym_tag_legacy_hold_v1:normal';
let now=start,calls=[],writer;
let unblock;
const held=new Promise(resolve=>{unblock=resolve;});
 const ctx=await browser.newContext({serviceWorkers:'block'});
 if(scenario==='LocalStorage writes refused')await ctx.addInitScript(()=>{
  const raw=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k.startsWith('jungle_gym_tag_ranking_pending_v1:')||k.startsWith('jungle_gym_tag_legacy_hold_v1:'))throw new DOMException('fixture quota','QuotaExceededError');
   return raw.call(this,k,v);
  };
 });
 const fallbackRows=p=>p.evaluate(()=>new Promise((resolve,reject)=>{
  const r=indexedDB.open('jungle_gym_tag_legacy_fallback_v1');r.onupgradeneeded=()=>r.transaction.abort();r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{const db=r.result,tx=db.transaction('outbox');const q=tx.objectStore('outbox').getAll();
   tx.oncomplete=()=>{db.close();resolve(q.result);};tx.onabort=()=>{db.close();reject(tx.error);};};
 }));
 const cors={'access-control-allow-origin':base,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-expose-headers':'retry-after'};
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin===base && u.pathname==='/')return route.fulfill({contentType:'text/html',body:`<script>Date.now=()=>window.testTime??${now};</script><script src="/ranking.js"></script>`});
  if(u.origin===base && u.pathname==='/ranking.js')return route.fulfill({contentType:'text/javascript',body:reader});
  if(u.origin!==rpc||!u.pathname.endsWith('/junglegym_start_v1'))return route.abort();
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  const payload=route.request().postDataJSON();calls.push(payload);
  if(payload.p_mode==='normal'&&calls.filter(x=>x.p_mode==='normal').length===1)return route.fulfill({status:503,headers:{...cors,'retry-after':'600'},body:'mock overload'});
  if(closeWriter&&payload.p_mode==='normal'&&calls.filter(x=>x.p_mode==='normal').length===2){
   writer=route.request().frame().page();
   await held;
   return route.abort().catch(()=>{});
  }
  return route.fulfill({headers:cors,json:true});
 });
 async function open(){const p=await ctx.newPage();await p.goto(base);await p.waitForFunction(()=>window.JungleRanking);return p;}
 async function until(read,accept){for(let i=0;i<40;i++){const v=await read();if(accept(v))return v;await new Promise(r=>setTimeout(r,50));}throw Error('expected test state was not observed');}
 let p=await open();
 const [receipt,hard]=await p.evaluate(()=>[JungleRanking.start('normal',''),JungleRanking.start('hard','')]);
 await until(async()=>calls,c=>c.length===2);
 if(scenario==='LocalStorage writes refused')await until(()=>fallbackRows(p),rows=>rows.some(x=>x.mode==='normal'&&x.due===start+600000)&&rows.some(x=>x.run?.p_run_id===receipt.p_run_id&&x.createdAt===start));
 await new Promise(r=>setTimeout(r,220));await p.close();
 now=start+65000;const [left,right]=await Promise.all([open(),open()]);
 await new Promise(r=>setTimeout(r,220));
 assert.equal(calls.filter(x=>x.p_mode==='normal').length,1,'65000 ms reopen must not replay a held record');
 assert.equal(calls.filter(x=>x.p_mode==='hard').length,1);
 if(scenario!=='LocalStorage writes refused')assert.equal(await left.evaluate(k=>Number(localStorage.getItem(k)),localHold),start+600000);
 const key='jungle_gym_tag_ranking_pending_v1:'+receipt.p_run_id+':start';
 if(scenario==='stale LocalStorage read')await right.evaluate(key=>{
  const old=Storage.prototype.getItem;
  const captured=localStorage.getItem(key);
  if(!captured)throw Error('fixture requires a pending old copy');
  Storage.prototype.getItem=function(k){const value=old.call(this,k);return k===key&&value===null?captured:value;};
 },key);
 const wake=(p,t)=>p.evaluate(t=>{window.testTime=t;window.dispatchEvent(new Event('online'));},t);
 await Promise.all([wake(left,start+599999),wake(right,start+599999)]);
 await new Promise(r=>setTimeout(r,100));assert.equal(calls.length,2);
 await Promise.all([wake(left,start+600001),wake(right,start+600001)]);
 await until(async()=>calls,v=>v.length>=3);
 let live=[left,right];
 if(closeWriter){
  await until(async()=>writer,Boolean);
  await writer.close();unblock();
  live=live.filter(x=>x!==writer);
  await until(async()=>calls,v=>v.length>=4);
 }
 await live[0].waitForFunction(k=>localStorage.getItem(k)===null,key);
 if(scenario==='LocalStorage writes refused')await until(()=>fallbackRows(live[0]),rows=>rows.every(x=>x.run?.p_run_id!==receipt.p_run_id));
 await Promise.all(live.map(p=>wake(p,start+650000)));
 await new Promise(r=>setTimeout(r,120));
 assert.equal(calls.length,closeWriter?4:3,'two tabs do not replay an acknowledged pending start');
 assert.deepEqual(calls.filter(x=>x.p_mode==='normal'),Array(closeWriter?3:2).fill(receipt));
 assert.deepEqual(calls.filter(x=>x.p_mode==='hard'),[hard]);
 await ctx.close();
 console.log('PASS 600s wait, independent mode, same ID, at most one sender; '+scenario);
 }

 const denied=await browser.newContext({serviceWorkers:'block'});
 await denied.addInitScript(({at})=>{
  const store=window.indexedDB;
  window.offline=true;
  window.denyDB=true;
  window.current=at;
  window.storageProbes=[];
  const timeout=window.setTimeout.bind(window);
  window.setTimeout=(run,ms,...args)=>{
   if(ms===30000){storageProbes.push(run);return -storageProbes.length;}
   return timeout(run,ms,...args);
  };
  Object.defineProperty(window,'indexedDB',{configurable:true,get(){
   if(window.denyDB)throw new DOMException('initial storage denial','SecurityError');
   return store;
  }});
  Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>!window.offline});
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k.startsWith('jungle_gym_tag_ranking_pending_v1:'))throw new DOMException('write is unavailable','QuotaExceededError');
   return set.call(this,k,v);
  };
  Date.now=()=>window.current;
 },{at});
 const coldCalls=[];
 await denied.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin===origin&&u.pathname==='/cold')return r.fulfill({contentType:'text/html',body:'<script src="/ranking.js"></script>'});
  if(u.origin===origin&&u.pathname==='/ranking.js')return r.fulfill({contentType:'text/javascript',body:reader});
  if(u.origin!==isolatedRpc||!u.pathname.endsWith('/junglegym_start_v1'))return r.abort('blockedbyclient');
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,content-type'};
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  coldCalls.push(r.request().postDataJSON());return r.fulfill({json:true,headers});
 });
 const cold=await denied.newPage();
 await cold.goto(origin+'/cold');
 assert.equal(await cold.evaluate(()=>typeof JungleRanking),'object','IndexedDB getter must not prevent registration at boot');
 const coldRun=await cold.evaluate(()=>JungleRanking.start('hard',''));
 assert.ok(coldRun?.p_run_id);
 assert.deepEqual(coldCalls,[]);
 const timerCount=await cold.evaluate(async()=>{
   dispatchEvent(new Event('pageshow'));dispatchEvent(new Event('pageshow'));
   await new Promise(resolve=>setTimeout(resolve,0));
   return storageProbes.length;
 });
 assert.equal(timerCount,1,'repeated lifecycle events cannot stack storage retries');
 await cold.evaluate(()=>{denyDB=false;current+=30001;storageProbes.shift()();});
 const readCold=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.open('jungle_gym_tag_legacy_fallback_v1');
   req.onupgradeneeded=()=>req.transaction.abort();req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{const db=req.result,tx=db.transaction('outbox'),q=tx.objectStore('outbox').getAll();tx.oncomplete=()=>{db.close();resolve(q.result);};};
 }));
 await until(async()=>(await readCold(cold).catch(()=>[])).some(x=>x.run?.p_run_id===coldRun.p_run_id&&x.createdAt===at),
  'must store original ID and JST date when only storage recovers');
 assert.deepEqual(coldCalls,[]);
 await cold.close();
 const reopen=await denied.newPage();
 await reopen.goto(origin+'/cold');
 await reopen.evaluate(()=>{denyDB=false;offline=false;current+=120000;dispatchEvent(new Event('online'));});
 await until(()=>coldCalls.length===1,'the original receipt is handed off once');
 assert.deepEqual(coldCalls,[coldRun]);
 await until(async()=>(await readCold(reopen)).every(x=>x.run?.p_run_id!==coldRun.p_run_id),'accepted receipt is removed');
 await reopen.evaluate(()=>{dispatchEvent(new Event('online'));dispatchEvent(new Event('pageshow'));});
 assert.deepEqual(coldCalls,[coldRun]);
 await denied.close();

 // No online/page-show event occurs after two headerless overload responses.
 // Drive only the retry timer that the original legacy sender must install.
 for(const status of [503,429]){
   const ctx=await browser.newContext({serviceWorkers:'block'});
   try{
     await ctx.addInitScript(({at,status,rpc})=>{
       window.clock=at;
       window.calls=[];
       window.autoTimers=new Map();
       let id=-1;
       Date.now=()=>window.clock;
       const set=window.setTimeout,clear=window.clearTimeout;
       window.setTimeout=(cb,delay,...args)=>{
         if(delay<60000)return set(cb,delay,...args);
         const key=id--;
         window.autoTimers.set(key,{due:window.clock+delay,run:()=>cb(...args)});
         return key;
       };
       window.clearTimeout=key=>key<0?window.autoTimers.delete(key):clear(key);
       window.advance=t=>{
         window.clock=t;
         for(const [key,alarm] of [...window.autoTimers]){
           if(alarm.due>t)continue;
           window.autoTimers.delete(key);alarm.run();
         }
       };
       const timer=window.setInterval;
       window.setInterval=(fn,ms,...args)=>ms===5000?0:timer(fn,ms,...args);
       window.fetch=async(input,init)=>{
         const url=new URL(input);
         if(url.origin!==rpc||url.pathname!=='/rest/v1/rpc/junglegym_start_v1')throw Error('unexpected request');
         const body=JSON.parse(init.body);
         window.calls.push({at:window.clock,body});
         const onMode=window.calls.filter(call=>call.body.p_mode===body.p_mode).length;
         return body.p_mode==='normal'&&onMode<=2?new Response('busy',{status}):Response.json(true);
       };
     },{at,status,rpc:isolatedRpc});
     await ctx.route('**/*',r=>{
       const u=new URL(r.request().url());
       if(u.origin!==origin)return r.abort();
       if(u.pathname==='/ranking.js')return r.fulfill({contentType:'text/javascript',body:reader});
       if(u.pathname==='/outbox.js')return r.fulfill({contentType:'text/javascript',body:outbox});
       return r.fulfill({contentType:'text/html',body:'<script src="/outbox.js"></script><script src="/ranking.js"></script>'});
     });
     const page=await ctx.newPage();
     await page.goto(origin+'/headerless');
     const run=await page.evaluate(()=>JungleRanking.start('normal',''));
     const deadlines=p=>p.evaluate(()=>[...window.autoTimers.values()].map(x=>x.due));
     await until(async()=>(await deadlines(page)).includes(at+60000),'first retry must be scheduled without browser events');
     const other=await page.evaluate(()=>JungleRanking.start('hard',''));
     await until(()=>page.evaluate(()=>window.calls.filter(x=>x.body.p_mode==='hard').length===1),'unaffected mode must not wait');
     await page.evaluate(t=>window.advance(t),at+59999);
     assert.equal(await page.evaluate(()=>window.calls.filter(x=>x.body.p_mode==='normal').length),1);
     await page.evaluate(t=>window.advance(t),at+60000);
     await until(async()=>(await deadlines(page)).includes(at+180000),'second transient response doubles the delay');
     await page.evaluate(t=>window.advance(t),at+179999);
     assert.equal(await page.evaluate(()=>window.calls.filter(x=>x.body.p_mode==='normal').length),2);
     await page.evaluate(t=>window.advance(t),at+180000);
     await until(()=>page.evaluate(()=>window.calls.filter(x=>x.body.p_mode==='normal').length===3),'third attempt should reach the recovered transport');
     assert.deepEqual(await page.evaluate(()=>window.calls.filter(x=>x.body.p_mode==='normal')),[at,at+60000,at+180000].map(time=>({at:time,body:run})));
     await until(()=>page.evaluate(id=>localStorage.getItem('jungle_gym_tag_ranking_pending_v1:'+id+':start')===null,run.p_run_id),'consume only the acknowledged receipt');
     assert.deepEqual(await page.evaluate(()=>window.calls.filter(x=>x.body.p_mode==='hard')),[{at,body:other}]);
     console.log(engine+': legacy HTTP '+status+' without Retry-After retries at 60/120s without a lifecycle event');
   }finally{await ctx.close();}
 }
}finally{releaseReceipts();await browser.close();}
