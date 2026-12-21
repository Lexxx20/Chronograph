'use strict';
// Exercise the actual screens with a disposable profile. Block external requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(process.argv[2]||path.join(__dirname,'../web'));
const origin='https://appassets.androidplatform.net';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try {
    const errors=[];
    const p=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block',isMobile:true,hasTouch:true});
    p.setDefaultTimeout(7500);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.origin===origin?r.fulfill({path:path.join(assets,path.basename(u.pathname))}):r.abort();
    });
    const click=sel=>p.locator(sel).first().click();
    const jump=async(hash,sel)=>{
      await p.evaluate(hash=>location.hash=hash,hash);
      await p.waitForSelector(sel);
    };
    const advance=async (correct,stop=10)=>{
      await p.waitForSelector('.round-screen');
      await p.evaluate(([correct,stop])=>{
        for(let i=session.index;i<stop;i++){
          const q=session.questions[i];
          const answer=q.choices.findIndex(t=>!session.hidden.includes(t)&&(t===q.options[0])===(i<correct));
          document.querySelector('[data-answer="'+answer+'"]').click();
          if(i!==stop-1)document.querySelector('[data-action=next]').click();
        }
      },[correct,stop]);
    };
    const scores=()=>p.evaluate(()=>[progress.length,progress[0].score,totalXP(progress)]);
    await p.clock.setFixedTime(new Date('2026-12-20T13:00:00Z'));
    await p.goto(origin+'/index.html');
    await p.waitForSelector('.issue-action');
    for(const [width,height] of [[320,640],[360,800]]){
      await p.setViewportSize({width,height});
      const missed=await p.evaluate(()=>{
        const days=[];
        for(let d=firstDailyDay;d<=lastDailyDay;d++){
          featuredDay=d;home();
          const rect=app.querySelector('.issue-action')?.getBoundingClientRect();
          if(!rect || rect.top<0 || rect.bottom>innerHeight || document.documentElement.scrollWidth>innerWidth)days.push(d);
        }
        featuredDay=undefined;home();
        return days;
      });
      assert.deepEqual(missed,[]);
    }
    await click('.issue-action');
    await click('[data-action=hint]');
    assert.match(await p.innerText('.hint-tools'),/следующие вопросы осталось 2/);
    await advance(4,3);
    await p.reload();
    await p.waitForSelector('[data-action=next]');
    assert.deepEqual(await p.evaluate(()=>[session.index,session.review.length,...session.usedHints]),[2,3,'hint']);
    await click('[data-action=next]');
    await advance(4);
    await p.waitForSelector('.round-saved');
    const first=await scores();
    assert.deepEqual(first.slice(0,2),[1,4]);
    await p.reload();
    await click('[data-action=next]');
    await click('[data-action=review-errors]');
    assert.equal(await p.locator('#daily-errors[open] li').count(),6);
    await click('[data-play-day]');
    await advance(10);
    await click('[data-action=next]');
    await p.waitForSelector('.score-card');
    assert.equal(await p.locator('.prize,[data-action=review-errors]').count(),0);
    assert.deepEqual(await scores(),first);
    await click('.profile-link');
    await p.waitForSelector('#round-history');
    assert.match(await p.innerText('#round-history'),/Первая попытка.*4\/10.*Последняя.*10\/10/);
    assert((await p.locator('#round-history').boundingBox()).y<800);
    await click('#round-history a');
    assert.match(await p.innerText('.score-card'),/первая попытка · 4\/10/);
    await jump('#archive','.daily-calendar');
    assert.match(await p.innerText('.calendar-completed'),/1 из 2/);
    await click('.week-card');
    for(let i=0;i<10;i++){
      await click('.myth-choice:enabled');
      assert.equal(await p.locator('.myth-answer').count(),1);
      await click('[data-week-next]');
    }
    await click('[data-prize=awards]');
    await p.waitForSelector('.award-group[open] .award:not(.locked)');
    await jump('#archive','.daily-calendar');
    assert.match(await p.innerText('.calendar-completed'),/2 из 2/);
    await jump('#setup','.epoch-option');
    await click('[data-epoch=classic]');
    for(const action of ['cancel','back','apply']){
      await click('[data-filter=region]');
      await click('[data-value=grecoroman]');await click('[data-value=egypt]');
      if(action==='back') await p.goBack();
      else await click(action==='apply'?'#filter-apply':'#filter-close');
      await p.waitForFunction(()=>!filterDialog.open && !history.state?.setupPicker);
      assert.equal(await p.innerText('#value-region'),action==='apply'?'Греция и Рим, Египет и Нубия':'Все регионы');
    }
    const egypt=async()=>{
      await jump('#progress','.collections');
      await click('.collections>summary');
      await p.locator('.collection-row>summary').nth(8).click();
      await click('[data-collection="8"]');
      await p.waitForSelector('.preset-region');
    };
    await egypt();
    assert.equal(await p.evaluate(()=>epochCandidates(settings).length),25);
    await click('[data-action=clear-egypt]');
    assert.equal(await p.evaluate(()=>epochCandidates(settings).length),70);
    await egypt();
    await click('[data-action=start]');await advance(8);await click('[data-action=next]');
    await click('[data-prize=collections]');
    assert.equal(await p.innerText('.collection-row[open] h3'),'Хатшепсут');
    await jump('#experiment','[data-action=experiment]');
    await click('[data-action=experiment]');await click('[data-action=play-experiment]');
    for(let i=0;i<2;i++){
      if(i)await click('[data-action=next-experiment]');
      await advance(7);await click('[data-action=next]');
      await p.waitForSelector('[data-action=next-experiment]');
      assert.equal(await p.locator('[data-prize=collections]').count(),0);
    }
    assert.equal(await p.evaluate(()=>badgeStats(progress).experiments),2);
    assert.deepEqual(errors,[]);
    console.log('UX OK: home, hints, reload, replay, review, archive, awards, history, picker, collection and random play');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
