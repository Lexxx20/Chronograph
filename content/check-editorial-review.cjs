'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {attach, fingerprints, keyOf} = require('./editorial-review.cjs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chronograph-ledger-'));
const file = path.join(tmp, 'sample.jsonl');
try {
  const bank = {id:'one', position:15, question:'Что?', options:['А','Б','В','Г'],
    source:'https://example.org/1', clue:'Признак', note:'Контекст'};
  const main = {...bank, date:'2027-01-17', edition:'winter', title:'Выпуск', position:'1'};
  const reserve = {...main, id:'two', position:'З1'};
  const fact = {date:main.date, edition:main.edition, position:'Ф', id:'three', question:'Факт'};
  const original = [bank, main, reserve, fact];
  const art = new Map([['winter', {caption:'Описание', data:'sample'}]]);
  const versions = fingerprints(original, art);
  const records = original.map(q => JSON.stringify({
    id:q.id, date:q.date, digest:versions.get(keyOf(q)),
    reviewed:'2026-12-13', comment:'Сверка', sourceRead:q.id==='one'
  }));
  fs.writeFileSync(file, records.join('\n')+'\n');
  const check = (rows, visuals = art) => attach(rows, visuals, file);
  const rows = structuredClone(original);
  assert.deepEqual(check(rows), {reviewed:4, sourceRead:2, stale:0, pending:0, missing:0});
  rows[0].options = ['А','Б','В','Д'];
  assert.equal(check(rows).stale, 1);
  assert.equal(rows[0].review, undefined);
  assert.equal(rows[0].needsReview, true);
  assert.equal(rows[1].review.sourceRead, true);
  rows[0].options = bank.options;
  assert.equal(check(rows).stale, 0);
  assert.equal(rows[0].needsReview, undefined);
  rows[0].source += '/changed';
  assert.equal(check(rows).stale, 1);
  for (const [index,field] of [[1,'title'],[1,'subtitle'],[1,'note'],[2,'clue'],[3,'question']]) {
    const sample = structuredClone(original);
    sample[index][field] += '!';
    assert.equal(check(sample).stale, 3);
    assert.ok(sample[0].review);
    assert.ok(sample.slice(1).every(q=>q.needsReview && !q.review));
  }
  assert.equal(check(structuredClone(original), new Map([['winter',{data:'new'}]])).stale, 3);
  assert.equal(check([{...bank,id:'unknown'}, ...structuredClone(original)]).pending, 1);
  assert.equal(check([structuredClone(bank)]).missing, 3);
  assert.throws(()=>check([bank,bank]), /Duplicate editorial/);
  const linked=records.map(s=>JSON.parse(s));
  Object.assign(linked[1],{sourceRead:false,bankDigest:linked[0].digest,crossChecked:'2026-12-17'});
  fs.writeFileSync(file,linked.map(r=>JSON.stringify(r)).join('\n')+'\n');
  assert.equal(check(structuredClone(original)).sourceViaBank,1);
  const updated=structuredClone(original);
  updated[0].note='Уточнение';
  assert.equal(check(updated).stale,2);
  assert.equal(check(structuredClone(original.slice(1))).stale,1);
  fs.appendFileSync(file,records[0]+'\n');
  assert.throws(()=>check(original),/duplicate review/);
  console.log('Проверены изменения вариантов, источника, контекста дня, иллюстрации и повторные записи.');
} finally {
  if (fs.existsSync(file)) fs.unlinkSync(file);
  fs.rmdirSync(tmp);
}
