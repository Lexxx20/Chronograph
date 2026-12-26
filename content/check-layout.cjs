'use strict';
// Exercise every issue, alternating completed, replayed and fresh states.
// The clock is after the last scheduled Sunday, so all archives are reachable.
const {chromium}=require('playwright'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../web'));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const p=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true});
  const base='https://appassets.androidplatform.net';
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   return u.origin===base?r.fulfill({path:path.join(root,path.basename(u.pathname))}):r.abort();
  });
  await p.clock.setFixedTime(new Date('2028-12-31T12:00:00Z'));
  await p.goto(base+'/index.html');
  await p.waitForSelector('.issue-action');
  for(const [width,height,zoom] of [[320,640,100],[360,800,100],[375,812,100],[410,820,100],[412,915,100],[320,760,130],[360,800,130],[410,820,130],[768,980,100]]){
   await p.setViewportSize({width,height});
   const counts=await p.evaluate(zoom=>{
    document.documentElement.style.fontSize=zoom+'%';
    const results={},original=dailyResult;
    function measure(group,selectors,item){
     const key=selectors.split(' ').map(sel=>{
      const r=app.querySelector(sel).getBoundingClientRect();
      return [r.y,r.bottom].map(Math.round).join('-');
     }).join('/');
     if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow '+group+item);
     const set=results[group]??={};
     set[key]??=item;
    }
    try{
     dailyResult=d=>d%3===0?{score:10,reviewScore:10}:d%3===1?undefined:{score:9};
     weeklyTab=false;
     for(let d=firstDailyDay;d<=lastDailyDay;d++){
      featuredDay=d;home();
      const countdown=Boolean(challenge(dayNumber()+1));
      if(Boolean(app.querySelector('.issue-countdown'))!==countdown)throw Error('Incorrect next-day timer');
      measure('day','.issue-date .issue-illustration .issue-action .issue-card '+(countdown?'.issue-countdown ':'')+'.issue-links',challenge(d).title);
     }
     weeklyTab=true;
     for(let i=0;i<=weeklyIssues.length;i++){
      const week=weeklyQuiz.lastScheduled()-7*i;
      if(i%2)localStorage.setItem("chronograph-weekly-v1-"+week,JSON.stringify({week,index:10,answers:Array(10).fill(0),first:10}));
      featuredWeek=week===weeklyQuiz.weekOf(dayNumber())?undefined:week;
      home();
      measure('week','.issue-date .week-action .week-clock .issue-links',week);
     }
     for(const option of experimentOptions){
      experiment=option;showExperiment();
      measure('random','[data-action=experiment] [data-action=play-experiment]',description(option));
     }
     for(let d=firstDailyDay;d<=lastDailyDay;d++){
      calendarDay=d;calendarMonth=monthOf(d);
      app.innerHTML=calendar(lastDailyDay);
      measure('archive','.calendar-month .calendar-days .calendar-selection>button',calendarMonth);
     }
     return results;
    }finally{dailyResult=original}
   },zoom);
   console.log(width,zoom,"checked",Object.keys(counts).join(", "));
   for(const [group,positions] of Object.entries(counts))assert.equal(Object.keys(positions).length,1,JSON.stringify({width,zoom,group,positions}));
  }
 }finally{await browser.close()}
})()
