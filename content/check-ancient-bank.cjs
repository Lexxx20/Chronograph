const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const postclassic = process.argv[2] === '--postclassic';
const indiaWarOnly = process.argv[2] === '--india-war';
const bankPath = postclassic
  ? process.argv[3] || path.join(__dirname, 'postclassic.tsv')
  : (indiaWarOnly ? process.argv[3] : process.argv[2]) || path.join(__dirname, 'ancient-world.tsv');
const [, ...bank] = fs.readFileSync(bankPath, 'utf8').trim().split(/\r?\n/);
const rows = bank.map(line => line.split('\t'));
const ids = new Set();
const prompts = new Set();
const roundTarget = 7;
const order = ['easy', 'medium', 'easy', 'hard', 'easy', 'medium', 'easy', 'hard', 'easy', 'medium'];
const quotas = { easy: 5, medium: 3, hard: 2 };
const classicTopics = ['state', 'war', 'culture', 'discovery', 'people', 'trivia'];
const earlyTopics = [['state'], ['writing', 'belief'], ['build'], ['life']];
const classicRegions = ['grecoroman', 'egypt', 'persia', 'india', 'china', 'mesoamerica'];
const postclassicTopics = ['state', 'war', 'culture', 'discovery', 'people', 'life'];
const postclassicRegions = ['europe', 'rus', 'mena', 'asia', 'africa', 'america'];
const regionalEpoch = postclassic ? 'postclassic' : 'classic';
const regionalTopics = postclassic ? postclassicTopics : classicTopics;
const regionalRegions = postclassic ? postclassicRegions : classicRegions;
const normalize = value => value.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

for (const [level, count] of Object.entries(quotas)) {
  assert.equal(order.filter(item => item === level).length, count, level);
}
assert.equal(order.length, Object.values(quotas).reduce((total, count) => total + count, 0));
assert.ok(order.every((level, index) => !index || level !== order[index - 1]));

for (const row of rows) {
  const [epoch, region, topics, level, id, question, answer, b, c, d, , note, source] = row;
  assert.ok(row.length === 13 && row.every(Boolean), id);
  const normalized = normalize(question);
  assert.ok(!ids.has(id) && !prompts.has(normalized), 'Duplicate: ' + id);
  ids.add(id);
  prompts.add(normalized);
  assert.ok(Object.hasOwn(quotas, level), id);
  const regionTags = region.split(',');
  assert.equal(new Set(regionTags).size, regionTags.length, id);
  assert.ok((!postclassic && epoch === 'early') || (epoch === regionalEpoch && regionTags.every(item => regionalRegions.includes(item))), id);
  const allowedTopics = epoch === 'early' ? earlyTopics.flat() : regionalTopics;
  const topicTags = topics.split(',');
  assert.equal(new Set(topicTags).size, topicTags.length, id);
  assert.ok(topicTags.every(topic => allowedTopics.includes(topic)), id);
  const choices = [answer, b, c, d].map(normalize);
  assert.ok(choices.every(Boolean) && new Set(choices).size === 4, id);
  assert.ok(question.endsWith('?') && [...note].length <= 280, id);
  assert.equal(new URL(source).protocol, 'https:', id);
}

const pools = [
  ...(postclassic ? [] : earlyTopics).map(topics => ['early/' + topics.join('+'), rows.filter(row =>
    row[0] === 'early' && row[2].split(',').some(topic => topics.includes(topic)))]),
  ...regionalRegions.flatMap(region => regionalTopics.map(topic => [region + '/' + topic,
    rows.filter(row => row[0] === regionalEpoch && row[1].split(',').includes(region) && row[2].split(',').includes(topic))])),
];
const results = pools.filter(([pool]) => !indiaWarOnly || pool === 'india/war').map(([pool, questions]) => {
  const byLevel = Object.fromEntries(Object.keys(quotas).map(level =>
    [level, questions.filter(row => row[3] === level)]));
  const counts = Object.fromEntries(Object.entries(byLevel).map(([level, entries]) => [level, entries.length]));
  const rounds = Math.min(...Object.keys(quotas).map(level => Math.floor(counts[level] / quotas[level])));
  const asked = new Set();
  for (let round = 0; round < Math.min(rounds, roundTarget); round++) {
    for (const level of order) {
      const row = byLevel[level].pop();
      assert.ok(row && !asked.has(row[4]), pool);
      asked.add(row[4]);
    }
  }
  const deficit = Object.keys(quotas).map(level => Math.max(0, roundTarget * quotas[level] - counts[level]));
  return { pool, ...counts, rounds, missing: deficit.join('/') };
});
console.table(results);
const passing = results.filter(result => result.rounds >= roundTarget).length;
console.log({ questions: rows.length, passing, pools: results.length });
if (passing !== results.length) process.exitCode = 1;
