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
console.log(seen.size,'distinct weekly pairs');
