'use strict';
// Rehearse the extension using the shipped reader. The archive is never sent to players here.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
const {build,splitPack}=require('../build-feed.cjs');
const validate=require('../../web/content-feed.js');
const file=p=>path.join(__dirname,p);
const json=p=>JSON.parse(fs.readFileSync(file(p),'utf8'));
const dateAt=(base,n)=>new Date(Date.parse(base)+86400000*n).toISOString().slice(0,10);
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value && typeof value==='object')return Object.fromEntries(
    Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
function readProgress(){
  const [header,...lines]=fs.readFileSync(file('review.tsv'),'utf8').trimEnd().split(/\r?\n/);
  assert.equal(header,'date\tid\trecord\tsha256');
  const records=new Map();
  for(const line of lines){
    const row=line.split('\t');
    assert.equal(row.length,4);
    const [date,id,record,digest]=row;
    assert(!records.has(id),id);
    assert(['search','check','jan','new','old'].includes(record),id);
    records.set(id,{date,digest});
  }
  assert.equal(records.size,39434);
  return records;
}
function calendar(reviewed=false){
  const progress=reviewed ? readProgress() : null;
  function verifyEntry(date,id,body){
    if(!progress)return;
    const record=progress.get(id);
    assert(record && record.date===date,id);
    assert.equal(hash(JSON.stringify(canonical(body))),record.digest,id+' differs from editorial review');
    progress.delete(id);
  }
  const corrections=reviewed ? json('editorial.json') : [];
  assert(corrections.every(x=>/^20(?:29|3[0-5])-/.test(x.date)));
  let applied=0;
  const files=new Map();
  for(const entry of fs.readFileSync(file('SHA256SUMS'),'utf8').trim().split('\n')){
    const [sha,name]=entry.split('  ');
    assert.match(name,/^20(?:29|3[0-5])\/(?:[a-z]+\.json|maps\/[\d-]+\.webp)$/);
    assert(!files.has(name));files.set(name,sha);
    assert.equal(hash(fs.readFileSync(file(name))),sha,name);
  }
  assert.equal(files.size,2464);
  global.window={};
  for(const name of ['epoch-bank','thematic-editions','weekly-data'])require('../../web/'+name+'.js');
  const {epochRows:rows,thematicArchive:archive,thematicEditions,weeklyIssues}=window;
  const editions=thematicEditions.slice(),weekly=weeklyIssues.slice();
  assert.equal(editions.at(-1).date,'2029-04-30');
  assert.equal(weekly.at(-1).date,'2029-04-29');
  const prior=json('../daily-2029.json');
  const order=['easy','medium','easy','hard','easy','medium','easy','hard','easy','medium'];
  let positions=0,days=0,sundays=0,extra=0;
  const changed=[];
  for(let y=2029;y<=2035;y++){
    const m=json(y+'/maps.json'),src=json(y+'/sources.json');
    const daily=json(y+'/daily.json'),wk=json(y+'/weekly.json');
    const keys=new Set();
    if(y===2029){
      for(const [i,d] of prior.entries()){
        assert.equal(d.id,daily[i].id);
        if(!require('node:util').isDeepStrictEqual(d,daily[i]))changed.push(d.date);
      }
    }
    if(reviewed){
      if(y===2029)daily.splice(0,prior.length,...structuredClone(prior));
      const rows=corrections.filter(r=>r.date.startsWith(String(y)));
      require('./editorial.cjs')(daily,wk,src,rows);
      applied+=rows.length;
    }
    assert.equal(daily.length,y===2032?366:365);
    assert.equal(wk.length,y===2034?53:52);
    for(const d of daily){
      assert.equal(d.date,dateAt('2029-01-01',days++));
      assert(d.date.startsWith(String(y)));
      assert.equal(d.questions.length,10);assert.equal(d.reserve.length,3);
      for(const q of [...d.questions,...d.reserve]){
        assert.equal(q[3].length,4);assert.equal(new Set(q[3]).size,4);
        verifyEntry(d.date,q[0],q);
        keys.add(q[0]);
      }
      verifyEntry(d.date,d.id,[d.fact,d.source]);
      keys.add(d.id);
      if(d.date<='2029-04-30'){
        const original=prior[days-1];
        assert.equal(original.id,d.id);
        if(reviewed){
          const current=editions[editions.length-prior.length+days-1];
          assert.equal(current.id,d.id);
          const items=new Map(d.questions.concat(d.reserve).map(q=>[q[0],q]));
          const sorted=xs=>xs.map(q=>{
            const r=items.get(q[0]);assert(r && r[1]===q[1]);return r;
          });
          editions[editions.length-prior.length+days-1]={...current,questions:sorted(current.questions),
            reserve:sorted(current.reserve),fact:d.fact,source:d.source};
        }
        continue;
      }
      const pic=m[d.id];
      const {question,caption,source,rights,sha256}=pic;
      assert(pic.checked && pic.layersSha256 && pic.svgSha256);
      const filename=y+'/maps/'+d.date+'.webp';
      const bytes=fs.readFileSync(file(filename));
      assert.equal(sha256,files.get(filename));
      assert.equal(hash(bytes),sha256);assert(bytes.length<=525000);
      const {holiday,...t}=d;
      if(holiday)t.subtitle=holiday;
      const pool=t.questions.slice();
      t.questions=order.map(level=>{
        const i=pool.findIndex(q=>q[1]===level);
        assert(i>=0);return pool.splice(i,1)[0];
      });
      assert.equal(d.date,dateAt('2026-12-12',editions.length));
      editions.push({...t,visual:{caption,rights,source,question,data:bytes.toString('base64')}});
      extra++;
    }
    for(const issue of wk){
      assert.equal(issue.date,dateAt('2029-01-07',7*sundays++));
      issue.items.forEach((item,i)=>{
        const id='weekly-'+issue.date+'-'+(i+1);
        verifyEntry(issue.date,id,item);
        keys.add(id);
      });
      if(issue.date<='2029-04-29'){
        const idx=weekly.findIndex(w=>w.date===issue.date);
        assert(idx>=0);
        if(reviewed)weekly[idx]=issue;
        else assert.deepEqual(weekly[idx],issue);
      }
      else weekly.push(issue);
    }
    assert.equal(keys.size,daily.length*14+wk.length*10);
    assert.equal(Object.keys(src).length,keys.size);
    for(const k of keys)assert(src[k]?.length && src[k].every(u=>new URL(u).protocol==='https:'),k);
    positions+=keys.size;
  }
  assert.deepEqual(changed,[1,2,3,4,5,6,7,8,12,15,18,25].map(d=>'2029-01-'+String(d).padStart(2,'0')));
  assert.deepEqual([days,sundays,positions,extra,editions.length,weekly.length],[2556,365,39434,2436,3307,472]);
  if(progress)assert.equal(progress.size,0);
  assert.equal(applied,corrections.length);
  const pack=validate({format:1,rows,archive,editions,weekly});
  assert.equal(editions.at(-1).date,'2035-12-31');
  assert.equal(weekly.at(-1).date,'2035-12-30');
  console.log({days,sundays,positions,applied,extra,weeklyAdded:weekly.length-weeklyIssues.length,changed});
  return pack;
}
if(require.main===module){
  const args=process.argv.slice(2);
  const pack=calendar(args.includes('--draft'));
  const output=args.find(x=>x!=='--draft');
  if(output){
    const dir=path.resolve(output);
    assert(!fs.existsSync(dir),'Specify a new, empty output path');
    const m=build(pack,dir,1,[],undefined,'calendar.json');
    const bytes=fs.readFileSync(path.join(dir,m.split.sha256+'.json'));
    assert.equal(hash(bytes),m.split.sha256);
    const current=validate(JSON.parse(bytes),true);
    for(const d of [...current.archive,...current.editions]){
      assert.equal(hash(fs.readFileSync(path.join(dir,d.visual.data+'.webp'))),d.visual.data);
    }
    const prev=splitPack({...pack,editions:window.thematicEditions,weekly:window.weeklyIssues});
    const delta=require('../feed-patch.cjs').makePatch(prev,current);
    assert(Buffer.from(validate.applyPatch(Buffer.from(JSON.stringify(prev)),JSON.parse(delta))).equals(bytes));
    console.log('Verified local patch from 1.2.111:',delta.length,'bytes');
  }
}
module.exports=calendar;
