'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const web = path.join(__dirname, '../web');
const runtime = vm.createContext({window:{addEventListener() {}}, document:{querySelector() {}}, navigator:{},
  testAllEpochs:process.argv.includes('--all')});
for (const name of ['events', 'facts', 'extra-history', 'story-history', 'daily-facts', 'context-facts',
  'balance-facts', 'reference-sources', 'epoch-bank']) {
  vm.runInContext(fs.readFileSync(path.join(web, name + '.js'), 'utf8'), runtime);
}
const app = fs.readFileSync(path.join(web, 'app.js'), 'utf8');
vm.runInContext(app.slice(0, app.indexOf('const MAX_LEVEL')) +
  app.slice(app.indexOf('function periodBounds'), app.indexOf('function streak')), runtime);
assert.equal(vm.runInContext('settings.epoch', runtime), 'all');
const results = vm.runInContext(`(() => {
  const results = [];
  for (const [epoch, region, topic] of [
    ...(testAllEpochs ? ['classic','postclassic','modern','late'] : ['classic']).flatMap(epoch =>
      Object.keys(epochRegions[epoch]).filter(region => region !== 'all').flatMap(region =>
        Object.keys(epochTopics[epoch] || topics).slice(1).map(topic => [epoch, region, topic]))),
    ...Object.keys(epochTopics.early).slice(1).map(topic => ['early', 'all', topic])
  ]) {
    let passed = 0;
    for (let seed = 1; seed <= 100; seed++) {
      questionHistory.clear();
      const random = dailyRandom(seed * 1237);
      let completed = 0;
      for (; completed < 7; completed++) {
        const {picked, extra} = planRound({epoch, region, topic}, null, random);
        if (!picked) break;
        if (extra || picked.length !== 10 || picked.some((q,i) =>
          q.epoch !== epoch || region !== 'all' && !q.regions.includes(region) ||
          !topic.split('+').some(tag=>q.tags.includes(tag)) || q.difficulty !== roundOrder[i] ||
          questionHistory.has(q.identity))) throw Error('Invalid round ' + [epoch, region, topic]);
        for (const q of picked) questionHistory.set(q.identity, dayNumber());
      }
      if (completed === 7) passed++;
    }
    results.push({epoch, region, topic, passed});
  }
  return results;
})()`, runtime);
const failures = results.filter(row => row.passed !== 100);
if (failures.length) console.table(failures);
console.log({passing: results.length - failures.length, pools: results.length, trialsPerPool: 100});
if (failures.length) process.exitCode = 1;
