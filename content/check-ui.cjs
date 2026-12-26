'use strict';
// The test creates a disposable issuer. No release credentials are required.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {privateKey:key,publicKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const assets=path.resolve(process.argv[2]||path.join(__dirname,'../web'));
const ui=fs.readFileSync(path.join(assets,'ui-config.js'),'utf8').replace(/const publicKey='[^']+'/,()=>
  "const publicKey='"+publicKey.export({type:'spki',format:'der'}).toString('base64')+"'");
function sign(c){
 const payload=JSON.stringify(c);
 return JSON.stringify({payload,signature:crypto.sign('sha256',Buffer.from(payload),{key,dsaEncoding:'ieee-p1363'}).toString('base64')});
}
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
try{
 const p=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url='https://raw.githubusercontent.com/Lexxx20/Chronograph/quiz-content/v1/ui-v2.json';
 const config={schema:2,holidays:{women:'winter'},revision:2,intro:'Зимний выпуск',fact:'Факт дня',layout:{profile:'history',home:'week',score:'continuous',heading:'sans',density:'compact',corners:'soft'},light:{'result-bg':'#502151','result-ink':'#ffffff','result-fill':'#ffffff','result-track':'#916092'},dark:{'result-bg':'#ffeabe','result-ink':'#222222'}};
 let body=sign(config),calls=0;
 await p.route("**/*",route=>{
   const u=new URL(route.request().url());
   if(u.href===url)calls++;
   if(u.href===url && body)return route.fulfill({body,headers:{"Access-Control-Allow-Origin":"*"}});
   if(u.hostname!=="localhost")return route.abort();
   if(u.pathname==="/ui-config.js")return route.fulfill({body:ui,contentType:"application/javascript"});
   return route.fulfill({path:path.resolve(assets,u.pathname.slice(1)||"index.html")});
 });
 await p.clock.setFixedTime(new Date('2026-12-27T09:00:00Z'));await p.goto('http://localhost/');
 const sync=async()=>{await p.evaluate(u=>chronographUI.sync(u),url)};
 const reload=async()=>{await p.reload();await p.evaluate(()=>chronographUI.ready)};
 const title=()=>p.locator('#intro-title').textContent();
 await p.evaluate(()=>localStorage.setItem('test-progress','keep'));
 const modes=p.locator('.mode-tabs');
 const position=await modes.boundingBox();
 for(const mode of ['setup','experiment','home']){
   await modes.locator(`[href="#${mode}"]`).click();
   await modes.locator(`[href="#${mode}"][aria-current="page"]`).waitFor();
   assert.deepEqual(await modes.boundingBox(),position);
 }
 await p.evaluate(()=>{session={};});
 await sync();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.score||''),'');
 await p.evaluate(()=>{session=null;});
 assert.equal(await title(),'История каждый день');
 await p.evaluate(()=>render());assert.equal(await title(),config.intro);
 assert.equal(await p.evaluate(()=>chronographUI.holiday('women')),'winter');
 assert.equal(await p.evaluate(()=>chronographUI.holiday('year-end')),'');
 assert.equal(await p.locator('[data-period]').first().getAttribute('data-period'),'week');
 body=null;await reload();assert.equal(await title(),config.intro);
 await sync();await sync();assert.equal(calls,1);
 await p.clock.setFixedTime(new Date('2026-12-27T10:00:00Z'));
 await sync();assert.equal(calls,1);
 await p.clock.setFixedTime(new Date('2026-12-27T14:59:59Z'));
 await reload();await sync();assert.equal(calls,1);
 await p.clock.setFixedTime(new Date('2026-12-27T15:00:00Z'));
 await sync();assert.equal(calls,2);
 const expire=()=>p.evaluate(()=>localStorage.removeItem('chronograph-ui-v1-checked'));
 await p.evaluate(()=>{location.hash='progress'});await p.waitForSelector('.journal-progress');
 assert.equal(await p.locator('.journal-progress section>h2').nth(1).textContent(),'Последние раунды');
 await p.evaluate(()=>{location.hash='home'});await p.waitForSelector('#intro-title');
 await p.evaluate(()=>{dailySummary({dailyDay:dayNumber()-10,score:8,hints:2,gain:60,review:[]});chronographUI.finish(app)});
 assert.equal(await p.locator('#fact-title').textContent(),config.fact);
 for(const theme of ['light','dark']){
   await p.evaluate(t=>{savedTheme=t;applyTheme()},theme);
   assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--result-bg').trim()),config[theme]['result-bg']);
 }
 const reject=[sign({...config,revision:3}).replace('Зимний','Летний'),sign({...config,revision:3,js:'bad'}),sign({...config,revision:3,light:{'result-bg':'#ffffff','result-ink':'#ffffee'}}),sign({schema:3,revision:3}),sign({schema:2,revision:3,holidays:{women:'url()'}}),
 sign({schema:2,revision:3,holidays:{'bad"':'star'}}),sign({schema:1,revision:1}),'x'.repeat(17000),'{}',null];
 for(body of reject){await expire();await reload();await sync();await p.evaluate(()=>render());assert.equal(await title(),config.intro)}
 body=sign({schema:1,revision:3,from:'2026-12-28',until:'2026-12-29',intro:'Праздник'});
 await expire();await reload();await sync();await p.evaluate(()=>render());assert.equal(await title(),'История каждый день');
 await p.clock.setFixedTime(new Date('2026-12-27T21:00:00Z'));await p.evaluate(()=>render());assert.equal(await title(),'Праздник');
 await p.evaluate(()=>localStorage.setItem('chronograph-ui-v1-starting','3'));await reload();assert.equal(await title(),config.intro);
 body=sign({schema:1,revision:4});await sync();await reload();assert.equal(await title(),'История каждый день');
 assert.equal(await p.evaluate(()=>localStorage.getItem('test-progress')),'keep');
 // The chosen tile alone reflects correctness, for both answer labels.
 const mythWeek=Date.UTC(2026,11,20)/86400000;
 await p.evaluate(week=>location.hash='weekly-'+week,mythWeek);
 const verdicts=new Set(),answers=[];
 const questions=await p.evaluate(()=>weeklyIssues[0].items);
 const occurrences=[0,0];
 for(const q of questions){
   const correct=q.correct, pick=occurrences[correct]++%2, good=pick===correct;
   const tile=p.locator('.myth-choice').nth(pick);
   await p.locator('.myth-choice:enabled').first().waitFor();
   assert.equal(await p.locator('.myth-answer,.week-note').count(),0);
   assert.deepEqual(await p.locator('.myth-choice b').allTextContents(),['А','Б']);
   await tile.click();
   assert.equal(await p.locator('.myth-answer').getAttribute('data-choice'),String(pick));
   assert.equal(await p.locator('.myth-choice.right,.myth-choice.wrong').count(),1);
   assert.equal(await tile.evaluate(el=>el.classList.contains('right')),good);
   assert.equal(await tile.evaluate(el=>el.classList.contains('wrong')),!good);
   assert.deepEqual(await p.locator('.myth-choice b').allTextContents(),['А','Б']);
   assert.equal(await tile.getAttribute('aria-label'),(pick?'Миф':'Правда')+'. Ваш ответ '+(good?'верный':'неверный'));
   assert.equal(await p.locator('.week-note p').first().textContent(),q.fact);
   assert.equal(await p.locator('.week-note h2').textContent(),(good?'Верно! ':'Неверно. ')+(correct?'Это миф':'Это правда'));
   assert.equal(await p.locator('.myth-choice:enabled').count(),0);
   verdicts.add(correct+'-'+pick);
   answers.push(good);
   await p.locator('[data-week-next]').click();
 }
 assert.equal(verdicts.size,4);
 const results=p.locator('.weekly .myth-result');
 assert.equal(await results.count(),questions.length);
 for(const [i,q] of questions.entries()){
   const card=results.nth(i),summary=card.locator('summary');
   assert.equal(await summary.textContent(),(i+1)+'. '+q.claim);
   assert.equal(await card.evaluate(el=>el.classList.contains('right')),answers[i]);
   assert.equal(await card.evaluate(el=>el.classList.contains('wrong')),!answers[i]);
   const verdict=(answers[i]?'Верно! ':'Неверно. ')+(q.correct?'Это миф':'Это правда');
   assert.equal(await summary.evaluate(el=>document.getElementById(el.getAttribute('aria-describedby')).textContent),verdict);
 }
 assert.deepEqual(errors,[]);console.log('Pass: modes, myth choices, offline, layouts, themes, invalid payloads, Moscow dates, fallback, rollback');
}finally{await browser.close()}})()
