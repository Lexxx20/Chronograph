'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.hostname==='localhost'?r.fulfill({path:path.join(__dirname,'../web',u.pathname==='/'?'index.html':u.pathname)}):r.abort();
    });
    await page.clock.setFixedTime(new Date('2026-12-16T08:00:00Z'));
    await page.goto('http://localhost/');
    await page.waitForSelector('.issue-illustration',{timeout:5000});
    assert.equal(await page.locator('#daily-title').innerText(),'Как железные дороги изменили XIX век');
    const count=await page.evaluate(async()=>{
      const img=new Image();
      img.src='epoch-art.png';
      await img.decode();
      if(img.width*2!==img.height*3)throw Error('Invalid epoch sheet');
      const epochs=['all','early','classic','postclassic','modern','late'];
      function check(root,d){
        const art=root.querySelector('.issue-illustration');
        const i=epochs.indexOf(d.epoch);
        if(i<0||art.dataset.artEpoch!==d.epoch)throw Error(d.id);
        const css=getComputedStyle(art,'::before');
        const m=new DOMMatrix(css.transform);
        const rect=art.getBoundingClientRect();
        const size=parseFloat(css.width)/3;
        if(!css.backgroundImage.includes('epoch-art.png')||rect.height<60||
           size+0.1<Math.max(rect.width,rect.height)||
           Math.abs(m.m41/size+i%3+0.5)>0.001||Math.abs(m.m42/size+Math.floor(i/3)+0.5)>0.001)
          throw Error('Wrong cover: '+[d.id,rect.width,rect.height,size,m.m41,m.m42,i]);
      }
      check(app,challenge());
      for(const d of themedEditions){
        app.innerHTML=`<div class="edition-home">${dailyCard(d)}</div>`;
        check(app,d);
        dailySummary({dailyDay:d.day,score:10,hints:0});
        check(app,d);
      }
      return themedEditions.length;
    });
    for(const [width,height] of [[320,680],[360,960],[768,1024],[390,844]]){
      await page.setViewportSize({width,height});
      await page.reload();
      const art=page.locator('.issue-illustration');
      assert.equal(await art.getAttribute('data-art-epoch'),'late');
      assert(await art.evaluate(e=>parseFloat(getComputedStyle(e,'::before').width)/3>=e.clientHeight-1));
    }
    if(process.env.COVER_SCREENSHOT)await page.locator('.issue-card').screenshot({path:process.env.COVER_SCREENSHOT});
    assert.deepEqual(errors,[]);
    console.log('Daily and result covers OK:',count);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
