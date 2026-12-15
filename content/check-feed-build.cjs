'use strict';
// Exercise the publisher against both installed client generations.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {build,splitPack,legacyCalendar}=require('./build-feed.cjs');
const {hash}=require('./feed-patch.cjs');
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
  const current=build(base,out,2,inputs,prior);
  const text=read(out,current.split.sha256);
  const book=JSON.parse(text);
  for (const day of book.archive.concat(book.editions)) {
    day.visual.data=read(out,day.visual.data,'webp').toString('base64');
  }
  assert.deepEqual(book,base);
  assert.equal(current.split.patches.length,1);
  const delta=read(out,current.split.patches[0].sha256);
  assert.deepEqual(Buffer.from(validate.applyPatch(encode(splitPack(old)),JSON.parse(delta))),text);
  const moved=structuredClone(base);
  moved.editions[0].title+='!';
  moved.editions[1].fact+='!';
  const compatible=legacyCalendar(moved,out);
  assert.deepEqual(compatible.editions[0],base.editions[0]);
  assert.deepEqual(compatible.editions[1],moved.editions[1]);
  assert.equal(moved.editions[0].title,base.editions[0].title+'!');
  const heavy=structuredClone(base);
  const largest=heavy.editions.reduce((a,b)=>a.visual.data.length>b.visual.data.length?a:b);
  for(const day of heavy.editions) day.visual.data=largest.visual.data;
  assert.ok(encode(heavy).length>16*1024*1024);
  const next=build(heavy,out,3,[],prior);
  assert.equal(next.version,1);
  assert.equal(next.split.version,3);
  assert.equal(next.sha256,a.sha256);
  assert.deepEqual(JSON.parse(read(out,next.sha256)),old);
  assert.throws(()=>build(heavy,out,4),/legacy-dir/);
  console.log('Legacy snapshot, separate WebP files, patch and 16 MiB boundary OK');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
