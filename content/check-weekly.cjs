'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../web/weekly.js'),'utf8');
const {pilot,pairs}=vm.runInNewContext(source+'\n;({pilot:weeklyPilot,pairs:weeklyPairs})');
const seen=new Set();
for(let i=0;i<=57;i++){
  const issue=i?pairs(i):pilot;
  if(i)assert.deepEqual(issue,pairs(i));
  assert.equal(issue.length,10);
  assert.equal(new Set(issue.flatMap(q=>q.options.map(o=>o.title))).size,20);
  assert.equal(issue.filter(q=>q.correct===1).length,5);
  for(const {options,correct,fact} of issue){
    assert.equal(options.length,2);
    assert.ok(fact && options.every(o=>o.title && o.date && o.url.startsWith('https://')));
    if(i)assert.ok(options[correct].date<options[1-correct].date);
    const id=options.map(o=>o.title).sort().join('|');
    assert.ok(!seen.has(id),id);
    seen.add(id);
  }
}
console.log(seen.size,'legacy pairs (1.2.46 migration)');
const issues=require('./weekly.json');
const validate=require('../web/content-feed.js').weekly;
validate(issues);
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../web/weekly-data.js'),'utf8'),ctx);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.weeklyIssues)),issues);
for (const mutate of [
  a=>a[0].date='2026-12-21', a=>a[0].items.pop(), a=>a[0].kind='earlier',
  a=>a[1].items[0].correct^=1,a=>a[1].items[0].options[0].date=1700,
  a=>a[0].items[0].claim='<img>', a=>a[0].items[0].url='javascript:alert()',
  a=>a[0].items[0].claim=a[0].items[1].claim
]) {
  const copy=structuredClone(issues);
  mutate(copy);
  assert.throws(()=>validate(copy));
}
console.log('Scheduled',issues.length,'editions,',issues.at(-1).date);
const review=require('./weekly-review.json');
const digest=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
const audited=new Set();
for (const record of review.issues) {
  const issue=issues.find(x=>x.date===record.date);
  assert(issue && !audited.has(record.date),record.date);
  audited.add(record.date);
  assert.equal(record.items.length,issue.items.length);
  for(const [i,item] of issue.items.entries()){
    const entry=record.items[i], where=issue.date+' № '+(i+1);
    assert.equal(entry.position,i+1,where);
    assert.equal(entry.digest,digest(item),'Нужна повторная сверка '+where);
    assert(entry.note.trim() && entry.sources.every(u=>new URL(u).protocol==='https:'),where);
    for(const ref of item.options || [item])assert(entry.sources.includes(ref.url),where);
  }
  assert.equal(record.digest,digest(issue),'Изменился контекст '+issue.date);
}
for (const issue of issues)if(issue.date<='2027-01-24')assert(audited.has(issue.date),issue.date);
console.log('Reviewed',audited.size);
