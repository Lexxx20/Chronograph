const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
const p=await browser.newPage({viewport:{width:360,height:720},serviceWorkers:'block'}),errors=[];
p.on('pageerror',e=>errors.push(e.message));
// Usage: node scripts/check-month.cjs <staged Android assets> <matching feed v1> <build date YYYY-MM-DD>
const [assets,feed,date]=process.argv.slice(2);
const active=path.resolve(feed)+'/',hits=[];
let offline=false;
const plus=i=>new Date(Date.parse(date)+86400000*i).toISOString().slice(0,10);
await p.route('**/*',r=>{
 const u=new URL(r.request().url()),name=path.basename(u.pathname);
 if(u.hostname==='appassets.androidplatform.net')return r.fulfill({path:path.join(assets,name||'index.html')});
 if(u.hostname==='raw.githubusercontent.com'&&fs.existsSync(active+name)){hits.push(name);if(!offline)return r.fulfill({path:active+name,headers:{'access-control-allow-origin':'*'}})}
 return r.abort()
});
const time=day=>p.clock.setFixedTime(new Date(day+'T08:00:00Z'));
const pics=()=>hits.filter(n=>n.endsWith('.webp'));
await time(plus(0));
await p.goto('https://appassets.androidplatform.net/index.html');
await p.waitForFunction(()=>['У вас последняя версия вопросов.','Вопросы обновлены.'].includes(feedStatus),null,{timeout:12000});
assert.equal(await p.evaluate(()=>Object.keys(monthArt).length),30);
assert.equal(await p.evaluate(()=>{
  showRelease({tag_name:'v1.2.64',body:''});
  const url=updateReleasePage.href;
  updateDialog.close();
  return url;
}), 'https://github.com/Lexxx20/Chronograph/releases/download/v1.2.64/chronograph.apk');
assert(await p.locator('#update-install').isHidden());
console.log('First',hits,await p.evaluate(()=>[Object.keys(monthArt).length,themedEditions.length,weeklyIssues.length]));
assert.deepEqual(hits.slice().sort(),['calendar.json','ui-v2.json']);
await time(plus(1));
await p.evaluate(()=>refreshDailyTheme());
// A holiday illustration entering the 30-day window can already be in the APK.
const next=await p.evaluate(()=>{
  const id=challenge(dayNumber()+29).visual.data;
  return {id,bundled:window.bundledPictures.includes(id)||!!monthArt[id]};
});
await p.waitForFunction(id=>!!window.quizArt.local(id),next.id,{timeout:8000});
const expectedDayTwo=next.bundled?[]:[next.id+'.webp'];
console.log('Day two',pics(),next.bundled?'local':'network');
assert.deepEqual(pics(),expectedDayTwo);
await p.evaluate(()=>{app.innerHTML=illustration(themedEditions[0].visual,true)});
await p.waitForFunction(()=>document.querySelector('.view-art img')?.naturalWidth>0);
assert.equal(pics().length,expectedDayTwo.length+1);
hits.length=0;offline=true;await p.reload();
await p.waitForFunction(()=>feedStatus.includes('не удалось'),null,{timeout:8000});
await p.evaluate(()=>{app.innerHTML=illustration(themedEditions[0].visual,true)});
await p.waitForFunction(()=>document.querySelector('.view-art img')?.naturalWidth>0);
assert.equal(pics().length,0);console.log('Offline archive OK');
offline=false;hits.length=0;await time(plus(65));await p.evaluate(()=>refreshDailyTheme());
await p.waitForFunction(()=>Array.from({length:30},(_,i)=>window.quizArt.local(challenge(dayNumber()+i).visual.data)).every(Boolean),null,{timeout:15000});
const expected=await p.evaluate(()=>Array.from({length:30},(_,i)=>challenge(dayNumber()+i).visual.data)
  .filter(id=>!window.bundledPictures.includes(id)&&!monthArt[id]).map(id=>id+'.webp'));
assert.deepEqual(pics(),expected);
await p.reload();await p.waitForTimeout(1200);assert.deepEqual(pics(),expected);
console.log('30 subsequent images, no reload',errors);assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
