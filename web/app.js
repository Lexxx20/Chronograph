'use strict';
const app = document.querySelector('#app');
const topics = {all:'Все темы',state:'Государство',war:'Войны',culture:'Культура и наука'};
const regions = {all:'Все регионы',eu:'Европа',ru:'Россия и СССР',as:'Азия и Ближний Восток',am:'Америка'};
const centuries = {16:'XVI век',17:'XVII век',18:'XVIII век',19:'XIX век',20:'XX век'};
const slices = {all:'Весь век',h1:'Первая половина',h2:'Вторая половина',q1:'Первая четверть',q2:'Вторая четверть',q3:'Третья четверть',q4:'Четвёртая четверть'};
const spans = {all:[1,100],h1:[1,50],h2:[51,100],q1:[1,25],q2:[26,50],q3:[51,75],q4:[76,100]};
const badges = [
  ['✦','Первый раунд','Завершить один раунд', p => p.length > 0],
  ['◆','Без ошибок','Ответить на 10 вопросов верно', p => p.some(r => r.score === 10)],
  ['♨','Три дня подряд','Сыграть 3 дня подряд', p => streak(p).best >= 3],
  ['◈','Без подсказок','Набрать хотя бы 8 из 10 без подсказок', p => p.some(r => r.score >= 8 && !r.hints)],
  ['✧','Знаток регионов','Пройти раунд в каждом из четырёх регионов', p => Object.keys(regions).slice(1).every(key => p.some(r => r.region === key))],
  ['★','Историк','Завершить 10 раундов', p => p.length >= 10]
];
const settings = {century:'16',slice:'all',region:'all',topic:'all'};
const key = 'chronograph-rounds-v1';
let progress;
try { progress = JSON.parse(localStorage.getItem(key)) || []; } catch { progress = []; }
let session = null;
let result = null;
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {event.preventDefault(); installPrompt = event;});
window.addEventListener('appinstalled', () => {installPrompt = null;});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});

function shuffle(items, random = Math.random) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

const corpus = window.events.filter(event => event.year >= 1501);
const direct = corpus.flatMap(event => {
  const {year, title} = event;
  const near = corpus.filter(other => other.year !== year).sort((a,b) => (
    Number(b.region === event.region) * 12 - Number(a.region === event.region) * 12 +
    Math.abs(a.year-year) - Math.abs(b.year-year)
  ));
  const years = [...new Set(near.map(other => other.year))].slice(0, 3);
  const sameYear = corpus.filter(other => other.year === year);
  return [
    {event, prompt:'В каком году произошло это событие?', subject:title, options:[String(year), ...years.map(String)], related:[event]},
    {event, prompt:'Какое событие произошло в этом году?', subject:String(year), options:[title, ...near.slice(0,3).map(other => other.title)], related:sameYear.filter(other => other === event)}
  ];
});
const chronology = [];
const optionSets = new Set();
for (const event of corpus) {
  const peers = corpus.filter(other => other.year !== event.year).sort((a,b) => (
    (Number(b.region === event.region) - Number(a.region === event.region)) * 30 +
    (Number(b.topic === event.topic) - Number(a.topic === event.topic)) * 20 +
    Math.abs(a.year-event.year) - Math.abs(b.year-event.year)
  ));
  for (let offset = 0; offset < 12; offset++) {
    const set = [event];
    for (const other of peers.slice(offset)) {
      if (set.every(item => item.year !== other.year)) set.push(other);
      if (set.length === 4) break;
    }
    const signature = set.map(item => item.id).sort((a,b) => a-b).join(',');
    if (optionSets.has(signature)) continue;
    optionSets.add(signature);
    const latest = (event.id + offset) % 2 === 0;
    set.sort((a,b) => latest ? b.year-a.year : a.year-b.year);
    chronology.push({event:set[0], prompt:latest ? 'Какое событие произошло позже остальных?' : 'Какое событие произошло раньше остальных?', options:set.map(item => item.title), related:set, offset});
  }
}
chronology.sort((a,b) => a.offset - b.offset);
const bank = [...direct, ...chronology.slice(0, 1000-direct.length)].map((q,id) => ({...q,id}));
window.quizBank = bank;
const dailyThemes = [
  {title:'Европа эпохи Реформации', article:'Реформация', region:'eu', from:1517, to:1598, topic:'state', image:'state'},
  {title:'Европа XVII века', article:'XVII_век', region:'eu', from:1601, to:1700, image:'war'},
  {title:'Россия при Романовых', article:'Дом_Романовых', region:'ru', from:1613, to:1917, image:'state'},
  {title:'Становление США', article:'История_США', region:'am', from:1607, to:1865, exclude:[1804,1822], image:'all'},
  {title:'Европа XIX века', article:'XIX_век', region:'eu', from:1801, to:1900, image:'culture'},
  {title:'Азия в XIX–XX веках', article:'История_Азии', region:'as', from:1801, to:2000, image:'war'},
  {title:'Научная революция и Просвещение', article:'Научная_революция', region:'eu', from:1501, to:1799, topic:'culture', image:'culture'}
];

function challenge(day = dayNumber()) {
  const theme = dailyThemes[(day % dailyThemes.length + dailyThemes.length) % dailyThemes.length];
  const matches = e => e.region === theme.region && e.year >= theme.from && e.year <= theme.to &&
    (!theme.topic || e.topic === theme.topic) && !theme.exclude?.includes(e.year);
  return {...theme, day, questions:bank.filter(q => q.related.every(matches)),
    url:'https://ru.wikipedia.org/wiki/' + encodeURIComponent(theme.article)};
}

function dailyRandom(day) {
  let state = (day | 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

const MAX_LEVEL = 150;
const LEVELS_PER_TITLE = 10;
const titles = [
  ['📜','Новичок'],
  ['🪶','Писец'],
  ['📖','Летописец'],
  ['🗝️','Архивариус'],
  ['🧭','Картограф'],
  ['🏺','Хранитель музея'],
  ['🔍','Историограф'],
  ['🎓','Магистр'],
  ['⚖️','Советник'],
  ['🕊️','Посол'],
  ['🏰','Наместник'],
  ['🛡️','Барон'],
  ['🦅','Граф'],
  ['💎','Герцог'],
  ['⚜️','Король'],
  ['👑','Император']
];
const playerLevel = rounds => Math.min(MAX_LEVEL, rounds.length);
const titleIndex = n => Math.floor(n / LEVELS_PER_TITLE);

function displayTitle(n, promoted = false) {
  const index = titleIndex(n);
  const [icon, name] = titles[index];
  const next = titles[index+1];
  return `<div class="rank"><span class="rank-icon" aria-hidden="true">${icon}</span><div>
    ${promoted ? '<span class="meta">Новый титул</span>' : ''}<strong>${name}</strong>
    ${next ? `<span class="meta">На уровне ${(index+1)*LEVELS_PER_TITLE} — ${next[1]}</span>` : '<span class="meta">Высший титул</span>'}
  </div></div>`;
}
const repositoryUrl = 'https://github.com/__RELEASE_REPOSITORY__';
const appVersion = '__APP_VERSION__';
const updateUrl = repositoryUrl + '/releases/latest';

const feedbackEndpoint = 'https://chronograph-feedback.cloudflare-chronograph.workers.dev/feedback';

const feedbackDialog = document.querySelector('#feedback-dialog');
const feedbackForm = document.querySelector('#feedback-form');
const feedbackLaunch = document.querySelector('#feedback-launch');

feedbackLaunch.addEventListener('click', () => {
  if (feedbackDialog.hasAttribute('open')) return;
  if (typeof feedbackDialog.showModal === 'function') feedbackDialog.showModal();
  else feedbackDialog.setAttribute('open', '');
  feedbackForm.elements.kind.focus();
});

document.querySelector('#feedback-close').addEventListener('click', () => {
  if (typeof feedbackDialog.close === 'function') feedbackDialog.close();
  else feedbackDialog.removeAttribute('open');
  feedbackLaunch.focus();
});

const feedbackStatus = document.querySelector('#feedback-status');
const feedbackSend = feedbackForm.querySelector('button[type="submit"]');
feedbackForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (feedbackSend.disabled) return;
  const {kind, subject, details} = feedbackForm.elements;
  for (const field of [subject,details]) {
    if (!field.value.trim()) {
      field.value = '';
      field.reportValidity();
      return;
    }
  }
  feedbackSend.disabled = true;
  feedbackStatus.textContent = 'Отправляем…';
  try {
    const response = await fetch(feedbackEndpoint,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        kind:kind.value,
        subject:subject.value.trim(),
        details:details.value.trim(),
        version:appVersion
      })
    });
    if (response.status === 429) {
      feedbackStatus.textContent = 'Слишком много сообщений. Попробуйте чуть позже.';
      return;
    }
    if (!response.ok) throw new Error('Feedback delivery failed');
    const {number} = await response.json();
    if (!Number.isInteger(number)) throw new Error('Issue number missing');
    feedbackForm.reset();
    feedbackStatus.textContent = 'Спасибо! Отзыв отправлен. Запись №'+number+'.';
  } catch {
    feedbackStatus.textContent = 'Не удалось отправить. Проверьте подключение и повторите.';
  } finally {
    feedbackSend.disabled = false;
  }
});
const isAndroidApp = location.hostname === 'appassets.androidplatform.net';
const wikiLink = daily => '<a class="source" href="'+daily.url+'">Факты в Википедии</a>';
const levelMeter = n => '<div class="meter" role="progressbar" aria-label="Уровень" aria-valuenow="'+n+'" aria-valuemax="150"><span style="width:'+n/MAX_LEVEL*100+'%"></span></div>';

function dailyCard() {
  const daily = challenge();
  const completed = progress.find(r => r.dailyDay === daily.day);
  return `<section class="daily-card panel" aria-labelledby="daily-title">
    <img alt="" src="${daily.image}.jpg">
    <div><p class="meta">Ежедневный тематический тест</p><h2 id="daily-title">${daily.title}</h2>
    <div class="actions">${completed ? '<strong>Пройден · '+completed.score+'/10</strong>' : '<button class="primary" data-action="daily">Тест дня</button>'}
    ${wikiLink(daily)}</div></div></section>`;
}

function pool(s) {
  const [first, last] = spans[s.slice];
  const base = (Number(s.century) - 1) * 100;
  const matches = e => (s.century === 'all' || (e.year >= base+first && e.year <= base+last)) &&
    (s.region === 'all' || e.region === s.region) && (s.topic === 'all' || e.topic === s.topic);
  return bank.filter(q => q.related.every(matches));
}

function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000);
}

function streak(rounds) {
  const days = [...new Set(rounds.map(r => r.day))].sort((a,b) => a-b);
  let length = 0;
  let best = 0;
  let previous;
  for (const day of days) {
    length = previous === day-1 ? length+1 : 1;
    best = Math.max(best,length);
    previous = day;
  }
  const today = dayNumber();
  return {current:previous >= today-1 ? length : 0,best};
}

const numDays = n => n+' '+(n%100>=11 && n%100<=14 ? 'дней' : n%10===1 ? 'день' : [2,3,4].includes(n%10) ? 'дня' : 'дней');
const earned = () => badges.filter(b => b[3](progress)).length;
const level = score => score >= 9 ? 'Эксперт' : score >= 7 ? 'Знаток истории' : score >= 4 ? 'Уверенное начало' : 'Начинающий исследователь';
const period = s => s.century === 'all' ? 'Все века' : centuries[s.century] + (s.slice === 'all' ? '' : ' · '+slices[s.slice].toLowerCase());
const description = s => [period(s),regions[s.region],topics[s.topic]].join(' · ');
const optionTags = (values, selected) => Object.entries(values).map(([v,t]) => '<option value="'+v+'" '+(v===selected?'selected':'')+'>'+t+'</option>').join('');
const select = (name,label,values) => '<label>'+label+'<span class="select-wrap"><select data-setting="'+name+'">'+optionTags(values,settings[name])+'</select></span></label>';

function home() {
  app.innerHTML = `
  <section class="hero"><div><p class="eyebrow">Исторический квиз</p><h1>Проверьте<br>знание истории</h1><p>Выберите век, регион и тему. В каждом раунде вас ждут 10 вопросов.</p></div></section>
  ${dailyCard()}
  <div class="layout"><section class="panel"><h2>Свободный выбор</h2>
  <div class="form-grid">${select('century','Век',{...centuries,all:'Все века'})}${select('slice','Период',slices)}${select('region','Регион',regions)}</div>
  <fieldset><legend>Тематика</legend><div class="topics">${Object.entries(topics).map(([k,t]) => `<button class="topic" data-topic="${k}" aria-pressed="${settings.topic===k}"><img alt="" src="${k}.jpg"><span>${t}</span></button>`).join('')}</div></fieldset>
  <div class="actions"><button class="primary" data-action="start" type="button">Начать раунд</button><p class="meta" id="availability" aria-live="polite"></p></div></section>
  <aside class="aside"><section class="panel"><h3>Уровень ${playerLevel(progress)} / 150</h3>${levelMeter(playerLevel(progress))}${displayTitle(playerLevel(progress))}<p>+1 уровень за завершённый раунд.</p></section><section class="panel"><div class="mini"><span class="symbol" aria-hidden="true">♨</span><strong>Серия дней</strong></div><h3>${numDays(streak(progress).current)} подряд</h3><p>Завершайте хотя бы один раунд в день, чтобы продлить серию.</p></section>
  <section class="panel"><div class="mini"><span class="symbol" aria-hidden="true">★</span><strong>Награды</strong></div><h3>${earned()} из ${badges.length} получено</h3><a href="#progress">Мой прогресс</a></section></aside></div>`;
  updateSetup();
}

function updateSetup() {
  const n = pool(settings).length;
  app.querySelector('[data-setting="slice"]').disabled = settings.century === 'all';
  app.querySelector('[data-action="start"]').disabled = n < 10;
  app.querySelector('#availability').textContent = n < 10 ? 'Доступно '+n+' из 10. Расширьте период, регион или тему.' : '10 за раунд · '+n+' в этой подборке';
  app.querySelectorAll('[data-topic]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.topic === settings.topic)));
}

function start(daily = null) {
  if (daily && progress.some(r => r.dailyDay === daily.day)) return;
  const candidates = daily ? daily.questions : pool(settings);
  if (candidates.length < 10) return;
  const random = daily ? dailyRandom(daily.day) : Math.random;
  const available = shuffle(candidates, random);
  const unique = [...new Map(available.map(q => [q.event.id,q])).values()];
  const picked = shuffle(unique, random).slice(0,10);
  if (picked.length < 10) picked.push(...available.filter(q => !picked.includes(q)).slice(0,10-picked.length));
  session = {settings:{...settings},daily,questions:picked.map(q => ({...q,choices:shuffle(q.options,random)})), index:0, selected:null, hidden:[], hints:0, score:0, review:[]};
  go('round');
}

function round() {
  const s = session;
  const q = s.questions[s.index];
  const answered = s.selected !== null;
  const hint = s.hidden.length > 0;
  app.innerHTML = `<div class="quiz">
  <button class="secondary" data-action="exit">Выйти из раунда</button>
  <section class="panel" aria-labelledby="question">
    <p class="meta">${s.daily ? s.daily.title : description(s.settings)}</p>
    <div class="actions"><strong>Вопрос ${s.index+1} из 10</strong><span>Верно: ${s.score}</span></div>
    <div class="meter" role="progressbar" aria-label="Прогресс раунда" aria-valuenow="${s.index+Number(answered)}" aria-valuemax="10"><span style="width:${(s.index+Number(answered))*10}%"></span></div>
    <h1 class="question" id="question">${q.prompt}</h1>
    ${q.subject ? '<p><strong>'+q.subject+'</strong></p>' : ''}
    <div class="answers">${q.choices.map((choice,i) => {
      const cls = answered && choice === q.options[0] ? 'good' : answered && s.selected === choice ? 'bad' : s.hidden.includes(choice) ? 'eliminated' : '';
      return `<button class="answer ${cls}" data-answer="${i}" ${answered || s.hidden.includes(choice) ? 'disabled' : ''}><b>${'АБВГ'[i]}</b><span>${choice}</span></button>`;
    }).join('')}</div>
    <p class="feedback" aria-live="polite">${answered ? (s.selected===q.options[0] ? 'Верно. ' : 'Правильный ответ — '+q.options[0]+'. ') + (q.subject ? '' : q.event.year+' год.') : hint ? 'Два неверных варианта исключены.' : ''}</p>
    <div class="actions">${answered ? `<button class="primary" data-action="next">${s.index===9?'Показать результат':'Следующий вопрос'}</button>` : `<button class="secondary" data-action="hint" ${hint?'disabled':''}>Подсказка 50/50</button>`}</div>
  </section></div>`;
}

function finish() {
  const s = session;
  const before = earned();
  const previousLevel = playerLevel(progress);
  result = {score:s.score,hints:s.hints,day:dayNumber(),date:new Date().toLocaleDateString('ru-RU'),...s.settings, review:s.review};
  if (s.daily) {
    result.region = s.daily.region;
    result.dailyDay = s.daily.day;
    result.dailyTitle = s.daily.title;
    result.dailyArticle = s.daily.url;
  }
  const {review, ...record} = result;
  const alreadyCompleted = s.daily && progress.some(r => r.dailyDay === s.daily.day);
  if (!alreadyCompleted) progress.push(record);
  try {localStorage.setItem(key,JSON.stringify(progress));} catch {result.unsaved = true;}
  result.badges = earned()-before;
  result.level = playerLevel(progress);
  result.gain = result.level-previousLevel;
  result.promoted = titleIndex(result.level) > titleIndex(previousLevel);
  session = null;
  go('result');
}

function summary() {
  const r = result;
  const mistakes = r.review.filter(item => item.selected !== item.correct);
  app.innerHTML = `<div class="quiz"><p class="meta">${r.dailyTitle || description(r)}</p><h1>${level(r.score)}</h1>
  <section class="panel"><h2>${r.score} из 10</h2><p><strong>Уровень ${r.level} / 150</strong> ${r.gain ? `· +${r.gain} за раунд` : ''}</p>${levelMeter(r.level)}${displayTitle(r.level, r.promoted)}
  <div class="stats"><div><strong>${r.hints}</strong>Подсказок</div><div><strong>${streak(progress).current}</strong>Дней подряд</div><div><strong>${r.badges}</strong>Новых наград</div></div>
  ${r.unsaved ? '<p role="status">Браузер заблокировал сохранение прогресса.</p>':''}
  <div class="actions">${r.dailyTitle ? `<a class="primary" href="#home">К выбору режима</a>${wikiLink({url:r.dailyArticle})}` : '<button class="primary" data-action="start">Сыграть ещё</button><a class="secondary" href="#home">Настроить раунд</a>'}</div></section>
  ${mistakes.length ? `<section class="panel"><h2>Разбор ошибок</h2><ol class="history">${mistakes.map(m => `<li><strong>${m.subject || m.prompt}</strong><br>Ваш ответ — ${m.selected}. Верный — ${m.correct}.</li>`).join('')}</ol></section>` : ''}</div>`;
}

function showProgress() {
  const stats = streak(progress);
  const best = Math.max(0,...progress.map(r=>r.score));
  const history = progress.slice(-10).reverse();
  app.innerHTML = `<div class="progress"><h1>Мой прогресс</h1><section class="panel"><h2>Уровень ${playerLevel(progress)} / 150</h2>${levelMeter(playerLevel(progress))}${displayTitle(playerLevel(progress))}<p class="sub">+1 уровень за завершённый раунд.</p>
  <div class="stats"><div><strong>${progress.length}</strong>Завершено раундов</div><div><strong>${best}/10</strong>Лучший результат</div><div><strong>${numDays(stats.current)}</strong>Текущая серия · рекорд ${numDays(stats.best)}</div></div>
  </section><section class="panel"><h2>Награды</h2><div class="awards">${badges.map(([icon,name,rule,check])=> `<article class="award ${check(progress)?'':'locked'}"><span class="symbol" aria-hidden="true">${icon}</span><strong>${name}</strong><p class="meta">${rule}</p><small>${check(progress)?'Получена':'Не получена'}</small></article>`).join('')}</div></section>
  <section class="panel"><h2>Последние раунды</h2>${history.length ? '<ul class="history">'+history.map(r=>'<li><strong>'+r.score+'/10</strong> · '+(r.dailyTitle || description(r))+' · '+r.date+'</li>').join('')+'</ul>' : '<p>Здесь появятся результаты после первого раунда.</p>'}</section>
  ${isAndroidApp ? `<section class="panel"><h2>Версия ${appVersion}</h2><p class="sub">Откроется страница скачивания. Новую версию можно установить поверх текущей.</p><a class="primary" href="${updateUrl}">Обновление</a></section>` : `<section class="panel"><h2>Установка на телефон</h2><p class="sub">На iPhone откройте приложение в Safari, нажмите «Поделиться» и выберите «На экран Домой». На Android в меню Chrome выберите «Установить приложение» или «Добавить на главный экран».</p><button class="secondary" data-action="install">Установить приложение</button><p class="meta" id="install-status" aria-live="polite"></p> <a class="secondary" href="${updateUrl}">Скачать APK</a></section>`}
  </div>`;
}

function go(page) {
  if (location.hash === '#'+page) render();
  else location.hash = '#'+page;
}
function render() {
  const page = location.hash.slice(1);
  document.querySelector('#streak').textContent = numDays(streak(progress).current);
  document.querySelectorAll('[data-nav]').forEach(link => {
    const active = link.dataset.nav === (page === 'progress' ? 'progress' : 'home');
    link.classList.toggle('active',active);
    if(active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  if (page === 'round' && session) round();
  else if (page === 'result' && result) summary();
  else if (page === 'progress') showProgress();
  else home();
  window.scrollTo(0,0);
}

app.addEventListener('change', event => {
  const field = event.target.dataset.setting;
  if (!field) return;
  settings[field] = event.target.value;
  updateSetup();
});
app.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.topic) {settings.topic = button.dataset.topic; updateSetup(); return;}
  if (button.dataset.action === 'install') {
    if (installPrompt) {await installPrompt.prompt(); installPrompt = null;}
    else document.querySelector('#install-status').textContent = 'Для установки воспользуйтесь меню браузера.';
    return;
  }
  if (button.dataset.action === 'daily') {start(challenge()); return;}
  if (button.dataset.action === 'start') {start(); return;}
  if (!session) return;
  const s = session;
  const q = s.questions[s.index];
  if (button.dataset.answer !== undefined && s.selected === null) {
    s.selected = q.choices[Number(button.dataset.answer)];
    if (s.hidden.includes(s.selected)) {s.selected = null; return;}
    s.score += Number(s.selected === q.options[0]);
    s.review.push({prompt:q.prompt,subject:q.subject,correct:q.options[0],selected:s.selected});
    round();
    app.querySelector('[data-action="next"]').focus({preventScroll:true});
  }
  if (button.dataset.action === 'hint' && !s.hidden.length && s.selected === null) {
    s.hidden = shuffle(q.options.slice(1)).slice(0,2);
    s.hints++;
    round();
    app.querySelector('.answer:not(:disabled)').focus({preventScroll:true});
  }
  if (button.dataset.action === 'next' && s.selected !== null) {
    if (s.index === 9) {finish(); return;}
    s.index++; s.selected = null; s.hidden = []; round();
    const question = app.querySelector('#question');
    question.tabIndex = -1;
    question.focus();
  }
  if (button.dataset.action === 'exit' && window.confirm('Выйти? Ответы в этом раунде не сохранятся.')) {session = null; go('home');}
});
window.addEventListener('hashchange',render);
let displayedDay = dayNumber();
document.addEventListener('visibilitychange', () => {
  const now = dayNumber();
  if (!document.hidden && now !== displayedDay) {
    displayedDay = now;
    if (location.hash !== '#round') render();
  }
});
render();
