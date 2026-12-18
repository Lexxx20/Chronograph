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
      window.nativeStatus=state=>pair.port1.postMessage('update:'+tag+':'+state);
      window.taps=[];
      document.addEventListener('click',e=>{
        if(e.target.id!=='update-install')return;
        e.preventDefault();
        if(e.isTrusted)taps.push(e.target.getAttribute('href'));
      });
      window.nextRelease={tag_name:tag,body:'<script>blocked</script>',html_url:'https://example.invalid/',
        assets:[{name:'chronograph.apk',state:'uploaded',size:16730349,digest:'sha256:'+'1'.repeat(64)}]};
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
      'https://github.com/Lexxx20/Chronograph/releases/tag/'+next);
    assert.equal(await page.locator('#update-dialog script').count(),0);
    const button=page.locator('#update-install'),close=page.locator('#update-close'),bar=page.locator('#update-progress');
    assert(await button.isVisible());
    assert.equal(await button.getAttribute('href'),'/update/'+next);
    assert.deepEqual(await page.evaluate(()=>taps),[]);
    for (const [width,theme] of [[320,'light'],[360,'dark'],[430,'light']]) {
      await page.setViewportSize({width,height:640});
      await page.evaluate(t=>{savedTheme=t;applyTheme()},theme);
      assert(await page.evaluate(()=>updateDialog.scrollWidth<=updateDialog.clientWidth && document.documentElement.scrollWidth<=innerWidth));
      if(process.env.UPDATE_PREVIEW)await page.screenshot({path:process.env.UPDATE_PREVIEW+'/'+width+'-'+theme+'.png'});
    }
    await button.click();
    assert.deepEqual(await page.evaluate(()=>taps),['/update/'+next]);
    const notify=async state=>page.evaluate(s=>nativeStatus(s),state);
    await notify('checking');
    await button.waitFor({state:'hidden'});
    await notify('progress-43');
    await page.waitForFunction(()=>updateProgress.value===43 && !updateProgress.hidden);
    assert(await bar.isVisible());
    await close.click();
    await page.waitForFunction(()=>calls.some(c=>c.action==='cancelUpdate'));
    await notify('confirm');
    assert(!await page.locator('#update-dialog').isVisible());
    await page.evaluate(()=>checkUpdate());
    await button.click();
    await notify('progress-70');
    await notify('network');
    await page.waitForFunction(()=>updateStatus.textContent.includes('прервалась'));
    assert(await button.isVisible() && await bar.isHidden());
    await button.click();
    await notify('verifying');
    await notify('invalid');
    await page.waitForFunction(()=>updateStatus.textContent.includes('подлинность'));
    assert(!await button.isVisible());
    await close.click();
    await page.evaluate(()=>checkUpdate());
    await button.click();
    await notify('permission');
    await page.waitForFunction(()=>updateStatus.textContent.includes('разрешение'));
    await notify('declined');
    await button.waitFor({state:'visible'});
    await button.click();
    await notify('confirm');
    await page.waitForFunction(()=>updateStatus.textContent.includes('Подтвердите'));
    await notify('stopped');
    await page.waitForFunction(()=>updateStatus.textContent.includes('предупреждение'));
    assert(!await button.isVisible());
    await close.click();
    await page.evaluate(()=>{delete nextRelease.assets[0].digest;return checkUpdate()});
    assert(await button.isHidden());
    assert(await page.locator('#update-release-page').isVisible());
    assert(await page.evaluate(()=>calls.some(c=>c.action==='theme') && !ChronographAndroid.installRelease));
    await page.click('#update-close');
    for(const [delta,text] of [
      [{tag_name:'v1.2.55'},'более ранняя версия 1.2.55'],
      [{tag_name:'v'+current},'последняя версия'],
      [{tag_name:next,draft:true},'Не удалось проверить'],
      [{draft:false,assets:[]},'Не удалось проверить']
    ]){
      await page.evaluate(async props=>{Object.assign(nextRelease,props);await checkUpdate()},delta);
      assert((await page.locator('#update-status').innerText()).includes(text));
      assert(await button.isHidden());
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
    console.log('Android port simulation OK: tap, progress, cancel, retry, invalid APK, permission, stopped install, fallback, downgrade, current, draft, incomplete, PNG, export/import');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
