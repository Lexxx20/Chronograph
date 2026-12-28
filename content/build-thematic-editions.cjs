'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const web = path.resolve(__dirname, '../web');
const allowIncomplete = process.argv.includes('--preview-incomplete');
function readShelf(name) {
  const file = path.join(__dirname, 'thematic-' + name + '.json');
  if (!fs.existsSync(file) && allowIncomplete) return [];
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function interleave(shelves) {
  return Array.from({length:Math.max(...shelves.map(shelf=>shelf.length))},(_,index)=>
    shelves.flatMap(shelf=>shelf[index] ? [shelf[index]] : [])).flat();
}
const archive = interleave(['archive-ancient','archive-modern'].map(readShelf));
const firstSeason = readShelf('vikings').concat(interleave(['ancient','postclassic','modern'].map(readShelf)));
const nextSeason = readShelf('february');
const editions = firstSeason.concat(nextSeason);
if (!allowIncomplete) {
  assert.equal(archive.length,10,'Archived issues');
  assert.equal(firstSeason.length,60,'Original scheduled issues');
  assert.equal(nextSeason.length,60,'Issues starting February 10');
}
// Exchange the 11 and 22 December issues while keeping both in the calendar.
const pompeiiIndex = firstSeason.findIndex(edition=>edition.id==='pompeii-city');
const indiaIndex = archive.findIndex(edition=>edition.id==='indian-rebellion');
if (!allowIncomplete) assert.ok(pompeiiIndex>=0 && indiaIndex>=0,'December schedule change');
if (pompeiiIndex>=0 && indiaIndex>=0) {
  const india = archive[indiaIndex];
  archive[indiaIndex] = editions[pompeiiIndex];
  editions[pompeiiIndex] = india;
}
// Keep the accepted December 13 issue. Space out the other Egyptian issues.
for (const [left,right] of [
  ['egyptian-afterlife','railways-century'],
  ['alexandrian-science','korea-dynasties'],
  ['egypt-building','mexico-republic']
]) {
  const a = editions.findIndex(d=>d.id===left);
  const b = editions.findIndex(d=>d.id===right);
  if (allowIncomplete && (a<0 || b<0)) continue;
  assert.ok(a>=0 && b>=0, left);
  [editions[a], editions[b]] = [editions[b], editions[a]];
}
// Fixed dates override the rotation. Fill vacated slots and extend the season
// with displaced editions, keeping the rest of the calendar in place.
const calendar = readShelf('calendar').concat(readShelf('summer'));
// July 1 through 4 are occupied by moves from the original schedule.
const continuation=calendar.filter(d=>d.date>'2027-07-04').sort((a,b)=>a.date.localeCompare(b.date));
const fixedDates = new Map(calendar.filter(d=>d.date<='2027-06-30').map(issue=>[issue.date,issue]));
assert.equal(calendar.length, fixedDates.size+continuation.length, 'Duplicate calendar date');
for (const [date,id] of Object.entries({
  '2026-12-20':'american-revolution',
  '2026-12-25':'peter-reforms',
  '2026-12-30':'napoleonic-europe',
  '2027-01-09':'germany-unification'
})) {
  const issue = editions.find(d=>d.id===id);
  if (!issue && allowIncomplete) continue;
  assert.ok(issue && !fixedDates.has(date),date);
  fixedDates.set(date,issue);
}
const scheduled = new Set(fixedDates.values());
const deferred = [];
const slots = [];
const start = Date.UTC(2026,11,12);
const end = editions.length + calendar.length - continuation.length;
for (let i=0;i<end;i++) {
  const date = new Date(start + i*86400000).toISOString().slice(0,10);
  const old = editions[i];
  const pinned = fixedDates.get(date);
  if (pinned) {
    if (old && !scheduled.has(old)) deferred.push(old);
    editions[i] = pinned;
    fixedDates.delete(date);
  } else if (!old || scheduled.has(old)) slots.push(i);
}
assert.equal(fixedDates.size,0,'Date outside continuous calendar');
assert.equal(deferred.length,slots.length);
for (const [i,slot] of slots.entries()) editions[slot] = deferred[i];
if (!allowIncomplete || editions.length>=201) require('./holiday-calendar.cjs').schedule(editions,readShelf('holidays'));
for (const day of continuation) {
  assert.equal(day.date, new Date(start+editions.length*86400000).toISOString().slice(0,10));
  editions.push(day);
}
// Keep the reviewed text independent of later edits to the free bank.
const scopes=require('./h2-schedule.json');
const secondHalf=require('./H2-draft.json').filter(x=>x.questions);
assert.equal(secondHalf.length,180);
assert.equal(Object.keys(scopes).length,secondHalf.length);
for (const day of secondHalf) {
  assert.equal(day.date,new Date(start+editions.length*86400000).toISOString().slice(0,10));
  const [epoch,region]=scopes[day.date];
  const {date,title,questions,reserve,fact,source}=day;
  editions.push({id:'day-'+date,date,title,epoch,region,questions,reserve,fact,source});
}
// Exchange the two requested slots after the seasonal rotation, without shifting any other day.
const decemberSlot = (Date.parse('2026-12-18')-start)/86400000;
const aprilSlot = (Date.parse('2027-04-24')-start)/86400000;
if (!allowIncomplete || editions[aprilSlot]?.id==='inca-empire') {
  const spain=editions[decemberSlot], incas=editions[aprilSlot];
  assert.equal(spain.id,'spain-golden-age');
  assert.equal(incas.id,'inca-empire');
  editions[decemberSlot]={...incas,date:'2026-12-18'};
  editions[aprilSlot]={...spain,date:'2027-04-24'};
}
require('./holiday-additions.cjs').applyHolidays(editions,start);
const prior = require('./daily-2028.json');
assert.equal(prior.length,271);
const pilot = require('./daily-2029.json');
assert.equal(pilot.length,120);
const extension = prior.concat(pilot);
const extensionIds = new Set(extension.map(d=>d.id));
for(const day of extension) {
  assert.equal(day.date,new Date(start+editions.length*86400000).toISOString().slice(0,10));
  const {holiday,...issue}=day;
  editions.push(holiday ? {...issue,subtitle:holiday} : issue);
}
const all = archive.concat(editions);
// The archive starts on December 2 and is already played. Check upcoming issues only.
const ancientEgypt = new Set(["egyptian-pyramids","egyptian-afterlife","alexandrian-science","egypt-pharaohs","egypt-building"]);
const egyptMonths = new Set();
for (const [index,issue] of editions.entries()) {
  if (!ancientEgypt.has(issue.id)) continue;
  const month = new Date(Date.UTC(2026,11,12+index)).toISOString().slice(0,7);
  assert.ok(!egyptMonths.has(month), `Two ancient Egypt issues in ${month}`);
  egyptMonths.add(month);
}
const supplementalReserves = new Map();
for (const name of ['reserve-ancient','reserve-postclassic','reserve-modern']) {
  const file = path.join(__dirname,'thematic-'+name+'.json');
  if (!fs.existsSync(file) && allowIncomplete) continue;
  for (const [id,items] of Object.entries(JSON.parse(fs.readFileSync(file,'utf8')))) {
    assert.ok(!supplementalReserves.has(id) && all.some(edition=>edition.id===id),`Unknown or duplicate reserve list: ${id}`);
    supplementalReserves.set(id,items);
  }
}

const {window: {epochRows}} = vm.runInNewContext(
  fs.readFileSync(path.join(web, 'epoch-bank.js'), 'utf8') + '\n({window})', {window:{}});
const bank = new Map(epochRows.map(row=>[row[4],row]));
const editorialEdits = new Map(Object.entries(JSON.parse(fs.readFileSync(
  path.join(__dirname,'thematic-question-edits.json'),'utf8'))));
const order = ['easy','medium','easy','hard','easy','medium','easy','hard','easy','medium'];
const seenEditions = new Set();
const seenTitles = new Set();
const seenQuestions = new Set();
const seenPrompts = new Set();
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const exactDate = /в каком году|в каком десятилетии|к какому десятилетию|назовите год/iu;
const normalize = value => value.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const hasSource = value => typeof value === 'string' && URL.canParse(value) && new URL(value).protocol === 'https:';
let reused = 0;
const totals = {easy:0,medium:0,hard:0};

function checkedQuestion(question, edition, reserve = false) {
  const inline=Array.isArray(question);
  const bankId = typeof question === 'string' ? question : question.bankId;
  const row = bankId ? bank.get(bankId) : inline ? [edition.epoch,'','',question[1],question[0],question[2],'',...question.slice(3)] : [
    edition.epoch, '', '', question.difficulty, 'edition:' + question.id, question.prompt,
    '', question.options, question.clue, question.explanation, question.source];
  assert.ok(row,`${edition.id}: unknown bank item ${question}`);
  const [epoch,,,originalDifficulty,id,originalPrompt,subject,originalOptions,originalClue,originalExplanation,originalSource] = row;
  const difficulty = bankId && question.difficulty ? question.difficulty : originalDifficulty;
  const edit = editorialEdits.get(id);
  editorialEdits.delete(id);
  const {prompt=originalPrompt,options=originalOptions,clue=originalClue,
    explanation=originalExplanation,source=originalSource} = edit || {};
  assert.ok((epoch===edition.epoch || (bankId && edition.epoch==='all' && extensionIds.has(edition.id))) && Object.hasOwn(totals,difficulty),`${edition.id}: ${id} epoch or difficulty`);
  assert.ok(bankId || (inline ? typeof id==='string' && id.trim() : slug.test(question.id)),`${edition.id}: ${id} invalid id`);
  assert.ok(prompt?.endsWith('?') && !exactDate.test(prompt),`${edition.id}: ${id} prompt`);
  if (edition.id==='industry-world-fairs' || /всемирн[а-яё]+ выставк/iu.test(prompt)) {
    assert.ok(/\b\d{4}\b/.test(prompt),`${edition.id}: ${id} exhibition year missing`);
  }
  assert.ok(Array.isArray(options) && options.length===4 && new Set(options.map(normalize)).size===4 &&
    options.every(option=>normalize(option)),`${edition.id}: ${id} options`);
  assert.ok(clue?.trim() && explanation?.trim() && [...explanation].length<=280 && hasSource(source),
    `${edition.id}: ${id} clue, explanation or source`);
  const signature = normalize(prompt + ' ' + subject);
  assert.ok(!seenQuestions.has(id) && !seenPrompts.has(signature),`${edition.id}: repeated question ${id}`);
  seenQuestions.add(id);
  seenPrompts.add(signature);
  if (!reserve) {
    totals[difficulty]++;
    if (bankId) reused++;
  }
  const unchanged = bankId && !edit && difficulty===originalDifficulty;
  assert.ok(unchanged || !subject, `${edition.id}: an edited question must be self-contained`);
  return {difficulty,answer:normalize(options[0]),value:unchanged ? id : [id,difficulty,prompt,options,clue,explanation,source]};
}

for (const edition of all) {
  const {id,title,epoch,region,fact,source,questions,reserve=[]} = edition;
  assert.ok(slug.test(id) && !seenEditions.has(id) && title?.trim() && !seenTitles.has(normalize(title)),id);
  assert.ok(['early','classic','postclassic','modern','late','all'].includes(epoch) && region?.trim(),id);
  assert.ok(fact?.trim() && [...fact].length<=550 && hasSource(source),`${id}: fact or source`);
  assert.ok(!/\b[A-Z]{1,5}&[A-Z]{1,5}\b/.test(fact), id + ': spell out the abbreviation in the fact');
  assert.equal(questions.length,order.length,id);
  seenEditions.add(id);
  seenTitles.add(normalize(title));
  const items = questions.map(question=>checkedQuestion(question,edition));
  assert.equal(new Set(items.map(item=>item.answer)).size,order.length,`${id}: repeated correct answer`);
  edition.questions = order.map(level=>{
    const index = items.findIndex(item=>item.difficulty===level);
    assert.ok(index>=0,`${id}: quota for ${level}`);
    return items.splice(index,1)[0].value;
  });
  const checkedReserves = reserve.concat(supplementalReserves.get(id) || [])
    .map(question=>checkedQuestion(question,edition,true));
  if (!allowIncomplete) {
    for (const level of new Set(order)) {
      assert.ok(checkedReserves.some(question=>question.difficulty===level),`${id}: missing ${level} replacement`);
    }
  }
  edition.reserve = checkedReserves.map(question=>question.value);
}
if (!allowIncomplete) assert.equal(editorialEdits.size,0,`Unused thematic question edits: ${[...editorialEdits.keys()]}`);

require('./check-art.cjs')(all);
fs.writeFileSync(path.join(web,'thematic-editions.js'),
  '/* Generated by content/build-thematic-editions.cjs. */\nwindow.thematicArchive = ' +
  JSON.stringify(archive,null,2) + ';\nwindow.thematicEditions = ' + JSON.stringify(editions,null,2) + ';\n');
console.log({archive:archive.length,editions:editions.length,questions:all.length*10,reused,authored:all.length*10-reused,...totals});
