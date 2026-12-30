'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {chromium}=require('playwright');
const {createHash}=require('node:crypto');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const errors=[];
  async function page(native=false){
    const p=await browser.newPage({serviceWorkers:'block',viewport:{width:320,height:680}});
    p.setDefaultTimeout(4500);
    p.on('pageerror',err=>errors.push(err.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.origin==='http://localhost'?r.fulfill({path:path.join(__dirname,'../web',u.pathname==='/'?'index.html':u.pathname)}):r.abort();
    });
    if(native)await p.addInitScript(()=>{window.ChronographProfile={
      exportProfile:s=>{window.file=s;window.profileTransferResult('exported','')},
      importProfile:()=>window.profileTransferResult('imported',window.file)
    }});
    await p.clock.setFixedTime(new Date('2026-12-16T08:00:00Z'));
    await p.goto('http://localhost/');
    return p;
  }
  async function open(p){
    await p.locator('.profile-link').click();
    await p.click('#profile-transfer summary');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const p=await page();
  await p.click('.issue-action');
  for(let n=0;n<10;n++){
    await p.click('[data-answer="0"]');
    await p.click('[data-action="next"]');
  }
  await p.evaluate(()=>{
    study.favorites.add(JSON.stringify([null,epochBank[0].identity]));saveShelf();
    localStorage.setItem('chronograph-theme','dark');
    localStorage.setItem('ignored-credential','not-for-export');
    const week=Date.UTC(2026,11,20)/86400000;
    localStorage.setItem('chronograph-weekly-v1-'+week,JSON.stringify({week,index:1,answers:[0],issue:window.weeklyIssues[0],first:null}));
    for(const n of [520,521,522]){
      const later=week+(n-1)*7;
      localStorage.setItem('chronograph-weekly-v1-'+later,JSON.stringify({
        week:later,index:1,answers:[0],issue:window.weeklyIssues[(n-1)%2],first:null
      }));
    }
  });
  await open(p);
  const event=p.waitForEvent('download');
  await p.click('[data-export]');
  const file=fs.readFileSync(await (await event).path(),'utf8');
  assert(!file.includes('not-for-export'));
  const parsed=JSON.parse(file);
  assert.equal(Object.keys(parsed.data).filter(k=>k.startsWith('chronograph-weekly-v1-')).length,4);
  const key='chronograph-rounds-v1';
  assert.equal(parsed.data[key].length,1);
  const q=await page(true);
  await open(q);
  const preview=async s=>q.evaluate(raw=>window.profileTransferResult('imported',raw),s);
  await preview(file);
  assert(await q.locator('.transfer').isVisible());
  assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await q.click('.transfer .secondary');
  assert.equal(await q.evaluate(()=>progress.length),0);
  for(const s of ['{',file.replace('"version":1','"version":2'),file.replace('"score":','"score":1,"changed":')]){
    await preview(s);assert(!await q.locator('.transfer').isVisible());
  }
  const bad=structuredClone(parsed);
  bad.data[key][0].dailyTitle='<неверная разметка>';
  bad.sha256=createHash('sha256').update(JSON.stringify(bad.data)).digest('hex');
  await preview(JSON.stringify(bad));assert(!await q.locator('.transfer').isVisible());
  await q.evaluate(()=>{
    localStorage.setItem('chronograph-theme','light');
    localStorage.setItem('chronograph-study-v1','{"favorites":[],"mistakes":[]}');
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k==='chronograph-study-v1')throw new DOMException('Full','QuotaExceededError');write.call(this,k,v)}});
  await preview(file);await q.click('.transfer .primary');
  assert.equal(await q.evaluate(()=>localStorage.getItem('chronograph-theme')),'light');
  assert.equal(await q.evaluate(k=>localStorage.getItem(k),key),null);
  assert.equal(await q.evaluate(()=>localStorage.getItem('chronograph-study-v1')),'{"favorites":[],"mistakes":[]}');
  assert.equal(await q.evaluate(()=>localStorage.getItem('chronograph-import-pending-v1')),null);
  await q.reload();
  await q.locator('#profile-transfer summary').click();
  await q.evaluate(raw=>window.file=raw,file);
  await q.click('[data-import]');
  await Promise.all([q.waitForEvent('load'),q.click('.transfer .primary')]);
  await q.waitForSelector('#profile-transfer');
  for(const [k,v] of Object.entries(parsed.data)){
    const raw=await q.evaluate(k=>localStorage.getItem(k),k);
    assert.deepEqual(typeof v==='string'?raw:JSON.parse(raw),v);
  }
  await q.click('#profile-transfer summary');await q.click('[data-export]');
  await q.waitForFunction(()=>window.file&&document.querySelector('#transfer-status').textContent.includes('сохранена'));
  assert.deepEqual(JSON.parse(await q.evaluate(()=>window.file)).data,parsed.data);
  await q.evaluate(k=>{
    const old=Object.fromEntries(Object.entries(localStorage).filter(([name])=>name===k||name==='chronograph-theme'));
    localStorage.setItem('chronograph-import-pending-v1',JSON.stringify(old));
    localStorage.setItem(k,'[]');
  },key);
  await q.reload();
  assert.equal(await q.evaluate(()=>progress.length),1);
  await q.context().close();
  await p.context().close();
  await diskTransfer(errors);
  assert.deepEqual(errors,[]);
  console.log('Profile OK: real daily round, Web download, mock Android bridge, preview, cancel, checksum, validation, quota rollback, restart, round trip');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

// Separate Chromium processes and persistent user directories. Only the JSON
// download crosses between them. The destination uses the actual browser picker.
async function diskTransfer(errors){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'chronograph-transfer-'));
 const active=new Set();
 const copy=path.join(root,'backup.json');
 const url='http://localhost/';
 const journal='chronograph-import-pending-v1';
 const rounds='chronograph-rounds-v1';
 const week='chronograph-weekly-v1-'+Date.UTC(2026,11,20)/86400000;
 async function boot(id){
  const c=await chromium.launchPersistentContext(path.join(root,id),{
   executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
   serviceWorkers:'block',acceptDownloads:true,isMobile:true,hasTouch:true,colorScheme:'light',
   viewport:id==='source'?{width:360,height:740}:{width:412,height:915}
  });
  active.add(c);
  const a=c.pages()[0];
  a.setDefaultTimeout(7000);
  a.on('pageerror',err=>errors.push(err.message));
  await a.route('**/*',r=>{
   const u=new URL(r.request().url());
   return u.origin==='http://localhost'?r.fulfill({path:path.join(__dirname,'../web',u.pathname==='/'?'index.html':u.pathname)}):r.abort();
  });
  await a.clock.setFixedTime(new Date('2026-12-21T08:00:00Z'));
  await a.goto(url);
  return a;
 }
 async function powerOff(a){
  const c=a.context();
  await c.close();
  active.delete(c);
 }
 async function panel(a){
  await a.locator('.profile-link').click();
  await a.locator('#profile-transfer summary').click();
 }
 async function choose(a,file=copy){
  const picker=a.waitForEvent('filechooser');
  await a.click('[data-import]');
  await (await picker).setFiles(file);
 }
 async function save(a){
  const download=a.waitForEvent('download');
  await a.click('[data-export]');
  await (await download).saveAs(copy);
  return JSON.parse(fs.readFileSync(copy,'utf8'));
 }
 const state=a=>a.evaluate(()=>({
  xp:totalXP(progress),level:playerLevel(progress),streak:streak(progress),badges:earned(),
  daily:dailyResult(dayNumber()),favorites:studyItems(study.favorites).length,
  mistakes:studyItems(study.mistakes).length,theme:document.documentElement.dataset.theme,referenceMode
 }));
 const storage=a=>a.evaluate(()=>({...localStorage}));
 try{
  let a=await boot('source');
  await a.goto(url+'#settings');
  await a.click('[data-action=theme]');
  await a.click('[data-reference-mode=reading-room]');
  await a.goto(url+'#home');
  await a.click('.issue-action');
  for(let n=0;n<10;n++){
   // Force one mistake and one favorite, independent of shuffled choices.
   const choice=await a.evaluate(n=>{
    const q=session.questions[session.index];
    return q.choices.indexOf(q.options[n===0?1:0]);
   },n);
   await a.click('[data-answer="'+choice+'"]');
   if(!n)await a.click('[data-save]');
   await a.click('[data-action=next]');
  }
  await a.goto(url+'#weekly');
  await a.click('[data-choice="1"]');
  await a.click('[data-week-next]');
  await a.click('[data-choice="0"]');
  await panel(a);
  const expected=JSON.parse(JSON.stringify(await state(a)));
  assert.equal(expected.favorites,1);
  assert.equal(expected.mistakes,1);
  assert.equal(expected.daily.score,9);
  const original=await save(a);
  // Optional integration with the Android document codec for environments with a JDK.
  if(process.env.JAVA_HOME){
   const {execFileSync}=require('node:child_process');
   const jdk=name=>path.join(process.env.JAVA_HOME,'bin',name);
   const host=path.join(__dirname,'../scripts/profile-host');
   execFileSync(jdk('javac'),['-encoding','UTF-8','--release','8','-d',root,
    path.join(__dirname,'../android/src/ru/chronograph/quiz/ProfileDocument.java'),
    path.join(__dirname,'../android/src/ru/chronograph/quiz/ProfileTransfer.java'),
    ...fs.readdirSync(host).filter(f=>f.endsWith('.java')).map(f=>path.join(host,f))]);
   const encoded=execFileSync(jdk('java'),['-ea','-cp',root,'ru.chronograph.quiz.BridgeCheck'],
    {input:fs.readFileSync(copy),maxBuffer:4*1024*1024});
   assert.deepEqual(encoded,fs.readFileSync(copy));
   fs.writeFileSync(copy,encoded);
   console.log('Java profile bridge OK: simulated picker, activity recreation, cancellation, I/O failure and process restart');
  }
  assert.deepEqual(original.data[week].answers,[1,0]);
  await powerOff(a);

  let b=await boot('target');
  await b.goto(url+'#weekly');
  await b.click('[data-choice="0"]');
  await b.evaluate(()=>localStorage.setItem('device-only','keep'));
  await panel(b);
  const before=await storage(b);
  await choose(b,[]);
  await choose(b,{name:'broken.json',mimeType:'application/json',buffer:Buffer.from([0xd0])});
  await b.waitForFunction(()=>document.querySelector('#transfer-status').textContent.includes('прочитать'));
  await choose(b,{name:'large.json',mimeType:'application/json',buffer:Buffer.alloc(4*1024*1024+1)});
  await b.waitForFunction(()=>document.querySelector('#transfer-status').textContent.includes('4 МБ'));
  assert.deepEqual(await storage(b),before);
  await choose(b);
  await b.waitForSelector('.transfer[open]');
  await b.goBack();
  await b.waitForSelector('.transfer',{state:'hidden'});
  assert.deepEqual(await storage(b),before);
  await panel(b);
  await choose(b);
  await b.waitForSelector('.transfer[open]');
  await powerOff(b); // Closing during preview must never imply consent.
  b=await boot('target');
  assert.deepEqual(await storage(b),before);
  await panel(b);
  await choose(b);
  await b.waitForSelector('.transfer[open]');
  await Promise.all([b.waitForEvent('load'),b.click('.transfer .primary')]);
  await b.waitForSelector('#profile-transfer');
  fs.unlinkSync(copy); // Losing the backup after success must not affect either device.
  await powerOff(b);

  b=await boot('target');
  assert.deepEqual(await state(b),expected);
  assert.equal((await storage(b))['device-only'],'keep');
  await b.goto(url+'#weekly');
  await b.waitForSelector('.week-note');
  assert.match(await b.locator('.week-line').innerText(),/2 из 10/);
  await panel(b);
  assert.deepEqual(await save(b),original);
  await b.goto(url+'#favorites');
  await b.click('[data-save]');
  assert.equal((await state(b)).favorites,0);
  await powerOff(b);
  a=await boot('source');
  assert.deepEqual(await state(a),expected);
  await powerOff(a);
  b=await boot('target');
  assert.equal((await state(b)).favorites,0);
  const prior=await storage(b);
  await b.evaluate(({journal,rounds})=>{
   const previous=Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('chronograph-')));
   localStorage.setItem(journal,JSON.stringify(previous));
   localStorage.removeItem(rounds);
   localStorage.removeItem('chronograph-study-v1');
   localStorage.setItem('chronograph-theme','light');
  },{journal,rounds});
  await powerOff(b);
  b=await boot('target');
  assert.deepEqual(await storage(b),prior);
  // Simulate clearing the app's local data and restoring from the second copy.
  await b.evaluate(()=>localStorage.clear());
  await powerOff(b);
  b=await boot('target');
  assert.equal((await state(b)).xp,0);
  await panel(b);
  await choose(b);
  await b.waitForSelector('.transfer[open]');
  await Promise.all([b.waitForEvent('load'),b.click('.transfer .primary')]);
  await b.waitForSelector('#profile-transfer');
  assert.deepEqual(await state(b),expected);
  console.log('Disk transfer OK: independent mobile Chromium profiles, file picker, cancellation, cold starts, deletion, recovery, partial weekly quiz');
 }finally{
  await Promise.all([...active].map(c=>c.close()));
  fs.rmSync(root,{recursive:true,force:true});
 }
}
