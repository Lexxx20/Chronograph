'use strict';
// Exercise the real CSS and PNG exporter without contacting the public feed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const assets=path.resolve(process.argv[2]||path.join(__dirname,'../web'));
const calendar={
  '2028-01-01':'winter',
  '2028-01-07':'star',
  '2028-01-25':'unity',
  '2028-02-14':'spring',
  '2028-02-23':'laurel',
  '2028-04-16':'star',
  '2028-05-01':'spring',
  '2028-05-09':'laurel',
  '2028-06-12':'unity',
  '2028-07-08':'spring',
  '2028-09-01':'star',
  '2028-10-05':'laurel',
  '2028-11-04':'unity',
  '2028-12-12':'winter',
  '2028-12-31':'winter',

  '2026-12-31':'winter','2027-01-01':'winter','2027-01-07':'star','2027-03-08':'spring',
  '2027-05-09':'laurel','2027-11-04':'unity','2027-12-25':'star','2027-12-31':'winter'
};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const p=await browser.newPage({serviceWorkers:'block'}),errors=[];
    const origin='https://appassets.androidplatform.net';
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.origin===origin?r.fulfill({path:path.join(assets,path.basename(u.pathname))}):r.abort();
    });
    await p.clock.setFixedTime(new Date('2027-05-08T21:00:00Z'));
    await p.goto(origin+'/index.html');
    await p.waitForSelector('.issue-card[data-holiday="laurel"]',{timeout:6000});
    // The pinned, signed schema 1 layout must not disable bundled holiday palettes.
    const signed=fs.readFileSync(path.join(__dirname,'ui.json'),'utf8');
    await p.evaluate(value=>localStorage.setItem('chronograph-ui-v1',JSON.stringify({current:value})),signed);
    await p.reload();
    await p.evaluate(()=>chronographUI.ready);
    const mapped=await p.evaluate(()=>Object.fromEntries(themedEditions.filter(d=>chronographUI.holiday(d.id))
      .map(d=>[new Date(d.day*dayMs).toISOString().slice(0,10),chronographUI.holiday(d.id)])));
    assert.deepEqual(mapped,calendar);
    for(const [width,theme] of [[320,'dark'],[390,'light']]){
      await p.setViewportSize({width,height:780});
      await p.evaluate(t=>{savedTheme=t;applyTheme()},theme);
      for(const [date,style] of Object.entries({...calendar,'2027-05-10':''})){
        const home=await p.evaluate(date=>{
          featuredDay=Date.parse(date)/dayMs;
          home();
          const card=app.querySelector('.issue-card');
          return [card.dataset.holiday,getComputedStyle(card.querySelector('.issue-action')).backgroundColor,
            getComputedStyle(card.querySelector('.issue-body'),'::before').maskImage,document.documentElement.scrollWidth>innerWidth];
        },date);
        assert.equal(home[0],style,date);
        assert.equal(home[3],false,date);
        if(style)assert.match(home[2],/svg/,date);
        const snapshot=process.env.FESTIVE_DIR && date==='2027-03-08';
        if(snapshot)await p.locator('.issue-card').screenshot({path:path.join(process.env.FESTIVE_DIR,theme+'-home.png')});
        const data=await p.evaluate(async date=>{
          dailySummary({dailyDay:Date.parse(date)/dayMs,score:8,hints:2,gain:60,review:[]});
          const card=app.querySelector('.score-card');
          const bg=sel=>getComputedStyle(card.querySelector(sel)).backgroundColor;
          const png=resultCard(displayedResultCard).toDataURL('image/png');
          const img=new Image();img.src=png;await img.decode();
          const canvas=document.createElement('canvas');
          canvas.width=img.width;canvas.height=img.height;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
          const read=(context,x,y)=>'rgb('+Array.from(context.getImageData(x,y,1,1).data.slice(0,3)).join(', ')+')';
          const y=img.height-383;
          const regular=resultCard({...displayedResultCard,daily:false});
          const sample=read(regular.getContext('2d'),100,y+22);
          return {style:card.dataset.holiday,wide:document.documentElement.scrollWidth>innerWidth,
            screen:[bg('.daily-result'),bg('.correct'),bg('.score-track i:last-child')],
            file:[read(ctx,100,y+22),read(ctx,130,y+140),read(ctx,910,y+140)],width:img.width,sample};
        },date);
        assert.equal(data.style,style,date);
        assert.equal(data.wide,false,date);
        assert.equal(data.width,1080);
        assert.deepEqual(data.screen,data.file,date);
        assert.notEqual(data.file[1],data.file[2],date);
        if(style){
          assert.equal(home[1],data.file[0],date);
          assert.notEqual(data.sample,data.file[0],date);
        }else assert.equal(data.sample,data.file[0],date);
        if(snapshot){
          await p.locator('.score-card').screenshot({path:path.join(process.env.FESTIVE_DIR,theme+'-score.png')});
          const image=await p.evaluate(()=>resultCard(displayedResultCard).toDataURL().split(',')[1]);
          fs.writeFileSync(path.join(process.env.FESTIVE_DIR,theme+'-share.png'),Buffer.from(image,'base64'));
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('23 holiday dates, ordinary day, both themes, signed legacy UI, daily and regular PNG colors OK');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
