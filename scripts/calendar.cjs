'use strict';
// Read only the packaged data. Some dates are defined by their slot, not a JSON field.
const assert = require('node:assert/strict');
const target = process.argv[2];
if (process.argv.length > 3 || (target !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(target))) {
  console.error('Usage: node scripts/calendar.cjs [YYYY-MM-DD]');
  process.exit(2);
}
global.window = {};
require('../web/thematic-editions.js');
require('../web/weekly-data.js');
const {thematicArchive, thematicEditions, weeklyIssues} = window;
const weeks = new Map([['2026-12-13', 'earlier']]); // Pilot in web/weekly.js.
for (const issue of weeklyIssues) {
  assert(!weeks.has(issue.date), 'Duplicate week ' + issue.date);
  weeks.set(issue.date, issue.kind);
}
const titles = {earlier:'Что было раньше?', myth:'Правда или миф?'};
const rows = [];
const start = Date.UTC(2026, 11, 12); // firstThematicDay in web/app.js.
for (const [i, issue] of thematicArchive.concat(thematicEditions).entries()) {
  const date = new Date(start + (i - thematicArchive.length) * 86400000).toISOString().slice(0, 10);
  if (issue.date) assert.equal(issue.date, date, issue.id);
  rows.push([date, 'День', issue.id, issue.title]);
}
for (const [date, kind] of weeks) {
  assert(Object.hasOwn(titles, kind), 'Unknown weekly format ' + kind);
  rows.push([date, 'Неделя', kind, titles[kind]]);
}
const selected = rows.filter(row => !target || row[0] === target);
if (!selected.length) {
  console.error('В этой сборке нет выпуска за ' + target);
  process.exitCode = 1;
} else {
  selected.sort((a, b) => a[0].localeCompare(b[0]));
  console.log(selected.map(row => row.join('\t')).join('\n'));
}
