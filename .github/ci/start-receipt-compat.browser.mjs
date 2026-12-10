import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const browsers=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine=process.argv[2] || 'chromium';
assert.ok(['chromium','webkit'].includes(engine));
const source=await readFile(new URL('../../assets/js/start-receipt-outbox.js',import.meta.url),'utf8');
const ranking=(await readFile(new URL('../../assets/js/ranking.js',import.meta.url),'utf8'))
  .replace(/const endpoint = .*;/,"const endpoint = 'https://jungle.test/rpc/';")
  .replace(/const publicKey = .*;/,"const publicKey = 'fixture';")
  .replace('const batchDiagnosticsEnabled = false','const batchDiagnosticsEnabled = true')
  .replace('  function pump(', '  window.runFixtureFinishes=deliverFinishes;\n  function pump(');
const browser=await browsers[engine].launch(engine==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:undefined);
try{
 for(const mode of ['normal','hard','oni_hard']) {
 const ctx=await browser.newContext({serviceWorkers:'block'});
 const sentFinishes=[];
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='https://jungle.test')return r.abort('blockedbyclient');
 if(u.pathname==='/candidate.js')return r.fulfill({body:source,contentType:'application/javascript'});
 if(u.pathname==='/ranking.js')return r.fulfill({body:ranking,contentType:'application/javascript'});
 if(u.pathname==='/rpc/junglegym_finish_v1'){
   sentFinishes.push(r.request().postDataJSON());
   return r.fulfill({json:true});
 }
 if(u.pathname.startsWith('/rpc/'))return r.abort('blockedbyclient');
 return r.fulfill({body:'<script src="/candidate.js"></script><script>window.makeBox=(dbName,diagnosticsEnabled)=>JungleStartReceiptOutbox.createReceiptOutbox({dbName,diagnosticsEnabled,indexedDB,keyRange:IDBKeyRange,uuid:()=>crypto.randomUUID(),onUpgradeBlocked:()=>{window.upgradeBlocked=true}});</script>',contentType:'text/html'});});
 const p=await ctx.newPage(),q=await ctx.newPage();
 for(const page of [p,q]) await page.goto('https://jungle.test/');
 const id=n=>'903b30ac-d0b2-43c2-b05f-'+String(n).padStart(12,'0');
 const day=Date.parse('2026-12-07T14:59:00Z');
 const choose=(page,spec)=>page.evaluate(([name,on,mode])=>{window.box=makeBox(name==='rotation'?'jungle_gym_tag_batch_v2:'+mode:name+'-'+mode,on)},[...spec,mode]);
 const append=(page,n,t)=>page.evaluate(([id,playerId,createdAt])=>box.append(id,createdAt,{p_player_key:playerId,p_display_name:'fixture'}),[id(n),id(99),t]);
 const claim=(page,t,owner,force=false)=>page.evaluate(s=>box.claim(...s),[t,force,owner]);
 const settle=(page,packet,response,t)=>page.evaluate(([p,r,t])=>box.settle(p,r,t,()=>.5),[packet,response,t]);
 const status=(page,n)=>page.evaluate(id=>box.getStatus(id),id(n));
 const invalid=(ack,slot)=>({status:'invalid',reason:'before_rollout',rejection_kind:'day_before_rollout',accepted_through:ack,rejected_slot:slot});
 await choose(p,['rotation',false]);await choose(q,['rotation',true]);
 await append(p,1,day);await append(p,2,day-86400000);await append(p,3,day+61000);
 const legacy=await claim(p,day+62000,'legacy');
 assert.equal(legacy.rows.length,3);
 await settle(p,legacy,{status:'invalid',reason:'before_rollout',accepted_through:0},day+62001);
 assert.equal(await claim(p,day+120000,'legacy-reopened'),null);
 const upgraded=await claim(q,day+123000,'new');
 assert.deepEqual(upgraded.rows.map(x=>x.id),[id(1),id(2),id(3)]);
 await settle(q,upgraded,invalid(0,2),day+123001);
 assert.equal(await claim(q,day+182000,'closing',true),null);
 const prefix=await claim(q,day+184000,'prefix');
 assert.deepEqual(prefix.rows.map(x=>x.id),[id(1)]);
 await settle(q,prefix,{status:'accepted',accepted_through:1},day+184001);
 const hold=await claim(q,day+245000,'hold');
 await settle(q,hold,invalid(1,2),day+245001);
 assert.deepEqual(await status(q,2),{known:true,accepted:false,held:'day_before_rollout'});
 await q.reload();await choose(q,['rotation',true]);
 await append(q,2,day-86400000);
 const post=await claim(q,day+306000,'valid');
 assert.notEqual(post.producer,upgraded.producer);
 assert.equal(post.first-post.slotBase,1);
 assert.deepEqual(post.rows.map(x=>[x.id,x.day,x.payload.p_player_key,x.payload.p_display_name]),[[id(3),'2026-12-08',id(99),'fixture']]);
 await settle(q,hold,{status:'accepted',accepted_through:2},day+306001);
 assert.deepEqual(await status(q,3),{known:true,accepted:false,held:null});
 await settle(q,post,{status:'accepted',accepted_through:1},day+306002);
 assert.equal((await status(q,3)).accepted,true);
 assert.equal(await claim(q,day+370000,'empty'),null);
 const count=sentFinishes.length;
 await q.addScriptTag({url:'https://jungle.test/ranking.js'});
 await q.evaluate(async ({mode,player,held,healthy})=>{
  for (const id of [held,healthy]) localStorage.setItem('jungle_gym_tag_batch_v2:'+id+':finish',JSON.stringify({
   run:{p_run_id:id,p_player_key:player,p_mode:mode,p_display_name:'fixture'},score:15
  }));
  await window.runFixtureFinishes();
 },{mode,player:id(99),held:id(2),healthy:id(3)});
 assert.deepEqual(sentFinishes.slice(count),[{p_run_id:id(3),p_player_key:id(99),p_score:15}]);
 assert.equal(await q.evaluate(id=>JSON.parse(localStorage.getItem('jungle_gym_tag_batch_v2:'+id+':finish')).terminal,id(2)),true);
 await choose(q,['held-last',true]);
 await append(q,4,day-86400000);
 const single=await claim(q,day+500000,'single');
 await settle(q,single,{...invalid(0,1),retry_after_seconds:120},day+500001);
 assert.equal((await status(q,4)).accepted,false);
 await append(q,5,day+1000); // A previously open tab delivers a valid older journal now.
 assert.equal(await claim(q,day+500002,'fast',true),null);
 assert.equal(await claim(q,day+620000,'almost'),null);
 const delayed=await claim(q,day+620001,'delayed');
 assert.equal(delayed.first-delayed.slotBase,1);
 assert.deepEqual(delayed.rows.map(x=>x.id),[id(5)]);
 await choose(q,['partial-progress',true]);
 await choose(p,['partial-progress',true]);
 for(let n=100;n<138;n++) await append(q,n,day);
 let t=day+700000;
 let frame=await claim(q,t,'partial-a');
 assert.equal(frame.rows.length,30);
 await settle(q,frame,{status:'accepted',accepted_through:1,retry_after_seconds:90},t);
 assert.equal(await claim(p,t+89999,'other-tab-close',true),null);
 t+=90000;
 frame=await claim(p,t,'partial-b');
 assert.equal(frame.first,2);
 assert.equal(await claim(q,t,'concurrent-tab',true),null);
 await settle(p,frame,{status:'accepted',accepted_through:2},t);
 assert.equal(await claim(q,t+59999,'interval',true),null);
 t+=60000;
 frame=await claim(q,t,'partial-c');
 assert.ok(frame,'positive partial ACK must not escalate the normal one-minute interval');
 assert.equal(frame.first,3);
 await settle(q,frame,{status:'accepted',accepted_through:3},t);
 assert.ok(await claim(q,t+60000,'partial-d'),'repeated positive partial ACKs must not grow the retry interval');
 await choose(q,['no-progress',true]);
 for(let n=200;n<238;n++) await append(q,n,day);
 t+=240000;
 frame=await claim(q,t,'zero-initial');
 await settle(q,frame,{status:'accepted',accepted_through:2},t);
 t+=60000;
 frame=await claim(q,t,'zero-start');
 for (const interval of [60000,120000,240000]) {
  await settle(q,frame,{status:'accepted',accepted_through:2},t);
  assert.equal(await claim(q,t+interval-1,'no-progress-early',true),null);
  t+=interval;
  if (interval===120000) {
   await q.reload(); await choose(q,['no-progress',true]);
  }
  frame=await claim(q,t,'no-progress-next');
  assert.ok(frame,'retry deadline survives reopening');
  assert.equal(frame.first,3);
  assert.equal(frame.rows[0].id,id(202));
 }
 await settle(q,frame,{status:'accepted',accepted_through:3},t);
 frame=await claim(q,t+60000,'progress-resets-backoff');
 assert.equal(frame.first,4);
 assert.equal(frame.rows[0].id,id(203));
 assert.equal((await status(q,202)).accepted,true);
 assert.equal((await status(q,203)).accepted,false);
 console.log('Partial ACK pacing, server floor, zero-progress retry and unsent receipts verified.');

 // Switch diagnostics off without rolling the reader back to a v1-only bundle.
 await choose(q,['rollback-reader',true]);
 await append(q,301,day);await append(q,302,day+61000);
 const initial=await claim(q,day+850000,'rollback-online');
 await settle(q,initial,{status:'accepted',accepted_through:1},day+850001);
 await q.reload();
 const stale=await p.evaluate(mode=>new Promise(resolve=>{
   const opening=indexedDB.open('rollback-reader-'+mode,1);
   opening.onerror=()=>resolve(opening.error.name);
   opening.onsuccess=()=>{opening.result.close();resolve('opened');};
 }),mode);
 assert.equal(stale,'VersionError');
 await choose(p,['rollback-reader',false]);await choose(q,['rollback-reader',false]);
 assert.equal((await status(p,301)).accepted,true);
 assert.equal((await status(q,302)).accepted,false);
 assert.equal(await claim(q,day+910000,'early-close',true),null);
 const recovered=await claim(p,day+910001,'other-tab-off');
 assert.equal(recovered.producer,initial.producer);
 assert.equal(await claim(q,day+910002,'duplicate-tab-off',true),null);
 assert.deepEqual(recovered.rows.map(r=>[r.id,r.day,r.payload.p_player_key,r.payload.p_display_name]),
   [[id(302),'2026-12-08',id(99),'fixture']]);
 await settle(p,recovered,{status:'accepted',accepted_through:2},day+910003);
 assert.equal((await status(q,302)).accepted,true);
 assert.equal(await claim(q,day+980000,'accepted-empty'),null);
 console.log(mode+': same-origin rollback resumed original receipt; stale v1 failed safely.');
 // Cached older pages may hold v1 open; the new page reports and waits instead of replacing data.
 await p.evaluate(()=>new Promise((resolve,reject)=>{
   const old=indexedDB.open('upgrade-blocked',1);
   old.onupgradeneeded=()=>{
     old.result.createObjectStore('meta');
     old.result.createObjectStore('entries',{keyPath:'seq'}).createIndex('id','id',{unique:true});
   };
   old.onerror=()=>reject(old.error);
   old.onsuccess=()=>{window.olderHandle=old.result;resolve()};
 }));
 await q.evaluate(()=>{
   const box=makeBox('upgrade-blocked',true);
   window.upgradeBlocked=false;
   window.blockedClaim=box.claim(Date.now(),false,'waiting');
 });
 await q.waitForFunction(()=>window.upgradeBlocked);
 await p.evaluate(()=>olderHandle.close());
 assert.equal(await q.evaluate(()=>window.blockedClaim),null);
 await ctx.close();
 console.log(mode+': old halted v1 upgraded, prefix accepted, held ID not ranked, valid named suffix preserved, stale replay ignored.');
 }
}finally{await browser.close();}
