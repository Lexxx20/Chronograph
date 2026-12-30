'use strict';
// Only profile data crosses the file boundary. Never restore arbitrary storage keys.
const profileTransfer = (() => {
  const keys=['chronograph-rounds-v1','chronograph-study-v1','chronograph-question-history-v1',
    'chronograph-theme','chronograph-reference-mode'];
  const weekly='chronograph-weekly-v1', journal='chronograph-import-pending-v1';
  const allowed=k=>keys.includes(k)||/^chronograph-weekly-v1(?:-\d{5})?$/.test(k);
  const ceiling=4*1024*1024;
  const encoder=new TextEncoder();
  const valid=ok=>{if(!ok)throw Error('profile')};
  const integer=(n,max=100000)=>Number.isInteger(n)&&n>=0&&n<=max;
  const text=s=>typeof s==='string'&&s.length<=4096&&!/[<\u0000]/.test(s);
  const list=(a,test)=>Array.isArray(a)&&a.every(test);
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const safeId=s=>text(s)&&!['constructor','prototype','__proto__'].includes(s);
  function checkRound(r){
    valid(object(r)&&integer(r.score,10));
    for(const k of ['day','weeklyDay','dailyDay','xp','hints','reviewScore','reviewHints'])
      if(k in r)valid(integer(r[k]));
    for(const k of ['dailyTitle','editionId','date','dailyArticle'])if(k in r)valid(text(r[k]));
    for(const k of ['epoch','century','slice','region','topic'])if(k in r)
      valid(list([].concat(r[k]),x=>safeId(x)||integer(x)));
    if('review' in r)valid(list(r.review,a=>object(a)&&text(a.correct)&&text(a.selected)&&
      ['subject','prompt','identity','editionId','mode'].every(k=>a[k]==null||text(a[k]))&&
      (!a.choices||list(a.choices,text))));
    if('dailyQuestions' in r)valid(list(r.dailyQuestions,text));
    return true;
  }
  function checkStudy(s){
    const pair=JSON.parse(s);
    return typeof s==='string'&&Array.isArray(pair)&&pair.length===2&&
      (pair[0]===null||safeId(pair[0]))&&safeId(pair[1]);
  }
  function checkWeek(k,w){
    const n=(w.week-Date.UTC(2026,11,13)/86400000)/7;
    valid(integer(w.week)&&Number.isInteger(n)&&n>=0&&(k===weekly||k===weekly+'-'+w.week));
    valid(list(w.answers,x=>x===0||x===1)&&w.answers.length<=10&&integer(w.index,w.answers.length)
      &&w.index+1>=w.answers.length&&(w.first===null||integer(w.first,10)));
    if('xp' in w)valid(integer(w.xp));
    if(!n||w.issue?.legacy){delete w.issue;return}
    if(w.issue){
      const index=n%2?0:1, sample=window.weeklyIssues.slice(0,index+1);
      sample[index]={...w.issue,date:sample[index].date};
      window.validateWeekly(sample);
    }
  }
  function inspect(data){
    valid(object(data)&&Object.keys(data).every(allowed));
    const rounds=data[keys[0]],shelf=data[keys[1]];
    valid(list(rounds,checkRound)&&object(shelf)&&list(shelf.favorites,checkStudy)&&list(shelf.mistakes,checkStudy));
    valid(list(data[keys[2]],p=>Array.isArray(p)&&p.length===2&&text(p[0])&&integer(p[1])));
    valid([undefined,'dark','light'].includes(data[keys[3]]));
    valid([undefined,'reading-room','chronicle'].includes(data[keys[4]]));
    for(const [k,v] of Object.entries(data))if(k.startsWith(weekly))checkWeek(k,v);
    return data;
  }
  function snapshot(){
    return Object.fromEntries(Object.keys(localStorage).filter(allowed).map(k=>[k,localStorage.getItem(k)]));
  }
  function restore(old){
    valid(object(old)&&Object.keys(old).every(k=>allowed(k)&&typeof old[k]==='string'));
    // Keep untouched values intact if the provider refuses writes for one key.
    // Free space before growing any key. Retain the journal until every write succeeds.
    const current=snapshot();
    for(const k of Object.keys(current))if(!(k in old))localStorage.removeItem(k);
    const changed=Object.keys(old).filter(k=>current[k]!==old[k]);
    const growth=k=>old[k].length-(current[k]?.length||0);
    for(const k of changed.sort((a,b)=>growth(a)-growth(b)))localStorage.setItem(k,old[k]);
    localStorage.removeItem(journal);
  }
  // Recover before app.js loads its in-memory state after an interrupted import.
  try {const old=localStorage.getItem(journal);if(old!==null)restore(JSON.parse(old))}catch{}
  function replace(data){
    valid(localStorage.getItem(journal)===null);
    const old=snapshot();
    localStorage.setItem(journal,JSON.stringify(old));
    try{
      for(const k of Object.keys(old))if(!(k in data))localStorage.removeItem(k);
      for(const [k,v] of Object.entries(data))localStorage.setItem(k,keys.slice(3).includes(k)?v:JSON.stringify(v));
      localStorage.removeItem(journal);
    }catch(e){restore(old);throw e}
  }
  async function digest(data){
    const hash=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(data)));
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function encode(){
    const data={[keys[0]]:progress,[keys[1]]:{favorites:[...study.favorites],mistakes:[...study.mistakes]},
      [keys[2]]:[...questionHistory]};
    for(const [k,v] of Object.entries(snapshot())){
      if(keys.slice(3).includes(k))data[k]=v;
      if(k.startsWith(weekly))data[k]=JSON.parse(v);
    }
    const copy=inspect(JSON.parse(JSON.stringify(data)));
    const raw=JSON.stringify({format:'chronograph.profile',version:1,data:copy,sha256:await digest(copy)});
    valid(encoder.encode(raw).length<=ceiling);
    return raw;
  }
  async function decode(raw){
    valid(typeof raw==='string'&&encoder.encode(raw).length<=ceiling);
    const f=JSON.parse(raw);
    valid(f.format==='chronograph.profile'&&f.version===1&&await digest(f.data)===f.sha256);
    return inspect(f.data);
  }
  const dialog=document.createElement('dialog');
  dialog.className='feedback-dialog transfer';
  dialog.innerHTML='<h2>Заменить профиль?</h2><p></p><p>Текущие результаты и настройки будут заменены. Сохраните их в отдельный файл, если хотите оставить копию.</p><div class="actions"><button class="secondary" autofocus>Отмена</button><button class="primary">Заменить</button></div>';
  document.body.append(dialog);
  let pending=null;
  const status=s=>{const el=document.querySelector('#transfer-status');if(el)el.textContent=s};
  const close=()=>{pending=null;dialog.close()};
  dialog.addEventListener('cancel',()=>{pending=null});
  // Android Back may navigate the WebView while the confirmation sheet is open.
  window.addEventListener('hashchange',()=>{if(dialog.open)close()});
  dialog.querySelector('.secondary').onclick=close;
  dialog.querySelector('.primary').onclick=()=>{
    if(!pending||!document.querySelector('#transfer-status'))return close();
    try{replace(pending);close();location.reload()}
    catch{close();status('Не удалось записать профиль. Проверьте свободное место.')}
  };
  window.profileTransferResult=async (action,raw)=>{
    if(action==='cancel')return status('');
    if(action==='exported')return status('Копия сохранена.');
    if(action!=='imported')return status('Не удалось открыть или сохранить файл.');
    try{
      const data=await decode(raw), rounds=data[keys[0]],shelf=data[keys[1]];
      if(!document.querySelector('#transfer-status')||dialog.open)return;
      dialog.querySelector('p').textContent='В файле раундов '+rounds.length+', уровень '+playerLevel(rounds)+
        ', в избранном '+shelf.favorites.length+', ошибок '+shelf.mistakes.length+'. Сейчас на устройстве раундов '+progress.length+'.';
      pending=data;
      dialog.showModal();
    }catch{status('Не удалось проверить копию. Выберите целый файл профиля «Хронографа».')}
  };
  function mount(){
    const panel=document.querySelector('#profile-transfer');
    if(!panel)return;
    const native=window.ChronographProfile;
    const input=panel.querySelector('input');
    panel.querySelector('[data-export]').onclick=async()=>{
      try{
        status('');
        const raw=await encode();
        if(native)return native.exportProfile(raw);
        if(isAndroidApp)throw Error();
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
        a.download='chronograph-'+new Date().toISOString().slice(0,10)+'.json';
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }catch{status('Не удалось создать копию. Проверьте данные профиля и размер файла.')}
    };
    panel.querySelector('[data-import]').onclick=()=>{
      status('');
      if(native)native.importProfile();
      else input.click();
    };
    input.onchange=async()=>{
      const f=input.files[0];input.value='';
      if(!f)return;
      if(f.size>ceiling)return status('Файл больше 4 МБ.');
      try{
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        await window.profileTransferResult('imported',text);
      }
      catch{status('Не удалось прочитать файл.')}
    };
  }
  return {mount};
})();
