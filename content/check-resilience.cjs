'use strict';
// Local fixtures only. Chromium is isolated and the feedback transport is mocked.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

async function checkFeedbackForm(p){
  await p.locator('[data-nav="settings"]').first().evaluate(link=>link.click());
  await p.locator('#feedback-launch').click();
  await p.locator('#feedback-subject').fill('Сбой');
  await p.locator('#feedback-details').fill('Пропала сеть');
  const results=await p.evaluate(async()=>{
    const send=feedbackForm.querySelector('button[type="submit"]');
    const original=window.fetch;
    const runs=[];
    try{
      for(const fixture of [null,429,502,{}, {number:17}]){
        let attempts=0, release;
        window.fetch=(_url,options)=>{
          attempts++;
          if(options.credentials!=='omit'||options.referrerPolicy!=='no-referrer'||options.redirect!=='error')
            throw Error('Unexpected privacy settings');
          return new Promise((resolve,reject)=>{
            release=()=>fixture===null?reject(Error('offline')):resolve(
              new Response(JSON.stringify(fixture),{status:typeof fixture==='number'?fixture:201}));
          });
        };
        feedbackForm.requestSubmit();
        if(!send.disabled||!release)throw Error('Missing send lock');
        feedbackForm.requestSubmit();
        release();
        await new Promise(resolve=>setTimeout(resolve,0));
        runs.push({attempts,disabled:send.disabled,status:feedbackStatus.textContent,
          title:feedbackForm.elements.subject.value,details:feedbackForm.elements.details.value});
      }
    }finally{window.fetch=original}
    return runs;
  });
  assert.equal(results.length,5);
  results.forEach(({attempts,disabled,status,title,details},i)=>{
    assert.equal(attempts,1);
    assert.equal(disabled,false);
    assert.equal(title,i===4?'':'Сбой');
    assert.equal(details,i===4?'':'Пропала сеть');
    assert.match(status,i===4?/№17/:i===1?/Слишком много/:/Не удалось/);
  });
  await p.locator('#feedback-close').click();
  console.log('Feedback form offline, quota, upstream error, missing receipt and retry: 5 OK');
}
async function browserChecks(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try {
    const key='chronograph-rounds-v1';
    const old={score:7,hints:0,day:20010,date:'15.10.2024',dailyTitle:'Прошлый раунд'};
    for(const [raw,expected,blocked] of [
      ['{}',0,false],['[null]',0,false],['[',0,false],
      [JSON.stringify([null,old,{score:12}]),1,false],
      [JSON.stringify([old]),1,false],['{}',0,true]
    ]){
      const p=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:720}});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/*',r=>{
        const u=new URL(r.request().url());
        return u.origin==='http://localhost'?r.fulfill({path:path.join(__dirname,'../web',u.pathname==='/'?'index.html':u.pathname)}):r.abort();
      });
      await p.clock.setFixedTime(new Date('2026-12-16T08:00:00Z'));
      await p.goto('http://localhost/');
      await p.evaluate(([k,s])=>localStorage.setItem(k,s),[key,raw]);
      await p.reload();
      await p.waitForSelector('.issue-action',{timeout:5000});
      assert.equal(await p.evaluate(()=>progress.length),expected);
      if(raw==='[')await checkFeedbackForm(p);
      await p.locator('.profile-link').click();
      await p.waitForSelector('.history, #app h1',{timeout:5000});
      const result=await p.evaluate(([k,deny])=>{
        if(deny)Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
        const gain=creditWeek(20011,8,'Неделя');
        return {gain,backup:localStorage.getItem(k+'-recovery'),saved:localStorage.getItem(k)};
      },[key,blocked]);
      if(blocked){
        assert.equal(result.gain,0);
        assert.equal(result.saved,raw);
      }else{
        assert(result.gain>0);
        assert.equal(result.backup,raw===JSON.stringify([old])?null:raw);
        const saved=JSON.parse(result.saved);
        assert.equal(saved.length,expected+1);
        if(expected)assert.deepEqual(saved[0],old);
        await p.reload();
        assert.equal(await p.evaluate(()=>progress.length),expected+1);
      }
      assert.deepEqual(errors,[]);
      await p.close();
    }
    console.log('History recovery, legacy records, storage quota and restart: 6 OK');
  }finally{await browser.close()}
}
async function feedbackChecks(){
  const worker=(await import('../feedback-worker/worker.mjs')).default;
  const original=global.fetch;
  let calls=0;
  const env={TELEGRAM_BOT_TOKEN:'test-only',TELEGRAM_FEEDBACK_CHAT_ID:'test'};
  const valid=JSON.stringify({kind:'idea',subject:'Пример',details:'Офлайн',version:'1.2.52'});
  const send=(body,origin='https://appassets.androidplatform.net',type='application/json')=>worker.fetch(
    new Request('https://example.invalid/feedback',{method:'POST',headers:{Origin:origin,'Content-Type':type},body}),env
  ).then(r=>r.status);
  try{
    global.fetch=async()=>{calls++;throw Error('offline')};
    assert.equal(await send(valid,'https://example.invalid'),403);
    assert.equal(await send(valid,undefined,'text/plain'),415);
    assert.equal(await send('{'),400);
    assert.equal(await send(' '.repeat(4100)+valid),400);
    assert.equal(calls,0);
    assert.equal(await send(valid),503);
    env.TELEGRAM_BOT_TOKEN='00000:'+('mock'.repeat(8));
    env.TELEGRAM_FEEDBACK_CHAT_ID='0';
    assert.equal(await send(valid),502);
    global.fetch=async()=>new Response(JSON.stringify({ok:true,result:{message_id:1}}));
    assert.equal(await send(valid),201);
    console.log('Feedback validation and delivery simulation: 7 OK');
  }finally{global.fetch=original}
}
(async()=>{await feedbackChecks();await browserChecks()})().catch(e=>{console.error(e);process.exitCode=1});
