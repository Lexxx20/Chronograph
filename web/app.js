'use strict';
const app = document.querySelector('#app');
const topics = {all:'Все темы',state:'Государство',war:'Войны',culture:'Культура и наука',trivia:'Интересные факты',discoveries:'Открытия и изобретения',people:'Исторические личности'};
const regions = {all:'Все регионы',eu:'Европа',ru:'Россия и СССР',as:'Азия и Ближний Восток',am:'Америка'};
const centuries = {16:'XVI век',17:'XVII век',18:'XVIII век',19:'XIX век',20:'XX век'};
const epochNames = {all:'Все эпохи',early:'Ранние цивилизации',classic:'Классический период',
  postclassic:'Постклассический период',modern:'Раннее Новое время',late:'Новейшее время'};
const epochDates = {early:'До 500 г. до н. э.',classic:'500 до н. э. – 500 н. э.',
  postclassic:'500–1500',modern:'1501–1800',late:'1801–1900'};
const epochRegions = {
  classic:{grecoroman:'Греция и Рим',egypt:'Египет и Нубия',persia:'Персия',india:'Индия',china:'Китай',mesoamerica:'Мезоамерика'},
  postclassic:{europe:'Европа',rus:'Русь и Восточная Европа',mena:'Ближний Восток и Северная Африка',
    asia:'Центральная, Восточная, Южная и Юго-Восточная Азия',africa:'Африка к югу от Сахары',america:'Америка'},
  modern:{...regions,ru:'Русское царство и Российская империя'},late:{...regions,ru:'Российская империя'}
};
const epochTopics = {early:{all:'Все темы',state:'Общество и власть','writing+belief':'Письмо и верования',
  build:'Строительство и технологии',life:'Быт и традиции'},
  postclassic:{all:'Все темы',state:topics.state,war:topics.war,culture:topics.culture,
    discoveries:topics.discoveries,people:topics.people,life:'Быт и традиции'}};
const topicImages = {life:'trivia',build:'discoveries','writing+belief':'culture'};
const spans = {all:[1,100],h1:[1,50],h2:[51,100],q1:[1,25],q2:[26,50],q3:[51,75],q4:[76,100]};
const badges = [
  ['✦','Первый раунд','Завершить один раунд', p => p.length > 0],
  ['◆','Без ошибок','Ответить на 10 вопросов верно', p => p.some(r => r.score === 10)],
  ['♨','Три дня подряд','Сыграть 3 дня подряд', p => streak(p).best >= 3],
  ['◈','Без подсказок','Набрать хотя бы 8 из 10 без подсказок', p => p.some(r => r.score >= 8 && !r.hints)],
  ['✧','Знаток регионов','Пройти раунд в каждом из четырёх регионов', p => Object.keys(regions).slice(1).every(key => p.some(r => [].concat(r.region).includes(key)))],
  ['★','Историк','Завершить 10 раундов', p => p.length >= 10]
];
const settings = {century:'16',slice:'all',region:'all',topic:'all',
  ...(window.epochRows ? {epoch:'all'} : {})};
const key = 'chronograph-rounds-v1';
const referenceModeKey = 'chronograph-reference-mode';
let referenceMode = 'chronicle';
try {
  if (localStorage.getItem(referenceModeKey)==='reading-room') referenceMode='reading-room';
} catch {}

let progress;
try { progress = JSON.parse(localStorage.getItem(key)) || []; } catch { progress = []; }
const questionHistoryKey = 'chronograph-question-history-v1';
const repeatWindow = 10;
const questionHistory = new Map();
try {
  for (const [identity,day] of JSON.parse(localStorage.getItem(questionHistoryKey) || '[]')) {
    if (typeof identity === 'string' && Number.isInteger(day)) questionHistory.set(identity,day);
  }
} catch {}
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

const baseEvents = window.events.filter(event => event.year >= 1501);
const eventsByKey = new Map(baseEvents.map(e=>[[e.year,e.region,e.topic].join('|'),e]));
const extraRows = [...window.extraHistory,...window.storyHistory,...window.contextFacts,...window.balanceFacts].map((line,index) => {
  const [year,region,tags,title,prompt,answer,...rest] = line.split('|');
  const topics = tags.split(',');
  if (topics.includes('discoveries')) topics.push('culture');
  const existing = title.startsWith('@') && eventsByKey.get([year,region,title.slice(1)].join('|'));
  if (title.startsWith('@') && !existing) throw new Error('Missing event: '+line);
  const event = existing || {id:window.events.length+index,year:Number(year),region,topic:topics[0],title};
  return {event,topics,prompt,answer,rest};

});
const corpus = [...new Set([...baseEvents,...extraRows.map(row=>row.event)])];
const eventTopics = new Map(corpus.map(e=>[e.id,new Set([e.topic])]));
for (const {event,topics} of extraRows) for (const topic of topics) eventTopics.get(event.id).add(topic);
const inTopic = (event,topic) => Array.isArray(topic) ? topic.some(key=>inTopic(event,key)) : topic === 'all' || eventTopics.get(event.id).has(topic);
const periodClue = year => {
  const part = (year-1)%100;
  const range = Math.floor(part/25)*25 + Math.floor((year-1)/100)*100 + 1;
  return 'Это произошло в период '+range+'–'+(range+24)+' годов.';
};
const authored = window.factRows.map(line => {
  const [year,region,topic,prompt,answer,a,b,c,clue] = line.split('|');
  const event = eventsByKey.get([year,region,topic].join('|'));
  if (!event || !clue || new Set([answer,a,b,c]).size !== 4) throw new Error('Invalid authored question: '+line);
  eventTopics.get(event.id).add('trivia');
  if (/^(Кто |Како[йя] (король|царь|император|царица|императрица|полководец|писатель|художник|мореплаватель|учёный|президент|султан|сёгун|шах|правитель) )/.test(prompt)) eventTopics.get(event.id).add('people');
  return {event,prompt,options:[answer,a,b,c],difficulty:'easy',authored:true,related:[event],clue,explanation:''};
});
for (const {event,prompt,answer,rest} of extraRows) {
  if (!prompt) continue;
  const [a,b,c,clue,level,explanation] = rest;
  if (!clue || new Set([answer,a,b,c]).size !== 4) throw new Error('Invalid authored question: '+prompt);
  authored.push({event,prompt,options:[answer,a,b,c],difficulty:level || 'easy',authored:true,related:[event],clue,explanation});
}
for (const event of corpus) {
  if (/экспедици|впервые|первый|первое|первую|издал|напечат|отлил|театр|изобрет|пожар|бунт|чума|казн|ссылк/i.test(event.title)) eventTopics.get(event.id).add('trivia');
  if (/(взош|вступил|отречен|унаследовал|избран|родился|умер|погиб|казн|опубликовал|получил|совершил|основал|под командованием)/i.test(event.title)) eventTopics.get(event.id).add('people');
}
// Use facts as the source for missing names, places and titles.
const firstNames = /^(?:Александр|Алексей|Анна|Андрей|Александ[рф]|Авраам|Альваро|Александр|Бенджамин|Бартоломе|Блез|Василий|Валентина|Вильгельм|Витус|Владимир|Генрих|Георг|Грегор|Габриэль|Джеймс|Джон|Джозеф|Джордж|Жак|Евгений|Елизавета|Екатерина|Ёсида|Жан|Иван|Исаак|Карл|Кузьма|Лев|Леонардо|Луи|Людовик|Маргарет|Маттео|Майкл|Михаил|Мигель|Николай|Надир|Наполеон|Оле|Пётр|Педро|Ричард|Роберт|Роберта|Семён|Самюэль|Сэмюэл|Томас|Тим|Уильям|Франсуа|Франсиско|Фридрих|Ханс|Христиан|Чарльз|Эдвард|Эванджелиста|Эли|Юрий) [А-ЯЁIV][А-ЯЁа-яёIVX-]*(?: [А-ЯЁ][а-яё-]+)?/u;
const quotedTitle = /«([^»]{3,71})»/u;
const figureName = start => start.match(firstNames)?.[0];
function factParts(event) {
  const title = event.title;
  const person = figureName(title);
  const named = event.region==='as' ? undefined : title.match(quotedTitle)?.[0];
  const parts=[];
  if (person && title.slice(person.length).trim().length>=20) {
    parts.push({type:'person',answer:person,subject:title.replace(person,'…')});
  }
  if (named && title.replace(named,'').trim().length>=23) {
    parts.push({type:'title',answer:named,subject:title.replace(named,'…')});
  }
  return parts;
}
const parts = corpus.flatMap(event=>factParts(event).map(part=>({...part,event})));
const contextPrompts = {person:'Чьё имя пропущено в описании?',title:'Какое название пропущено в описании?'};
const contextual = [];
for (const part of parts) {
  const {event,type,subject,answer} = part;
  const peers = parts.filter(other=>other.type===type && other.answer!==answer && !event.title.includes(other.answer));
  peers.sort((a,b)=>Math.abs(a.event.year-event.year)-Math.abs(b.event.year-event.year));
  const alternatives = [...new Set(peers.map(other=>other.answer))].slice(0,3);
  if (alternatives.length!==3) continue;
  const prompt = contextPrompts[type];
  const illustration = [...new Set(eventTopics.get(event.id))].map(topic=>topics[topic]).slice(0,2).join(' · ');
  contextual.push({event,prompt,subject,options:[answer,...alternatives],difficulty:type==='person'?'easy':'medium',
    contextType:type,related:[event],clue:illustration+' · '+Math.ceil(event.year/100)+' век.'});
}
const yearQuestions = authored.filter(q=>q.event.region==='eu' && / в (Париже|Лондоне|Риме|Афинах)(?:\b|[ ,.]|$)/u.test(q.event.title)).map(({event})=>{
  const place=event.title.match(/ в (Париже|Лондоне|Риме|Афинах)/u)[1];
  const country={Париже:'Франция',Лондоне:'Великобритания',Риме:'Италия',Афинах:'Греция'}[place];
  const years=[event.year,event.year-4,event.year+3,event.year+8];
  const alternative=['Франция','Великобритания','Италия','Греция'].find(name=>name!==country);
  return {event,prompt:'В какой стране и в каком году произошло это событие?',subject:event.title,
    options:years.map((year,index)=>(index<2?country:alternative)+' · '+year),difficulty:'hard',dateQuestion:true,related:[event],
    clue:periodClue(event.year)};
});
function questionKey(q) {
  return q.prompt+'|'+(q.subject || '');
}
const asksForDate = q => /в каком году|в каком десятилетии|к какому десятилетию|какое событие произошло в \d{4}|в какой последовательности|что произошло раньше/i.test(q.prompt);
const personPrompt = /^(?:Кто (?!из (?:стран|государств|североамериканских стран))|Чьё имя|Како[йя] (?:король|царь|император|царица|императрица|полководец|писатель|художник|мореплаватель|учёный|президент|султан|сёгун|шах|правитель|русский землепроходец)|Какого мореплавателя|Кого (?:назначили|свергли|избрали|казнили))/iu;
const bank = [...new Map([...authored.filter(q=>!asksForDate(q)),...contextual,...yearQuestions].map(q=>[questionKey(q),q]))]
  .map(([identity,q],id)=>({...q,identity,id,personQuestion:q.contextType==='person' || personPrompt.test(q.prompt)}));
window.quizBank=bank;
const epochBank = (window.epochRows || []).map(([epoch, region, tagText, difficulty, identity,
  prompt, subject, options, clue, explanation, source]) => ({
  event:{id:identity,region,topic:tagText.split(',')[0],title:prompt},
  epoch, regions:region.split(','), tags:tagText.split(',').map(tag=>tag==='discovery' ? 'discoveries' : tag),
  difficulty, identity, prompt, subject, options, clue, explanation, source,
  personQuestion:personPrompt.test(prompt), dateQuestion:asksForDate({prompt})
}));
function epochCandidates(s) {
  const selectedRegions = [].concat(s.region);
  const selectedTopics = [].concat(s.topic).flatMap(key=>key.split('+'));
  return epochBank.filter(q=>(s.epoch==='all' || q.epoch===s.epoch) &&
    (s.region==='all' || q.regions.some(region=>selectedRegions.includes(region))) &&
    (s.topic==='all' || q.tags.some(tag=>selectedTopics.includes(tag))));
}
const mix=[['easy',5],['medium',3],['hard',2]];
const difficultyNames={easy:'Простой',medium:'Средний',hard:'Сложный'};
const roundOrder=['easy','medium','easy','hard','easy','medium','easy','hard','easy','medium'];
const HINT_LIMIT=3;
const PERSON_LIMIT=3;
const questionIdentity = q => q.identity;

function freshQuestions(candidates, day = dayNumber()) {
  return candidates.filter(q => (questionHistory.get(questionIdentity(q)) ?? -Infinity) <= day-repeatWindow);
}

function rememberQuestion(question) {
  const identity = questionIdentity(question);
  const day = dayNumber();
  if (question.shownDay === day) return;
  question.shownDay = day;
  questionHistory.delete(identity);
  questionHistory.set(identity,day);
  for (const [key,lastSeen] of questionHistory) if (lastSeen <= day-repeatWindow) questionHistory.delete(key);
  try {localStorage.setItem(questionHistoryKey,JSON.stringify([...questionHistory]));} catch {}
}

function preferFresh(candidates,random = Math.random) {
  const order = new Map([...questionHistory.keys()].map((identity,index)=>[identity,index]));
  const recency = q => order.get(questionIdentity(q)) ?? -1;
  return shuffle(candidates,random).sort((a,b) => recency(a)-recency(b) || Number(!!b.authored)-Number(!!a.authored));

}

function pickRound(candidates, random=Math.random, priority=()=>0) {
  const available=preferFresh(candidates,random)
    .map(question=>({question,rank:priority(question)}))
    .sort((a,b)=>a.rank-b.rank);
  const picked=[];
  const seen=new Set();
  const identities=new Set();
  let dateShown=false;
  let people=0;
  for (const difficulty of roundOrder) {
    const choices=available.filter(({question})=>question.difficulty===difficulty &&
      !identities.has(questionIdentity(question)) && (!question.personQuestion || people<PERSON_LIMIT) && (!question.dateQuestion || !dateShown));
    if (!choices.length) return null;
    const bestRank=choices[0].rank;
    const {question}=choices.find(item=>item.rank===bestRank && !seen.has(item.question.event.id)) || choices[0];
    picked.push(question);
    people+=Number(question.personQuestion);
    seen.add(question.event.id);
    identities.add(questionIdentity(question));
    dateShown ||= Boolean(question.dateQuestion);
  }
  return picked;
}

function pickEpochRound(candidates, random) {
  const groups = mix.map(([difficulty])=>candidates.filter(q=>q.difficulty===difficulty));
  const quotas = mix.map(([, count])=>count);
  const dates = groups[2].filter(q=>q.dateQuestion);
  const ordinary = groups.map(group=>group.filter(q=>!q.dateQuestion));
  const people = ordinary.map(group=>group.filter(q=>q.personQuestion));
  const others = ordinary.map(group=>group.filter(q=>!q.personQuestion));
  const maxRounds = Math.min(7,...groups.map((group,i)=>Math.floor(group.length/quotas[i])));
  for (let horizon=maxRounds; horizon>0; horizon--) {
    const neededDates = Math.max(0,quotas[2]*horizon-ordinary[2].length);
    if (neededDates>Math.min(horizon,dates.length)) continue;
    const dateNow = Number(neededDates>0);
    const counts = quotas.map((quota,i)=>quota-(i===2 ? dateNow : 0));
    const remainingDates = neededDates-dateNow;
    const allocations = [];
    // Keep enough non-person questions for later rounds while obeying the per-round cap.
    for (let easy=0; easy<=counts[0] && easy<=PERSON_LIMIT; easy++)
    for (let medium=0; medium<=counts[1] && easy+medium<=PERSON_LIMIT; medium++)
    for (let hard=0; hard<=counts[2] && easy+medium+hard<=PERSON_LIMIT; hard++) {
      const named = [easy,medium,hard];
      if (named.some((n,i)=>n>people[i].length || counts[i]-n>others[i].length)) continue;
      const needed = quotas.map((quota,i)=>Math.max(0,quota*(horizon-1)-
        (others[i].length-(counts[i]-named[i]))-(i===2 ? remainingDates : 0)));
      if (needed.reduce((sum,count)=>sum+count,0) <= (horizon-1)*PERSON_LIMIT) allocations.push(named);
    }
    if (!allocations.length) continue;
    const named = allocations[Math.floor(random()*allocations.length)];
    const chosen = groups.map((_,i)=>shuffle([
      ...shuffle(people[i],random).slice(0,named[i]),
      ...shuffle(others[i],random).slice(0,counts[i]-named[i]),
      ...(i===2 && dateNow ? shuffle(dates,random).slice(0,1) : [])
    ],random));
    return roundOrder.map(level=>chosen[mix.findIndex(([difficulty])=>difficulty===level)].pop());
  }
  return null;
}

function replacements(s,q) {
  const people=s.questions.filter(item=>item!==q && item.personQuestion).length;
  return freshQuestions(s.candidates).filter(other=>other.difficulty===q.difficulty && (!other.personQuestion || people<PERSON_LIMIT) &&
    (!s.priority || s.priority(other)<=s.priority(q)) && (!other.dateQuestion || !s.dateShown) &&
    (q.epoch ? true : s.settings.topic!=='all' && (!s.priority || s.priority(q)===0) ? [].concat(s.settings.topic).some(topic=>inTopic(q.event,topic) && inTopic(other.event,topic)) : other.event.topic===q.event.topic) &&
    !s.seen.has(other.event.id) && !s.questions.some(item=>questionIdentity(item)===questionIdentity(other)));
}

const dayMs = 86400000;
const firstDailyDay = Date.UTC(2026,11,1)/dayMs;
const dailyHistoryKey = 'chronograph-daily-editions-v1';
const dailyHistory = new Map();
try {
  for (const [day, ids] of JSON.parse(localStorage.getItem(dailyHistoryKey) || '[]')) {
    if (Number.isInteger(day) && Array.isArray(ids) && ids.length === roundOrder.length) dailyHistory.set(day,ids);
  }
} catch {}
const dailyThemes = window.dailyEditions.map(([epoch,region,topic,title,note,url])=>({epoch,region,topic,title,note,url}));
const dailyPools = dailyThemes.map((theme,index)=>{
  const earlier = new Set(dailyThemes.slice(0,index).filter(item=>item.epoch===theme.epoch)
    .map(item=>item.region));
  return epochCandidates(theme).filter(question=>!question.regions.some(region=>earlier.has(region)));
});
const dailyResult = day => progress.find(r=>r.dailyEdition && r.dailyDay===day);

function challenge(day = dayNumber()) {
  const offset = day-firstDailyDay;
  const index = (offset%dailyThemes.length+dailyThemes.length)%dailyThemes.length;
  return {...dailyThemes[index],day,questions:dailyPools[index]};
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

function dailyQuestions(daily) {
  const saved = dailyHistory.get(daily.day) ?? dailyResult(daily.day)?.dailyQuestions;
  if (saved) {
    const restored = saved.map(id=>daily.questions.find(q=>q.identity===id));
    if (restored.every((q,index)=>q?.difficulty===roundOrder[index])) return restored;
  }
  return pickEpochRound(daily.questions,dailyRandom(daily.day));
}

function rememberEdition(daily,picked) {
  dailyHistory.set(daily.day,picked.map(questionIdentity));
  try {localStorage.setItem(dailyHistoryKey,JSON.stringify([...dailyHistory]));} catch {}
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
  feedbackForm.querySelector('input[name="kind"]:checked').focus();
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
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
let savedTheme;
try {savedTheme=localStorage.getItem('chronograph-theme');} catch {}

function applyTheme() {
  const dark=savedTheme ? savedTheme==='dark' : systemTheme.matches;
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.querySelector('meta[name="theme-color"]').content=dark?'#16211e':'#f6f3eb';
  const themeButton=app.querySelector('[data-action=theme]');
  if (themeButton) themeButton.textContent=dark?'Светлая тема':'Тёмная тема';
  themeButton?.setAttribute('aria-pressed',String(dark));
  window.ChronographAndroid?.setDarkTheme(dark);
}

function toggleTheme() {
  savedTheme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  try {localStorage.setItem('chronograph-theme',savedTheme);} catch {}
  applyTheme();
}
if (systemTheme.addEventListener) systemTheme.addEventListener('change',applyTheme);
else systemTheme.addListener(applyTheme);
applyTheme();

const updateDialog=document.querySelector('#update-dialog');
const updateStatus=document.querySelector('#update-status');
const updateInstall=document.querySelector('#update-install');
const versionCode = version => {
  const match=/^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? Number(match[1])*1000000+Number(match[2])*1000+Number(match[3]) : 0;
};
const updateTitle=document.querySelector('#update-title');
const updateNotes=document.querySelector('#update-notes');
const updateClose=document.querySelector('#update-close');
const updateDayKey='chronograph-update-check-day';
let lastUpdateDay;
try {lastUpdateDay=Number(localStorage.getItem(updateDayKey));} catch {}
let releaseRequest;
let pendingUpdate;
let manualUpdateCheck=0;

function latestRelease() {
  if (!releaseRequest) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),8000);
    releaseRequest=fetch('https://api.github.com/repos/__RELEASE_REPOSITORY__/releases/latest',{
      headers:{Accept:'application/vnd.github+json'},signal:controller.signal
    }).then(response=>{
      if (!response.ok) throw new Error('Release check failed');
      return response.json();
    }).finally(()=>{
      clearTimeout(timeout);
      releaseRequest=null;
    });
  }
  return releaseRequest;
}

function isNewRelease(release) {
  return versionCode(release.tag_name)>versionCode(appVersion) &&
    Array.isArray(release.assets) && release.assets.some(asset=>asset.name==='chronograph.apk');
}

function conciseUpdateNotes(body) {
  const clean=(typeof body==='string' ? body : '').split(/^#{1,6}\s+(?:What[’']s Changed|New Contributors|Full Changelog)\b|^\*\*Full Changelog\*\*:/im)[0];
  return clean.split(/\r?\n/).map(line=>line.trim().replace(/^[-*]\s+/,''))
    .filter(line=>line && !/^(?:#|Доступна версия|Новая версия|https?:\/\/)/i.test(line))
    .slice(0,3).join('\n').slice(0,320).trim();
}

function openUpdateDialog() {
  if (updateDialog.hasAttribute('open')) return;
  if (typeof updateDialog.showModal==='function') updateDialog.showModal();
  else updateDialog.setAttribute('open','');
}

function showRelease(release) {
  updateTitle.textContent='Доступна версия '+release.tag_name.replace(/^v/,'');
  updateNotes.textContent=conciseUpdateNotes(release.body);
  updateNotes.hidden=!updateNotes.textContent;
  updateStatus.textContent='';
  updateClose.textContent='Позже';
  updateInstall.hidden=false;
  updateInstall.disabled=false;
  openUpdateDialog();
}

async function checkUpdate() {
  const requestId=++manualUpdateCheck;
  pendingUpdate=null;
  updateTitle.textContent='Обновление';
  updateNotes.hidden=true;
  updateClose.textContent='Закрыть';
  updateStatus.textContent='Проверяем обновления…';
  updateInstall.hidden=true;
  openUpdateDialog();
  try {
    const release=await latestRelease();
    if (requestId!==manualUpdateCheck || !updateDialog.hasAttribute('open')) return;
    if (isNewRelease(release)) showRelease(release);
    else updateStatus.textContent='У вас последняя версия.';
  } catch {
    if (requestId===manualUpdateCheck && updateDialog.hasAttribute('open')) {
      updateStatus.textContent='Не удалось проверить обновления. Проверьте подключение к интернету.';
    }
  }
}

function showPendingUpdate() {
  if (pendingUpdate && !document.hidden && !session && !document.querySelector('dialog[open]')) {
    showRelease(pendingUpdate);
    pendingUpdate=null;
  }
}

async function checkUpdateOnEntry() {
  if (!isAndroidApp || document.hidden || session || document.querySelector('dialog[open]')) return;
  showPendingUpdate();
  const day=dayNumber();
  if (lastUpdateDay===day) return;
  lastUpdateDay=day;
  try {localStorage.setItem(updateDayKey,String(day));} catch {}
  const requestId=manualUpdateCheck;
  try {
    const release=await latestRelease();
    if (requestId!==manualUpdateCheck || !isNewRelease(release)) return;
    pendingUpdate=release;
    showPendingUpdate();
  } catch {}
}

updateClose.addEventListener('click',()=>{
  if (typeof updateDialog.close==='function') updateDialog.close();
  else updateDialog.removeAttribute('open');
  app.querySelector('[data-action=update]')?.focus();
});
updateInstall.addEventListener('click',()=>{
  if (!window.ChronographAndroid) return;
  updateInstall.disabled=true;
  updateStatus.textContent='Скачиваем и проверяем APK…';
  window.ChronographAndroid.installLatest();
});
window.reportInstallStatus=(message,retry)=>{
  updateStatus.textContent=message;
  updateInstall.disabled=!retry;
};

const levelMeter = n => '<div class="meter" role="progressbar" aria-label="Уровень" aria-valuenow="'+n+'" aria-valuemax="150"><span style="width:'+n/MAX_LEVEL*100+'%"></span></div>';

const dailyDate = (day,options)=>new Date(day*dayMs).toLocaleDateString('ru-RU',{...options,timeZone:'UTC'});
const shortDailyDate = day=>dailyDate(day,{day:'numeric',month:'long'});
const dailyScope = daily=>[epochNames[daily.epoch],epochRegions[daily.epoch]?.[daily.region] ?? 'Египет',
  (epochTopics[daily.epoch] || topics)[daily.topic]].join(' · ');
const monthOf = day=>new Date(day*dayMs).toISOString().slice(0,7);
let calendarDay;
let calendarMonth;
let experiment;
let focusCalendar = false;

function dailyCard() {
  const daily = challenge();
  const completed = dailyResult(daily.day);
  return `<section class="daily-banner" aria-labelledby="daily-title">
    <p class="daily-label">Тест дня · ${shortDailyDate(daily.day)}</p>
    <h1 id="daily-title">${daily.title}</h1>
    <p class="daily-scope">${dailyScope(daily)}</p>
    <button class="primary play-day" data-action="daily">Играть</button>
    ${completed ? `<div class="daily-score"><span>Первый результат · ${completed.score}/10</span>
      <a href="#daily-review-${daily.day}">Разбор ответов</a></div>` : ''}
  </section>`;
}

function modeTabs(active) {
  const modes = [['home','Тест дня'],['setup','Свободный режим'],['experiment','Эксперимент']];
  return `<nav class="mode-tabs" aria-label="Режимы игры">${modes.map(([page,label])=>
    `<a href="#${page}" ${page===active ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

function calendar(today) {
  const lower = Math.min(firstDailyDay,today);
  if (calendarDay === undefined || calendarDay > today) calendarDay = Math.max(lower,today-1);
  if (!calendarMonth || calendarMonth < monthOf(lower) || calendarMonth > monthOf(today)) calendarMonth = monthOf(calendarDay);
  const first = new Date(calendarMonth+'-01T00:00:00Z');
  const start = first.getTime()/dayMs;
  const offset = (first.getUTCDay()+6)%7;
  const last = Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,1)/dayMs-1;
  const daily = calendarDay >= start && calendarDay <= last ? challenge(calendarDay) : null;
  const completed = daily && dailyResult(daily.day);
  const dates = Array.from({length:last-start+1},(_,i)=>{
    const day = start+i;
    if (day<lower || day>today) return `<span class="calendar-date unavailable">${i+1}</span>`;
    const score = dailyResult(day);
    return `<button class="calendar-date" data-calendar-day="${day}" aria-pressed="${day===calendarDay}"${day===today?' aria-current="date"':''}
      aria-label="${shortDailyDate(day)}${score ? ', пройден' : ''}">${i+1}${score ? '<span aria-hidden="true">✓</span>' : ''}</button>`;
  }).join('');
  return `<section class="panel daily-calendar" aria-labelledby="calendar-title">
    <div class="calendar-heading"><h2 id="calendar-title">Календарь тестов</h2><span class="meta">✓ Пройден</span></div>
    <div class="calendar-month">
      <button class="secondary" data-calendar-month="${start-1}" aria-label="Предыдущий месяц" ${start<=lower?'disabled':''}>‹</button>
      <strong aria-live="polite">${dailyDate(start,{month:'long'})} ${first.getUTCFullYear()}</strong>
      <button class="secondary" data-calendar-month="${last+1}" aria-label="Следующий месяц" ${last>=today?'disabled':''}>›</button>
    </div>
    <div class="calendar-days">
      ${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(label=>`<span class="calendar-weekday">${label}</span>`).join('')}
      ${'<span aria-hidden="true"></span>'.repeat(offset)}${dates}
    </div>
    ${daily ? `<div class="calendar-selection">
      <div><p class="meta">${shortDailyDate(daily.day)}${completed ? ' · '+completed.score+'/10' : ''}</p>
      <strong>${daily.title}</strong>${completed ? `<a class="source calendar-review" href="#daily-review-${daily.day}">Разбор ответов</a>` : ''}</div>
      <button class="secondary" data-play-day="${daily.day}">${completed?'Повторить':'Играть'}</button>
    </div>` : ''}
  </section>`;
}

function periodBounds(s) {
  if (s.century === 'all') return [1501,2000];
  const [first,last] = spans[s.slice] || spans.all;
  const base = (Number(s.century)-1)*100;
  return [base+first,base+last];
}

function regionOptions(s) {
  const [from,to] = periodBounds(s);
  const eras = [
    [1501,1546,'Московское государство'],
    [1547,1720,'Русское царство'],
    [1721,1916,'Российская империя'],
    [1917,1921,'Россия'],
    [1922,1991,'СССР'],
    [1992,2000,'Россия']
  ];
  const names = eras.filter(([first,last]) => first <= to && last >= from).map(era => era[2]);
  const ru = names.length > 1 && names.includes('СССР') ? 'Россия и СССР' : names.join(' и ');
  return {...regions,ru:ru || 'Россия'};
}

function pool(s) {
  const [from,to] = periodBounds(s);
  const matches = e => e.year >= from && e.year <= to &&
    (s.region === 'all' || e.region === s.region) && inTopic(e,s.topic);
  return bank.filter(q => q.related.every(matches));
}

function planRound(config,random=Math.random) {
  if (config.epoch && epochBank.length) {
    const candidates = freshQuestions(epochCandidates(config));
    const picked = pickEpochRound(candidates, random);
    return {candidates, picked, priority:()=>0, extra:0};
  }
  const exact=new Set(pool(config));
  const [from,to]=periodBounds(config);
  const {region,topic}=config;
  const priority=q=>{
    if (exact.has(q)) return 0;
    const samePeriod=q.related.every(event=>event.year>=from && event.year<=to);
    const sameRegion=q.related.every(event=>region==='all' || event.region===region);
    const sameTopic=q.related.every(event=>inTopic(event,topic));
    if (sameTopic && sameRegion) return 2;
    if (sameTopic && samePeriod) return 3;
    if (sameTopic) return 4;
    if (sameRegion && samePeriod) return 5;
    if (samePeriod || sameRegion) return 6;
    return 7;
  };
  const candidates=freshQuestions(bank);
  const picked=pickRound(candidates,random,priority);
  return {candidates,picked,priority,extra:picked?.filter(q=>priority(q)>0).length ?? 0};
}

function questionScope(question) {
  const century=String(Math.ceil(question.event.year/100));
  const {region,topic}=question.event;
  return [centuries[century],regionOptions({century,slice:'all'})[region],topics[topic]].join(' · ');
}

const bankExhausted='На сегодня не хватает свежих вопросов нужной сложности во всём банке.';


const moscowCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'numeric',day:'numeric'});
function dayNumber(date = new Date()) {
  const values=Object.fromEntries(moscowCalendar.formatToParts(date).map(({type,value})=>[type,Number(value)]));
  return Date.UTC(values.year,values.month-1,values.day)/dayMs;
}

function streak(rounds) {
  const days = [...new Set(rounds.filter(r=>!r.archivedDaily).map(r => r.day))].sort((a,b) => a-b);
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
const scoreMessages = [
  ['У каждого историка был первый раунд','Начните с разбора одного вопроса. В следующем раунде он уже не застанет вас врасплох.'],
  ['Ну ничего, ещё наверстаете','Первый верный ответ уже есть. От него и оттолкнёмся.'],
  ['Две находки в архиве','Посмотрите разбор. Пара новых фактов пригодится в следующем раунде.'],
  ['Знакомые имена уже встречаются','Попробуйте ещё одну эпоху или перечитайте ответы к этому раунду.'],
  ['Уверенное начало','Четыре верных ответа на вопросы разной сложности — хороший шаг.'],
  ['Половина хроники прочитана','Пять из десяти. Ещё немного, и знакомых событий будет больше, чем загадок.'],
  ['Хорошо ориентируетесь','Шесть верных ответов. Основные события уже складываются в картину.'],
  ['Знаток эпохи','Семь из десяти. Вы хорошо разбираетесь в теме.'],
  ['Почти без пробелов','Восемь верных ответов. Осталось уточнить пару деталей.'],
  ['Один шаг до идеала','Девять из десяти. Посмотрите, какой единственный вопрос отделил вас от максимума.'],
  ['Вы — доктор исторических наук!','Десять из десяти. Даже сложные вопросы вас не остановили.']
];
const period = s => s.epoch ? epochNames[s.epoch] : s.century === 'all' ? 'Все века' : centuries[s.century] + (s.slice && s.slice !== 'all' ? ' · '+periodBounds(s).join('–') : '');
const selectedLabels = (selection, names) => [].concat(selection).map(key=>names[key]).filter(Boolean).join(', ');
const setupTopics = s => epochTopics[s.epoch] || topics;
const setupRegions = s => s.epoch ? {all:regions.all,...epochRegions[s.epoch]} : regionOptions(s);
const hasRegionFilter = s => !s.epoch || Object.hasOwn(epochRegions,s.epoch);
const description = s => [period(s),hasRegionFilter(s) ? selectedLabels(s.region,setupRegions(s)) : '',
  selectedLabels(s.topic,setupTopics(s))].filter(Boolean).join(' · ');
const centuryOptions = {...centuries,all:'Все века'};
const filterLabels = {century:'Век',region:'Регион'};
const filterOptions = name => name === 'century' ? centuryOptions : setupRegions(settings);
const filterButton = name => `<div class="filter-field"><span id="label-${name}">${filterLabels[name]}</span>
  <button type="button" class="filter-button" data-filter="${name}" aria-haspopup="dialog" aria-labelledby="label-${name} value-${name}">
  <span id="value-${name}">${selectedLabels(settings[name],filterOptions(name))}</span><span aria-hidden="true">⌄</span></button></div>`;
const topicSelected = key => Array.isArray(settings.topic) ? settings.topic.includes(key) : settings.topic===key;


function showHelp() {
  app.innerHTML = `<div class="quiz help">
    <h1>Справка</h1>
    <section class="panel">
      <h2>Как выбрать раунд</h2>
      <p>Кнопка «Играть» открывает тест дня. Новый выпуск появляется в 00:00 по Москве. В календаре доступны прошлые выпуски и разбор ответов. Первый результат каждого выпуска сохраняется на устройстве.</p>
      <p>В «Свободном режиме» выберите эпоху, регионы и темы. «Эксперимент» подберёт случайное сочетание, для которого есть полный раунд.</p>
    </section>
    <section class="panel">
      <h2>Какие бывают вопросы</h2>
      <p>В раунде 5 простых, 3 средних и 2 сложных вопроса. Вопросы разной сложности чередуются. Свободный режим и эксперимент исключают показанные вопросы на 10 календарных дней. Открывая выпуск из календаря повторно, вы получаете его исходную подборку.</p>
      <p>«Государство» — правители, реформы и договоры. «Войны» — сражения и кампании. «Культура и наука» — книги, искусство и исследования. В отдельных подборках есть открытия, изобретения, исторические личности и неожиданные факты.</p>
      <p>Можно встретить вопрос о том, кто взошёл на престол, зачем был нужен старинный прибор или где произошло важное событие.</p>
    </section>
    <section class="panel">
      <h2>Режимы исторической справки</h2>
      <dl>
        <dt>Хроника</dt><dd>Исторические справки ко всем вопросам доступны офлайн. Этот режим включён по умолчанию.</dd>
        <dt>Читальный зал</dt><dd>То же пояснение со ссылкой на источник или поиск в Википедии. Интернет нужен, чтобы открыть ссылку.</dd>
      </dl>
      <p>Выберите режим на вкладке «Настройки». Настройка сохраняется и действует также в тесте дня. После ответа откройте «Историческую справку». Её просмотр не расходует подсказки раунда.</p>
    </section>
    <section class="panel">
      <h2>Подсказки</h2>
      <p>За раунд можно использовать три подсказки на выбор. Они доступны до ответа на вопрос.</p>
      <dl>
        <dt>50/50</dt><dd>Убирает два неверных варианта.</dd>
        <dt>Историческая справка</dt><dd>Даёт короткую подсказку о событии, человеке или эпохе.</dd>
        <dt>Заменить вопрос</dt><dd>Предлагает другой вопрос той же темы и сложности, если в подборке остался подходящий.</dd>
      </dl>
    </section>
    <div class="actions"><a class="primary" href="#home">К выбору раунда</a></div>
  </div>`;
}

function referenceSettings() {
  const options = [['chronicle','Хроника','Краткая справка офлайн'],['reading-room','Читальный зал','Справка и ссылки онлайн']];
  return `<div class="reference-mode">
    <strong id="reference-mode-label">Справка после ответа</strong>
    <div class="reference-options" role="group" aria-labelledby="reference-mode-label">
      ${options.map(([value,label,caption])=>'<button type="button" class="secondary" data-reference-mode="'+value+'" aria-pressed="'+(referenceMode===value)+'"><strong>'+label+'</strong><span>'+caption+'</span></button>').join('')}
    </div>
  </div>`;
}

function setReferenceMode(mode) {
  if (mode!=='chronicle' && mode!=='reading-room') return;
  referenceMode=mode;
  try {localStorage.setItem(referenceModeKey,mode);} catch {}
  app.querySelectorAll('[data-reference-mode]').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.referenceMode===mode));
  });
}

function answerReference(question) {
  const {event}=question;
  const note=window.referenceNotes.find(([pattern])=>pattern.test(event.title));
  const eventNote=window.eventReferences.get(event.title);
  const text=question.epoch ? question.explanation : note?.[1] || eventNote?.[0] || question.explanation;
  let link='';
  if (referenceMode==='reading-room') {
    const source=question.source ? [question.source,'Источник'] : note?.[2] ? note.slice(2) : eventNote?.slice(1) || window.referenceSources.find(([pattern])=>pattern.test(event.title))?.slice(1);
    if (source) link='<a class="source" href="'+source[0]+'">Подробнее · '+source[1]+'</a>';
    else {
      const term=event.title.slice(0,110)+(event.year ? ' '+event.year : '');
      link='<a class="source" href="https://ru.wikipedia.org/wiki/Special:Search?search='+encodeURIComponent(term)+'">Найти материалы в Википедии</a>';
    }
  }
  if (!text && !link) return '';
  return `<details class="answer-reference"><summary>${text ? 'Историческая справка' : 'Источники по теме'}</summary>${text ? '<p>'+text+'</p>' : ''}${link}</details>`;
}

function home() {
  app.innerHTML = `${dailyCard()}${modeTabs('home')}<div id="calendar">${calendar(dayNumber())}</div>`;
}

function showSetup() {
  const cards = settings.epoch ? `<fieldset><legend>Эпоха</legend><div class="epoch-options">${Object.entries(epochNames).map(([key,label])=>
    `<button type="button" class="epoch-option" data-epoch="${key}" aria-pressed="${settings.epoch===key}">
    <span class="epoch-art" aria-hidden="true"></span><strong>${label}</strong>
    ${epochDates[key] ? '<small>'+epochDates[key]+'</small>' : ''}</button>`).join('')}</div></fieldset>` : '';
  app.innerHTML = `${dailyCard()}${modeTabs('setup')}
  <div class="layout"><section class="panel"><h2>Свободный выбор</h2>
  ${cards}<div class="form-grid">${settings.epoch ? '' : filterButton('century')}${hasRegionFilter(settings) ? filterButton('region') : ''}</div>
  <fieldset><legend>Тематика</legend><p class="meta topic-instructions">Отметьте одну или несколько тем.</p><div class="topics">${Object.entries(setupTopics(settings)).map(([k,t]) => `<button class="topic" data-topic="${k}" aria-pressed="${topicSelected(k)}"><img alt="" src="${topicImages[k] || k}.jpg"><span>${t}</span><span class="topic-check" aria-hidden="true">✓</span></button>`).join('')}</div></fieldset>
  <div class="actions"><button class="primary" data-action="start" type="button">Начать раунд</button><p class="meta" id="availability" aria-live="polite"></p></div></section>
  </div>`;
  updateSetup();
}

function updateSetup() {
  const plan=planRound(settings,()=>0.5);
  for (const name of Object.keys(filterLabels)) {
    const label = app.querySelector('#value-'+name);
    if (label) label.textContent = selectedLabels(settings[name],filterOptions(name));
  }
  app.querySelector('[data-action="start"]').disabled = !plan.picked;
  app.querySelector('#availability').textContent = plan.picked ?
    '5 простых · 3 средних · 2 сложных' :
    settings.epoch ? 'В этой подборке не хватает свежих вопросов нужной сложности.' : bankExhausted;
  app.querySelectorAll('[data-topic]').forEach(button => {
    button.setAttribute('aria-pressed',String(topicSelected(button.dataset.topic)));
  });
}

const experimentOptions = Object.entries(epochRegions).flatMap(([epoch,areas])=>
  Object.keys(areas).filter(region=>region!=='all').flatMap(region=>
    Object.keys(epochTopics[epoch] || topics).filter(topic=>topic!=='all')
      .map(topic=>({epoch,region,topic}))));

function chooseExperiment() {
  const choices = shuffle(experimentOptions).filter(option=>option!==experiment);
  if (experiment) choices.push(experiment);
  experiment = choices.find(option=>planRound(option,()=>0.5).picked);
}

function showExperiment(withDraw = false) {
  app.innerHTML = `${dailyCard()}${modeTabs('experiment')}
    <section class="panel experiment-panel"><h2>Эксперимент</h2>
      <p class="meta">Случайная эпоха, регион и тема на один раунд.</p>
      <button class="primary" data-action="experiment">Подобрать случайно</button>
      ${experiment ? `<p class="experiment-selection" aria-live="polite">${description(experiment)}</p>
        <button class="secondary" data-action="play-experiment">Начать раунд</button>` :
        withDraw ? `<p class="meta" role="status">${bankExhausted}</p>` : ''}
    </section>`;
}

function start(daily = null, config = settings) {
  const random=daily ? dailyRandom(daily.day) : Math.random;
  const {candidates,picked,priority}=daily ?
    {candidates:daily.questions,picked:dailyQuestions(daily),priority:()=>0} : planRound(config,random);
  if (!picked) return;
  if (daily) rememberEdition(daily,picked);
  session={settings:{...config},daily,candidates,priority,startedDay:dayNumber(),initialQuestions:picked.map(questionIdentity),
    questions:picked.map(q=>({...q,choices:shuffle(q.options,random)})),seen:new Set(picked.map(q=>q.event.id)),
    index:0,selected:null,hidden:[],clue:false,hints:0,score:0,review:[],dateShown:picked.some(q=>q.dateQuestion)};
  go('round');
}

function round() {
  const s = session;
  const q = s.questions[s.index];
  rememberQuestion(q);
  const answered = s.selected !== null;
  const correct = answered && s.selected === q.options[0];
  const hintsLeft=HINT_LIMIT-s.hints;
  const hint=s.hidden.length>0;
  const canReplace=hintsLeft>0 && replacements(s,q).length>0;
  app.innerHTML = `<div class="quiz round-screen">
  <div class="round-top">
    <div class="brand"><span class="seal" aria-hidden="true">◈</span> Хронограф</div>
    <button class="secondary round-exit" data-action="exit">Выйти</button>
  </div>
  <div class="round-progress">
    <p class="meta">${s.priority?.(q) > 0 ? questionScope(q) : s.daily ? s.daily.title : description(s.settings)}</p>
    <div class="actions round-status"><strong>Вопрос ${s.index+1} из 10 · ${difficultyNames[q.difficulty]}</strong><span>Верно: ${s.score}</span></div>
    <div class="round-segments" role="progressbar" aria-label="Прогресс раунда" aria-valuemin="0" aria-valuenow="${s.index+Number(answered)}" aria-valuemax="10">
      ${s.questions.map((_,i)=>'<span'+(i<s.index+Number(answered)?' class="complete"':'')+'></span>').join('')}
    </div>
  </div>
  <section class="round-body" aria-labelledby="question">
    <h1 class="question" id="question">${q.prompt}</h1>
    ${q.subject ? '<p class="round-subject"><strong>'+q.subject+'</strong></p>' : ''}
    <div class="answers">${q.choices.map((choice,i) => {
      const cls = answered && choice === q.options[0] ? 'good' : answered && s.selected === choice ? 'bad' : s.hidden.includes(choice) ? 'eliminated' : '';
      return `<button class="answer ${cls}" data-answer="${i}" ${answered || s.hidden.includes(choice) ? 'disabled' : ''}><b>${'АБВГ'[i]}</b><span>${choice}</span>${cls==='good' ? '<span class="answer-mark" aria-hidden="true">✓</span>' : cls==='bad' ? '<span class="answer-mark" aria-hidden="true">×</span>' : ''}</button>`;
    }).join('')}</div>
    <p class="feedback ${answered ? (correct ? 'feedback-correct' : 'feedback-wrong') : ''}" role="status">${answered ? (correct ? '<strong>Верно!</strong>' : '<strong>Неверно. Правильный ответ — '+'АБВГ'[q.choices.indexOf(q.options[0])]+'.</strong>') : hint ? 'Два неверных варианта исключены.' : ''}</p>
    ${answered ? answerReference(q) : ""}
    <div class="actions round-controls">${answered ? `<button class="primary" data-action="next">${s.index===9?'Показать результат':'Следующий вопрос'}</button>` : `<div class="hint-tools">
      <p class="meta">Подсказки · ${hintsLeft} из ${HINT_LIMIT} доступно</p>
      <div class="hint-buttons">
        <button class="secondary" data-action="hint" ${!hintsLeft || hint?'disabled':''}>50/50</button>
        <button class="secondary" data-action="clue" ${!hintsLeft || s.clue?'disabled':''}>Историческая справка</button>
        <button class="secondary" data-action="replace" ${!canReplace?'disabled':''}>Заменить вопрос</button>
      </div>
      ${s.clue ? '<p class="hint-note">'+q.clue+'</p>' : ''}
      ${hintsLeft && !canReplace ? '<p class="meta">В этой подборке нет замены той же темы и сложности.</p>' : ''}
    </div>`}</div>
  </section></div>`;
}

function finish() {
  const s = session;
  const before = earned();
  const previousLevel = playerLevel(progress);
  result = {score:s.score,hints:s.hints,day:dayNumber(),date:new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'}),...s.settings, review:s.review};
  if (s.daily) {
    const {epoch,region,topic} = s.daily;
    Object.assign(result,{epoch,region,topic});
    result.dailyEdition = true;
    result.archivedDaily = s.daily.day < s.startedDay;
    if (!result.archivedDaily) result.day = s.daily.day;
    result.dailyDay = s.daily.day;
    result.dailyTitle = s.daily.title;
    result.dailyArticle = s.daily.url;
    result.dailyQuestions = s.initialQuestions;
  }
  const {review, ...record} = result;
  const previous = s.daily && dailyResult(s.daily.day);
  if (!previous) progress.push(s.daily ? {...record,review} : record);
  else {
    previous.dailyQuestions = s.initialQuestions;
    previous.review = review;
    previous.reviewScore = s.score;
  }
  try {localStorage.setItem(key,JSON.stringify(progress));} catch {result.unsaved = true;}
  result.badges = earned()-before;
  result.level = playerLevel(progress);
  result.gain = result.level-previousLevel;
  result.promoted = titleIndex(result.level) > titleIndex(previousLevel);
  session = null;
  go('result');
}

function mistakeList(review) {
  const mistakes = review.filter(item => item.selected !== item.correct);
  if (!mistakes.length) return '<p>Все ответы верны.</p>';
  return `<ol class="history">${mistakes.map(m => `<li><strong>${m.prompt}</strong>${m.subject ? '<br>'+m.subject : ''}<br>Ваш ответ — ${m.selected}. Верный — ${m.correct}.${m.identity && bank.some(q=>q.identity===m.identity) ? answerReference(bank.find(q=>q.identity===m.identity)) : ''}</li>`).join('')}</ol>`;
}

function dailyReview(day) {
  const completed = dailyResult(day);
  if (!completed?.review) {home(); return;}
  app.innerHTML = `<div class="quiz"><p class="meta">${completed.dailyTitle}</p><h1>Разбор ошибок</h1>
    <section class="panel"><h2>${completed.reviewScore ?? completed.score} из 10</h2>${mistakeList(completed.review)}
    <div class="actions"><a class="secondary" href="#home">К календарю</a><button class="primary" data-play-day="${day}">Повторить</button></div>
    </section></div>`;
}

function dailySummary(r) {
  const daily = challenge(r.dailyDay);
  app.innerHTML = `<div class="quiz daily-summary">
    <a class="daily-back" href="#home">‹ К тестам</a>
    <p class="daily-label">Результат теста дня · ${shortDailyDate(daily.day)}</p>
    <h1>${daily.title}</h1>
    <p class="meta">${dailyScope(daily)}</p>
    <div class="daily-result"><strong>${r.score} / 10</strong><span>верных ответов</span></div>
    <section class="panel"><h2>Историческая справка</h2><p>${daily.note}</p>
      ${referenceMode==='reading-room' ? `<a class="source" href="${daily.url}">Источник ↗</a>` : ''}
    </section>
    ${r.unsaved ? '<p role="status">Браузер заблокировал сохранение прогресса.</p>':''}
    <button class="secondary daily-back-calendar" data-action="return-calendar">Открыть календарь</button>
    ${r.score<10 ? `<details class="panel"><summary>Разбор ошибок</summary>${mistakeList(r.review)}</details>` : ''}
  </div>`;
}

function summary() {
  const r = result;
  if (r.dailyEdition) {dailySummary(r); return;}
  const [headline,praise]=scoreMessages[r.score];
  app.innerHTML = `<div class="quiz"><p class="meta">${r.dailyTitle || description(r)}</p><h1>${headline}</h1><p class="sub">${praise}</p>
  <section class="panel"><h2>${r.score} из 10</h2><p><strong>Уровень ${r.level} / 150</strong> ${r.gain ? `· +${r.gain} за раунд` : ''}</p>${levelMeter(r.level)}${displayTitle(r.level, r.promoted)}
  <div class="stats"><div><strong>${r.hints}</strong>Подсказок</div><div><strong>${streak(progress).current}</strong>Дней подряд</div><div><strong>${r.badges}</strong>Новых наград</div></div>
  ${r.unsaved ? '<p role="status">Браузер заблокировал сохранение прогресса.</p>':''}
  <div class="actions">${planRound(settings,()=>0.5).picked ? '<button class="primary" data-action="start">Сыграть ещё</button>' : ''}<a class="secondary" href="#setup">Настроить раунд</a></div></section>
  ${r.score < 10 ? `<section class="panel"><h2>Разбор ошибок</h2>${mistakeList(r.review)}</section>` : ''}</div>`;
}

function showProgress() {
  const stats = streak(progress);
  const best = Math.max(0,...progress.map(r=>r.score));
  const history = progress.slice(-10).reverse();
  app.innerHTML = `<div class="progress"><h1>Мой прогресс</h1><section class="panel"><h2>Уровень ${playerLevel(progress)} / 150</h2>${levelMeter(playerLevel(progress))}${displayTitle(playerLevel(progress))}<p class="sub">+1 уровень за завершённый раунд.</p>
  <div class="stats"><div><strong>${progress.length}</strong>Завершено раундов</div><div><strong>${best}/10</strong>Лучший результат</div><div><strong>${numDays(stats.current)}</strong>Текущая серия · рекорд ${numDays(stats.best)}</div></div>
  </section><section class="panel"><h2>Награды</h2><div class="awards">${badges.map(([icon,name,rule,check])=> `<article class="award ${check(progress)?'':'locked'}"><span class="symbol" aria-hidden="true">${icon}</span><strong>${name}</strong><p class="meta">${rule}</p><small>${check(progress)?'Получена':'Не получена'}</small></article>`).join('')}</div></section>
  <section class="panel"><h2>Последние раунды</h2>${history.length ? '<ul class="history">'+history.map(r=>'<li><strong>'+r.score+'/10</strong> · '+(r.dailyTitle || description(r))+' · '+r.date+'</li>').join('')+'</ul>' : '<p>Здесь появятся результаты после первого раунда.</p>'}</section>
  </div>`;
}

function showSettings() {
  app.innerHTML = `<div class="quiz settings"><h1>Настройки</h1>
  <section class="panel"><h2>Оформление</h2><button class="secondary" data-action="theme" type="button"></button></section>
  <section class="panel">${referenceSettings()}</section>
  ${isAndroidApp ? `<section class="panel"><h2>Версия ${appVersion}</h2><p class="sub">Обновление можно установить поверх текущей версии.</p><button class="primary" data-action="update" type="button">Проверить обновления</button></section>` : `<section class="panel"><h2>Установка на телефон</h2><p class="sub">На iPhone откройте приложение в Safari, нажмите «Поделиться» и выберите «На экран Домой». На Android в меню Chrome выберите «Установить приложение» или «Добавить на главный экран».</p><button class="secondary" data-action="install">Установить приложение</button><p class="meta" id="install-status" aria-live="polite"></p> <a class="secondary" href="${updateUrl}">Скачать APK</a></section>`}
  <section class="panel"><a class="source" href="#help">Справка</a></section></div>`;
  applyTheme();
}

function go(page) {
  if (location.hash === '#'+page) render();
  else location.hash = '#'+page;
}
function render() {
  const page = location.hash.slice(1);
  document.documentElement.dataset.screen = page==='round' && session ? 'round' : '';
  document.documentElement.dataset.page = page || 'home';
  document.querySelector('#streak').textContent = numDays(streak(progress).current);
  document.querySelectorAll('[data-nav]').forEach(link => {
    const active = link.dataset.nav === (page === 'help' ? 'settings' : ['progress','settings'].includes(page) ? page : 'home');
    link.classList.toggle('active',active);
    if(active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  if (page === 'round' && session) round();
  else if (page === 'result' && result) summary();
  else if (/^daily-review-\d+$/.test(page)) dailyReview(Number(page.slice('daily-review-'.length)));
  else if (page === 'progress') showProgress();
  else if (page === 'setup') showSetup();
  else if (page === 'experiment') showExperiment();
  else if (page === 'settings') showSettings();
  else if (page === 'help') showHelp();
  else home();
  window.scrollTo(0,0);
  if (focusCalendar && page==='home') {
    focusCalendar=false;
    app.querySelector('[data-calendar-day][aria-pressed=true]')?.focus({preventScroll:true});
    app.querySelector('#calendar')?.scrollIntoView({block:'nearest'});
  }
  showPendingUpdate();
}

const exitDialog = document.querySelector('#exit-dialog');
let exitDestination = 'home';
function confirmExit(destination) {
  exitDestination = destination;
  if (!exitDialog.open) exitDialog.showModal();
}
document.querySelector('#exit-cancel').addEventListener('click',()=>exitDialog.close());
document.querySelector('#exit-confirm').addEventListener('click',()=>{
  exitDialog.close();
  session = null;
  go(exitDestination);
});
document.addEventListener('click',event=>{
  const link = event.target.closest('a[href^="#"]');
  if (location.hash !== '#round' || !session || !link || link.hash === '#round') return;
  event.preventDefault();
  confirmExit(link.hash.slice(1));
});


const filterDialog = document.querySelector('#filter-dialog');
const filterTitle = document.querySelector('#filter-title');
const filterChoices = document.querySelector('#filter-choices');
let filterName;
document.querySelector('#filter-close').addEventListener('click',()=>filterDialog.close());
filterChoices.addEventListener('click',event=>{
  const option = event.target.closest('button[data-value]');
  if (!option) return;
  const value = option.dataset.value;
  if (settings.epoch && filterName==='region' && value!=='all') {
    const selected = settings.region==='all' ? [] : [].concat(settings.region);
    const next = selected.includes(value) ? selected.filter(key=>key!==value) : [...selected,value];
    settings.region = next.length ? next : 'all';
    renderFilterOptions();
    filterChoices.querySelector('[data-value="'+value+'"]')?.focus();
    updateSetup();
    return;
  }
  settings[filterName] = value;
  filterDialog.close();
  updateSetup();
});
function renderFilterOptions() {
  filterChoices.innerHTML=Object.entries(filterOptions(filterName)).map(([value,label])=>{
    const checked=[].concat(settings[filterName]).includes(value);
    return `<button type="button" class="filter-option" data-value="${value}" aria-pressed="${checked}"><span>${label}</span>${checked?'<span aria-hidden="true">✓</span>':''}</button>`;
  }).join('');
}
function openFilter(name) {
  filterName=name;
  filterTitle.textContent=filterLabels[name];
  renderFilterOptions();
  filterDialog.showModal();
  filterChoices.querySelector('[aria-pressed="true"]')?.focus();
}
function toggleTopic(key) {
  const selected = settings.topic === 'all' ? [] : [].concat(settings.topic);
  const next = selected.includes(key) ? selected.filter(value=>value!==key) : [...selected,key];
  settings.topic = key==='all' || !next.length ? 'all' : next;
  updateSetup();
}
app.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.referenceMode) {setReferenceMode(button.dataset.referenceMode); return;}
  if (button.dataset.topic) {toggleTopic(button.dataset.topic); return;}
  if (button.dataset.epoch) {
    if (settings.epoch!==button.dataset.epoch) {
      Object.assign(settings,{epoch:button.dataset.epoch,region:'all',topic:'all'});
      showSetup();
      app.querySelector('[data-epoch][aria-pressed="true"]')?.focus();
    }
    return;
  }
  if (button.dataset.filter) {openFilter(button.dataset.filter); return;}
  if (button.dataset.action === 'theme') {toggleTheme(); return;}
  if (button.dataset.action === 'update') {checkUpdate(); return;}
  if (button.dataset.action === 'install') {
    if (installPrompt) {await installPrompt.prompt(); installPrompt = null;}
    else document.querySelector('#install-status').textContent = 'Для установки воспользуйтесь меню браузера.';
    return;
  }
  if (button.dataset.calendarDay || button.dataset.calendarMonth) {
    const today = dayNumber();
    const requested = Number(button.dataset.calendarDay ?? button.dataset.calendarMonth);
    if (button.dataset.calendarMonth) {
      calendarDay = Math.min(today,Math.max(firstDailyDay,requested));
      calendarMonth = monthOf(calendarDay);
    } else calendarDay=requested;
    app.querySelector('#calendar').innerHTML=calendar(today);
    app.querySelector('[data-calendar-day][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  if (button.dataset.playDay) {
    const day = Number(button.dataset.playDay);
    if (day>=firstDailyDay && day<=dayNumber()) start(challenge(day));
    return;
  }
  if (button.dataset.action === 'return-calendar') {
    calendarDay=result.dailyDay;
    calendarMonth=monthOf(calendarDay);
    focusCalendar=true;
    go('home');
    return;
  }
  if (button.dataset.action === 'experiment') {
    chooseExperiment();
    showExperiment(true);
    app.querySelector('[data-action="experiment"]')?.focus({preventScroll:true});
    return;
  }
  if (button.dataset.action === 'play-experiment' && experiment) {
    start(null,experiment);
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
    s.review.push({prompt:q.prompt,subject:q.subject,correct:q.options[0],selected:s.selected,identity:q.identity});
    round();
    const next = app.querySelector('[data-action="next"]');
    next.focus({preventScroll:true});
    app.querySelector('.feedback').scrollIntoView?.({block:'nearest'});
  }
  const action=button.dataset.action;
  if (s.hints<HINT_LIMIT && s.selected===null && ['hint','clue','replace'].includes(action)) {
    if (action==='hint') {
      if (s.hidden.length) return;
      s.hidden=shuffle(q.options.slice(1)).slice(0,2);
    }
    if (action==='clue') {
      if (s.clue) return;
      s.clue=true;
    }
    if (action==='replace') {
      const choices=replacements(s,q);
      if (!choices.length) return;
      const replacement=preferFresh(choices)[0];
      s.questions[s.index]={...replacement,choices:shuffle(replacement.options)};
      s.seen.add(replacement.event.id);
      s.dateShown ||= Boolean(replacement.dateQuestion);
      s.hidden=[];
      s.clue=false;
    }
    s.hints++;
    round();
    app.querySelector('.answer:not(:disabled)').focus({preventScroll:true});
  }
  if (button.dataset.action === 'next' && s.selected !== null) {
    if (s.index === 9) {finish(); return;}
    s.index++; s.selected = null; s.hidden = []; s.clue = false; round();
    const question = app.querySelector('#question');
    question.tabIndex = -1;
    question.focus();
  }
  if (button.dataset.action === 'exit') confirmExit('home');
});
window.addEventListener('hashchange',()=>{
  if (session && location.hash !== '#round') {
    const destination = location.hash.slice(1) || 'home';
    history.pushState(null,'','#round');
    confirmExit(destination);
    return;
  }
  render();
});
let displayedDay = dayNumber();
function refreshDailyTheme() {
  const now = dayNumber();
  if (!document.hidden && now !== displayedDay) {
    displayedDay = now;
    if (['','#home','#setup','#experiment'].includes(location.hash)) render();
  }
}
window.setInterval(refreshDailyTheme,1000);
document.addEventListener('visibilitychange', () => {
  refreshDailyTheme();
  if (!document.hidden) checkUpdateOnEntry();
});
render();
checkUpdateOnEntry();
