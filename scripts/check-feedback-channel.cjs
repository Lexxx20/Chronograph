'use strict';
// Exercise the installed form and message port. Never open a real mailbox.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const origin='https://appassets.androidplatform.net',errors=[],posts=[];
    const p=await browser.newPage({viewport:{width:360,height:720},serviceWorkers:'block'});
    p.setDefaultTimeout(7500);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(r.request().method()!=='GET'||u.href.includes('workers.dev'))posts.push(u.hostname);
      if(u.origin===origin)return r.fulfill({path:path.join(process.argv[2],path.basename(u.pathname))});
      return r.abort();
    });
    await p.clock.setFixedTime(new Date('2026-12-18T08:00:00Z'));
    const open=async()=>{
      await p.goto(origin+'/index.html');
      await p.waitForSelector('.issue-action');
      await p.evaluate(()=>{
        const pair=new MessageChannel();
        window.mailPort=pair.port1;window.drafts=[];
        mailPort.onmessage=({data})=>{
          const message=JSON.parse(data);
          if(message.action==='feedback')drafts.push(message);
        };
        window.dispatchEvent(new MessageEvent('message',{data:'chronograph-v1',ports:[pair.port2]}));
      });
    };
    const submit=async()=>{
      const index=await p.evaluate(()=>drafts.length);
      await p.click('#feedback-form button[type=submit]');
      await p.waitForFunction(i=>drafts.length>i,index);
      const msg=await p.evaluate(i=>drafts[i],index);
      assert.deepEqual(Object.keys(msg).sort(),['action','body','title']);
      assert(msg.body.endsWith('Хронограф · '+await p.evaluate(()=>appVersion)));
      assert(!msg.title.includes('\n')&&msg.title.length<=140&&msg.body.length<=750);
      return msg;
    };
    const answer=async(n,wrong)=>p.evaluate(([n,wrong])=>{
      while(session.index<n){
        const q=session.questions[session.index];
        const idx=q.choices.findIndex(x=>(x!==q.options[0])===wrong.includes(session.index+1));
        document.querySelector('[data-answer="'+idx+'"]').click();
        if(session.index===n-1)return q.identity;
        document.querySelector('[data-action=next]').click();
      }
    },[n,wrong]);
    await open();
    await p.click('.issue-action');
    await p.waitForSelector('[data-answer]');
    const id=await answer(4,[4]);
    await p.click('[data-report]');
    if(process.env.MAIL_SHOT)await p.locator('#feedback-dialog').screenshot({path:process.env.MAIL_SHOT});
    const draft=await submit();
    assert(draft.title.includes('№4')&&draft.body.includes('Вопрос №4\nКод: '+id));
    await p.evaluate(()=>mailPort.postMessage('feedback:unavailable'));
    await p.waitForSelector('#feedback-copy');
    assert.equal(await p.inputValue('#feedback-details'),'');
    assert((await p.textContent('#question-context p')).includes(id));
    await p.fill('#feedback-details','Только мой комментарий & ? # + 100%');
    assert(!await p.isVisible('#feedback-copy'));
    const edited=await submit();
    assert(edited.body.startsWith('Только мой комментарий & ? # + 100%\n\nВопрос №4\nКод: '+id));
    await p.click('#feedback-close');
    await p.click('[data-report]');
    assert.equal(await p.inputValue('#feedback-details'),'Только мой комментарий & ? # + 100%');
    await p.fill('#feedback-details','я'.repeat(600));
    const long=await submit();
    assert(long.body.startsWith('я'.repeat(600)+'\n\nВопрос №4\nКод: '+id));
    await p.click('#feedback-close');
    await p.click('[data-action=next]');
    const last=await answer(10,[10]);
    await p.click('[data-action=next]');
    await p.click('.daily-summary details summary');
    await p.locator('.daily-summary [data-report]').last().click();
    assert.equal(await p.inputValue('#feedback-details'),'');
    assert((await submit()).body.includes('Вопрос №10\nКод: '+last));
    await p.click('#feedback-close');
    await p.evaluate(()=>go('settings'));
    await p.click('#feedback-launch');
    assert.equal(await p.inputValue('#feedback-details'),'');
    await p.check('input[value=idea]');
    await p.fill('#feedback-subject','Календарь + избранное');
    await p.fill('#feedback-details','Новая тема');
    const general=await submit();
    assert(general.title.includes('Предложение')&&!general.body.includes('Вопрос №'));
    for(const mode of ['free','random','practice']){
      await open();
      await p.evaluate(mode=>{
        if(mode==='practice')return practice();
        if(mode==='random'){chooseExperiment();return start(null,{...experiment,experiment:true})}
        start(null,{epoch:'modern',region:'eu',topic:'war'});
      },mode);
      await p.waitForSelector('[data-answer]');
      const number=mode==='practice'?1:3;
      const code=await answer(number,[]);
      await p.click('[data-report]');
      const mail=await submit();
      assert(mail.body.includes('Вопрос №'+number+'\nКод: '+code),mode);
      // An interrupted round now resumes on the next launch.
      await p.click('#feedback-close');
      await p.click('[data-action=exit]');
      await p.click('#exit-confirm');
      await p.waitForSelector('.issue-action');
    }
    assert.deepEqual(errors,[]);assert.deepEqual(posts,[]);
    console.log('Draft only: day #4, mistake #10, edited comment, no mail client, general idea, free, random and practice OK');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
