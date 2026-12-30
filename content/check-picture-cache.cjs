'use strict';
// No live services. Use real split artwork, a short calendar and an isolated signing key.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const {splitPack}=require('./build-feed.cjs');
const {hash}=require('./feed-patch.cjs');
const fixture=require('./feed-test-key.cjs');
const web=path.resolve(__dirname,'../web');
global.window={};
require('../web/epoch-bank.js');
require('../web/thematic-editions.js');
const files=new Map();
const pack=splitPack({format:1,rows:window.epochRows,archive:window.thematicArchive,
  editions:window.thematicEditions.slice(0,200),weekly:require('./build-weekly.cjs')},
  (name,data)=>files.set(name,data));
const days=pack.archive.concat(pack.editions),id=n=>days[n].visual.data;
// Use the original 864 x 213 cover dimensions so the home page can display them.
function cover(name){
  const data=fs.readFileSync(path.join(web,'cover-'+name+'.jpg')),key=hash(data);
  files.set(key+'.webp',data);
  return key;
}
const oldCover=cover('library'),sharedCover=cover('rus');
days[91].coverSha256=oldCover;
days[93].coverSha256=days[157].coverSha256=sharedCover;
days[152].visual.data=id(94);
const script='window.monthArt={};window.bundledPictures=[];window.thematicArchive='+
  JSON.stringify(pack.archive)+';window.thematicEditions='+JSON.stringify(pack.editions)+';';
// A newer signed calendar has an image missing from the embedded window.
days[153].visual.data=id(8);
const bytes=Buffer.from(JSON.stringify(pack)),sha256=hash(bytes);
files.set(sha256+'.json',bytes);
files.set('calendar.json',fixture.signed({split:{format:1,version:50139926793,sha256,size:bytes.length,patches:[]}}));
const browserScript=fixture.client(fs.readFileSync(path.join(web,'content-feed.js'),'utf8'));
async function test(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const page=await browser.newPage({serviceWorkers:'block',timezoneId:'America/New_York'});
    const errors=[],hits=[];
    page.setDefaultTimeout(45000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const u=new URL(route.request().url()),name=path.basename(u.pathname);
      if(u.hostname==='localhost'){
        if(name==='thematic-editions.js'||name==='content-feed.js')
          return route.fulfill({contentType:'text/javascript',body:name==='content-feed.js'?browserScript:script});
        return route.fulfill({path:path.join(web,name||'index.html')});
      }
      if(u.hostname==='raw.githubusercontent.com' && files.has(name)){
        hits.push(name);
        return route.fulfill({body:files.get(name),headers:{'access-control-allow-origin':'*'}});
      }
      return route.abort();
    });
    const time=n=>page.clock.setFixedTime(new Date(Date.UTC(2026,11,2+n,20,59)));
    const jump=async n=>{await time(n);await page.evaluate(()=>refreshDailyTheme());};
    const contents=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('chronograph-content',1);
      open.onerror=reject;
      open.onsuccess=()=>{
        const db=open.result,store=db.transaction('packs').objectStore('packs');
        const keys=store.getAllKeys();
        keys.onsuccess=()=>resolve(keys.result);
        db.close();
      };
    }));
    const waitFor=async (present,missing=[])=>{
      for(let attempt=0;attempt<400;attempt++){
        const keys=new Set(await contents());
        if(present.every(k=>keys.has(k)) && missing.every(k=>!keys.has(k)))return;
        await page.waitForTimeout(50);
      }
      const keys=new Set(await contents());
      assert.deepEqual(present.filter(k=>!keys.has(k)),[],'missing');
      assert.deepEqual(missing.filter(k=>keys.has(k)),[],'not evicted');
    };
    const month=n=>Array.from({length:30},(_,i)=>id(n+i));
    const load=k=>page.evaluate(async k=>!!await window.quizArt.load(k),k);
    await time(90);
    await page.goto('http://localhost/index.html');
    await waitFor([...month(90),oldCover,sharedCover],[id(120)]);
    console.log('Initial 30 days and two covers OK');
    assert(!hits.includes(id(120)+'.webp'));
    await page.evaluate(async()=>{await checkFeed(true);});
    assert.equal(await page.evaluate(()=>usingLocalPack),true);
    await page.clock.setFixedTime(new Date(Date.UTC(2026,11,92,21)));
    await page.evaluate(()=>refreshDailyTheme());
    await waitFor([...month(91),'current'],[id(121)]);
    await page.waitForFunction(()=>document.querySelector('.panorama img[src^="data:"]')?.naturalWidth===864);
    assert.equal(hits.filter(n=>n===id(120)+'.webp').length,1);
    assert(await load(id(4)));
    assert(await load(id(5)));
    // Simulate older installations (no timestamps) and an unrelated store key.
    await page.evaluate(([ancient,recent])=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('chronograph-content',1);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('packs','readwrite'),store=tx.objectStore('packs');
        store.put(new ArrayBuffer(16),ancient);
        store.delete('used:'+recent);
        store.put('preserve','unrelated');
        tx.oncomplete=()=>resolve();tx.onabort=reject;db.close();
      };
    }),[id(1),id(91)]);
    await jump(119);
    await waitFor(month(119),[id(1)]);
    console.log('Moscow midnight, rolling window and old unmarked cache OK');
    assert((await contents()).includes(id(91)));
    assert(await load(id(4))); // refresh a recently reopened archive image
    await page.evaluate(()=>start(challenge(firstDailyDay+5)));
    await jump(130);
    await waitFor([...month(130),id(4),id(5),sharedCover,'current','unrelated'],
      [id(90),id(91),oldCover,'used:'+id(90),'used:'+oldCover]);
    assert.equal(hits.filter(n=>n===id(94)+'.webp').length,1);
    assert.equal(hits.filter(n=>n===sharedCover+'.webp').length,1);
    assert.equal(hits.filter(n=>n===id(4)+'.webp').length,1);
    console.log('Shared artwork, expiry and active round OK');
    // Make the updated edition depend on a pre-migration image on cold start.
    await page.evaluate(key=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('chronograph-content',1);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('packs','readwrite');
        tx.objectStore('packs').delete('used:'+key);
        tx.oncomplete=()=>resolve();tx.onabort=reject;db.close();
      };
    }),id(8));
    await page.context().setOffline(true);
    hits.length=0;
    await page.reload();
    await page.waitForFunction(()=>usingLocalPack && session?.daily?.day===firstDailyDay+5);
    assert.equal(await page.evaluate(()=>challenge(firstDailyDay+153).visual.data),id(8));
    for(const k of [...month(130),id(4),id(5),sharedCover])assert(await load(k));
    await assert.rejects(load(id(90)),/Offline/);
    assert.deepEqual(hits,[]);
    await page.context().setOffline(false);
    assert(await load(id(90)));
    assert.equal(hits.filter(n=>n===id(90)+'.webp').length,1);
    assert.deepEqual(errors,[]);
    console.log('OK. 30 Moscow days, rollover, expiry, archive reuse, shared covers, legacy keys, signed offline calendar, saved round and re-download.');
  }finally{await browser.close();}
}
test().catch(error=>{console.error(error);process.exitCode=1;});
