'use strict';
// Run against staged APK assets, replacing only the Android end of the message port.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const page=await browser.newPage({viewport:{width:360,height:720},serviceWorkers:'block'});
    const origin='https://appassets.androidplatform.net',errors=[],requests=[];
    page.setDefaultTimeout(7500);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin===origin)return r.fulfill({path:path.join(process.argv[2],path.basename(u.pathname))});
      requests.push(u.href);
      return r.abort();
    });
    await page.goto(origin+'/index.html');
    await page.waitForSelector('#app button');
    const current=await page.evaluate(()=>appVersion);
    const next='v'+current.replace(/\d+$/,n=>String(Number(n)+1));
    await page.evaluate(tag=>{
      const pair=new MessageChannel();
      window.calls=[];
      window.nextRelease={tag_name:tag,body:'<script>blocked</script>',html_url:'https://example.invalid/',
        assets:[{name:'chronograph.apk',state:'uploaded',size:1024}]};
      pair.port1.onmessage=({data})=>{
        const msg=JSON.parse(data);
        calls.push(msg);
        if(msg.action==='release')pair.port1.postMessage('release:'+msg.id+':'+JSON.stringify(nextRelease));
        if(msg.action==='export'){
          window.copyText=msg.text;
          pair.port1.postMessage('profile:exported:');
        }
        if(msg.action==='import')pair.port1.postMessage('profile:imported:'+copyText);
      };
      window.dispatchEvent(new MessageEvent('message',{data:'chronograph-v1',ports:[pair.port2]}));
    },next);
    await page.waitForSelector('#update-dialog[open]');
    assert.equal(await page.locator('#update-release-page').getAttribute('href'),
      'https://github.com/Lexxx20/Chronograph/releases/download/'+next+'/chronograph.apk');
    assert.match(await page.locator('#update-release-page').innerText(),/Скачать обновление/);
    assert.equal(await page.locator('#update-dialog script,#update-install').count(),0);
    assert(await page.evaluate(()=>calls.some(c=>c.action==='theme') && !ChronographAndroid.installRelease));
    await page.click('#update-close');
    for(const [delta,text] of [
      [{tag_name:'v1.2.55'},'более ранняя версия 1.2.55'],
      [{tag_name:'v'+current},'последняя версия'],
      [{tag_name:next+'/invalid'},'Не удалось проверить'],
      [{tag_name:next,draft:true},'Не удалось проверить'],
      [{draft:false,assets:[]},'Не удалось проверить']
    ]){
      await page.evaluate(async props=>{Object.assign(nextRelease,props);await checkUpdate()},delta);
      assert((await page.locator('#update-status').innerText()).includes(text));
      if(text==='Не удалось проверить'){
        assert.equal(await page.locator('#update-release-page').getAttribute('href'),'https://github.com/Lexxx20/Chronograph/releases/latest');
        assert.match(await page.locator('#update-release-page').innerText(),/GitHub/);
      }
      await page.click('#update-close');
    }
    await page.evaluate(()=>exportResultCard({title:'Итоги',date:'18 декабря',score:8},'copy'));
    await page.waitForFunction(()=>calls.some(m=>m.action==='image' && m.png.startsWith('iVBORw0KGgo') && m.copy));
    await page.click('.profile-link');
    await page.click('#profile-transfer summary');
    await page.click('[data-export]');
    await page.waitForFunction(()=>document.querySelector('#transfer-status').textContent.includes('сохранена'));
    await page.click('[data-import]');
    await page.waitForSelector('.transfer[open]');
    assert(!requests.some(r=>r.endsWith('.apk')||r.startsWith('https://example.invalid')));
    assert.deepEqual(errors,[]);
    console.log('Android port simulation OK: startup, release link, downgrade, current, draft, incomplete, PNG, export/import');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
