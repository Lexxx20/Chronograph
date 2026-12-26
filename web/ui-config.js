'use strict';
(()=>{
  const publicKey='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEZUUnfQwxFy2xekxKoQjxRmf0Fon03ho9fA5CS6Hlx6UysF2K6VGV2+sGY3n9eR2Bixo44lT9O1Q5ZeCmst/Yxw==';
  const limit=16384;
  const requireUI=ok=>{if(!ok) throw Error('Invalid UI configuration')};
  function keys(obj,allowed){
    requireUI(obj && typeof obj==='object' && !Array.isArray(obj) &&
      Object.keys(obj).every(k=>allowed.includes(k)));
  }
  function luminance(hex){
    const rgb=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255)
      .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]+.05;
  }
  const pairs=[['result-bg','result-ink'],['error-bg','error-ink'],['hint-bg','hint-ink']];
  // Keep the theme with the issue when browsing the archive or moving a date.
  const defaults={
    "holiday-2028-01-01":"winter",
    "holiday-2028-01-07":"star",
    "holiday-2028-01-25":"unity",
    "holiday-2028-02-14":"spring",
    "holiday-2028-02-23":"laurel",
    "holiday-2028-04-16":"star",
    "holiday-2028-05-01":"spring",
    "holiday-2028-05-09":"laurel",
    "holiday-2028-06-12":"unity",
    "holiday-2028-07-08":"spring",
    "holiday-2028-09-01":"star",
    "holiday-2028-10-05":"laurel",
    "holiday-2028-11-04":"unity",
    "holiday-2028-12-12":"winter",
    "holiday-2028-12-31":"winter",

    "year-end": "winter",
    "new-year": "winter",
    "christmas": "star",
    "women": "spring",
    "rus-victories": "laurel",
    "day-2027-11-04": "unity",
    "day-2027-12-25": "star",
    "day-2027-12-31": "winter"
  };
  const styles=['winter','star','spring','laurel','unity'];
  function validate(c){
    keys(c,['schema','revision','from','until','light','dark','layout','intro','archive','fact','help','holidays']);
    if('holidays' in c){
      const h=c.holidays;
      requireUI(c.schema===2 && h && typeof h==='object' && !Array.isArray(h) && Object.keys(h).length<=64);
      for(const [id,style] of Object.entries(h))
        requireUI(/^[a-z0-9][a-z0-9-]{0,62}$/.test(id) && styles.includes(style));
    }
    requireUI([1,2].includes(c.schema) && Number.isSafeInteger(c.revision) && c.revision>0);
    for(const k of ['from','until']) if(k in c)
      requireUI(typeof c[k]==='string' && /^\d{4}-\d\d-\d\d$/.test(c[k]) &&
        new Date(c[k]).toISOString().slice(0,10)===c[k]);
    if(c.from && c.until) requireUI(c.from<=c.until);
    for(const k of ['intro','archive','fact','help']) if(k in c)
      requireUI(typeof c[k]==='string' && c[k].trim() && c[k].length<=({intro:55,archive:32,fact:48,help:60})[k]
        && !/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(c[k]));
    const options={home:['day','week'],profile:['awards','history'],score:['segments','continuous'],
      density:['standard','compact'],heading:['serif','sans'],corners:['round','soft']};
    if('layout' in c){
      keys(c.layout,Object.keys(options));
      for(const [k,v] of Object.entries(c.layout))requireUI(options[k].includes(v));
    }
    for(const mode of ['light','dark']) if(mode in c){
      const palette=c[mode];
      keys(palette,pairs.flat().concat(['result-fill','result-track']));
      for(const v of Object.values(palette))requireUI(typeof v==='string' && /^#[a-f0-9]{6}$/i.test(v));
      for(const [bg,ink] of [...pairs,['result-fill','result-track']]){
        if(!palette[bg] && !palette[ink]) continue;
        requireUI(palette[bg] && palette[ink]);
        const ratio=luminance(palette[bg])/luminance(palette[ink]);
        requireUI(Math.max(ratio,1/ratio)>=(bg==='result-fill'?3:4.5));
      }
    }
    return c;
  }
  const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  async function verify(raw){
    requireUI(typeof raw==='string' && raw.length<=limit);
    const envelope=JSON.parse(raw);
    keys(envelope,['payload','signature']);
    requireUI(typeof envelope.payload==='string' && typeof envelope.signature==='string');
    const key=await crypto.subtle.importKey('spki',bytes(publicKey),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    requireUI(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes(envelope.signature),
      new TextEncoder().encode(envelope.payload)));
    return validate(JSON.parse(envelope.payload));
  }
  if(typeof module!=='undefined' && module.exports){module.exports={verify,validate};return;}
  const cache='chronograph-ui-v1', marker=cache+'-starting';
  let latest,active={},lastCheck=0,busy=false;
  const checked=cache+'-checked';
  const checkIntervalMs=6*60*60*1000;
  try{lastCheck=Number(localStorage.getItem(checked))||0;}catch{}
  async function restore(){
    try{
      const data=JSON.parse(localStorage.getItem(cache));
      if(!data)return;
      latest=await verify(data.current);
      if(localStorage.getItem(marker)===String(latest.revision)){
        latest=data.previous?await verify(data.previous):undefined;
        localStorage.setItem(cache,JSON.stringify({...data,current:data.previous,previous:null}));
        localStorage.removeItem(marker);
      }
    }catch{latest=undefined;}
  }
  const ready=restore();
  async function sync(url){
    const now=Date.now();
    if(busy || (now>=lastCheck && now-lastCheck<checkIntervalMs))return;
    lastCheck=now;
    try{localStorage.setItem(checked,String(now));}catch{}
    busy=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),9000);
    try{
      await ready;
      // The HTTP cache handles conditional requests without custom CORS headers.
      const res=await fetch(url,{cache:'no-cache',credentials:'omit',redirect:'error',signal:controller.signal});
      requireUI(res.ok && Number(res.headers.get('content-length'))<=limit);
      const reader=res.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
      let size=0,raw='';
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.length;
        requireUI(size<=limit);
        raw+=decoder.decode(value,{stream:true});
      }
      raw+=decoder.decode();
      const next=await verify(raw);
      let old;
      try{old=JSON.parse(localStorage.getItem(cache));}catch{}
      if(next.revision<=Math.max(latest?.revision||0,old?.highest||0))return;
      localStorage.setItem(cache,JSON.stringify({current:raw,previous:latest?old?.current:null,highest:next.revision}));
      latest=next;
    }catch{controller.abort();}finally{clearTimeout(timeout);busy=false;}
  }
  function theme(){
    const root=document.documentElement;
    for(const key of pairs.flat().concat(['result-fill','result-track']))root.style.removeProperty('--'+key);
    for(const [key,value] of Object.entries(active[root.dataset.theme]||{}))root.style.setProperty('--'+key,value);
  }
  function begin(day){
    const iso=new Date(day*86400000).toISOString().slice(0,10);
    const next=latest && !(latest.from>iso || latest.until<iso)?latest:{};
    if(active.revision===next.revision)return;
    active=next;
    try{if(active.revision)localStorage.setItem(marker,String(active.revision));}catch{}
    for(const k of ['score','density','heading','corners'])document.documentElement.dataset[k]=active.layout?.[k]||'';
    theme();
  }
  function finish(app){
    for(const [k,selector] of Object.entries({intro:'#intro-title',archive:'.edition-archive h1',fact:'#fact-title',help:'.help h1'})){
      const el=app.querySelector(selector);
      if(el && active[k])el.textContent=active[k];
    }
    const week=app.querySelector('[data-period=week]');
    if(week && active.layout?.home==='week')week.parentElement.prepend(week);
    const profile=app.querySelector('.journal-progress');
    if(profile && active.layout?.profile==='history'){
      const awards=profile.querySelector('.awards')?.closest('section');
      if(awards?.nextElementSibling?.matches('section'))awards.before(awards.nextElementSibling);
    }
    try{if(localStorage.getItem(marker))localStorage.removeItem(marker);}catch{}
  }
  function holiday(id){
    const map=active.holidays || defaults;
    return Object.prototype.hasOwnProperty.call(map,id)?map[id]:
      id.startsWith('holiday-2028-') && Object.prototype.hasOwnProperty.call(defaults,id)?defaults[id]:'';
  }
  window.chronographUI={ready,sync,theme,begin,finish,holiday};
})();
