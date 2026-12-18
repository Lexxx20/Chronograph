'use strict';
// Run with staged Android assets. Network calls are intercepted locally.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const expected={
 '2027-01-01':'Новый год',
 '2027-02-23':'День защитника Отечества',
 '2027-03-08':'8 Марта',
 '2027-04-01':'День смеха',
 '2027-04-12':'День космонавтики',
 '2027-05-09':'День Победы',
 '2027-06-01':'День защиты детей',
 '2027-06-12':'День России'
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const origin='https://appassets.androidplatform.net';
  const page=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block'});
  const errors=[];
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   return u.origin===origin?r.fulfill({path:path.join(process.argv[2]||path.resolve(__dirname,'../web'),path.basename(u.pathname))}):r.abort();
  });
  // Midnight in Moscow, still the previous date in UTC.
  await page.clock.setFixedTime(new Date('2027-02-22T21:00:00Z'));
  await page.goto(origin+'/index.html');
  await page.waitForSelector('.issue-card .occasion');
  assert.equal(await page.locator('.issue-card .occasion').innerText().then(s=>s.toLowerCase()),expected['2027-02-23'].toLowerCase());
  const actual=await page.evaluate(()=>{
   const results={},doc=document.createElement('template');
   for(const issue of themedEditions){
    const date=new Date(issue.day*dayMs).toISOString().slice(0,10);
    const label=occasion(issue);
    if(!label)continue;
    doc.innerHTML=label;
    results[date]=doc.content.textContent;
   }
   const sample={...challenge(dayNumber()),id:'holiday-03-17',subtitle:'День святого Патрика',title:'Ирландские легенды'};
   doc.innerHTML=dailyCard(sample);
   return {results, count:themedEditions.length,synthetic:doc.content.querySelector('.occasion')?.textContent,
     duplicate:!!doc.content.querySelector('.issue-subtitle')};
  });
  for(const [date,label] of Object.entries(expected))assert.equal(actual.results[date],label,date);
  assert.equal(actual.synthetic,'День святого Патрика');
  assert.equal(actual.duplicate,false);
  await page.click('.issue-links a[href="#archive"]');
  await page.waitForSelector('.calendar-selection .occasion');
  assert.equal(await page.locator('.calendar-selection .occasion').textContent(),expected['2027-02-23']);
  await page.click('[data-calendar-day="'+Date.parse('2027-02-22')/86400000+'"]');
  assert.equal(await page.locator('.calendar-selection .occasion').count(),0);
  for(const [width,theme] of [[320,'light'],[390,'dark']]){
   await page.setViewportSize({width,height:815});
   await page.evaluate(t=>{savedTheme=t;applyTheme()},theme);
   for(const [day,label] of Object.entries(actual.results)){
    const state=await page.evaluate(date=>{
     const day=Date.parse(date)/dayMs;
     calendarDay=day;calendarMonth=monthOf(day);
     const daily=challenge(day);
     app.innerHTML=dailyCard(daily)+calendar(day);
     return {labels:[...app.querySelectorAll('.occasion')].map(e=>e.textContent),
       title:app.querySelector('#daily-title').textContent,archive:app.querySelector('.calendar-selection strong').textContent,
       overflow:document.documentElement.scrollWidth>innerWidth};
    },day);
    assert.deepEqual(state.labels,[label,label],day);
    assert.equal(state.title,state.archive,day);
    assert.equal(state.overflow,false,day);
    if(process.env.LABEL_SHOT && width===390 && day==='2027-03-08')
     await page.locator('.issue-card').screenshot({path:process.env.LABEL_SHOT});
   }
  }
  assert.deepEqual(errors,[]);
  console.log('Dates:',actual.count,'Labels:',Object.keys(actual.results).length,'Home, archive, Moscow midnight, ordinary day, subtitle, 320/390 px OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
