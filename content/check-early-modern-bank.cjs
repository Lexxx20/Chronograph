'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const web = path.join(__dirname, '../web');
const dataFiles = ['events', 'facts', 'extra-history', 'story-history', 'daily-editions',
  'context-facts', 'balance-facts', 'reference-sources'];
const context = vm.createContext({
  window: { addEventListener() {} },
  navigator: {},
  document: { querySelector() {} },
});
for (const name of dataFiles) {
  vm.runInContext(fs.readFileSync(path.join(web, name + '.js'), 'utf8'), context);
}
const main = fs.readFileSync(path.join(web, 'app.js'), 'utf8');
const end = main.indexOf('const MAX_LEVEL');
assert.ok(end > 0, 'Cannot locate the question bank and round picker');
vm.runInContext(main.slice(0, end), context);

const { bank, regions, topics, inTopic, pickRound, mix, personPrompt } = vm.runInContext(
  '({bank, regions, topics, inTopic, pickRound, mix, personPrompt})', context);
const nineteenth = process.argv.includes('--nineteenth');
const stem = nineteenth ? 'nineteenth-century' : 'early-modern';
const [from, to] = nineteenth ? [1801, 1900] : [1501, 1800];
const editorialArchive = nineteenth ? [] :
  JSON.parse(fs.readFileSync(path.join(__dirname, 'early-modern-archive.json'), 'utf8'));
const archivedIdentities = new Set(editorialArchive.map(entry => entry.question + '|' + (entry.subject || '')));
assert.equal(archivedIdentities.size, editorialArchive.length, 'Duplicate editorial archive entries');
const current = bank.filter(q => q.event.year >= from && q.event.year <= to);
for (const identity of archivedIdentities) {
  assert.equal(current.filter(q => q.identity === identity).length, 1, identity);
}
const existing = current.filter(q => !archivedIdentities.has(q.identity));
const supplementPath = process.argv.find(arg => arg.startsWith('--supplement='))?.slice(13) ||
  path.join(__dirname, stem + '-additions.psv');
const supplement = fs.existsSync(supplementPath) ? fs.readFileSync(supplementPath, 'utf8').trim() : '';
const normalize = value => value.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const knownPrompts = new Set(current.map(q => normalize(q.prompt + ' ' + (q.subject || ''))));
const newIds = new Set();
const levels = new Set(mix.map(([level]) => level));
const additions = supplement ? supplement.split(/\r?\n/).map((line, index) => {
  const [yearText, region, tagText, difficulty, id, prompt, answer, b, c, d, clue, note, source] = line.split('|');
  const year = Number(yearText);
  const tags = tagText?.split(',');
  const options = [answer, b, c, d];
  const label = id || 'row ' + (index + 1);
  assert.ok(line.split('|').length === 13 && line.split('|').every(Boolean), label);
  assert.ok(Number.isInteger(year) && year >= from && year <= to, label);
  assert.ok(region !== 'all' && Object.hasOwn(regions, region), label);
  assert.ok(tags.length === new Set(tags).size && tags.every(tag => tag !== 'all' && Object.hasOwn(topics, tag)), label);
  assert.ok(levels.has(difficulty) && /^[a-z0-9-]+$/.test(id) && !newIds.has(id), label);
  assert.ok(prompt.endsWith('?') && !knownPrompts.has(normalize(prompt)), 'Duplicate prompt: ' + label);
  assert.equal(new Set(options.map(normalize)).size, 4, label);
  assert.ok([...note].length <= 280 && new URL(source).protocol === 'https:', label);
  assert.ok(!/в каком году|в каком десятилетии|к какому десятилетию/iu.test(prompt), label);
  knownPrompts.add(normalize(prompt));
  newIds.add(id);
  return { event: { id: 'editorial:' + id, region, year, title: '' }, editorialTags: tags,
    difficulty, identity: 'editorial:' + id, prompt, options, clue, editorialNote: note,
    editorialSource: source, personQuestion: personPrompt.test(prompt) };
}) : [];
const active = [...existing, ...additions];
const matchesTopic = (q, topic) => q.editorialTags?.includes(topic) ?? inTopic(q.event, topic);
if (process.argv.includes('--export')) {
  const { eventReferences, referenceNotes, referenceSources } = context.window;
  const fields = ['year', 'region', 'topics', 'difficulty', 'identity', 'question', 'subject',
    'correct', 'option2', 'option3', 'option4', 'hint', 'note', 'source'];
  const rows = active.map(q => {
    const note = referenceNotes.find(([pattern]) => pattern.test(q.event.title));
    const reference = eventReferences.get(q.event.title);
    const source = q.editorialSource || note?.[2] || reference?.[1] ||
      referenceSources.find(([pattern]) => pattern.test(q.event.title))?.[1] || '';
    const tags = Object.keys(topics).filter(key => key !== 'all' && matchesTopic(q, key));
    return [q.event.year, q.event.region, tags.join(','), q.difficulty, q.identity, q.prompt,
      q.subject || '', ...q.options, q.clue, q.editorialNote || note?.[1] || reference?.[0] || q.explanation || '', source];
  });
  assert.ok(rows.every(row => row.length === fields.length &&
    row.every(value => !/[\t\r\n]/.test(String(value)))));
  fs.writeFileSync(path.join(__dirname, stem + '.tsv'),
    [fields, ...rows].map(row => row.join('\t')).join('\n') + '\n');
}

function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const results = [];
let readyBefore = 0;
const trials = Number(process.argv.find(arg => arg.startsWith('--trials='))?.slice(9) || 100);
assert.ok(Number.isInteger(trials) && trials > 0, 'Invalid number of trials');
for (const [region, regionLabel] of Object.entries(regions).filter(([key]) => key !== 'all')) {
  for (const [topic, topicLabel] of Object.entries(topics).filter(([key]) => key !== 'all')) {
    const candidates = active.filter(q => q.event.region === region && matchesTopic(q, topic));
    const before = current.filter(q => q.event.region === region && inTopic(q.event, topic));
    if (mix.every(([level, quota]) => before.filter(q => q.difficulty === level).length >= quota * 7)) {
      readyBefore++;
    }
    const counts = mix.map(([level]) => candidates.filter(q => q.difficulty === level).length);
    const missing = mix.map(([, quota], index) => Math.max(0, quota * 7 - counts[index]));
    let best = 0;
    let passes = 0;
    for (let seed = 1; seed <= trials; seed++) {
      const random = randomFor(seed);
      const seen = new Set();
      let played = 0;
      while (played < 7) {
        const round = pickRound(candidates.filter(q => !seen.has(q.identity)), random);
        if (!round) break;
        assert.equal(round.length, 10);
        for (const [level, quota] of mix) {
          assert.equal(round.filter(q => q.difficulty === level).length, quota);
        }
        assert.ok(round.every((q, index) => !index || q.difficulty !== round[index - 1].difficulty));
        for (const question of round) {
          assert.ok(question.event.year >= from && question.event.year <= to &&
            question.event.region === region && matchesTopic(question, topic), question.identity);
          assert.ok(!seen.has(question.identity), question.identity);
          seen.add(question.identity);
        }
        played++;
      }
      best = Math.max(best, played);
      if (played === 7) passes++;
    }
    results.push({ region: region === 'ru' ? 'Россия' : regionLabel, topic: topicLabel, counts: counts.join('/'),
      missing: missing.join('/'), best, passes });
  }
}
console.table(results);
console.log({ before: current.length, active: active.length, archived: current.length - existing.length,
  additions: additions.length,
  pools: results.length, passQuotaBefore: readyBefore,
  passQuota: results.filter(row => row.missing === '0/0/0').length,
  passSeven: results.filter(row => row.passes > 0).length,
  passAllTrials: results.filter(row => row.passes === trials).length,
  trialsPerPool: trials });
if (results.some(row => row.passes !== trials)) process.exitCode = 1;
