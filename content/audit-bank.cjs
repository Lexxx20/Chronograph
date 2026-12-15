'use strict';
// Run from the checkout, after both generators. The optional JSON is for editors only.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const validate=require('../web/content-feed.js');
const run=vm.createContext({window:{addEventListener(){}},document:{querySelector(){}},navigator:{}});
const read=name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8');
for(const name of ['events','facts','extra-history','story-history','context-facts',
  'balance-facts','reference-sources','epoch-bank','thematic-editions']) vm.runInContext(read(name),run);
const code=read('app');
vm.runInContext(code.slice(0,code.indexOf('const MAX_LEVEL')),run);
const {bank,epochBank:live,themedEditions:daily,epochNames,roundOrder}=vm.runInContext(
  '({bank,epochBank,themedEditions,epochNames,roundOrder})',run);
const {epochRows:rows,thematicArchive:archive,thematicEditions:editions}=run.window;
validate({format:1,rows,archive,editions});
const legacy=new Map(bank.map(q=>[q.identity,q])),current=new Map(live.map(q=>[q.identity,q]));
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const includes=(s,a)=>a.length>=4 && (' '+norm(s)+' ').includes(' '+a+' ');
// Catch common case endings in names, for example «Ермака» / «Ермаком».
// This is a shortlist for a human reader, not morphological analysis.
const nameWords=s=>norm(s).split(' ').filter(w=>w.length>=4 || /^[ivx]+$/.test(w))
  .map(w=>w.replace(/(иями|ами|ов|ей|ом|ям|ах|ях|а|у|е|ы|и|я|ю|ь)$/u,''));
const questionText=q=>[q.prompt,q.subject].filter(Boolean).join(' ');
const signature=q=>JSON.stringify([q.prompt,q.subject||'',q.options]);
const output=[],prompts=new Map(),notes=new Map(),pairs=[];
const mark=(row,key,why='')=>{
  if(!Object.hasOwn(row.flags,key))row.flags[key]=[];
  if(why && !row.flags[key].includes(why))row.flags[key].push(why);
};
const record=(q,group,position,day={})=>{
  const id=q.identity;
  const r={group,position,id,epoch:epochNames[q.epoch]||q.epoch,region:q.event.region,
    level:q.difficulty,question:questionText(q),options:q.options,clue:q.clue,
    note:q.explanation,source:q.source,old:legacy.has(id),flags:{},...day};
  const answer=norm(r.options[0]);
  if(!r.source)mark(r,'Нет ссылки');
  else if(new URL(r.source).hostname.endsWith('.wikipedia.org'))mark(r,'Википедия');
  if(new Set(r.options.map(norm)).size!==4)mark(r,'Совпадают варианты');
  if(!q.prompt.endsWith('?'))mark(r,'Нет вопросительного знака');
  if([...r.note].length>280)mark(r,'Справка длиннее 280 знаков');
  if(/ · \d+ век\.$/u.test(r.clue))mark(r,'В подсказке только рубрики');
  if(includes(r.question,answer))mark(r,'Ответ в вопросе');
  if(includes(r.clue,answer))mark(r,'Ответ в подсказке');
  if(r.title) {
    const target=nameWords(answer),title=nameWords(r.title);
    if(includes(r.title,answer))mark(r,'Ответ в заголовке');
    else if(target.length && target.every(w=>title.includes(w)))mark(r,'Похожие слова в заголовке');
  }
  if(r.options.every(s=>/\d{3,4}|\b[IVX]{2,}\b/.test(s)))mark(r,'Четыре даты или номера');
  if(r.options.every(s=>/^[А-ЯЁ][а-яё-]+(?: [А-ЯЁIVX][а-яёIVX-]*){0,3}$/u.test(s)) &&
    /^(Кто |Кого |Чь[еёяи]|Кем |Како[йя] (?:царь|король|художник|император|правитель|учёный))/iu.test(r.question))
      mark(r,'Выбор имени');
  if(r.options[0].length>=36 && r.options[0].length>=1.8*Math.max(...r.options.slice(1).map(s=>s.length)))
    mark(r,'Верный вариант выделяется длиной');
  if(r.note===r.clue || norm(r.note)===answer)mark(r,'Справка повторяет подсказку или ответ');
  const key=norm(r.question);
  if(!prompts.has(key))prompts.set(key,[]);
  prompts.get(key).push(r);
  if(!notes.has(r.note))notes.set(r.note,[]);
  notes.get(r.note).push(r);
  output.push(r);
  return r;
};
const free=live.map((q,i)=>record(q,'Банк',i+1));
let paths=0;
for(const [i,d] of daily.entries()){
  const date=new Date(d.day*86400000).toISOString().slice(0,10);
  if(d.date)assert.equal(d.date,date);
  assert.equal(d.fixed.map(q=>q.difficulty).join(),roundOrder.join());
  const info={date,title:d.title,edition:d.id,...(d.subtitle ? {subtitle:d.subtitle} : {})};
  const list=d.questions.map((q,j)=>record(q,i<archive.length?'Архив':'Календарь',
    j<10?String(j+1):'З'+(j-9),{...info,illustrated:d.visual.question===q.identity}));
  const main=list.slice(0,10),reserve=list.slice(10);
  // One replacement per attempt. Before replacing, the player saw the
  // original prompt and choices, but not its post-answer note.
  for(let replace=-1;replace<main.length;replace++){
    paths++;
    const seen=d.subtitle ? [['Подзаголовок',d.subtitle]] : [];
    for(const [j,original] of main.entries()){
      const q=j===replace?reserve.find(r=>r.level===original.level):original;
      if(j===replace)seen.push([original.position+' до замены',[original.question,...original.options].join(' ')]);
      const a=norm(q.options[0]);
      for(const [pos,text] of seen)if(includes(text,a))mark(q,'Ответ встречается раньше',pos);
      seen.push([q.position,[q.question,...q.options,q.note,q.clue,q.illustrated?d.visual.caption:''].join(' ')]);
    }
  }
  const fact={group:'Факт',...info,position:'Ф',id:d.id,question:d.fact,source:d.source,
    flags:{},illustrated:!d.visual.question};
  if([...d.fact].length>450)mark(fact,'Факт длиннее 450 знаков');
  if(!fact.source)mark(fact,'Нет ссылки');
  else if(new URL(fact.source).hostname.endsWith('.wikipedia.org'))mark(fact,'Википедия');
  output.push(fact);
}
for(const list of prompts.values()){
  if(new Set(list.map(r=>norm(r.options[0]))).size>1)for(const r of list)mark(r,'Разные ключи у одного вопроса');
  const ids=new Set(list.map(r=>r.id));
  if(ids.size>1)for(const r of list)mark(r,'Одинаковый вопрос под разными ID');
}
// A recurring explanation is evidence for review, not proof of duplication.
for(const list of notes.values()){
  for(const a of list)for(const b of list){
    if(a===b||a.id===b.id||a.edition!==b.edition)continue;
    mark(a,'Общая справка',b.position);
  }
}
const words=s=>new Set(norm(s).split(' ').filter(x=>x.length>3 &&
  !/^(?:како|каки|котор|после|когда|почему|было|стали|чтобы|перед|этот|этой|один|того|года)/.test(x)).map(x=>x.slice(0,6)));
const overlap=(a,b)=>{let n=0;for(const w of a)if(b.has(w))n++;return n;};
const groups=new Map();
for(const r of output.filter(x=>x.options)){
  const key=r.edition||r.epoch;
  if(!groups.has(key))groups.set(key,[]);
  const a=words(r.question),answer=norm(r.options[0]);
  for(const [s,b,other] of groups.get(key)){
    const same=answer===other;
    if(!same && Math.min(a.size,b.size)<4)continue;
    const c=overlap(a,b),score=2*c/(a.size+b.size);
    if((same && c>=2 && score>=0.5)||(c>=4 && score>=0.8)){
      pairs.push([r.date||r.epoch,r.position,s.position]);
      mark(r,'Похожие вопросы',s.position);mark(s,'Похожие вопросы',r.position);
    }
  }
  groups.get(key).push([r,a,answer]);
}
const questions=output.filter(x=>x.options),old=free.filter(r=>r.old);
const stats={bank:live.length,legacy:legacy.size,retained:old.length,
  sameTextAndOptions:live.filter(q=>legacy.has(q.identity)&&signature(q)===signature(legacy.get(q.identity))).length,
  archive:archive.length,scheduled:editions.length,main:daily.length*10,reserve:daily.length*3,
  placements:questions.length,unique:new Set(questions.map(q=>JSON.stringify([q.question,q.options]))).size,
  paths,facts:daily.length,similarPairs:pairs.length,
  flagged:questions.filter(q=>Object.keys(q.flags).length).length,flags:{}};
for(const row of output)for(const flag of Object.keys(row.flags)) {
  const stat=stats.flags[flag]??={bank:0,daily:0,facts:0};
  stat[row.group==='Факт'?'facts':row.edition?'daily':'bank']++;
}
const visuals = new Map(daily.map(d=>[d.id,d.visual]));
stats.editorial = require('./editorial-review.cjs').attach(output, visuals);
const inactive=bank.filter(q=>!current.has(q.identity)).map(q=>({id:q.identity,
  year:q.event.year,question:questionText(q),options:q.options,clue:q.clue,note:q.explanation}));
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({stats,output,inactive}));
console.log(stats);
