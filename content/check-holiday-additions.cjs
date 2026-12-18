'use strict';
const assert=require('node:assert/strict');
const {slots}=require('./holiday-additions.cjs');
global.window={};
require('../web/thematic-editions.js');
const all=window.thematicArchive.concat(window.thematicEditions);
const day=iso=>all[(Date.parse(iso)-Date.UTC(2026,11,2))/86400000];
assert.equal(new Set(all.map(d=>d.id)).size,all.length);
assert.equal(Object.keys(slots).length,38);
assert.equal(all.length,433);
for(const [i,[key,[old,,,label]]] of Object.entries(slots).entries()){
  const entry=day('2027-'+key), moved=day(new Date(Date.UTC(2028,0,1+i)).toISOString().slice(0,10));
  assert.equal(entry.id,'holiday-'+key);
  assert.equal(entry.subtitle,label);
  assert.equal(moved.id,old);
  assert.equal(entry.questions.length,10);
  assert.equal(entry.reserve.length,3);
  assert.equal(entry.visual.rights,'CC0');
  assert.equal(entry.questions.concat(entry.reserve).filter(q=>Array.isArray(q)&&q[0].startsWith('edition:holiday-'+key+'-')).length,13);
}
for(const [i,d] of all.entries()){
  if(d.date)assert.equal(d.date,new Date(Date.UTC(2026,11,2+i)).toISOString().slice(0,10));
}
console.log('Holiday labels, slots, moved IDs, primary and reserve questions verified');
