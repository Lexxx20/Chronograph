'use strict';
const assert=require('node:assert/strict');
const draft=require('./H2-draft.json');
const days=draft.filter(x=>x.questions),weeks=draft.filter(x=>x.kind);
assert.equal(days.length,180);
assert.equal(weeks.length,26);
require('../web/content-feed.js').weekly([...require('./weekly.json'),...weeks]);
global.window={};
require('../web/thematic-editions.js');
const ids=new Set(),texts=new Set();
require('../web/epoch-bank.js');
const bank=new Map(window.epochRows.map(q=>[q[4],q]));
const calendar=window.thematicArchive.concat(window.thematicEditions);
const live=days.map(d=>calendar.find(issue=>issue.id==='day-'+d.date));
const moved=Object.values(require('./holiday-additions.cjs').slots).map(row=>row[0]);
assert.equal(live.length,days.length);
for(const day of calendar.slice(0,215)){
  for(const q of day.questions.concat(day.reserve)){
    ids.add(typeof q==="string"?q:q[0]);
    texts.add((typeof q==="string"?bank.get(q)[5]:q[2]).trim().toLowerCase());
  }
}
for(const [i,d] of days.entries()){
  assert.equal(d.date,new Date(Date.UTC(2027,6,5+i)).toISOString().slice(0,10));
  assert.equal(d.questions.length,10);
  const items=d.questions.concat(d.reserve);
  const expanded=live[i];
  const offset=moved.lastIndexOf(expanded.id);
  assert.equal(expanded.date,offset<0?d.date:require('./holiday-additions.cjs').finalDate(new Date(Date.UTC(2028,0,1+offset)).toISOString().slice(0,10)));
  assert.equal(expanded.title,d.title);
  const byId=(a,b)=>a[0].localeCompare(b[0]);
  assert.deepEqual(expanded.questions.concat(expanded.reserve).sort(byId),items.slice().sort(byId));
  assert.deepEqual(items.map(q=>q[1]),'easy easy easy easy easy medium medium medium hard hard easy medium hard'.split(' '));
  for(const [id,,prompt,answers,hint,note,url] of items){
    assert(!ids.has(id),id);
    ids.add(id);
    const text=prompt.trim().toLowerCase();
    assert(!texts.has(text),prompt);
    texts.add(text);
    assert.equal(answers.length,4,id);
    assert(answers.every(a=>!a.includes("|")),id);
    assert.equal(new Set(answers.map(a=>a.trim().toLowerCase())).size,4,id);
    assert(answers.every(a=>a.trim()) && prompt.trim(),id);
    assert(hint && note && url.startsWith('https://'),id);
  }
}
for(const [i,w] of weeks.entries()){
  assert.equal(w.date,new Date(Date.UTC(2027,6,4+7*i)).toISOString().slice(0,10));
  if(i) assert.notEqual(w.kind,weeks[i-1].kind,w.date);
}

// Check original images and rights before packaging.
const facts=new Set();
const fs = require('node:fs');
const {createHash} = require('node:crypto');
for(const [i,d] of days.entries()){
  assert(d.fact?.trim() && d.fact.length<=550 && d.source.startsWith('https://'),d.date);
  assert(!facts.has(d.fact.trim()),d.date);
  facts.add(d.fact.trim());
  const v=d.visual;
  assert(v?.caption?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(v.checked),d.date);
  assert(i%2 ? v.question===null : d.questions.some(q=>q[0]===v.question),d.date);
  if(v.id){
    assert.equal(v.rights,'CC0');
    assert.equal(v.source,'https://www.metmuseum.org/art/collection/search/'+v.id);
    assert(v.image.startsWith('https://collectionapi.metmuseum.org/api/collection/v1/iiif/'+v.id+'/'));
    assert.match(v.originalSha256,/^[a-f0-9]{64}$/);
  }else{
    assert.equal(v.rights,'Public Domain');
    assert.equal(v.source,'https://www.naturalearthdata.com/about/terms-of-use/');
    assert(v.coords.length===2 && v.coords.every(Number.isFinite));
  }
  const bytes=fs.readFileSync(__dirname+'/h2-preview/'+d.date+'.webp');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),v.sha256);
}
console.log('H2 draft:',days.length,'days,',weeks.length,'weeks,',facts.size,'illustrated editions');
