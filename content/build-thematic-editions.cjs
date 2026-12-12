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
const all = archive.concat(editions);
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
  const bankId = typeof question === 'string' ? question : question.bankId;
  const row = bankId ? bank.get(bankId) : [
    edition.epoch, '', '', question.difficulty, 'edition:' + question.id, question.prompt,
    '', question.options, question.clue, question.explanation, question.source];
  assert.ok(row,`${edition.id}: unknown bank item ${question}`);
  const [epoch,,,originalDifficulty,id,originalPrompt,subject,originalOptions,originalClue,originalExplanation,originalSource] = row;
  const difficulty = bankId && question.difficulty ? question.difficulty : originalDifficulty;
  const edit = editorialEdits.get(id);
  editorialEdits.delete(id);
  const {prompt=originalPrompt,options=originalOptions,clue=originalClue,
    explanation=originalExplanation,source=originalSource} = edit || {};
  assert.ok(epoch===edition.epoch && Object.hasOwn(totals,difficulty),`${edition.id}: ${id} epoch or difficulty`);
  assert.ok(bankId || slug.test(question.id),`${edition.id}: ${id} invalid id`);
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
  assert.ok(['early','classic','postclassic','modern','late'].includes(epoch) && region?.trim(),id);
  assert.ok(fact?.trim() && [...fact].length<=450 && hasSource(source),`${id}: fact or source`);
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
if (!allowIncomplete) assert.equal(editorialEdits.size,0,'Unused thematic question edits');

fs.writeFileSync(path.join(web,'thematic-editions.js'),
  '/* Generated by content/build-thematic-editions.cjs. */\nwindow.thematicArchive = ' +
  JSON.stringify(archive,null,2) + ';\nwindow.thematicEditions = ' + JSON.stringify(editions,null,2) + ';\n');
console.log({archive:archive.length,editions:editions.length,questions:all.length*10,reused,authored:all.length*10-reused,...totals});
