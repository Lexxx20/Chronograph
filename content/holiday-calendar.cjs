'use strict';
const assert=require('node:assert/strict');
const start=Date.UTC(2026,11,12);
const slot=date=>(Date.parse(date+'T00:00:00Z')-start)/86400000;
// Clients up to 1.2.47 match the title, ID and questions of every bundled date.
// Keep this calendar available while distributing the revised one separately.
const moved=[
  ['2027-04-01','2027-07-04','indian-rail-and-rule'],
  ['2027-04-12','2027-07-03','spanish-conquest'],
  ['2027-03-17','2027-07-01','southeast-ports'],
  ['2027-05-23','2027-07-02','summer-route-23'],
  ['2027-05-09','2027-05-23','westphalia-lives']
];
function move(days,from,to,id) {
  const item=days[slot(from)];
  assert.equal(item?.id,id,from);
  assert(!days[slot(to)],to);
  days[slot(to)]={...item,date:to};
  if(id==='westphalia-lives') delete days[slot(to)].subtitle;
  days[slot(from)]=null;
}
function schedule(days,holidays) {
  for(const entry of moved) move(days,...entry);
  for(const item of holidays){
    const i=slot(item.date);
    assert.equal(days[i],null);
    days[i]=item;
  }
  assert(days.every(Boolean));
}
function previousCalendar(editions) {
  const days=editions.slice(0,slot('2027-07-05'));
  // Older clients keep the original dates and the original question/fact placement.
  const catalog=require('./illustrations.json').days;
  for(const [key,[id]] of Object.entries(require('./holiday-additions.cjs').slots)){
    const date=require('./holiday-additions.cjs').holidayDate(key), pos=slot(date);
    if(pos>=days.length || days[pos]?.id!=='holiday-'+key)continue;
    const original=editions.find(d=>d.id===id);
    assert.ok(original,id);
    days[pos]={...original,date,visual:{...original.visual,question:catalog[id].question}};
  }
  for(const {date,id} of require('./thematic-holidays.json')){
    assert.equal(days[slot(date)].id,id);
    days[slot(date)]=null;
  }
  for(const [from,to,id] of [...moved].reverse()) move(days,to,from,id);
  const old=days.slice(0,slot('2027-07-01'));
  assert(old.every(Boolean));
  return old;
}
module.exports={schedule,previousCalendar};
