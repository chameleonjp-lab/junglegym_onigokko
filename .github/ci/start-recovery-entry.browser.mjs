import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const engines=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine=process.argv[2]||'chromium';
const reader=await readFile(new URL('../../assets/js/ranking.js',import.meta.url),'utf8');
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
  if(u.pathname.endsWith('/junglegym_start_batch_v1')){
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
 console.log(engine+': OFF recovers all three modes without their LocalStorage markers, preserving JST date and ID.');
}finally{releaseReceipts();await browser.close();}
