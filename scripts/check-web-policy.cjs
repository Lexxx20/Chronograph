'use strict';
// Run against staged Android assets. No external traffic.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try {
    const page=await browser.newPage({serviceWorkers:'block'});
    const origin='https://appassets.androidplatform.net', unexpected=[],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.violations=[];
      document.addEventListener('securitypolicyviolation',e=>violations.push(e.effectiveDirective));
    });
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin===origin) return r.fulfill({path:path.join(process.argv[2],path.basename(u.pathname))});
      if(!['api.github.com','raw.githubusercontent.com'].includes(u.hostname) ||
         u.pathname.startsWith('/other/')) unexpected.push(u.href);
      return r.abort();
    });
    await page.goto(origin+'/index.html');
    await page.waitForSelector('#app button');
    assert.deepEqual(await page.evaluate(()=>violations),[]);
    await page.evaluate(async()=>{
      const script=document.createElement('script');
      script.textContent='window.ranInline=true';
      document.head.append(script);
      const frame=document.createElement('iframe');
      frame.src=location.href;
      document.body.append(frame);
      await Promise.all(['https://example.invalid/bad','https://raw.githubusercontent.com/other/project/a']
        .map(url=>fetch(url).catch(()=>null)));
    });
    await page.waitForFunction(()=>violations.includes('script-src-elem') &&
      violations.includes('frame-src') && violations.filter(x=>x==='connect-src').length>=2);
    assert.equal(await page.evaluate(()=>!!window.ranInline),false);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    console.log('CSP OK: startup, inline script, iframe, external origin, unrelated GitHub path');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
