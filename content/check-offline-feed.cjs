'use strict';
// Run with Node, Playwright and Chromium. No build, published feed or network access required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {chromium} = require('playwright');
const {hash, makePatch} = require('./feed-patch.cjs');
const web = name => fs.readFileSync(path.join(__dirname, '../web', name), 'utf8');
const bytes = value => Buffer.from(JSON.stringify(value));
const origin = 'http://localhost';
const root = origin + '/feed/';

// Keep the archive length even to preserve the visual rotation. Include every
// bank row referenced by these editions, including the simulated new days.
const window = {};
for (const name of ['epoch-bank.js', 'thematic-editions.js']) vm.runInNewContext(web(name), {window});
const archive = window.thematicArchive.slice(0, 2);
const days = window.thematicEditions.slice(0, 6);
const used = new Set(archive.concat(days).flatMap(day => day.questions.concat(day.reserve)));
const rows = window.epochRows.filter(row => used.has(row[4]));
const images = new Map();
function fixture(version, count, textVersion = version, replacement) {
  const full = structuredClone({format:1, rows, archive, editions:days.slice(0, count)});
  if (textVersion) {
    full.editions[0].fact += ' (' + textVersion + ')';
    full.rows[0][9] += ' (' + textVersion + ')';
  }
  if (replacement) full.editions[0].visual = structuredClone(replacement);
  const split = structuredClone(full);
  for (const {visual} of split.archive.concat(split.editions)) {
    const data = Buffer.from(visual.data, 'base64');
    visual.data = hash(data);
    images.set(visual.data + '.webp', data);
  }
  return {version, full, split, sha256:hash(bytes(full)), splitHash:hash(bytes(split))};
}
const bundled = fixture(0, 2);
const text = fixture(1, 2);
const added = fixture(2, 3);
const skipped = fixture(3, 3);
const next = fixture(4, 4);
const later = fixture(5, 5);
const last = fixture(6, 6);
const replacement = window.thematicEditions.slice(6).find(day =>
  day.visual.question === null && !images.has(hash(Buffer.from(day.visual.data, 'base64')) + '.webp'));
const revised = fixture(7, 6, last.version, replacement.visual);
const image = (pack, index = -1) => pack.split.editions.at(index).visual.data + '.webp';

const requests = [];
let files, offline;
function mockRelease(pack, ...bases) {
  files = new Map(images);
  const patches = bases.map(base => {
    const patch = makePatch(base.split, pack.split);
    const sha256 = hash(patch);
    files.set(sha256 + '.json', patch);
    return {from:base.splitHash, sha256, size:patch.length};
  });
  const {version, sha256} = pack;
  const split = {format:1, version, sha256:pack.splitHash, patches};
  files.set('latest.json', require('./feed-test-key.cjs').signed({split:{...split,version:50139926792+version}}));
  files.set(pack.splitHash + '.json', bytes(pack.split));
  files.set(sha256 + '.json', bytes(pack.full));
  return patches.map(p => p.sha256 + '.json');
}

async function serve(route) {
  const url = route.request().url();
  if (url === origin + '/') {
    return route.fulfill({contentType:'text/html', body:'<!doctype html><meta charset="utf-8"><script src="/content-feed.js"></script>'});
  }
  if (url === origin + '/content-feed.js') {
    return route.fulfill({contentType:'text/javascript', body:require('./feed-test-key.cjs').client(web('content-feed.js'))});
  }
  if (!url.startsWith(root)) return route.abort();
  const name = url.slice(root.length);
  requests.push(name);
  if (offline) return route.abort('internetdisconnected');
  if (!files.has(name)) return route.fulfill({status:404, body:''});
  return route.fulfill({
    contentType:name.endsWith('.webp') ? 'image/webp' : 'application/json',
    body:files.get(name)
  });
}

async function open(context, legacy) {
  const page = await context.newPage();
  await page.goto(origin);
  // Recreate the pre-split record, including the original binary representation.
  if (legacy) await page.evaluate(async ({version,sha256,full}) => {
    const bytes = new TextEncoder().encode(JSON.stringify(full)).buffer;
    await new Promise((resolve,reject) => {
      const req = indexedDB.open('chronograph-content', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('packs');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('packs', 'readwrite');
        tx.objectStore('packs').put({format:1,version,sha256,bytes}, 'current');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    });
  }, legacy);
  await page.evaluate(({root,pack}) => {
    window.epochRows = pack.rows;
    window.thematicArchive = pack.archive;
    window.thematicEditions = pack.editions;
    window.installed = pack;
    window.installs = 0;
    window.messages = [];
    window.check = window.createQuizFeed(root, candidate => () => {
      window.installed = candidate;
      window.installs++;
    }, message => window.messages.push(message));
  }, {root, pack:bundled.full});
  return page;
}

const updated = /обновлены/i, unchanged = /последняя версия/i, failed = /не удалось/i;
async function check(page, label, expected, installs, outcome, ...downloads) {
  requests.length = 0;
  const state = await page.evaluate(async () => {
    const start = window.messages.length;
    await window.check(true);
    const encoded = new TextEncoder().encode(JSON.stringify(window.installed));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoded));
    return {
      installs:window.installs,
      status:window.messages.slice(start),
      sha256:Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')
    };
  });
  const detail = label + ' / ' + state.status.join(' / ');
  assert.match(state.status.at(-1), outcome, detail);
  // WebP downloads can start in parallel. Compare the exact list, retaining
  // duplicates so a repeated image fetch is still a failure.
  const normalize = names => [...names.filter(n => n.endsWith('.json')),
    ...names.filter(n => !n.endsWith('.json')).sort()];
  assert.deepEqual(normalize(requests), normalize(['latest.json', ...downloads]), detail);
  assert.equal(state.installs, installs, detail);
  assert.equal(state.sha256, expected.sha256, detail);
  console.log('OK', label);
}

async function run(browser) {
  const context = await browser.newContext();
  await context.route('**/*', serve);
  let page = await open(context);
  offline = true;
  await check(page, 'Первый запуск без сети', bundled, 0, failed);
  offline = false;
  for (const [label,edit] of [
    ['Замена версии',m=>m.split.version++],
    ['Замена хеша',m=>m.split.sha256='a'.repeat(64)],
    ['Замена патча',m=>m.split.patches=[]],
    ['Замена подписи',m=>m.signature='A'.repeat(86)+'=='],
    ['Удаление подписи',m=>delete m.signature]
  ]) {
    mockRelease(text,bundled);
    const m=JSON.parse(files.get('latest.json'));
    edit(m);
    files.set('latest.json',bytes(m));
    await check(page,label,bundled,0,failed);
  }
  const [first] = mockRelease(text, bundled);
  await check(page, 'Текстовый патч поверх встроенной базы', text, 1, updated, first);
  await check(page, 'Повторная проверка без скачивания', text, 1, unchanged);
  const [append] = mockRelease(added, text);
  await check(page, 'Новый день и одна новая иллюстрация', added, 2, updated, append, image(added));

  await page.close();
  offline = true;
  page = await open(context);
  await check(page, 'Перезапуск без сети с сохранённой картинкой', added, 1, failed);
  offline = false;
  const [,jump] = mockRelease(next, skipped, added);
  await check(page, 'Прямой патч через пропущенную версию', next, 2, updated, jump, image(next));
  mockRelease(added);
  await check(page, 'Устаревший манифест не откатывает базу', next, 2, unchanged);

  const [broken] = mockRelease(later, next);
  files.get(broken)[0] ^= 1;
  const fallback = later.splitHash + '.json';
  files.get(fallback)[0] ^= 1;
  await check(page, 'Сбой патча и полной загрузки оставляет прежнюю версию', next, 2, failed, broken, fallback);
  files.set(fallback, bytes(later.split));
  await check(page, 'После битого патча скачан JSON без старых картинок', later, 3, updated,
    broken, fallback, image(later));

  const [update] = mockRelease(last, later);
  files.delete(image(last));
  await check(page, 'Картинка недоступна, новая версия не установлена', later, 3, failed, update, image(last));
  files.set(image(last), images.get(image(added)));
  await check(page, 'Подменённый WebP отклонён', later, 3, failed, update, image(last));
  await page.close();
  offline = true;
  page = await open(context);
  await check(page, 'После сбоя на диске осталась целая предыдущая версия', later, 1, failed);
  offline = false;
  files.set(image(last), images.get(image(last)));
  await check(page, 'Повторная попытка после восстановления сети', last, 2, updated, update, image(last));
  // The text is identical. The new image replaces an existing one, and the
  // server has no patch starting at our version.
  mockRelease(revised, skipped);
  await check(page, 'Замена картинки без подходящего патча', revised, 3, updated,
    revised.splitHash + '.json', image(revised, 0));
  const keys = await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('chronograph-content', 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const read = db.transaction('packs').objectStore('packs').getAllKeys();
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
      db.close();
    };
  }));
  const current = revised.split;
  const active = new Set(current.archive.concat(current.editions).map(day => day.visual.data));
  assert.deepEqual(keys.sort(), ['current', ...active].sort(), 'В кеше должны остаться только актуальные картинки');
  await context.close();

  const migration = await browser.newContext();
  await migration.route('**/*', serve);
  page = await open(migration, added);
  mockRelease(skipped, added);
  await check(page, 'Неподписанный кеш пропущен', skipped, 1, updated, skipped.splitHash+'.json', image(skipped));
  await page.close();
  page = await open(migration);
  offline = true;
  await check(page, 'После миграции база доступна без сети', skipped, 1, failed);
  offline = false;
  const [multi] = mockRelease(last, skipped);
  await check(page, 'Загрузка трёх новых дней после пропуска двух версий', last, 2, updated,
    multi, image(next), image(later), image(last));
  mockRelease(revised);
  files.set('latest.json', bytes({format:1, version:revised.version, sha256:revised.sha256}));
  await check(page, 'Неподписанный манифест отклонён', last, 2, failed);
  mockRelease(revised);
  await check(page, 'Исправленная версия', revised, 3, updated, revised.splitHash+'.json',image(revised,0));
  const withWeeks=fixture(8,6);
  const issue=require('./build-weekly.cjs');
  function setWeeks(pack,weekly) {
    pack.split.weekly=pack.full.weekly=weekly;
    pack.sha256=hash(bytes(pack.full));
    pack.splitHash=hash(bytes(pack.split));
  }
  setWeeks(withWeeks,issue);
  mockRelease(withWeeks);
  await check(page,'Первая загрузка недельного календаря',withWeeks,4,updated,withWeeks.splitHash+'.json',image(withWeeks,0));
  const amended=fixture(9,6,8);
  const patch=structuredClone(issue);
  patch[0].items[1].fact+=' Проверка.';
  setWeeks(amended,patch);
  const [file]=mockRelease(amended,withWeeks);
  await check(page,'Правка еженедельной справки без APK',amended,5,updated,file);
  const badWeek=fixture(10,6);
  setWeeks(badWeek,issue.slice(1));
  mockRelease(badWeek);
  await check(page,'Отклонено смещение воскресений',amended,5,failed,badWeek.splitHash+'.json');
  await page.close();
  offline=true;
  page=await open(migration);
  await check(page,'Недельный календарь без сети после перезапуска',amended,1,failed);
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const db=indexedDB.open('chronograph-content',1);
    db.onsuccess=()=>{
      const tx=db.result.transaction('packs','readwrite'), store=tx.objectStore('packs');
      const get=store.get('current');
      get.onsuccess=()=>{
        const record=get.result;
        record.proof.split.version++;
        store.put(record,'current');
      };
      tx.oncomplete=()=>{db.result.close();resolve()};
      tx.onabort=reject;
    };
    db.onerror=reject;
  }));
  await page.close();
  page=await open(migration);
  await check(page,'Подменённый кеш не применён',bundled,0,failed);
  await migration.close();
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH ||
    [chromium.executablePath(), '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
  const browser = await chromium.launch({executablePath});
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
