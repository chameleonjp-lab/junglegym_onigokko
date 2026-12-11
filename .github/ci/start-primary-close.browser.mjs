import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const pw=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const engineName=process.argv[2]==='webkit'?'webkit':'chromium';
const browser=await pw[engineName].launch({
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{}),
  ...(engineName==='chromium'?{args:['--no-sandbox']}:{}),
});
const source=await readFile(new URL('../../assets/js/ranking.js',import.meta.url),'utf8');
assert.match(source,/const batchEnabled = false/);
const base='https://jungle-primary-close.test';
const isolated=source.replace(/https:\/\/[a-z0-9]+\.supabase\.co/g,base);
assert.notEqual(isolated,source);
assert.ok(!isolated.includes('.supabase.co'));
const at=Date.parse('2026-12-31T23:59:59+09:00');
const modes=['normal','hard','oni_hard'];
const until=async(test)=>{
  for(let i=0;i<100;i++){if(await test())return;await new Promise(r=>setTimeout(r,35));}
  assert.fail('isolated start was not consumed once');
};
try{
  for(const gameMode of modes)for(const fault of ['deny','stall','conflict','consumed']){
    const ctx=await browser.newContext({serviceWorkers:'block'});
    const starts=[],unexpected=[];
    try{
      await ctx.addInitScript(({at,fault})=>{
        const state=location.search.slice(1);
        const save=Storage.prototype.setItem;
        const nativeIdb=window.indexedDB;
        window.allowPrimary=state!=='start';
        window.clock=at+(state==='restored'?125000:0);
        Date.now=()=>window.clock;
        Storage.prototype.setItem=function(k,v){
          if(!window.allowPrimary&&k.startsWith('jungle_gym_tag_ranking_pending_v1:'))throw Error('isolated quota');
          return save.call(this,k,v);
        };
        if(state==='start')Object.defineProperty(window,'indexedDB',{get(){
          if(window.resumeIdb)return nativeIdb;
          if(fault==='stall')return {open(){window.openedStalled=true;return {};}};
          throw Error('isolated IndexedDB read denial');
        }});
        Object.defineProperty(Navigator.prototype,'onLine',{get:()=>state==='restored'||window.resumeIdb===true});
      },{at,fault});
      await ctx.route('**/*',r=>{
        const q=r.request(),u=new URL(q.url());
        if(u.origin===base&&u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><script src="/ranking.js"></script>'});
        if(u.origin===base&&u.pathname==='/ranking.js')return r.fulfill({contentType:'text/javascript',body:isolated});
        if(u.origin===base&&u.pathname==='/favicon.ico')return r.fulfill({status:204});
        if(u.origin===base&&u.pathname==='/rest/v1/rpc/junglegym_start_v1'&&q.method()==='POST'){
          starts.push(q.postDataJSON());return r.fulfill({json:true});
        }
        unexpected.push(u.href);return r.abort();
      });
      const open=async stage=>{const p=await ctx.newPage();await p.goto(base+'/?'+stage);return p;};
      const p=await open('start');
      const run=await p.evaluate(({gameMode,fault})=>JungleRanking.start(gameMode,fault==='stall'?'確認用':''),{gameMode,fault});
      const key='jungle_gym_tag_ranking_pending_v1:'+run.p_run_id+':start';
      assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
      if(fault==='stall')await p.waitForFunction(()=>window.openedStalled);
      await p.evaluate(t=>{window.clock=t+5000;window.allowPrimary=true;},at);
      const read=q=>q.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      if(fault==='conflict'){
        const sibling=await open('observer');
        const other={run,createdAt:at-1};
        await sibling.evaluate(({key,other})=>localStorage.setItem(key,JSON.stringify(other)),{key,other});
        // Browser engines may propagate storage changes between processes
        // asynchronously. This case checks an already-visible conflicting row.
        await p.waitForFunction(({key,other})=>localStorage.getItem(key)===JSON.stringify(other),{key,other});
        await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
        assert.deepEqual(await read(sibling),other);
        await p.close();
        assert.deepEqual(starts,[]);
      }else{
        await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
        assert.deepEqual(await read(p),{run,createdAt:at});
        if(fault==='consumed'){
          const sibling=await open('restored');
          await sibling.evaluate(()=>window.dispatchEvent(new Event('online')));
          await until(async()=>starts.length===1&&(await read(sibling))===null);
          await p.waitForFunction(key=>localStorage.getItem(key)===null,key);
          await p.evaluate(t=>{
            window.clock=t+300000;
            window.resumeIdb=true;
            window.dispatchEvent(new Event('online'));
            window.dispatchEvent(new PageTransitionEvent('pagehide'));
          },at);
          // Wait for the original tab's IndexedDB and navigator.locks work.
          await p.evaluate(async key=>{
            const idb=await new Promise((resolve,reject)=>{
              const q=indexedDB.open('jungle_gym_tag_legacy_fallback_v1');
              q.onupgradeneeded=()=>q.transaction.abort();
              q.onsuccess=()=>resolve(q.result);
              q.onerror=()=>q.error?.name==='AbortError'?resolve(null):reject(q.error);
            });
            idb?.close();
            await navigator.locks?.request(key,()=>{});
          },key);
          assert.equal(await read(sibling),null,'do not recreate the consumed record');
          assert.deepEqual(starts,[run],'restored original tab must not resend an acknowledged record');
          await p.close();
        }else{
          await p.close();
          assert.deepEqual(starts,[]);
          const tabs=await Promise.all([open('restored'),open('restored')]);
          await Promise.all(tabs.map(q=>q.evaluate(()=>window.dispatchEvent(new Event('online')))));
          await until(async()=>starts.length===1&&(await read(tabs[0]))===null);
          assert.deepEqual(starts,[run]);
          await Promise.all(tabs.map(q=>q.evaluate(()=>window.dispatchEvent(new Event('online')))));
          assert.deepEqual(starts,[run]);
        }
      }
      assert.deepEqual(unexpected,[]);
      console.log(engineName,gameMode,fault,'passed');
    }finally{await ctx.close();}
  }
}finally{await browser.close();}
