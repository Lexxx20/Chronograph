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
  function weekly(issues) {
    requireValid(Array.isArray(issues) && issues.length>0);
    const used=new Set();
    function unique(value) {
      requireValid(text(value) && value.length<=300 && !used.has(value.trim().toLowerCase()));
      used.add(value.trim().toLowerCase());
    }
    const source=url=>link(url) && url.startsWith('https://');
    for (const [i,issue] of issues.entries()) {
      const expected=new Date(Date.UTC(2026,11,20+i*7)).toISOString().slice(0,10);
      requireValid(issue.date===expected && issue.kind===(i%2?'earlier':'myth') &&
        Array.isArray(issue.items) && issue.items.length===10);
      for (const q of issue.items) {
        requireValid([0,1].includes(q.correct) && text(q.fact) && q.fact.length<=900);
        if (issue.kind==='myth') {
          unique(q.claim);
          requireValid(source(q.url));
        } else {
          requireValid(Array.isArray(q.options) && q.options.length===2);
          for (const o of q.options) {
            unique(o.title);
            requireValid(Number.isInteger(o.date) && o.date>0 && o.date<=1900 && source(o.url));
          }
          const gap=q.options[1-q.correct].date-q.options[q.correct].date;
          requireValid(gap>0 && gap<=40);
        }
      }
    }
    return issues;
  }
  function validate(pack,split=false,localSlots=null) {
    if (pack.weekly!==undefined) weekly(pack.weekly);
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
      if(e.coverSha256!==undefined)requireValid(validHash(e.coverSha256));
      const v=e.visual;
      requireValid(v && text(v.caption) && typeof v.source==='string' &&
        ((v.rights==='CC0' && /^https:\/\/www\.metmuseum\.org\/art\/collection\/search\/[0-9]+$/.test(v.source)) ||
         (v.rights==='Public Domain' && v.source==='https://www.naturalearthdata.com/about/terms-of-use/')));
      requireValid((split && !(localSlots?.has(i) && !validHash(v.data)) ? validHash(v.data) : typeof v.data==='string' && v.data.length<700000 && /^UklGR[A-Za-z0-9+/]+={0,2}$/.test(v.data) &&
        v.data.slice(11,16)==='XRUJQ') && (i%2 ? text(v.question) &&
          e.questions.some(q=>(typeof q==='string'?q:q[0])===v.question) : v.question===null));
      requireValid([e.id,e.title,e.epoch,e.region,e.fact].every(text) && link(e.source) &&
        (localSlots?.has(i) || !ids.has(e.id)) && (!e.art || e.art==='hero') && (!e.subtitle || text(e.subtitle)) &&
        (!e.date || text(e.date)));
      if (!localSlots?.has(i)) ids.add(e.id);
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
  // The byte length is authenticated with the rest of the descriptor.
  // Previously signed descriptors without a length were built under the old cap.
  const legacyDownloadBytes=16*1024*1024;
  const validHash=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
  function applyPatch(bytes,patch) {
    // Work on an isolated copy. No change reaches the app or the saved pack
    // before hash, schema and calendar compatibility checks have all passed.
    const pack=parse(bytes);
    requireValid(patch.format===1 && Array.isArray(patch.changes));
    for (const [path,value] of patch.changes) {
      requireValid(Array.isArray(path) && path.length>=1 && path.length<=8 && (path.length>1 || Array.isArray(value)) &&
        ['rows','archive','editions','weekly'].includes(path[0]));
      let node=pack;
      for (const [i,key] of path.entries()) {
        const last=i===path.length-1;
        if (Array.isArray(node)) {
          requireValid(Number.isInteger(key) && key>=0 && key<node.length+(last?1:0));
        } else {
          requireValid(node && typeof node==='object' && typeof key==='string' &&
            key!=='__proto__' && key!=='constructor' && key!=='prototype' && Object.hasOwn(node,key));
        }
        if (last) node[key]=value;
        else node=node[key];
      }
    }
    const result=new TextEncoder().encode(JSON.stringify(pack));
    return result.buffer;
  }
  async function storage(value,images,rolling) {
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
        // Commit the new text and the matching image set in one transaction.
        // Leave unchanged image records alone and discard retired versions.
        if (value) {
          const keys=store.getAllKeys();
          keys.onsuccess=()=>{
            for (const id of keys.result)
              if (validHash(id) && !images.has(id)) removePicture(store,id);
            for (const [id,asset] of images)
              if (!asset.stored) store.put(asset.bytes,id);
          };
        } else if (images && !rolling) {
          const cursor=store.openCursor();
          cursor.onsuccess=()=>{
            const entry=cursor.result;
            if (!entry) return;
            if (validHash(entry.key)) images.set(entry.key,{bytes:entry.value,stored:true});
            entry.continue();
          };
        }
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
  const calendarKey='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEp0iazyOIwN6ex2hsoTla2IAIMVMtdpv9Q2ualMhODJ9324tJku1+wURm6zS4IYEBEALbDXcMnZz5Qz5RlTzU6A==';
  const signedText=split=>'chronograph-calendar-v1\n'+JSON.stringify(split);
  // The existing public feed predates signatures. Verify the detached signature
  // over the entire original split descriptor, including all patch digests.
  const baselineVersion=50139926792;
  const baselineSignature='Dg9z0dP6jDoqhAq6dkmJzC9PXDttIG632sVPsWPHwRQApqxO34hwo8STGZ8ad9jqLX/8MjB+k+Dx+EhIhqD2xg==';
  async function authenticate(proof) {
    const m=proof.split;
    manifest(m);
    requireValid(m.version>=baselineVersion && typeof proof.signature==='string' &&
      /^[A-Za-z0-9+/]{86}==$/.test(proof.signature));
    const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey('spki',decode(calendarKey),
      {name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    requireValid(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,
      decode(proof.signature),new TextEncoder().encode(signedText(m))));
    return m;
  }
  if (typeof module!=='undefined') {module.exports=validate;module.exports.calendarKey=calendarKey;module.exports.signedText=signedText;module.exports.weekly=weekly;module.exports.applyPatch=applyPatch;return;}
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
      validHash(m.sha256) && (m.size===undefined || (Number.isSafeInteger(m.size) && m.size>0)));
  }
  async function hash(bytes) {
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
  }
  const imageLimit=525000;
  function encodeImage(buffer) {
    const bytes=new Uint8Array(buffer);
    let s='';
    for (let i=0;i<bytes.length;i+=16384)
      s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(s);
  }
  function bundled() {
    const {epochRows:rows,thematicArchive:archive,thematicEditions:editions}=window;
    return {format:1,rows,archive,editions,weekly:window.weeklyIssues};
  }
  // Normalize both the APK and a 1.2.44 cache to the same patch base without
  // modifying the arrays used by the current round.
  async function separate(pack,images) {
    const convert=async day=>{
      if(validHash(day.visual.data))return day;
      const bytes=Uint8Array.from(atob(day.visual.data),c=>c.charCodeAt(0)).buffer;
      const id=await hash(bytes);
      if (!images.has(id)) images.set(id,{bytes});
      return {...day,visual:{...day.visual,data:id}};
    };
    const archive=await Promise.all(pack.archive.map(convert));
    const editions=await Promise.all(pack.editions.map(convert));
    return new TextEncoder().encode(JSON.stringify({...pack,archive,editions})).buffer;
  }
  async function verified(m) {
    const signed=await authenticate(m.proof);
    requireValid(m.split===true && signed.version===m.version && signed.sha256===m.sha256);
    requireValid((signed.size===undefined || m.bytes.byteLength===signed.size) &&
      await hash(m.bytes)===m.sha256);
    return validate(parse(m.bytes),m.split===true);
  }
  async function hydrate(pack,images,root) {
    const days=pack.archive.concat(pack.editions);
    const used=new Set(days.map(day=>day.visual.data));
    for (const id of images.keys()) if (!used.has(id)) images.delete(id);
    const queue=[...used];
    async function worker(){
      while (queue.length) {
        const id=queue.pop();
        let asset=images.get(id);
        if (!asset || asset.bytes.byteLength>imageLimit || await hash(asset.bytes)!==id) {
          requireValid(root);
          const bytes=await download(root+id+'.webp',imageLimit);
          requireValid(await hash(bytes)===id);
          asset={bytes};
          images.set(id,asset);
        }
      }
    }
    await Promise.all([worker(),worker(),worker()]);
    for (const day of days) day.visual.data=encodeImage(images.get(day.visual.data).bytes);
    return validate(pack);
  }
  // Keep the original raw bytes under their digest so older clients can read them.
  const lastUse=id=>'used:'+id;
  const keepFor=30*86400000;
  function removePicture(store,id) {
    store.delete(id);
    store.delete(lastUse(id));
  }
  function pictureTransaction(mode,action) {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('chronograph-content',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('packs');
      req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'));
      req.onsuccess=()=>{
        const db=req.result;
        try {
          const tx=db.transaction('packs',mode);
          const op=action(tx.objectStore('packs'));
          tx.oncomplete=()=>resolve(op?.result);
          tx.onabort=()=>reject(Error('Storage error'));
        } catch(e) {reject(e);}
        finally {db.close();}
      };
    });
  }
  function markUsed(id,now,bytes) {
    return pictureTransaction('readwrite',store=>{
      if(bytes) {
        store.put(bytes,id);
        store.put(now,lastUse(id));
      } else {
        // A feed replacement may have retired this image since the read.
        const key=store.getKey(id);
        key.onsuccess=()=>{if(key.result)store.put(now,lastUse(id));};
      }
    }).catch(()=>{}); // A full cache must not prevent displaying the picture.
  }
  function rollingArtwork(root) {
    const loading=new Map(), ready=new Map();
    function local(id) {
      if(window.monthArt[id])return window.monthArt[id];
      const item=ready.get(id);
      if(item && item.used!==undefined && Date.now()-item.used>=86400000){
        item.used=Date.now();
        markUsed(id,item.used);
      }
      return item?.data;
    }
    function remember(id,data,used){
      ready.set(id,{data,used});
      if(ready.size>36)ready.delete(ready.keys().next().value);
      return data;
    }
    async function prune(keep) {
      const cutoff=Date.now()-keepFor;
      await pictureTransaction('readwrite',store=>{
        // Inspect keys and small timestamps only. The calendar and profile stay untouched.
        const keys=store.getAllKeys();
        keys.onsuccess=()=>{
          for(const id of keys.result){
            if(!validHash(id) || keep.has(id) || loading.has(id))continue;
            const stamp=store.get(lastUse(id));
            stamp.onsuccess=()=>{
              if(loading.has(id) || stamp.result>cutoff || ready.get(id)?.used>cutoff)return;
              removePicture(store,id);
              ready.delete(id);
            };
          }
        };
      });
    }
    async function read(id) {
      if(window.bundledPictures?.includes(id)){
        const encoded=parse(await download('./'+id+'.json',4*Math.ceil(imageLimit/3)+2));
        requireValid(typeof encoded==='string');
        const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
        requireValid(bytes.byteLength<=imageLimit && await hash(bytes)===id);
        return remember(id,encoded);
      }
      let bytes=await pictureTransaction('readonly',store=>store.get(id)).catch(()=>null);
      let downloaded=false;
      if(!(bytes instanceof ArrayBuffer) || bytes.byteLength>imageLimit || await hash(bytes)!==id){
        if(navigator.onLine===false)throw Error('Offline');
        bytes=await download(root+id+'.webp',imageLimit);
        requireValid(await hash(bytes)===id);
        downloaded=true;
      }
      const now=Date.now();
      await markUsed(id,now,downloaded?bytes:undefined);
      return remember(id,encodeImage(bytes),now);
    }
    function load(id){
      if(!validHash(id)) return Promise.reject(Error('Invalid artwork'));
      const data=local(id);
      if(data)return Promise.resolve(data);
      if(!loading.has(id)) loading.set(id,read(id).finally(()=>loading.delete(id)));
      return loading.get(id);
    }
    let generation=0;
    async function warm(days){
      const token=++generation;
      for(const day of days.slice(0,30)){
        if(token!==generation || navigator.onLine===false)break;
        const id=day?.visual?.data;
        if(validHash(id))await load(id).catch(()=>{});
      }
    }
    return {load,warm,local,prune};
  }
  window.validateWeekly=weekly;
  window.createQuizFeed=(root,prepare,status,manifestName='latest.json',coverIds=[])=>{
    const rolling=!!window.monthArt;
    if(rolling)window.quizArt=rollingArtwork(root);
    // The pinned 395-day calendar is already in the APK, plus ten holiday issues.
    const includedVersion=manifestName==='calendar.json' ? baselineVersion : 0;
    let version=0,busy=false,lastCheck=0;
    async function update(m,proof) {
      const images=new Map();
      const saved=version ? await storage(undefined,images,rolling) : null;
      let base=saved;
      if (!saved) {
        const bytes=await separate(bundled(),images);
        base={bytes,sha256:await hash(bytes)};
      }
      const cached={format:1,version:m.version,sha256:m.sha256,split:true,manifestName,proof};
      let data;
      if (base.sha256===m.sha256 && await hash(base.bytes)===m.sha256) cached.bytes=base.bytes;
      const patch=Array.isArray(m.patches) && m.patches.find(p=>p?.from===base.sha256);
      if (!cached.bytes && patch && validHash(patch.sha256) &&
          Number.isSafeInteger(patch.size) && patch.size>0 && patch.size<(m.size ?? legacyDownloadBytes)) {
        try {
          const delta=await download(root+patch.sha256+'.json',patch.size);
          requireValid(delta.byteLength===patch.size && await hash(delta)===patch.sha256);
          cached.bytes=applyPatch(base.bytes,parse(delta));
          data=await verified(cached);
        } catch { delete cached.bytes; }
      }
      if (!cached.bytes) cached.bytes=await download(root+m.sha256+'.json',m.size ?? legacyDownloadBytes);
      data=data || await verified(cached);
      if (rolling) {
        for(const day of data.archive.concat(data.editions)){
          const id=day.visual.data;
          if(!images.has(id))images.set(id,{stored:true});
        }
      } else await hydrate(data,images,root);
      const pins=[];
      const install=prepare(data,false,pins);
      if (pins.length) {
        cached.pins=new TextEncoder().encode(JSON.stringify(pins)).buffer;
        cached.pinHash=await hash(cached.pins);
      }
      if(rolling)for(const [,day] of pins){
        const id=day.visual.data;
        if(validHash(id)&&!images.has(id))images.set(id,{stored:true});
      }
      // Preserve current cover bytes during calendar cache replacement.
      if(rolling){
        for(const id of coverIds)images.set(id,{stored:true});
        for(const day of [...data.archive,...data.editions,...pins.map(p=>p[1])])
          if(validHash(day.coverSha256))images.set(day.coverSha256,{stored:true});
      }
      return {cached,images,install};
    }
    const restore=(async()=>{
      const images=new Map();
      const cached=await storage(undefined,images,rolling);
      if (!cached || cached.version<=includedVersion) return;
      const data=await verified(cached);
      if (cached.split && !rolling) await hydrate(data,images);
      if(cached.pins && cached.manifestName===manifestName){
        requireValid(await hash(cached.pins)===cached.pinHash);
        const localSlots=new Set();
        for(const [slot,day] of parse(cached.pins)){
          requireValid(Number.isInteger(slot) && slot>=0 && slot<data.editions.length);
          data.editions[slot]=day;
          localSlots.add(slot+data.archive.length);
        }
        validate(data,rolling && cached.split,localSlots);
      }
      prepare(data,cached.manifestName===manifestName)();
      version=cached.version;
      status('Загружены сохранённые вопросы.');
    })().catch(()=>{
      status('Используются вопросы из приложения.');
      return false; // Do not prune against the fallback calendar.
    });
    async function check(manual=false) {
      if (busy || (!manual && Date.now()-lastCheck<3600000)) return;
      busy=true;
      lastCheck=Date.now();
      try {
        await restore;
        status('Проверяем обновления…');
        const latest=parse(await download(root+manifestName,2048));
        if(latest?.split?.version===baselineVersion && !('signature' in latest))
          latest.signature=baselineSignature;
        const m=await authenticate(latest);
        if (m.version<=Math.max(version,includedVersion)) return status('У вас последняя версия вопросов.');
        const {cached,images,install}=await update(m,latest);
        await storage(cached,images);
        install();
        version=m.version;
        status('Вопросы обновлены.');
      } catch {status('Обновить вопросы не удалось. Сохранены прежние вопросы.');}
      finally {busy=false;}
    }
    // Resume an interrupted round against its local pack, even offline.
    // This promise does not trigger a network check.
    check.restore=restore;
    return check;
  };
})();
