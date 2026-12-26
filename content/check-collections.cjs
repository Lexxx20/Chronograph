'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const vm=require('node:vm');
const crypto=require('node:crypto');
const web=process.argv[2]||path.resolve(__dirname,'../web');
const source=fs.readFileSync(path.join(web,'collections.js'),'utf8');
const {data,conditions}=vm.runInNewContext(source.replace('return {shelf,select,matching,unlockedBy};','return {data,conditions};'),{window:{}});
const old={data:data.slice(0,12),conditions:conditions.slice(0,12)};
assert.equal(crypto.createHash('sha256').update(JSON.stringify(old)).digest('hex'),
  '117b3ea83911ad1c6046f6bed7be7a7a71b47bd95c3aa37e17976c75da79bc93');
assert.equal(data.length,24);
assert.equal(conditions.length,24);
assert.equal(new Set(conditions.map(x=>JSON.stringify(x))).size,24);
assert.equal(new Set(data.map(row=>row[0])).size,24);
for(const [,,,,cards] of data)assert.equal(cards.length,3);
const added=data.slice(12).flatMap(row=>row[4]);
for(const [title,date,fact,label,url,drawing] of added) {
  assert(title && date && fact && fact.length<=280 && label);
  assert.equal(new URL(url).protocol,'https:');
  assert.match(drawing,/^<path d="[0-9 .a-z-]+"\/>$/i);
}
for(const index of [0,2,4,5])assert.equal(new Set(added.map(card=>card[index])).size,36);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error' && /<path>|attribute d:/.test(msg.text()))errors.push(msg.text())});
  page.setDefaultTimeout(15000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    return u.hostname==='localhost'?r.fulfill({path:path.join(web,u.pathname==='/'?'index.html':u.pathname)}):r.abort();
  });
  await page.goto('http://localhost/#progress');
  const panel=page.locator('.collections');
  const count=async()=>panel.locator(':scope > summary span').innerText();
  assert.equal(await count(),'0 из 72');
  assert.equal(await panel.locator('.collection-row').count(),24);
  // A pre-singleCard round completed an original set. Each historical match
  // counts once in a new set, including single-valued array filters.
  const legacy=await page.evaluate(presets=>{
    const rounds=presets.map(c=>({...c,score:8,region:[c.region],topic:[c.topic]}));
    const total=r=>historyCollections.shelf(r,description).match(/<span>(\d+) из 72/)[1];
    const old=rounds.slice(0,12);
    const all=[...rounds,...rounds,...rounds];
    const ok=rounds.every((round,i)=>{
      const first=historyCollections.unlockedBy(round,[]);
      const after=historyCollections.unlockedBy({...round,singleCard:true},rounds);
      return first?.index===i && first.number===(i<12?3:1) &&
        (i<12?after===null:after?.number===2) && !historyCollections.unlockedBy(round,all);
    });
    return [ok,total(old),total(rounds),total(all),total(rounds.map(r=>({...r,singleCard:true})))];
  },conditions);
  assert.deepEqual(legacy,[true,'36','48','72','24']);
  for(let pass=0;pass<3;pass++){
    await page.clock.setFixedTime(new Date(Date.UTC(2026,11,23+pass*10,12)));
    for(let i=0;i<24;i++){
      await panel.locator(':scope > summary').click();
      await panel.locator('.collection-row summary').nth(i).click();
      await panel.locator('[data-collection="'+i+'"]:not([data-face])').click();
      await page.waitForSelector('[data-action=start]');
      const config=await page.evaluate(()=>({...settings}));
      assert.equal(await page.locator('[data-action=start]').isEnabled(),true,JSON.stringify(config));
      for(const [key,value] of Object.entries(conditions[i]))assert.equal(config[key],value);
      const eligible=await page.evaluate(c=>{
        const records=[{dailyDay:0},{editionId:'a'},{experiment:true},{practice:true},{dailyEdition:true},{weeklyDay:0},{topic:'all'},{region:c.region==='all'?'eu':'all'},{topic:[c.topic,'all']},{region:[c.region,'ru']}];
        return records.every(extra=>historyCollections.shelf([{...c,score:10,...extra}],description).includes('0 из 72'));
      },config);
      assert.ok(eligible);
      await page.click('[data-action=start]');
      await page.waitForSelector('.round-progress');
      const matches=await page.evaluate(c=>session.questions.every(q=>q.epoch===c.epoch &&
        (c.region==='all'||q.regions.includes(c.region)) &&
        c.topic.split('+').some(tag=>q.tags.includes(tag))) &&
        new Set(session.questions.map(q=>q.identity)).size===10 &&
        session.questions.every((q,i)=>q.difficulty===roundOrder[i]),config);
      assert.ok(matches,JSON.stringify(config));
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
      const prize=page.locator('[data-prize="collections"]');
      assert.equal(await prize.getAttribute('data-index'),String(i));
      if(i===23 && pass===0){
        await prize.click();
        await page.waitForSelector('.collection-row[open] h3');
        assert.equal(await page.locator('.collection-row[open] h3').innerText(),data[i][4][0][0]);
      } else await page.evaluate(()=>go('progress'));
      await page.waitForSelector('.collections');
      assert.equal(await count(),(pass*24+i+1)+' из 72');
      const row=panel.locator('.collection-row').nth(i);
      assert.equal(await row.locator('[data-face]').count(),pass+1);
      assert.equal(await row.locator('[aria-pressed=true]').getAttribute('data-face'),String(pass));
      assert.equal(await row.locator('[data-collection]:not([data-face])').count(),pass<2?1:0);
      assert.equal(await page.evaluate(()=>progress.at(-1).singleCard),true);
    }
    await page.reload();
  }
  assert.equal(await count(),'72 из 72');
  await panel.locator(':scope > summary').click();
  const links=new Set();
  for(let i=0;i<24;i++){
    await panel.locator('.collection-row summary').nth(i).click();
    for(let n=0;n<3;n++){
      await panel.locator('[data-collection="'+i+'"][data-face="'+n+'"]').click();
      const card=panel.locator('.collection-row').nth(i).locator('article');
      assert.equal(await card.locator('h3').innerText(),data[i][4][n][0]);
      assert.equal(await card.locator('p:not(.meta)').innerText(),data[i][4][n][2]);
      assert.ok(await card.locator('svg').isVisible());
      const url=await card.locator('.source').evaluate(a=>a.href);
      assert.equal(new URL(url).protocol,'https:');
      if(i<12)links.add(url);
      else {
        const [title,,,label,source]=data[i][4][n];
        assert.ok((await card.innerText()).includes(label));
        const u=new URL(url);
        assert.equal(u.host,'ru.wikipedia.org');
        assert.ok(u.pathname.startsWith('/wiki/'));
        const pageTitle=decodeURIComponent(u.pathname.slice(6));
        if(pageTitle==='Special:Search') assert.deepEqual([...u.searchParams],[['search',title]]);
        else if(source.endsWith('Science_and_technology_of_the_Han_dynasty'))assert.equal(pageTitle,'Империя_Хань');
        else if(title==='Паром-ледокол «Байкал»')assert.equal(pageTitle,'Байкал_(паром-ледокол)');
        else assert.equal(pageTitle,title.replaceAll(' ','_'));
      }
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
  // Import the actual 72 completed rounds through the profile dialog.
  const before=await page.evaluate(()=>progress);
  await page.evaluate(()=>{window.ChronographProfile={exportProfile:raw=>{window.backup=raw}};profileTransfer.mount()});
  await page.click('#profile-transfer summary');
  await page.click('[data-export]');
  await page.waitForFunction(()=>window.backup);
  const raw=await page.evaluate(()=>{localStorage.clear();return window.backup});
  await page.reload();
  assert.equal(await count(),'0 из 72');
  await page.evaluate(raw=>window.profileTransferResult('imported',raw),raw);
  await Promise.all([page.waitForEvent('load'),page.click('.transfer .primary')]);
  assert.equal(await count(),'72 из 72');
  assert.deepEqual(await page.evaluate(()=>progress),before);
  assert.deepEqual(errors,[]);
  console.log('24 free presets, 72 cards, zero score, legacy rounds, exclusions, reload, layouts, profile transfer OK');
 }finally{await browser.close()}
})()
