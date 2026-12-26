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
  const start=async()=>{
    await page.goto(host);
    await page.addScriptTag({content:fixture.client(fs.readFileSync(path.join(__dirname,'../web/content-feed.js'),'utf8'))});
    await page.evaluate(async()=>{
      Object.assign(window,{epochRows:[],thematicArchive:[],thematicEditions:[],monthArt:{},seen:[],messages:[]});
      window.testFeed=window.createQuizFeed(location.href,p=>()=>seen.push([p.editions[0].fact.length,p.editions[1].title]),s=>messages.push(s),'calendar.json');
      await testFeed.restore;
    });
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
 }finally{await browser.close()}
}
test().finally(()=>fs.rmSync(dir,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1});
