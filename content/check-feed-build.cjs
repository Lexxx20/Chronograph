'use strict';
// Exercise the publisher against both installed client generations.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {build,splitPack,legacyCalendar}=require('./build-feed.cjs');
const {hash}=require('./feed-patch.cjs');
const {execFileSync}=require('node:child_process');
const weekly=require('./build-weekly.cjs');
const validate=require('../web/content-feed.js');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chronograph-check-'));
const encode=x=>Buffer.from(JSON.stringify(x));
const read=(dir,id,ext='json')=>{
  const data=fs.readFileSync(path.join(dir,id+'.'+ext));
  assert.equal(hash(data),id);
  return data;
};
global.window={};
require('../web/epoch-bank.js');
require('../web/thematic-editions.js');
const {epochRows:rows,thematicArchive:archive,thematicEditions:editions}=window;
const base={format:1,rows,archive,editions};
try {
  const prior=path.join(tmp,'prior'),out=path.join(tmp,'out');
  const old=structuredClone(base);
  // A small legacy snapshot even when the real calendar outgrows v1.
  old.editions=old.editions.slice(0,4);
  const a=build(old,prior,1);
  assert.deepEqual(JSON.parse(read(prior,a.sha256)),old);
  const inputs=[a.sha256,a.split.sha256].map(id=>path.join(prior,id+'.json'));
  // The old schedule was fixed before four holiday editions moved other
  // quizzes into July. Recreate both published channels independently.
  const legacy={...base,editions:require('./holiday-calendar.cjs').previousCalendar(editions),
    weekly:require('./weekly.json')};
  const movedIndex=legacy.editions.findIndex(d=>d.id==='indian-rail-and-rule');
  assert.ok(movedIndex>=0);
  const moved=legacy.editions[movedIndex];
  legacy.editions[movedIndex]={...moved,fact:'Прежняя редакция.'};
  const beforeWeeks=build({...base,editions:legacy.editions},out,2,inputs,prior);
  // A monolith and its normalized snapshot represent the same patch base.
  assert.equal(beforeWeeks.split.patches.length,1);
  assert.deepEqual(Buffer.from(validate.applyPatch(encode(splitPack(old)),
    JSON.parse(read(out,beforeWeeks.split.patches[0].sha256)))),read(out,beforeWeeks.split.sha256));
  const oldLatest=build(legacy,prior,2,[],prior);
  const july={...base,editions:editions.slice(0,205),weekly:legacy.weekly};
  assert.equal(july.editions.at(-1).date,'2027-07-04');
  const oldCalendar=build(july,prior,2,[],prior,'calendar.json');
  const full={...base,weekly};
  const changed=structuredClone(full);
  changed.editions[0].title+='!';
  changed.editions[1].fact+='!';
  const compatible=legacyCalendar(changed,prior);
  assert.deepEqual(compatible.editions[0],base.editions[0]);
  assert.deepEqual(compatible.editions[1],changed.editions[1]);
  assert.equal(changed.editions[0].title,base.editions[0].title+'!');
  assert.deepEqual(compatible.editions[movedIndex],moved);
  const filename=m=>path.join(prior,m.split.sha256+'.json');
  execFileSync(process.execPath,[path.join(__dirname,'build-feed.cjs'),out,'3',
    '--legacy-dir',prior,filename(oldLatest),'--calendar-bases',filename(oldCalendar)]);
  function check(name,priorManifest,expected) {
    const data=fs.readFileSync(path.join(out,name));
    assert.ok(data.length<=2048);
    const manifest=JSON.parse(data),{split}=manifest;
    assert.equal(split.version,3);
    const text=read(out,split.sha256);
    assert.equal(text.length,split.size);
    const book=validate(JSON.parse(text),true);
    const images=new Map();
    for (const day of book.archive.concat(book.editions)) {
      const id=day.visual.data;
      if (!images.has(id)) images.set(id,read(out,id,'webp'));
      assert.ok(images.get(id).length<=525000);
      day.visual.data=images.get(id).toString('base64');
    }
    const size=[...images.values()].reduce((total,bytes)=>total+bytes.length,0);
    assert.ok(size<=64*1024*1024);
    assert.deepEqual(validate(book),expected);
    assert.equal(split.patches.length,1);
    const [patch]=split.patches;
    assert.equal(patch.from,priorManifest.split.sha256);
    const delta=read(out,patch.sha256);
    assert.equal(delta.length,patch.size);
    assert.ok(delta.length<text.length);
    assert.deepEqual(Buffer.from(validate.applyPatch(read(prior,patch.from),JSON.parse(delta))),text);
    console.log(name,{days:book.archive.length+book.editions.length,weeks:book.weekly.length,
      delta:delta.length,text:text.length,images:size});
    return manifest;
  }
  const modern=check('calendar.json',oldCalendar,full);
  assert.ok(!modern.sha256);
  assert.ok(full.archive.length+full.editions.length>=395 && weekly.length>=54);
  const updated=legacyCalendar(full,prior);
  const latest=check('latest.json',oldLatest,updated);
  const candidate={...base,editions:updated.editions};
  const fits=encode(candidate).length<=16*1024*1024;
  assert.equal(latest.version,fits?3:oldLatest.version);
  if(!fits)assert.equal(latest.sha256,oldLatest.sha256);
  const inline=read(out,latest.sha256);
  assert.ok(inline.length<=16*1024*1024);
  assert.deepEqual(JSON.parse(inline),fits?candidate:JSON.parse(read(prior,oldLatest.sha256)));
  assert.equal(updated.editions.length,legacy.editions.length);
  assert.equal(updated.editions.at(-1).date,'2027-06-30');
  assert.deepEqual(updated.editions[movedIndex],moved);
  // An oversized legacy fixture must preserve the previous inline snapshot
  // without preventing either modern split output or later corrections.
  const heavy=structuredClone({...base,editions:legacy.editions});
  const largest=heavy.editions.reduce((a,b)=>a.visual.data.length>b.visual.data.length?a:b);
  for(const day of heavy.editions) day.visual.data=largest.visual.data;
  assert.ok(encode(heavy).length>16*1024*1024);
  const next=build(heavy,out,4,[],prior);
  assert.equal(next.version,oldLatest.version);
  assert.equal(next.split.version,4);
  assert.equal(next.sha256,oldLatest.sha256);
  assert.deepEqual(read(out,next.sha256),read(prior,oldLatest.sha256));
  assert.throws(()=>build(heavy,out,4),/legacy-dir/);
  console.log('Legacy snapshot, separate WebP files, patch and legacy inline boundary OK');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
