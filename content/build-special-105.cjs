'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const issues = require('./special-105.json').concat(require('./special-106.json'));
const file = path.resolve(__dirname, '../web/special-issues.js');
const unique = new Set();
const normalize = s => s.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g,' ');
function once(s) {
  assert(!unique.has(normalize(s)), s);
  unique.add(normalize(s));
}
const levels = ['easy','medium','hard'];
const distribution = [...Array(5).fill('easy'),...Array(3).fill('medium'),'hard','hard'];
assert.equal(issues.length,24);
assert(!/[<>]/.test(JSON.stringify(issues)));
let variants = 0;
for (const d of issues) {
  once(d.id);
  for (const s of [d.title,d.label,d.epoch,d.region,d.fact,d.source]) assert(s && s.trim(),d.id);
  assert.deepEqual(d.questions.map(q=>q[1]), distribution);
  assert.deepEqual(d.reserve.map(q=>q[1]), levels);
  for (const [id,,prompt,options,hint,note,url] of d.questions.concat(d.reserve)) {
    once(id);
    once(prompt);
    assert.equal(options.length,4);
    assert.equal(new Set(options.map(normalize)).size,4);
    for(const s of [prompt,...options,hint,note]) assert(s.trim(),id);
    assert(note.length<=280,id);
    assert.equal(new URL(url).protocol,'https:');
  }
  for(const a of [-1,0,1,2,3,4]) for(const b of [-1,5,6,7]) for(const c of [-1,8,9]) {
    const round = d.questions.slice();
    [a,b,c].forEach((i,j)=>{if(i>=0)round[i]=d.reserve[j];});
    assert.deepEqual(round.map(q=>q[1]),distribution);
    assert.equal(new Set(round.map(q=>normalize(q[3][0]))).size,10,d.id);
    variants++;
  }
}
const js = "'use strict';\nwindow.specialIssues105 = " + JSON.stringify(issues,null,2) + ';\n';
if(process.argv.includes('--check')) assert(fs.readFileSync(file,'utf8')===js,'Rebuild special-issues.js');
else fs.writeFileSync(file,js);
console.log(issues.length+' special issues / '+variants+' round variants OK');
