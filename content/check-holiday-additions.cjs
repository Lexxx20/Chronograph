'use strict';
const assert=require('node:assert/strict');
const {slots,holidayDate,finalDate}=require('./holiday-additions.cjs');
global.window={};
require('../web/thematic-editions.js');
const all=window.thematicArchive.concat(window.thematicEditions);
const day=iso=>all[(Date.parse(iso)-Date.UTC(2026,11,2))/86400000];
assert.equal(new Set(all.map(d=>d.id)).size,all.length);
assert.equal(Object.keys(slots).length,95);
assert.equal(all.length,881);
assert.equal(day('2028-04-04'),all[489]);
assert.equal(all[490].date,'2028-04-05');
assert.equal(all[760].date,'2028-12-31');
assert.equal(all[767].date,'2029-01-07');assert.equal(all[791].date,'2029-01-31');
assert.equal(all[798].date,'2029-02-07');
assert.equal(all[819].date,'2029-02-28');
assert.equal(all[850].date,'2029-03-31');
assert.equal(all.at(-1).date,'2029-04-30');
for(const [i,[key,[old,,,label]]] of Object.entries(slots).entries()){
  const entry=day(holidayDate(key)), moved=day(new Date(Date.UTC(2028,0,1+i)).toISOString().slice(0,10));
  assert.equal(entry.id,'holiday-'+key);
  assert.equal(entry.subtitle,label);
  const later=Object.keys(slots).findLastIndex(k=>slots[k][0]===old);
  assert.equal(day(finalDate(new Date(Date.UTC(2028,0,1+later)).toISOString().slice(0,10))).id,old);
  if(later!==i)assert.equal(moved.id,'holiday-'+Object.keys(slots)[later]);
  assert.equal(entry.questions.length,10);
  assert.equal(entry.reserve.length,3);
  assert.equal(entry.visual.rights,i<56?'CC0':'Public Domain');
  assert.equal(entry.questions.concat(entry.reserve).filter(q=>Array.isArray(q)&&q[0].startsWith('edition:holiday-'+key+'-')).length,13);
}
for(const [i,d] of all.entries()){
  if(d.date)assert.equal(d.date,new Date(Date.UTC(2026,11,2+i)).toISOString().slice(0,10));
}
console.log('Holiday labels, slots, moved IDs, primary and reserve questions verified');
