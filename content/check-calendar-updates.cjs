'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {splitPack}=require('./build-feed.cjs');
const {hash}=require('./feed-patch.cjs');
global.window={};
require('../web/epoch-bank.js');
require('../web/thematic-editions.js');
const files=new Map();
const pack=splitPack({format:1,rows:window.epochRows,archive:window.thematicArchive,
  editions:window.thematicEditions,weekly:require('./build-weekly.cjs')},(name,data)=>files.set(name,data));
const index=n=>(Date.UTC(2027,4,n)-Date.UTC(2026,11,12))/86400000;
const day=n=>pack.editions[index(n)];
const a=day(9),b=day(11);
pack.editions[index(9)]={...b,date:a.date};
pack.editions[index(11)]={...a,date:b.date};
day(10).title+=' (новая редакция)';
const replacement=structuredClone(a);
replacement.id='replacement';
replacement.title='Новая тема';
replacement.date=day(13).date;
for(const q of [...replacement.questions,...replacement.reserve]) q[0]+='-new';
pack.editions[index(13)]=replacement;
async function test(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try {
    const page=await browser.newPage({serviceWorkers:'block',timezoneId:'America/New_York',viewport:{width:360,height:780}});
    page.setDefaultTimeout(8000);
    page.setDefaultNavigationTimeout(120000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    let version=50139926792,offline=false;
    await page.route('**/*',route=>{
      const u=new URL(route.request().url()),name=path.basename(u.pathname);
      if(u.hostname==='localhost' && name==='content-feed.js')
        return route.fulfill({contentType:'text/javascript',body:require('./feed-test-key.cjs').client(require('fs').readFileSync(path.join(__dirname,'../web/content-feed.js'),'utf8'))});
      if(u.hostname==='localhost')return route.fulfill({path:path.join(__dirname,'../web',u.pathname==='/'?'index.html':u.pathname)});
      if(!offline && u.hostname==='raw.githubusercontent.com' && files.has(name))
        return route.fulfill({body:files.get(name),headers:{'access-control-allow-origin':'*'}});
      return route.abort();
    });
    async function send(change,accept=!change){
      const data=structuredClone(pack);
      if(change) change(data);
      const bytes=Buffer.from(JSON.stringify(data)),sha256=hash(bytes);
      files.set(sha256+'.json',bytes);
      files.set('calendar.json',require('./feed-test-key.cjs').signed({split:{format:1,version:++version,sha256,patches:[]}}));
      const status=await page.evaluate(async()=>{await checkFeed(true);return feedStatus});
      assert.equal(status,!accept?'Обновить вопросы не удалось. Сохранены прежние вопросы.':'Вопросы обновлены.',String(change));
      files.delete(sha256+'.json');
    }
    const clock=s=>page.clock.setFixedTime(new Date('2027-05-'+s+'Z'));
    const history=()=>page.evaluate(()=>JSON.stringify(dailyResult(Date.UTC(2027,4,8)/86400000)));
    await clock('08T20:59:00');
    await page.goto('http://localhost/');
    const range=page.locator('#calendar-range');
    const endDate=extra=>new Date(Date.UTC(2026,11,11+pack.editions.length+extra))
      .toISOString().slice(0,10).split('-').reverse().join('.');
    await page.evaluate(()=>go('settings'));
    assert.equal(await range.textContent(),'Встроенные выпуски по '+endDate(0));
    await page.evaluate(()=>go('home'));
    await page.click('[data-play-day]');
    await send();
    assert.equal(await page.evaluate(()=>challenge(dayNumber()+1).id),a.id);
    for(let i=0;i<10;i++){
      await page.locator('[data-answer]').first().click();
      await page.click('[data-action=next]');
    }
    await page.waitForSelector('.daily-summary');
    const before=await history();
    assert(before);
    offline=true;
    await clock('08T21:00:00');
    await page.reload();
    await page.waitForFunction(id=>challenge().id===id,b.id);
    assert.deepEqual(await page.evaluate(()=>[1,2,4].map(n=>challenge(dayNumber()+n).title)),[10,11,13].map(n=>day(n).title));
    assert.equal(await history(),before);
    offline=false;
    await send(p=>p.editions[index(9)].title+='!',true);
    assert.equal(await page.evaluate(()=>challenge().title),b.title);
    await send(p=>{
      p.editions[index(7)].title+=' (правка)';
      p.editions[index(8)].title+=' (перенос)';
      p.editions[index(11)].title+=' (май)';
    },true);
    assert.equal(await history(),before);
    offline=true;
    await page.reload();
    await page.waitForFunction(()=>challenge(dayNumber()+2).title.endsWith('(май)'));
    assert.equal(await history(),before);
    assert(await page.evaluate(()=>challenge(dayNumber()-2).title.endsWith('(правка)')));
    offline=false;
    await send(p=>p.editions[index(9)].questions[0][0]+='-removed',true);
    await send(p=>p.archive[0].title+='!');
    await send(p=>p.editions[index(11)].date='2027-05-10');
    await send(p=>p.editions.pop());
    await send(p=>p.rows.pop());
    day(11).title+=' (перенос)';
    await send();
    await clock('07T20:00:00');
    await send(p=>p.editions[index(8)].title+='!');
    offline=true;
    await clock('13T08:00:00');
    await page.reload();
    await page.waitForFunction(()=>challenge().id==='replacement');
    assert.equal(await page.evaluate(()=>challenge(dayNumber()-2).title),day(11).title);
    assert.equal(await history(),before);
    // Simulate an existing 1.2.55 result after the Spain / Inca calendar swap.
    const legacy=await page.evaluate(()=>{
      const dec=Date.UTC(2026,11,18)/dayMs,apr=Date.UTC(2027,3,24)/dayMs;
      const spain=challenge(apr);
      if (challenge(dec).id!=='inca-empire' || spain.id!=='spain-golden-age') throw Error('Unexpected slots');
      const record={dailyEdition:true,dailyDay:dec,editionId:spain.id,dailyTitle:spain.title,score:10,
        review:spain.fixed.map(q=>({identity:q.identity,correct:q.options[0],selected:q.options[0]}))};
      localStorage.setItem(key,JSON.stringify([...progress,record]));
      return record;
    });
    const checkLegacy=async()=>{
      const actual=await page.evaluate(()=>{
        const dec=Date.UTC(2026,11,18)/dayMs,apr=Date.UTC(2027,3,24)/dayMs;
        return [dailyResult(dec),challenge(apr).id,challenge(dec).visual.question,
          challenge(apr).fixed.some(q=>q.identity===challenge(apr).visual.question)];
      });
      assert.deepEqual(actual,[legacy,'inca-empire',null,true]);
    };
    await page.reload();
    await checkLegacy();
    offline=false;
    await send();
    await checkLegacy();
    offline=true;
    await page.reload();
    await page.waitForFunction(()=>challenge().id==='replacement');
    await checkLegacy();
    await page.evaluate(()=>go('settings'));
    assert.equal(await range.textContent(),'Выпуски загружены по '+endDate(0));
    offline=false;
    await send(p=>p.editions.pop());
    assert.equal(await range.textContent(),'Выпуски загружены по '+endDate(0));
    await send(p=>{
      const next=structuredClone(p.editions.at(-2));
      next.id='next-day';
      next.date=endDate(1).split('.').reverse().join('-');
      p.editions.push(next);
    },true);
    const extended='Выпуски загружены по '+endDate(1);
    assert.equal(await range.textContent(),extended);
    offline=true;
    await page.reload();
    await page.waitForFunction(text=>document.getElementById('calendar-range')?.textContent===text,extended);
    assert.deepEqual(errors,[]);
    console.log('Calendar OK: deferred switch, moves, replacement, rename, Moscow midnight, offline, history, invalid feeds');
  } finally {await browser.close()}
}
test().catch(error=>{console.error(error.stack.slice(-1000));process.exitCode=1});
