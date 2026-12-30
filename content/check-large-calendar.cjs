'use strict';
// Local fixtures only. Sign with a fresh throwaway key and inject its public key into the test page.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fixture=require('./feed-test-key.cjs');
const {build}=require('./build-feed.cjs');
const {chromium}=require('playwright');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'calendar-large-'));
const read=name=>fs.readFileSync(path.join(dir,name));
const manifest=()=>JSON.parse(read('calendar.json'));
const host='https://appassets.androidplatform.net/';
async function test(){
 global.window={};
 require('../web/epoch-bank.js');
 require('../web/thematic-editions.js');
 const rows=window.epochRows;
 const a=window.thematicArchive.slice(0,2);
 const editions=window.thematicEditions.slice(0,2);
 const pack={format:1,rows,archive:a,editions};
 delete global.window;
 let v=50139926793;
 const make=(base=[])=>{build(pack,dir,v++,base,undefined,'calendar.json');return manifest()};
 const old=make();
 delete old.split.size;
 // Synthetic, deterministic extra text independent of the current production bank size.
 const phrase='Архив материалов. ';
 editions[0]={...editions[0],fact:phrase.repeat(Math.ceil(26*1024*1024/Buffer.byteLength(phrase)))};
 const big=make();
 assert(big.split.size>26*1024*1024);
 editions[1]={...editions[1],title:'Следующий выпуск'};
 const next=make([path.join(dir,big.split.sha256+'.json')]);
 assert.equal(next.split.patches.length,1);
 // Cross both old thresholds with test-only data. Keep individual WebPs valid
 // by adding an ignorable RIFF chunk, distinct for every edition.
 const many=extendedCalendar();
 function extendedCalendar(){
   const days=Array.from({length:140},(_,i)=>{
     const day=a[i%2];
     const bytes=Buffer.alloc(500000),original=Buffer.from(day.visual.data,'base64');
     original.copy(bytes);
     bytes.writeUInt32LE(bytes.length-8,4);
     bytes.write('JUNK',original.length);
     bytes.writeUInt32LE(bytes.length-original.length-8,original.length+4);
     bytes.writeUInt32LE(i,original.length+8);
     return {...day,id:'fixture-'+i,visual:{...day.visual,data:bytes.toString('base64')}};
   });
   const samples=require('./build-weekly.cjs');
   const weekly=Array.from({length:522},(_,i)=>{
     const issue=structuredClone(samples[i%2]);
     issue.date=new Date(Date.UTC(2026,11,20+i*7)).toISOString().slice(0,10);
     for(const item of issue.items){
       if(item.options)for(const o of item.options)o.title+=' '+i;
       else item.claim+=' '+i;
     }
     return issue;
   });
   const validate=require('../web/content-feed.js');
   assert.throws(()=>validate.weekly([]));
   assert.throws(()=>validate.weekly([...weekly.slice(0,-1),weekly[519]]));
   const data={format:1,rows,archive:[],editions:days,weekly};
   const invalid={...days[0],visual:{...days[0].visual,data:days[0].visual.data+'A'.repeat(34000)}};
   assert.throws(()=>validate({...data,editions:[invalid]}));
   return build(data,dir,v++,[],undefined,'calendar.json');
 }
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  let descriptor,corrupt=false,requests=[];
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url());
    assert.equal(url.origin+'/',host);
    const file=url.pathname.slice(1);
    if(!file)return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Local test</title>'});
    requests.push(file);
    const body=file==='calendar.json'?descriptor:read(file);
    if(corrupt && file!== 'calendar.json')body[5]^=1;
    return r.fulfill({contentType:'application/json',body});
  });
  const start=async(rolling=true)=>{
    await page.goto(host);
    await page.addScriptTag({content:fixture.client(fs.readFileSync(path.join(__dirname,'../web/content-feed.js'),'utf8'))});
    await page.addScriptTag({path:path.join(__dirname,'../web/weekly.js')});
    await page.evaluate(async rolling=>{
      Object.assign(window,{epochRows:[],thematicArchive:[],thematicEditions:[],seen:[],messages:[]});
      if(rolling)window.monthArt={};
      window.testFeed=window.createQuizFeed(location.href,p=>()=>{
        seen.push([p.editions[0].fact.length,p.editions[1].title]);
        if(p.weekly)weeklyQuiz.install(p.weekly);
      },s=>messages.push(s),'calendar.json');
      await testFeed.restore;
    },rolling);
  };
  const run=async(m,ok,signed=true)=>{
    requests=[];
    descriptor=signed?fixture.signed(m):Buffer.from(JSON.stringify(m));
    const [msg,delta]=await page.evaluate(async()=>{const n=seen.length;await testFeed(true);return [messages.at(-1),seen.length-n]});
    assert.equal(delta,+ok,msg+' '+requests);
    assert.equal(msg,ok?'Вопросы обновлены.':'Обновить вопросы не удалось. Сохранены прежние вопросы.');
  };
  await start();
  await run(old,true);
  await run(big,false,false);
  assert.deepEqual(requests,['calendar.json']);
  for(const size of [big.split.size-1,big.split.size+1,0,-1]){
   await run({split:{...big.split,size}},false);
  }
  corrupt=true;
  await run(big,false);
  corrupt=false;
  await run(big,true);
  assert(requests.includes(big.split.sha256+'.json'));
  await run(next,true);
  assert.deepEqual(requests,['calendar.json',next.split.patches[0].sha256+'.json']);
  requests=[];
  await start();
  assert.deepEqual(await page.evaluate(()=>seen),[[editions[0].fact.length,editions[1].title]]);
  assert.equal(requests.length,0);
  console.log('OK. Old descriptor, large download, signed byte count, unsigned/tampered rejection, patch and offline restore.',next.split.size,'bytes, patch',next.split.patches[0].size);
  await run(many,true);
  assert.equal(await page.evaluate(()=>weeklyIssues.length),522);
  const played=await page.evaluate(()=>{
    window.app=document.body;
    window.dayNumber=()=>weeklyQuiz.lastScheduled();
    window.shortDailyDate=String;
    window.referenceMode='';
    return weeklyIssues.slice(519).map(issue=>{
      const week=Date.parse(issue.date)/86400000;
      weeklyQuiz.show(week);
      const first=issue.items[0];
      return weeklyQuiz.available(week) && !weeklyQuiz.available(week,week-1) &&
        app.textContent.includes(first.claim??first.options[0].title);
    });
  });
  assert.deepEqual(played,[true,true,true]);
  assert.deepEqual(requests,['calendar.json',many.split.sha256+'.json']);
  // With the full web reader, exercise hydrate and offline restore too.
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const req=indexedDB.deleteDatabase('chronograph-content');
    req.onsuccess=resolve;req.onerror=reject;
  }));
  await start(false);
  await run(many,true);
  const images=requests.filter(n=>n.endsWith('.webp'));
  assert.equal(new Set(images).size,140);
  assert.equal(images.reduce((sum,n)=>sum+fs.statSync(path.join(dir,n)).size,0),70000000);
  requests=[];
  await start(false);
  assert.equal(await page.evaluate(()=>weeklyIssues.length),522);
  assert.deepEqual(requests,[]);
  console.log('OK. 522 weeks and 70,000,000 image bytes. Lazy and full readers, offline recovery.');
 }finally{await browser.close()}
}
test().finally(()=>fs.rmSync(dir,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1});
