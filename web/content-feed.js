'use strict';
(() => {
  const requireValid = value => { if (!value) throw Error('Invalid content'); };
  const levels=['easy','medium','hard'];
  const text=s=>typeof s==='string' && s.trim() && !s.includes('<');
  const link=s=>s==='' || (text(s) && /^https:\/\/[^"'<>\s]+$/.test(s));
  function question([id,level,prompt,answers,hint,note,url]) {
    requireValid(text(id) && levels.includes(level) && text(prompt) && Array.isArray(answers) &&
      answers.length===4 && answers.every(text) && new Set(answers).size===4 &&
      text(hint) && text(note) && link(url));
    return {id,level};
  }
  function validate(pack) {
    const {format,rows,archive,editions}=pack;
    requireValid(format===1 && [rows,archive,editions].every(Array.isArray) && rows.length && editions.length);
    const bank=new Map();
    for (const r of rows) {
      requireValid(Array.isArray(r) && r.length===11 && r.slice(0,3).every(text) && (r[6]==='' || text(r[6])));
      const q=question([r[4],r[3],r[5],...r.slice(7)]);
      requireValid(!bank.has(q.id));
      bank.set(q.id,q);
    }
    const ids=new Set();
    for (const [i,e] of archive.concat(editions).entries()) {
      const v=e.visual;
      requireValid(v && text(v.caption) && typeof v.source==='string' &&
        ((v.rights==='CC0' && /^https:\/\/www\.metmuseum\.org\/art\/collection\/search\/[0-9]+$/.test(v.source)) ||
         (v.rights==='Public Domain' && v.source==='https://www.naturalearthdata.com/about/terms-of-use/')));
      requireValid(typeof v.data==='string' && v.data.length<700000 && /^UklGR[A-Za-z0-9+/]+={0,2}$/.test(v.data) &&
        v.data.slice(11,16)==='XRUJQ' && (i%2 ? text(v.question) &&
          e.questions.some(q=>(typeof q==='string'?q:q[0])===v.question) : v.question===null));
      requireValid([e.id,e.title,e.epoch,e.region,e.fact].every(text) && link(e.source) &&
        !ids.has(e.id) && (!e.art || e.art==='hero') && (!e.subtitle || text(e.subtitle)) &&
        (!e.date || text(e.date)));
      ids.add(e.id);
      const used=new Set();
      for (const group of [e.questions,e.reserve]) {
        requireValid(Array.isArray(group));
        const counts=[0,0,0];
        for (const item of group) {
          requireValid(typeof item==='string' || (Array.isArray(item) && item.length===7));
          const q=typeof item==='string'?bank.get(item):question(item);
          requireValid(q && !used.has(q.id));
          used.add(q.id);
          counts[levels.indexOf(q.level)]++;
        }
        requireValid(counts.join()===(group===e.questions?'5,3,2':'1,1,1'));
      }
    }
    return pack;
  }
  if (typeof module!=='undefined') {module.exports=validate;return;}
  async function storage(value) {
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('chronograph-content',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('packs');
      req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'));
      req.onsuccess=()=>resolve(req.result);
    });
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('packs',value?'readwrite':'readonly');
        const store=tx.objectStore('packs');
        const read=store.get('current');
        read.onsuccess=()=>{
          if (value) {
            if (read.result?.version>value.version) tx.abort();
            else store.put(value,'current');
          }
        };
        tx.oncomplete=()=>resolve(read.result);
        tx.onabort=()=>reject(Error('Storage error'));
      });
    } finally {db.close();}
  }
  const parse=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  async function download(url,limit) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),30000);
    try {
      const res=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
      requireValid(res.ok && Number(res.headers.get('content-length'))<=limit);
      const reader=res.body.getReader(), chunks=[];
      let size=0;
      while (true) {
        const {value,done}=await reader.read();
        if (done) break;
        size+=value.length;
        if (size>limit) {controller.abort();throw Error('Size limit');}
        chunks.push(value);
      }
      return new Blob(chunks).arrayBuffer();
    } finally {clearTimeout(timer);}
  }
  function manifest(m) {
    requireValid(m.format===1 && Number.isSafeInteger(m.version) && m.version>0 &&
      typeof m.sha256==='string' && /^[a-f0-9]{64}$/.test(m.sha256));
  }
  async function decode(m) {
    manifest(m);
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',m.bytes));
    requireValid(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')===m.sha256);
    return validate(parse(m.bytes));
  }
  window.createQuizFeed=(root,prepare,status)=>{
    let version=0,busy=false,lastCheck=0;
    const restore=storage().then(async cached=>{
      if (!cached) return;
      const install=prepare(await decode(cached));
      install();
      version=cached.version;
      status('Загружены сохранённые вопросы.');
    }).catch(()=>status('Используются вопросы из приложения.'));
    return async function check(manual=false) {
      if (busy || (!manual && Date.now()-lastCheck<3600000)) return;
      busy=true;
      lastCheck=Date.now();
      try {
        await restore;
        status('Проверяем обновления…');
        const m=parse(await download(root+'latest.json',2048));
        manifest(m);
        if (m.version<=version) return status('У вас последняя версия вопросов.');
        const cached={...m,bytes:await download(root+m.sha256+'.json',16*1024*1024)};
        const install=prepare(await decode(cached));
        await storage(cached);
        install();
        version=m.version;
        status('Вопросы обновлены.');
      } catch {status('Обновить вопросы не удалось. Сохранены прежние вопросы.');}
      finally {busy=false;}
    };
  };
})();
