'use strict';
// Pass an extracted 1.2.22 assets directory to exercise the old UI first.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const p=await b.newPage({serviceWorkers:'block',viewport:{width:360,height:800}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
  const origin='https://appassets.androidplatform.net',url=origin+'/index.html';
  let dir=process.argv[2]||path.resolve(__dirname,'../web');
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   return u.origin===origin?r.fulfill({path:path.join(dir,path.basename(u.pathname))}):r.abort();
  });
  await p.clock.setFixedTime(new Date('2026-12-21T08:00:00Z'));
  await p.goto(url);
  if(process.argv[2]){
   for(const daily of [false,true]){
    await p.evaluate(d=>start(d?challenge():null),daily);
    await p.waitForSelector('[data-answer]');
    await p.evaluate(()=>{
     for(let i=0;i<10;i++){
      const q=session.questions[i],n=q.choices.indexOf(q.options[0]);
      document.querySelector('[data-answer="'+n+'"]').click();
      document.querySelector('[data-action=next]').click();
     }
    });
    await p.waitForURL('**/index.html#result');
    await p.goto(url+'#home');
   }
  }else await p.evaluate(()=>localStorage.setItem(key,JSON.stringify([
   {score:10,century:'16',topic:'all',region:'all',day:dayNumber()},
   {score:10,dailyDay:dayNumber(),day:dayNumber(),dailyTitle:'Старый выпуск'}
  ])));
  const old=await p.evaluate(()=>JSON.parse(localStorage.getItem(key)));
  assert.equal(old.length,2);
  for(const name of [...process.argv.slice(3),path.resolve(__dirname,'../web')]){
   dir=name;await p.goto(url+'?upgrade='+encodeURIComponent(name)+'#progress');
   await p.waitForSelector('#profile-transfer');
   assert.deepEqual(await p.evaluate(()=>progress),old);
   assert.equal(await p.evaluate(()=>playerLevel(progress)),2);
   console.log(name,await p.locator('.history').first().innerText());
  }
  assert.match(await p.locator('#round-history li').first().innerText(),/Квиз дня/);
  assert.equal(await p.evaluate(()=>dailyResult(dayNumber())),undefined);
  await p.goto(url+'#weekly');await p.waitForSelector('[data-choice]');
  await p.evaluate(()=>{
   for(let i=0;i<9;i++){
    document.querySelector('[data-choice]').click(); document.querySelector('[data-week-next]').click();
   }
   const write=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('Full','QuotaExceededError');write.call(this,k,v)};
   document.querySelector('[data-choice]').click();
  });
  assert.equal(await p.evaluate(()=>progress.length),2);
  await p.reload();
  await p.click('[data-choice]:enabled');
  assert.equal(await p.evaluate(()=>progress.length),3);
  assert.equal(await p.evaluate(()=>badgeStats(progress).weeks),1);
  await p.reload();
  assert.equal(await p.evaluate(()=>progress.length),3);
  // Add a full collection shelf, then import into a cleared profile.
  await p.evaluate(()=>{
   for(let i=0;i<12;i++)
    historyCollections.select({dataset:{collection:i}},preset=>{
     creditRound({...preset,score:7,hints:0,day:dayNumber()-i-1});
    });
   saveRounds();
   window.ChronographProfile={exportProfile:raw=>{window.backup=raw}};
   go('progress');
  });
  await p.waitForSelector('#profile-transfer');
  const stats=()=>p.evaluate(()=>[playerLevel(progress),totalXP(progress),earned(),streak(progress),
    document.querySelector('.collections > summary span').textContent,progress]);
  const before=await stats();
  assert.equal(before[4],'36 из 36');
  assert.equal(before[3].current,13);
  await p.click('#profile-transfer summary');await p.click('[data-export]');
  await p.waitForFunction(()=>window.backup);
  const raw=await p.evaluate(()=>{localStorage.clear();return window.backup});
  await p.reload();await p.waitForSelector('#profile-transfer');
  assert.equal((await stats())[0],0);
  await p.evaluate(raw=>window.profileTransferResult('imported',raw),raw);
  await Promise.all([p.waitForEvent('load'),p.click('.transfer .primary')]);
  await p.waitForSelector('#profile-transfer');
  assert.deepEqual(await stats(),before);
  console.log('Round trip OK',before.slice(0,5));
  assert.deepEqual(errors,[]);
  console.log('Legacy history, daily identity, weekly write failure, retry and reload OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
