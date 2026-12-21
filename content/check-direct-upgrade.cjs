'use strict';
// Run with a directory of verified vX.Y.Z/assets folders and a staged Android assets folder.
// Exercise the old game first. Keep WebView origin and storage but replace all application files.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [archive,latest]=process.argv.slice(2);
const tags=fs.readdirSync(archive).filter(x=>/^v\d+\.\d+\.\d+$/.test(x)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
assert(tags.length);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 let failures=0;
 try{
 for(const tag of tags){
 const page=await b.newPage({serviceWorkers:'block',viewport:{width:360,height:800}});
 let dir=path.join(archive,tag,'assets');
 try{
 const origin='https://appassets.androidplatform.net',url=origin+'/index.html';
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),file=path.join(dir,path.basename(u.pathname));
  return u.origin===origin&&fs.existsSync(file)?r.fulfill({path:file}):r.abort();
 });
 page.setDefaultTimeout(3000);
 await page.clock.setFixedTime(new Date('2026-12-21T08:00:00Z'));
 await page.goto(url);
 await page.evaluate(()=>start());
 await page.waitForSelector('[data-answer]');
 await page.evaluate(()=>{
  for(let i=0;i<10;i++){
   const q=session.questions[i];
   document.querySelector('[data-answer="'+q.choices.indexOf(q.options[0])+'"]').click();
   document.querySelector('[data-action=next]').click();
  }
 });
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('chronograph-rounds-v1'))?.length===1);
 const before=await page.evaluate(()=>({history:JSON.parse(localStorage.getItem(key)),level:playerLevel(progress)}));
 dir=latest;
 await page.goto(url+'?upgrade=1#progress');
 await page.waitForSelector('#profile-transfer');
 assert.deepEqual(await page.evaluate(()=>progress),before.history);
 if(['v1.2.1','v1.2.2','v1.2.3'].includes(tag)){
  assert.equal(before.level,11);
  await page.click('#profile-transfer > summary');
  await page.click('#profile-transfer details > summary');
  await page.click('[data-early-restore]');
  assert.deepEqual(await page.evaluate(()=>progress),before.history);
  await page.check('[data-early-confirm]');
  await page.click('[data-early-restore]');
  await page.reload();
  await page.waitForSelector('#profile-transfer');
  assert.equal(await page.locator('[data-early-restore]').count(),0);
  assert.deepEqual(await page.evaluate(()=>progress.map(({xp,...r})=>r)),before.history);
 }
 assert.equal(await page.evaluate(()=>playerLevel(progress)),before.level);
 console.log(tag,'OK');
 }catch(e){failures++;console.error(tag,e.message.slice(0,160))}
 finally{await page.close()}
 }
 }finally{await b.close()}
 assert.equal(failures,0);
})().catch(err=>{console.error(err);process.exitCode=1});
