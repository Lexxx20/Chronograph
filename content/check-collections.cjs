'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(15000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    return u.hostname==='localhost'?r.fulfill({path:path.join(process.argv[2]||path.resolve(__dirname,'../web'),u.pathname==='/'?'index.html':u.pathname)}):r.abort();
  });
  await page.goto('http://localhost/#progress');
  const panel=page.locator('.collections');
  const count=async()=>panel.locator(':scope > summary span').innerText();
  assert.equal(await count(),'0 из 36');
  for(let pass=0;pass<3;pass++){
    await page.clock.setFixedTime(new Date(Date.UTC(2026,11,23+pass*10,12)));

  for(let i=0;i<12;i++){
    await panel.locator(':scope > summary').click();
    await panel.locator('.collection-row summary').nth(i).click();
    await panel.locator('[data-collection="'+i+'"]:not([data-face])').click();
    await page.waitForSelector('[data-action=start]');
    const config=await page.evaluate(()=>({...settings}));
    assert.equal(await page.locator('[data-action=start]').isEnabled(),true,JSON.stringify(config));
    const eligible=await page.evaluate(c=>{
      const records=[{dailyDay:0},{editionId:'a'},{experiment:true},{practice:true},{dailyEdition:true},{weeklyDay:0},{topic:'all'},{region:'all'}];
      return records.every(extra=>historyCollections.shelf([{...c,score:10,...extra}],description).includes('0 из 36'));
    },config);
    assert.ok(eligible);
    await page.click('[data-action=start]');
    await page.waitForSelector('.round-progress');
    await page.evaluate(()=>{
      for(let j=0;j<10;j++){
        const q=session.questions[session.index];
        const wrong=q.choices.findIndex(x=>x!==q.options[0]);
        document.querySelector('[data-answer="'+wrong+'"]').click();
        document.querySelector('[data-action="next"]').click();
      }
    });
    await page.waitForSelector('[data-export-result]');
    assert.equal(await page.evaluate(()=>progress.at(-1).score),0);
    await page.evaluate(()=>go('progress'));
    await page.waitForSelector('.collections');
    assert.equal(await count(),(pass*12+i+1)+' из 36');
    const row=panel.locator('.collection-row').nth(i);
    assert.equal(await row.locator('[data-face]').count(),pass+1);
    assert.equal(await row.locator('[aria-pressed=true]').getAttribute('data-face'),String(pass));
    assert.equal(await row.locator('[data-collection]:not([data-face])').count(),pass<2?1:0);
    assert.equal(await page.evaluate(()=>progress.at(-1).singleCard),true);
  }
  await page.reload();

  }
  await page.reload();
  assert.equal(await count(),'36 из 36');
  await panel.locator(':scope > summary').click();
  const links=new Set();
  for(let i=0;i<12;i++){
    await panel.locator('.collection-row summary').nth(i).click();
    for(let n=0;n<3;n++){
      await panel.locator('[data-collection="'+i+'"][data-face="'+n+'"]').click();
      const card=panel.locator('.collection-row').nth(i).locator('article');
      assert.ok(await card.locator('h3').innerText());
      assert.ok(await card.locator('svg').isVisible());
      const url=await card.locator('.source').evaluate(a=>a.href);
      assert.equal(new URL(url).protocol,'https:');
      links.add(url);
      if(i===2 && n===1 && process.env.COLLECTION_PREVIEW)await panel.locator('.collection-row').nth(i).screenshot({path:process.env.COLLECTION_PREVIEW});
      for(let width of [320,390]){
        await page.setViewportSize({width,height:760});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
    }
  }
  const sources=fs.readFileSync(path.resolve(__dirname,'../android/src/ru/chronograph/quiz/CollectionSources.java'),'utf8');
  // Two cards about Napoleon cite the same article.
  assert.equal(links.size,35);
  const approved=new Set([...sources.matchAll(/case "([^"]+)":/g)].map(m=>m[1]));
  const topics=new Set(['Розеттский_камень','Плиний_Старший','Хедебю','Хатшепсут',
    'Токугава_Иэясу','Чёрная_Борода','Порт-Ройал','Месть_королевы_Анны']);
  for (const url of links) {
    if (approved.has(url)) continue;
    assert.ok(url.startsWith('https://ru.wikipedia.org/wiki/'));
    assert.ok(topics.delete(decodeURIComponent(url.split('/wiki/')[1])));
  }
  assert.equal(topics.size,0);
  assert.equal([...links].filter(url=>approved.has(url)).length,27);
  assert.deepEqual(errors,[]);
  console.log('Twelve valid free presets, 36 cards, zero score, exclusions, reload, layouts OK');
 }finally{await browser.close()}
})()
