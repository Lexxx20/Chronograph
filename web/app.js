'use strict';
const app = document.querySelector('#app');
const topics = {all:'Все темы',state:'Государство',war:'Войны',culture:'Культура и наука',trivia:'Интересные факты',discoveries:'Открытия и изобретения',people:'Исторические личности'};
const regions = {all:'Все регионы',eu:'Европа',ru:'Россия и СССР',as:'Азия и Ближний Восток',am:'Америка'};
const centuries = {16:'XVI век',17:'XVII век',18:'XVIII век',19:'XIX век',20:'XX век'};
const epochNames = {all:'Все эпохи',early:'Ранние цивилизации',classic:'Классический период',
  postclassic:'Постклассический период',modern:'Раннее Новое время',late:'Новейшее время',xx:'Начало XX века'};
const epochDates = {early:'До 500 г. до н. э.',classic:'500 до н. э. – 500 н. э.',
  postclassic:'500–1500',modern:'1501–1800',late:'1801–1900',xx:'1901 – 11 ноября 1918'};
const epochRegions = {
  classic:{grecoroman:'Греция и Рим',egypt:'Египет и Нубия',persia:'Персия',india:'Индия',china:'Китай',mesoamerica:'Мезоамерика'},
  postclassic:{europe:'Европа',rus:'Русь и Восточная Европа',mena:'Ближний Восток и Северная Африка',
    asia:'Центральная, Восточная, Южная и Юго-Восточная Азия',africa:'Африка к югу от Сахары',america:'Америка'},
  modern:{...regions,ru:'Русское царство и Российская империя'},late:{...regions,ru:'Российская империя'}
};
const epochTopics = {early:{all:'Все темы',state:'Общество и власть','writing+belief':'Письмо и верования',
  build:'Строительство и технологии',life:'Быт и традиции'},
  postclassic:{all:'Все темы',state:topics.state,war:topics.war,culture:topics.culture,
    discoveries:topics.discoveries,people:topics.people,life:'Быт и традиции'},
  xx:{all:'Все темы',war:'Войны начала века','state+culture+trivia':'Общество и культура'}};
const topicImages = {life:'trivia',build:'discoveries','writing+belief':'culture','state+culture+trivia':'culture'};
const spans = {all:[1,100],h1:[1,50],h2:[51,100],q1:[1,25],q2:[26,50],q3:[51,75],q4:[76,100]};
const badgeMilestones = (icon, tiers, metric, describe) =>
  tiers.map(([value,name])=>[icon,name,describe(value), stats=>metric(stats)>=value]);
const badgeGroups = [
  ['Раунды', badgeMilestones('✦',[[1,'Первый раунд'],[5,'Пять страниц'],[10,'Историк'],[20,'Летописец'],[35,'Хранитель записей'],[50,'Собрание томов'],[75,'Большая летопись'],[100,'Век вопросов']],
    s=>s.total,n=>'Завершить раунды · '+n)],
  ['Квизы дня', badgeMilestones('☀',[[1,'Сегодня в истории'],[3,'Утренняя привычка'],[7,'Семь выпусков'],[14,'Две недели открытий'],[30,'Месяц с историей'],[50,'Постоянный читатель']],
    s=>s.daily,n=>'Пройти квизы в день выпуска · '+n)],
  ['Архив', badgeMilestones('▤',[[1,'Из архива'],[3,'Три находки'],[5,'Перелистать календарь'],[10,'Десять прошлых выпусков'],[20,'Архивариус']],
    s=>s.archive,n=>'Пройти выпуски из архива · '+n)],
  ['Результаты', [
    ...badgeMilestones('◈',[[5,'Половина пути'],[7,'Уверенный ответ'],[8,'Точное попадание'],[9,'Почти идеально'],[10,'Без ошибок']],s=>s.best,n=>'Набрать за раунд · '+n+'/10'),
    ...badgeMilestones('◆',[[3,'Три безупречных раунда'],[5,'Пять десяток'],[10,'Коллекция десяток']],s=>s.perfect,n=>'Завершить раунды с 10/10 · '+n),
    ['◇','Своими силами','Завершить раунд без подсказок',s=>s.unassisted>=0],
    ['◇','Без подсказок','Набрать хотя бы 8 из 10 без подсказок',s=>s.unassisted>=8],
    ['◇','Чистая десятка','Набрать 10 из 10 без подсказок',s=>s.unassisted===10],
    ['◐','Помощь кстати','Набрать хотя бы 8 из 10, использовав подсказку',s=>s.highWithHelp],
    ['☀','Выпуск без ошибок','Пройти тематический выпуск с результатом 10 из 10',s=>s.perfectEdition],
    ['▤','Архив без ошибок','Пройти выпуск из архива с результатом 10 из 10',s=>s.perfectArchive]
  ]],
  ['Серии', badgeMilestones('♨',[[2,'И завтра тоже'],[3,'Три дня подряд'],[5,'Пять дней подряд'],[7,'Неделя подряд'],[14,'Две недели подряд'],[30,'Месяц подряд']],
    s=>s.streak,n=>'Сыграть дней подряд · '+n)],
  ['Свободный режим', [
    ...badgeMilestones('✧',[[1,'Свой маршрут'],[5,'По своим правилам'],[15,'Свободное исследование']],s=>s.free,n=>'Завершить свободные раунды · '+n),
    ['⊙','Пять эпох','Завершить свободные раунды в пяти разных эпохах',s=>s.epochs>=5],
    ['⌖','Знаток регионов','Пройти раунд в каждом из четырёх регионов',s=>s.regions]
  ]],
  ['Квиз недели', [
    ...badgeMilestones('✦',[[1,'Первое воскресенье'],[4,'Воскресная привычка'],[12,'Двенадцать выпусков']],
      s=>s.weeks,n=>'Пройти разные еженедельные квизы · '+n),
    ['✧','Безупречная неделя','Набрать 10 из 10 в квизе недели с первой попытки',s=>s.perfectWeek]
  ]],
  ['Случайная тема', badgeMilestones('✷',[[1,'Неожиданный маршрут'],[5,'Любопытство']],
    s=>s.experiments,n=>'Завершить случайно подобранные раунды · '+n)]
];
const settings = {century:'16',slice:'all',region:'all',topic:'all',
  ...(window.epochRows ? {epoch:'all'} : {})};
const key = 'chronograph-rounds-v1';
const referenceModeKey = 'chronograph-reference-mode';
let referenceMode = 'chronicle';
try {
  if (localStorage.getItem(referenceModeKey)==='reading-room') referenceMode='reading-room';
} catch {}

let progress = [];
let damagedHistory = null;
try {
  const raw = localStorage.getItem(key);
  if (raw !== null) {
    damagedHistory = raw;
    const records = JSON.parse(raw);
    if (Array.isArray(records)) {
      progress = records.filter(r=>r && Number.isInteger(r.score) && r.score>=0 && r.score<=10);
      if (progress.length === records.length) damagedHistory = null;
    }
  }
} catch { /* Storage may be unavailable or the last write incomplete. */ }

function saveRounds() {
  // Keep the original until the first successful recovery write.
  if (damagedHistory !== null) {
    localStorage.setItem(key+'-recovery', damagedHistory);
  }
  localStorage.setItem(key,JSON.stringify(progress));
  damagedHistory = null;
}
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
const makeBank = rows=>rows.map(([epoch, region, tagText, difficulty, identity,
  prompt, subject, options, clue, explanation, source]) => ({
  event:{id:identity,region,topic:tagText.split(',')[0],title:prompt},
  epoch, regions:region.split(','), tags:tagText.split(',').map(tag=>tag==='discovery' ? 'discoveries' : tag),
  difficulty, identity, prompt, subject, options, clue, explanation, source,
  personQuestion:personPrompt.test(prompt), dateQuestion:asksForDate({prompt})
}));
let epochBank = makeBank(window.epochRows || []);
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
const hintActions=['hint','clue','replace'];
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

// A shared explanation can give away a later answer. Keep the requested
// difficulty and person quotas when choosing among questions on the same event.
function distinctNotes(groups, horizon, random) {
  const counts=new Map();
  let prioritize=false;
  for (const {pool} of groups) for (const q of pool) {
    const count=(counts.get(q.explanation)||0)+1;
    counts.set(q.explanation,count);
    if (count>=horizon && horizon>1) prioritize=true;
  }
  const picked=[[],[],[]],seen=new Set();
  for (const {pool,count,index} of groups.filter(g=>g.count).sort((a,b)=>
    (a.pool.length-a.count)-(b.pool.length-b.count))) {
    const choices=shuffle(pool,random);
    // Spread multiple questions on the same event across the remaining rounds.
    if (prioritize) choices.sort((a,b)=>Number(counts.get(b.explanation)>=horizon)-
      Number(counts.get(a.explanation)>=horizon));
    let left=count;
    for (const q of choices) {
      if (seen.has(q.explanation)) continue;
      seen.add(q.explanation);
      picked[index].push(q);
      if (!--left) break;
    }
    if (left) return null;
  }
  return picked.map(group=>shuffle(group,random));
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
    for (const named of shuffle(allocations,random)) {
      const pools=groups.flatMap((_,index)=>[
        {index,pool:people[index],count:named[index]},
        {index,pool:others[index],count:counts[index]-named[index]}
      ]);
      if (dateNow) pools.push({index:2,pool:dates,count:1});
      const chosen=distinctNotes(pools,horizon,random);
      if (chosen) return roundOrder.map(level=>chosen[mix.findIndex(([difficulty])=>difficulty===level)].pop());
    }
  }
  return null;
}

function replacements(s,q) {
  if (s.daily) {
    // A published round has its own reserve. Recent plays may affect its order, never its availability.
    return s.daily.reserve.filter(other=>other.difficulty===q.difficulty && !s.seen.has(other.event.id));
  }
  const people=s.questions.filter(item=>item!==q && item.personQuestion).length;
  return freshQuestions(s.candidates).filter(other=>other.difficulty===q.difficulty && (!other.personQuestion || people<PERSON_LIMIT) &&
    (!s.priority || s.priority(other)<=s.priority(q)) && (!other.dateQuestion || !s.dateShown) &&
    (q.epoch ? true : s.settings.topic!=='all' && (!s.priority || s.priority(q)===0) ? [].concat(s.settings.topic).some(topic=>inTopic(q.event,topic) && inTopic(other.event,topic)) : other.event.topic===q.event.topic) &&
    !s.seen.has(other.event.id) && !s.questions.some(item=>questionIdentity(item)===questionIdentity(other) ||
      (q.epoch && item.explanation===other.explanation)));
}

const dayMs = 86400000;
const firstThematicDay = Date.UTC(2026,11,12)/dayMs;
const thematicArchive = window.thematicArchive || [];
const firstDailyDay = firstThematicDay-thematicArchive.length;
// 1.2.55 shipped Spain on Dec 18. Keep both quizzes available to people who
// already finished that edition, without touching saved answers or signed bytes.
function preservePlayedSpain(days) {
  const dec=Date.UTC(2026,11,18)/dayMs-firstDailyDay;
  const apr=Date.UTC(2027,3,24)/dayMs-firstDailyDay;
  const incas=days[dec],spain=days[apr];
  if (incas?.id!=='inca-empire' || spain?.id!=='spain-golden-age' ||
      incas.date!=='2026-12-18' || spain.date!=='2027-04-24' ||
      !dailyResult(incas.day,spain) || dailyResult(incas.day,incas) || dailyResult(spain.day,spain)) return days;
  const move=(issue,slot,question)=>{
    const visual={...issue.visual,question};
    const rawEdition={...issue.rawEdition,date:slot.date,visual};
    return {...issue,day:slot.day,date:slot.date,visual,rawEdition};
  };
  days[dec]=move(spain,incas,null);
  days[apr]=move(incas,spain,incas.fixed[1].identity);
  return days;
}
const makeEditions = (items,editionBank)=>preservePlayedSpain(items.map((edition,index)=>{
  const load = item=>{
    if (typeof item==='string') return editionBank.get(item);
    const [identity,difficulty,prompt,options,clue,explanation,source] = item;
    return {identity,difficulty,prompt,options,clue,explanation,source,epoch:edition.epoch,
      event:{id:identity,title:prompt,region:edition.region},personQuestion:personPrompt.test(prompt)};
  };
  const fixed = edition.questions.map(load);
  const reserve = edition.reserve.map(load);
  return {...edition,rawEdition:edition,day:firstDailyDay+index,fixed,reserve,questions:fixed.concat(reserve),
    url:edition.source};
}));
let editionBank = new Map(epochBank.map(question=>[question.identity,question]));
let themedEditions = makeEditions(thematicArchive.concat(window.thematicEditions || []),editionBank);
let lastDailyDay = firstDailyDay+themedEditions.length-1;

function challenge(day = dayNumber()) {
  return themedEditions[day-firstDailyDay] ?? null;
}

function dailyResult(day,edition=challenge(day)) {
  if (!edition) return undefined;
  return progress.find(record=>{
    if (!record.dailyEdition || record.dailyDay!==day || record.dailyTitle!==edition.title ||
      record.editionId!==edition.id || !Number.isInteger(record.score) || record.score<0 || record.score>10 ||
      !Array.isArray(record.review) || record.review.length!==roundOrder.length) return false;
    const ids = new Set(edition.questions.map(questionIdentity));
    return new Set(record.review.map(answer=>answer?.identity)).size===roundOrder.length &&
      record.review.every(answer=>ids.has(answer?.identity) && typeof answer.selected==='string' && typeof answer.correct==='string');
  });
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

const MAX_LEVEL = 200;
const LEGACY_MAX_LEVEL = 150;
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
  ['👑','Император'],
  ['🌍','Владыка земель'],
  ['🏛️','Основатель династии'],
  ['🌿','Великий покровитель'],
  ['📚','Хранитель эпох'],
  ['✨','Легенда истории']
];
const XP_PER_LEVEL = 120;
// Old rounds retain their original value, including the former level cap.
function totalXP(rounds) {
  let legacy=0, xp=0;
  for(const r of rounds){
    if(Number.isSafeInteger(r.xp) && r.xp>=0) xp+=r.xp;
    else legacy++;
  }
  return Math.min(MAX_LEVEL*XP_PER_LEVEL, Math.min(legacy,LEGACY_MAX_LEVEL)*XP_PER_LEVEL+xp);
}
const playerLevel = rounds => Math.floor(totalXP(rounds)/XP_PER_LEVEL);
function roundXP(score,hints,newBadges,weekBonus){
  return 30+2*score+(hints===0?5:0)+(score===10?10:0)+10*newBadges+(weekBonus?25:0);
}
function creditRound(record) {
  const before=earned(), xp=totalXP(progress);
  const newDay=!record.archivedDaily && record.day===dayNumber() &&
    !progress.some(r=>!r.archivedDaily && r.day===record.day);
  record.xp=0;
  progress.push(record);
  const newBadges=earned()-before;
  const bonus=newDay && streak(progress).current%7===0;
  record.xp=Math.min(MAX_LEVEL*XP_PER_LEVEL-xp,roundXP(record.score,record.hints,newBadges,bonus));
  return {gain:record.xp,badges:newBadges};
}
function creditWeek(week,score,title){
  if(progress.some(r=>r.weeklyDay===week)) return 0;
  const day=dayNumber();
  const {gain}=creditRound({score,hints:0,day,weeklyDay:week,archivedDaily:week!==weeklyQuiz.weekOf(day),
    dailyTitle:title,date:new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})});
  try {saveRounds();}
  catch {progress.pop();return 0;}
  return gain;
}
const titleIndex = n => Math.floor(n / LEVELS_PER_TITLE);

function displayTitle(n, promoted = false) {
  const index = titleIndex(n);
  const [icon, name] = titles[index];
  const next = titles[index+1];
  return `<div class="rank"><span class="rank-icon" aria-hidden="true">${icon}</span><div>
    ${promoted ? '<span class="meta">Новый титул</span>' : ''}<strong>${name}</strong>
    ${next ? `<span class="meta">На уровне ${(index+1)*LEVELS_PER_TITLE} · ${next[1]}</span>` : '<span class="meta">Высший титул</span>'}
  </div></div>`;
}
const repositoryUrl = 'https://github.com/__RELEASE_REPOSITORY__';
const appVersion = '__APP_VERSION__';
const updateUrl = repositoryUrl + '/releases/latest';

const feedbackAddress = 'lexxx20@ya.ru';

const feedbackDialog = document.querySelector('#feedback-dialog');
const feedbackForm = document.querySelector('#feedback-form');
const feedbackLaunch = document.querySelector('#feedback-launch');
const questionContext = document.querySelector('#question-context');
// Comments stay in this document's memory. Never include them in a profile.
const feedbackDrafts = new Map();
let feedbackKey, feedbackSource, feedbackContext='';

function prepareFeedback(id,subject='',context='',number) {
  const {kind,subject:heading,details}=feedbackForm.elements;
  const draft=feedbackDrafts.get(id);
  feedbackKey=id;
  feedbackSource=document.activeElement;
  kind.value=draft?.kind ?? 'bug';
  heading.value=draft?.subject ?? subject;
  details.value=draft?.details ?? '';
  details.required=!context;
  details.labels[0].textContent=context?'Комментарий к вопросу':'Что произошло?';
  details.placeholder=context?'Что стоит исправить?':'Что вы сделали и что увидели?';
  questionContext.hidden=!context;
  questionContext.open=false;
  questionContext.querySelector('summary').textContent=(number?'Вопрос №'+number:'Вопрос')+' · Что войдёт в письмо';
  feedbackContext=context;
  refreshFeedbackContext();
  openFeedback();
}

function openFeedback() {
  if (feedbackDialog.hasAttribute('open')) return;
  resetFeedbackStatus();
  if (typeof feedbackDialog.showModal === 'function') feedbackDialog.showModal();
  else feedbackDialog.setAttribute('open', '');
  feedbackForm.querySelector('input[name="kind"]:checked').focus();
}
feedbackLaunch.addEventListener('click',()=>prepareFeedback('general'));

document.querySelector('#feedback-close').addEventListener('click', () => {
  if (typeof feedbackDialog.close === 'function') feedbackDialog.close();
  else feedbackDialog.removeAttribute('open');
  if(feedbackSource?.isConnected) feedbackSource.focus({preventScroll:true});
});

const feedbackStatus = document.querySelector('#feedback-status');
const feedbackSend = feedbackForm.querySelector('button[type="submit"]');
feedbackForm.addEventListener('submit', event => {
  event.preventDefault();
  if (feedbackSend.disabled) return;
  const {subject, details} = feedbackForm.elements;
  for (const field of [subject,details]) {
    if (field.required && !field.value.trim()) {
      field.value = '';
      field.reportValidity();
      return;
    }
  }
  const {title,body}=feedbackLetter();
  resetFeedbackStatus();
  try {
    if (isAndroidApp || window.ChronographAndroid?.composeFeedback) {
      if (!window.ChronographAndroid?.composeFeedback?.(title,body)) showMailFallback();
    } else {
      location.href='mailto:'+feedbackAddress+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(body);
      showMailFallback('Если почта не открылась, скопируйте письмо.');
    }
  } catch { showMailFallback(); }
});
const feedbackFallback=document.querySelector('#feedback-fallback');
const feedbackText=document.querySelector('#feedback-letter');
function resetFeedbackStatus(){
  feedbackStatus.textContent='';
  feedbackFallback.hidden=true;
  feedbackText.hidden=true;
  feedbackText.value='';
}
feedbackForm.addEventListener('input',()=>{
  resetFeedbackStatus();
  refreshFeedbackContext();
  const {kind,subject,details}=feedbackForm.elements;
  feedbackDrafts.set(feedbackKey,{kind:kind.value,subject:subject.value,details:details.value});
});
function refreshFeedbackContext(){
  const space=750-feedbackForm.elements.details.value.trim().length-feedbackFooter().length-2;
  questionContext.querySelector('p').textContent=feedbackContext.length<=space ? feedbackContext :
    feedbackContext.slice(0,space-1).replace(/[\uD800-\uDBFF]$/,'')+'…';
}
function feedbackFooter(){
  return '\n\nХронограф · '+(appVersion.startsWith('__')?'веб':appVersion);
}
function feedbackLetter(){
  const {kind,subject,details}=feedbackForm.elements;
  const type=kind.value==='idea'?'Предложение':'Ошибка';
  const title='Хронограф · '+type+' · '+subject.value.trim().replace(/[\r\n\u0000]/g,' ');
  const text=details.value.trim();
  // Preserve the full comment and version within the Android mail limit.
  const reference=questionContext.querySelector('p').textContent;
  const body=[text,reference].filter(Boolean).join('\n\n')+feedbackFooter();
  return {title,body};
}
function showMailFallback(message='Не удалось открыть почту. Можно скопировать письмо.'){
  feedbackFallback.hidden=false;
  feedbackStatus.textContent=message;
}
window.feedbackMailUnavailable=()=>{if(feedbackDialog.open)showMailFallback()};
document.querySelector('#feedback-copy').addEventListener('click',async()=>{
  const {title,body}=feedbackLetter();
  const text='Кому: '+feedbackAddress+'\nТема: '+title+'\n\n'+body;
  try {
    await navigator.clipboard.writeText(text);
    feedbackStatus.textContent='Письмо скопировано.';
  } catch {
    feedbackText.value=text;
    feedbackText.hidden=false;
    feedbackText.focus();
    feedbackText.select();
    feedbackStatus.textContent='Скопируйте выделенный текст.';
  }
});
const isAndroidApp = location.hostname === 'appassets.androidplatform.net';
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
let savedTheme;
try {savedTheme=localStorage.getItem('chronograph-theme');} catch {}

function applyTheme() {
  const dark=savedTheme ? savedTheme==='dark' : systemTheme.matches;
  document.documentElement.dataset.theme=dark?'dark':'light';
  window.chronographUI?.theme();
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
const versionCode = version => {
  const match=/^v?(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/.exec(version);
  return match ? Number(match[1])*1000000+Number(match[2])*1000+Number(match[3]) : 0;
};
const updateTitle=document.querySelector('#update-title');
const updateNotes=document.querySelector('#update-notes');
const updateClose=document.querySelector('#update-close');
const updateReleasePage=document.querySelector('#update-release-page');
updateReleasePage.href=updateUrl;
const updateDayKey='chronograph-update-check-day';
let lastUpdateDay;
try {lastUpdateDay=Number(localStorage.getItem(updateDayKey));} catch {}
let releaseRequest;
let pendingUpdate;
let manualUpdateCheck=0;
let nativeReleaseId=0;
let completeNativeRelease;
window.reportLatestRelease=(id,payload)=>{
  if (id===nativeReleaseId) completeNativeRelease?.(payload);
};

function latestRelease() {
  if (!releaseRequest) {
    const controller=new AbortController();
    let timeout;
    const deadline=new Promise((_,reject)=>{
      timeout=setTimeout(()=>{
        controller.abort();
        reject(new Error('Release check timed out'));
      },8000);
    });
    const check = typeof window.ChronographAndroid?.checkLatestRelease==='function'
      ? new Promise((resolve,reject)=>{
        completeNativeRelease=payload=>payload===null ? reject(new Error('Release check failed')) : resolve(payload);
        window.ChronographAndroid.checkLatestRelease(++nativeReleaseId);
      }).then(JSON.parse)
      : fetch('https://api.github.com/repos/__RELEASE_REPOSITORY__/releases/latest',{
        cache:'no-store',headers:{Accept:'application/vnd.github+json'},signal:controller.signal
      }).then(response=>{
        if (!response.ok) throw new Error('Release check failed');
        return response.json();
      });
    releaseRequest=Promise.race([check,deadline]).then(release=>{
      if(typeof release?.tag_name!=='string' || !release.tag_name.startsWith('v') ||
          !versionCode(release.tag_name) || release.draft || release.prerelease ||
          !Array.isArray(release.assets) || !release.assets.some(a=>a?.name==='chronograph.apk' &&
            a.state==='uploaded' && Number.isSafeInteger(a.size) && a.size>0))
        throw Error('Incomplete release');
      return release;
    }).finally(()=>{
      clearTimeout(timeout);
      completeNativeRelease=undefined;
      releaseRequest=null;
    });
  }
  return releaseRequest;
}

function isNewRelease(release) {
  return versionCode(release.tag_name)>versionCode(appVersion);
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
  updateStatus.textContent='На телефоне '+appVersion+'. Скачайте обновление с GitHub и подтвердите установку в Android.';
  updateClose.textContent='Позже';
  updateReleasePage.textContent=isAndroidApp?'Скачать обновление':'Скачать обновление ↗';
  updateReleasePage.href=repositoryUrl+'/releases/download/'+release.tag_name+'/chronograph.apk';
  updateReleasePage.hidden=false;
  openUpdateDialog();
}

async function checkUpdate() {
  const requestId=++manualUpdateCheck;
  pendingUpdate=null;
  updateTitle.textContent='Обновление';
  updateNotes.hidden=true;
  updateClose.textContent='Закрыть';
  updateReleasePage.textContent='Открыть GitHub ↗';
  updateReleasePage.href=updateUrl;
  updateReleasePage.hidden=true;
  updateStatus.textContent='Проверяем обновления…';
  openUpdateDialog();
  try {
    const release=await latestRelease();
    if (requestId!==manualUpdateCheck || !updateDialog.hasAttribute('open')) return;
    if (isNewRelease(release)) showRelease(release);
    else {
      const published=release.tag_name.slice(1);
      updateStatus.textContent=published===appVersion
        ? 'У вас последняя версия — '+appVersion+'.'
        : 'На телефоне '+appVersion+'. На GitHub опубликована более ранняя версия '+published+'.';
      updateReleasePage.hidden=true;
    }
  } catch {
    if (requestId===manualUpdateCheck && updateDialog.hasAttribute('open')) {
      updateReleasePage.hidden=false;
      updateStatus.textContent='Не удалось проверить обновления. Попробуйте ещё раз или откройте GitHub в браузере.';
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
function levelMeter(xp) {
  const value=xp===MAX_LEVEL*XP_PER_LEVEL ? XP_PER_LEVEL : xp%XP_PER_LEVEL;
  return `<div class="xp-line"><div class="meter" role="progressbar" aria-label="Опыт" aria-valuenow="${value}" aria-valuemax="${XP_PER_LEVEL}"><span style="width:${value*100/XP_PER_LEVEL}%"></span></div><span class="meta">${value} / ${XP_PER_LEVEL} опыта</span></div>`;
}

const dailyDate = (day,options)=>new Date(day*dayMs).toLocaleDateString('ru-RU',{...options,timeZone:'UTC'});
const shortDailyDate = day=>dailyDate(day,{day:'numeric',month:'long'});
const dailyScope = daily=>daily.epoch==='all'?daily.region:[epochNames[daily.epoch],daily.region].join(' · ');
const monthOf = day=>new Date(day*dayMs).toISOString().slice(0,7);
const epochArt = (epoch, extraClass='') =>
  `<span class="epoch-art${extraClass}" data-art-epoch="${Object.hasOwn(epochNames,epoch) ? epoch : 'all'}" aria-hidden="true"></span>`;
const artViewer=document.querySelector('#art-viewer');
const enlarged=artViewer.querySelector('img');
artViewer.querySelector('button').addEventListener('click',()=>artViewer.close());
artViewer.addEventListener('click',event=>{if (event.target===artViewer) artViewer.close();});
artViewer.addEventListener('close',()=>{enlarged.removeAttribute('src'); enlarged.classList.remove('detail');});
enlarged.addEventListener('click',()=>enlarged.classList.toggle('detail'));

function artAttributes(visual) {
  const id=visual.data;
  if(!window.monthArt || !/^[a-f0-9]{64}$/.test(id))return 'src="data:image/webp;base64,'+id+'"';
  const data=window.quizArt.local(id);
  return data?'src="data:image/webp;base64,'+data+'"':'data-picture="'+id+'"';
}
// Extend the colours to the sides of narrower originals without cropping the artwork.
app.addEventListener('load',event=>{
  const img=event.target;
  if(!img.matches('.museum-cover > img:first-child') || img.nextElementSibling)return;
  const background=new Image();
  background.alt='';
  background.className='cover-backdrop';
  background.src=img.src;
  img.after(background);
},true);
function fillPictures() {
  fillCovers();
  for(const img of app.querySelectorAll('img[data-picture]:not([data-loading])')){
    img.dataset.loading='1';
    const box=img.closest('figure,.issue-illustration');
    if(box)box.hidden=true;
    window.quizArt.load(img.dataset.picture).then(data=>{
      if(!img.isConnected)return;
      img.src='data:image/webp;base64,'+data;
      delete img.dataset.picture;
      if(box)box.hidden=false;
    }).catch(()=>{delete img.dataset.loading;});
  }
}
function warmCalendar(){
  if(!window.quizArt)return;
  const start=Math.max(0,dayNumber()-firstDailyDay);
  const upcoming=themedEditions.slice(start,start+30);
  warmCovers(upcoming);
  window.quizArt.warm(upcoming);
  fillPictures();
  // On cold start the embedded calendar can be months behind the saved one.
  // Wait for verification and resolve the window against the active editions.
  checkFeed.restore.then(restored=>{
    if(restored===false || pendingFeed)return;
    const today=dayNumber();
    if(lastPruneDay===today)return;
    const index=Math.max(0,today-firstDailyDay);
    // Older clients saved bytes without dates. Spare the past month on upgrade.
    const keep=new Set();
    for(const day of [...themedEditions.slice(Math.max(0,index-30),index+30),
        session?.daily,challenge(readDraft()?.day)]){
      if(day){
        keep.add(day.visual?.data);
        keep.add(coverDigest(day));
      }
    }
    lastPruneDay=today;
    return window.quizArt.prune(keep);
  }).catch(()=>{lastPruneDay=null;});
}
function illustration(visual,reveal) {
  const author=visual.rights==='CC0'?'Метрополитен-музей · CC0':'Карта «Хронографа» · Natural Earth · Public Domain';
  const object=visual.source?.match(/\/search\/(\d+)$/)?.[1];
  const credit=visual.source==='https://www.naturalearthdata.com/about/terms-of-use/' ?
    `<a class="source" href="${visual.source}" rel="noopener noreferrer">${author} ↗</a>` :
    author+(object ? ' · № '+object : '');
  return `<figure class="historical-art">
    <button type="button" class="view-art" aria-label="Увеличить иллюстрацию"><img alt="" ${artAttributes(visual)}></button>
    ${reveal ? `<figcaption>${visual.caption}<br>${credit}</figcaption>` : ''}
  </figure>`;
}
const lastAvailableDay = ()=>Math.min(dayNumber(),lastDailyDay);
let featuredDay;
let calendarDay;
let calendarMonth;
let experiment;
let focusCalendar = false;

// Only approved, non-question illustrations, tied to the exact issue and museum record.
const coverObjects = new Map([
  ['holiday-02-06','49254'],
  ['holiday-02-14','436322'],
  ['holiday-03-14','200941'],
  ['holiday-07-08','453209'],
  ['roman-arena','358362'],
  ['venice-republic','437853'],
  ['maya-cities','286467'],
  ['qing-century','12903'],
  ['american-west','10154'],
  ['dutch-baltic','348233'],
  ['thirty-years','681226'],
  ['qing-foundation','49156'],
  ['pacific-routes','338713'],
  ['summer-route-17','11080'],
  ['westphalia-lives','681355'],
  ['medieval-0612','283157'],
  ['indian-rail-and-rule','264521']
]);
// Original illustration for the New Year issues. All geometry is local.
const newYearIssues = new Set(['holiday-2028-01-01','year-end','new-year','day-2027-12-31']);
let winterScene;
function newYearCover() {
  if (!winterScene) {
    let seed=2027;
    const random=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
    const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const pine=(x,y,h)=>`<g transform="translate(${x} ${y-h}) scale(${h/200})">
      <path d="M-5 160h10v45H-5z" fill="#122d2d"/>
      ${repeat(6,i=>{
        const w=17+9*i,t=3+23*i;
        return `<path fill="#102e30" d="M0 ${t}l${w} ${48+i*4}l${-w} -9l${-w} 9z"/>
          <path fill="#99c3bb" d="M0 ${t}l${w} ${48+i*4}l-9 -4l-2 2l${-w+11} ${-33-i*4}l${-w+16} ${34+i*4}l-2 -3l-14 5z"/>`;
      })}</g>`;
    const fire=(x,y,r,c,n)=>`<g transform="translate(${x} ${y})" stroke="${c}" stroke-linecap="round" fill="none">
      ${repeat(n,i=>{
        const l=r*(.58+random(43)/100);
        return `<g transform="rotate(${i*360/n})"><path d="M0 10Q-3 ${l*.65} 0 ${l}" stroke-width="${1+random(3)}" stroke-dasharray="2 5 20 4 2 6 14 5"/><circle cy="${l+6}" r="1.5"/></g>`;
      })}</g>`;
    const houses=(y,step,wall,roof)=>repeat(Math.ceil(1200/step),i=>{
      const h=35+random(57),w=step-3;
      return `<g transform="translate(${i*step} ${y-h})"><path d="M0 0h${w}v${h+55}H0z" fill="${wall}"/>
        <path d="M5 -4v-29h8v29M-4 0l${w/2+4} -33L${w+4} 0z" fill="${roof}"/>
        <path d="M-4 0l${w/2+4} -33L${w+4} 0" fill="none" stroke="#c8dbcb" stroke-width="5"/>
        ${repeat(9,j=>`<rect x="${w*(j%3+.45)/3}" y="${9+Math.floor(j/3)*22}" width="${step/10}" height="12" rx="2" fill="${random(3)?'#ffcd78':'#153235'}"/>`)}</g>`;
    });
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400">
      <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#081f2d"/><stop offset=".58" stop-color="#286367"/><stop offset="1" stop-color="#ffce91"/></linearGradient>
      <radialGradient id="dial"><stop stop-color="#fffad5"/><stop offset="1" stop-color="#f6bd65"/></radialGradient></defs>
      <rect width="1200" height="400" fill="url(#sky)"/>
      ${repeat(200,()=>`<circle cx="${random(1200)}" cy="${random(280)}" r="${random(15)/10+.5}" fill="#f3ead0"/>`)}
      ${fire(338,145,112,'#ffc177',32)}${fire(466,218,58,'#e1e9be',22)}${fire(836,130,93,'#ffe196',28)}${fire(956,202,62,'#ee9677',24)}
      ${houses(319,44,'#437172','#244748')}${houses(389,76,'#224447','#123139')}
      <path d="M527 400V155H673V400" fill="#743e32"/><path d="M608 400V155H673V400" fill="#492e2a"/>
      <path d="M516 156L600 35L684 156Z" fill="#122f37" stroke="#d7dac0" stroke-width="6"/>
      <path d="M581 152L600 35L627 152M600 18V58" stroke="#deac68" stroke-width="4" fill="none"/>
      <path d="M600 10l5 14 15 1-12 9 4 16-12-9-12 9 4-16-12-9 15-1Z" fill="#ffda82"/>
      <path d="M517 158H683M517 303H683" stroke="#f4dbae" stroke-width="11"/>
      <path d="M535 171V292M665 171V292" stroke="#c38456" stroke-width="6"/>
      <g transform="translate(600 230)"><circle r="65" fill="#102d32" stroke="#e1a65a" stroke-width="5"/><circle r="56" fill="url(#dial)"/>
      ${repeat(60,i=>`<path d="M0 -53v${i%5?4:12}" transform="rotate(${i*6})" stroke="#382f25" stroke-width="${i%5?1.6:5}"/>`)}
      <path d="M0 -31V0L-14 -42" fill="none" stroke="#20292b" stroke-width="6" stroke-linecap="round"/><circle r="6" fill="#ab572b"/></g>
      ${repeat(4,i=>`<path d="M${544+i*32} 395v-58a8 8 0 0 1 16 0v58" fill="#ffc16a"/>`)}
      <path d="M0 321Q160 298 375 366T800 371T1200 299V400H0" fill="#d2e0ce"/>
      ${[[-5,397,335],[107,400,270],[208,413,207],[272,417,135],[398,425,114],[770,430,132],[939,401,155],[1038,424,280],[1146,409,357],[1200,434,245]].map(p=>pine(...p)).join('')}
      ${repeat(135,()=>`<circle cx="${random(1200)}" cy="${random(400)}" r="${1+random(24)/10}" fill="#fff6da" opacity=".8"/>`)}</svg>`;
    winterScene='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  return `<span aria-hidden="true" class="issue-illustration museum-cover new-year-cover"><img alt="" src="${winterScene}"></span>`;
}

// Match the issue itself, including archived quizzes and rescheduled dates.
const holidayCovers = new Map([
  ["again29-436","april-29-01.svg"],
  ["again29-283","april-29-02.svg"],
  ["order29-16","april-29-03.svg"],
  ["again29-216","april-29-04.svg"],
  ["again29-170","april-29-05.svg"],
  ["again29-266","april-29-06.svg"],
  ["again29-362","april-29-07.svg"],
  ["holiday-2029-04-08","april-29-08.svg"],
  ["again29-050","april-29-09.svg"],
  ["again29-110","april-29-10.svg"],
  ["order29-29","april-29-11.svg"],
  ["holiday-2029-04-12","april-29-12.svg"],
  ["again29-447","april-29-13.svg"],
  ["again29-381","april-29-14.svg"],
  ["again29-022","april-29-15.svg"],
  ["again29-260","april-29-16.svg"],
  ["order29-42","april-29-17.svg"],
  ["again29-159","april-29-18.svg"],
  ["again29-185","april-29-19.svg"],
  ["again29-229","april-29-20.svg"],
  ["again29-400","april-29-21.svg"],
  ["again29-214","april-29-22.svg"],
  ["order29-55","april-29-23.svg"],
  ["again29-013","april-29-24.svg"],
  ["again29-192","april-29-25.svg"],
  ["again29-228","april-29-26.svg"],
  ["again29-039","april-29-27.svg"],
  ["again29-430","april-29-28.svg"],
  ["order29-08","april-29-29.svg"],
  ["again29-207","april-29-30.svg"],
  ["again29-277","march-29-01.svg"],
  ["again29-156","march-29-02.svg"],
  ["again29-043","march-29-03.svg"],
  ["again29-139","march-29-04.svg"],
  ["order29-11","march-29-05.svg"],
  ["again29-340","march-29-06.svg"],
  ["again29-011","march-29-07.svg"],
  ["holiday-2029-03-08","march-29-08.svg"],
  ["again29-270","march-29-09.svg"],
  ["again29-102","march-29-10.svg"],
  ["order29-24","march-29-11.svg"],
  ["again29-349","march-29-12.svg"],
  ["again29-044","march-29-13.svg"],
  ["again29-085","march-29-14.svg"],
  ["again29-267","march-29-15.svg"],
  ["again29-318","march-29-16.svg"],
  ["again29-432","march-29-17.svg"],
  ["order29-37","march-29-18.svg"],
  ["again29-054","march-29-19.svg"],
  ["again29-142","march-29-20.svg"],
  ["again29-145","march-29-21.svg"],
  ["again29-166","march-29-22.svg"],
  ["order29-50","march-29-23.svg"],
  ["again29-053","march-29-24.svg"],
  ["again29-485","march-29-25.svg"],
  ["again29-333","march-29-26.svg"],
  ["again29-478","march-29-27.svg"],
  ["order29-03","march-29-28.svg"],
  ["again29-427","march-29-29.svg"],
  ["again29-383","march-29-30.svg"],
  ["again29-064","march-29-31.svg"],
  ["again29-144","february-29-08.svg"],
  ["order29-19","february-29-09.svg"],
  ["again29-413","february-29-10.svg"],
  ["again29-097","february-29-11.svg"],
  ["again29-052","february-29-12.svg"],
  ["again29-314","february-29-13.svg"],
  ["again29-075","february-29-14.svg"],
  ["again29-111","february-29-15.svg"],
  ["order29-32","february-29-16.svg"],
  ["again29-241","february-29-17.svg"],
  ["again29-352","february-29-18.svg"],
  ["again29-442","february-29-19.svg"],
  ["again29-428","february-29-20.svg"],
  ["order29-45","february-29-21.svg"],
  ["again29-078","february-29-22.svg"],
  ["holiday-2029-02-23","february-29-23.svg"],
  ["again29-245","february-29-24.svg"],
  ["again29-242","february-29-25.svg"],
  ["again29-154","february-29-26.svg"],
  ["again29-223","february-29-27.svg"],
  ["order29-58","february-29-28.svg"],
  ["again29-210","february-29-01.svg"],
  ["again29-193","february-29-02.svg"],
  ["again29-387","february-29-03.svg"],
  ["order29-06","february-29-04.svg"],
  ["again29-375","february-29-05.svg"],
  ["again29-184","february-29-06.svg"],
  ["again29-001","february-29-07.svg"],
  ["again29-279","january-29-08.svg"],
  ["again29-088","january-29-09.svg"],
  ["again29-100","january-29-10.svg"],
  ["order29-14","january-29-11.svg"],
  ["again29-093","january-29-12.svg"],
  ["again29-343","january-29-13.svg"],
  ["again29-157","january-29-14.svg"],
  ["again29-353","january-29-15.svg"],
  ["again29-027","january-29-16.svg"],
  ["order29-27","january-29-17.svg"],
  ["again29-399","january-29-18.svg"],
  ["again29-042","january-29-19.svg"],
  ["again29-305","january-29-20.svg"],
  ["again29-466","january-29-21.svg"],
  ["order29-40","january-29-22.svg"],
  ["again29-483","january-29-23.svg"],
  ["again29-282","january-29-24.svg"],
  ["again29-328","january-29-25.svg"],
  ["again29-297","january-29-26.svg"],
  ["again29-271","january-29-27.svg"],
  ["order29-53","january-29-28.svg"],
  ["again29-390","january-29-29.svg"],
  ["again29-002","january-29-30.svg"],
  ["again29-108","january-29-31.svg"],
  ["holiday-2029-01-01","january-29-01.svg"],
  ["again29-046","january-29-02.svg"],
  ["again29-065","january-29-03.svg"],
  ["order29-01","january-29-04.svg"],
  ["again29-086","january-29-05.svg"],
  ["again29-037","january-29-06.svg"],
  ["holiday-2029-01-07","january-29-07.svg"],
  ["holiday-2028-04-16","festival-04-16.svg"],
  ["holiday-2028-05-01","festival-05-01.svg"],
  ["holiday-2028-05-09","festival-05-09.svg"],
  ["holiday-2028-06-12","festival-06-12.svg"],
  ["holiday-2028-07-08","festival-07-08.svg"],
  ["holiday-2028-09-01","festival-09-01.svg"],
  ["holiday-2028-10-05","festival-10-05.svg"],
  ["holiday-2028-11-04","festival-11-04.svg"],
  ["holiday-2028-12-12","festival-12-12.svg"],
  ["holiday-2028-12-31","festival-12-31.svg"],
  ['holiday-02-09','venice.jpg'],
  ['holiday-05-27','neva.jpg'],
  ['holiday-09-08','borodino.jpg'],
  ['defenders','borodino.jpg'],
  ['summer-route-38','borodino.jpg'],
  ['holiday-09-11','moscow.jpg'],
  ['holiday-10-31','halloween.jpg'],
  ['holiday-11-02','marigolds.jpg'],
  ['christmas','christmas.svg'],
  ['holiday-2028-01-07','christmas.svg'],
  ['day-2027-12-25','christmas.svg'],
  ['women','march.svg'],
  ['rus-victories','victories.svg'],
  ['day-2027-11-04','unity.svg']
]);
// Stable issue IDs survive calendar moves. Never derive file paths from feed text.
const panoramaIds = new Map([
  ["hellas",["athens-1896","cal28-05-13","cal28-10-10","cal28-12-20"]],
  ["manuscript",["cal28-04-06","cal28-04-30","cal28-06-03","cal28-07-21","cal28-09-04","cal28-09-21","cal28-11-16","cal28-12-25"]],
  ["court",["cal28-04-07","cal28-05-15","cal28-06-11","cal28-08-11","cal28-08-20","cal28-09-22","cal28-10-07","cal28-11-17","cal28-12-02"]],
  ["town",["cal28-04-08","cal28-04-11","cal28-05-02","cal28-07-15","cal28-08-04","cal28-08-08","cal28-08-26","cal28-09-03","cal28-10-12","cal28-10-18","cal28-11-22","cal28-11-28","cal28-12-14","cal28-12-24"]],
  ["legion",["cal28-04-09","cal28-05-06","cal28-06-02","cal28-08-24","cal28-09-14","cal28-10-09","cal28-10-20","cal28-12-09"]],
  ["industry",["cal28-04-10"]],
  ["telescope",["cal28-04-12","cal28-06-21","cal28-07-25","cal28-10-26"]],
  ["caravan",["cal28-04-13","cal28-05-05","cal28-08-14","cal28-09-25","cal28-11-12"]],
  ["studio",["cal28-04-14","cal28-06-30","cal28-08-02","cal28-09-18"]],
  ["library",["cal28-04-15","cal28-06-06","cal28-08-05"]],
  ["crown",["cal28-04-17","cal28-04-27","cal28-06-01","cal28-06-25","cal28-08-13","cal28-09-28","cal28-10-02","cal28-10-31","cal28-11-23"]],
  ["sejm",["cal28-04-18","cal28-10-01"]],
  ["pharos",["cal28-04-19","cal28-06-29","cal28-08-01"]],
  ["sahel",["cal28-04-20","cal28-05-21","cal28-11-20"]],
  ["ur",["cal28-04-21","cal28-08-12","cal28-10-03","cal28-11-05"]],
  ["rus",["cal28-04-22","cal28-07-07","cal28-09-05","cal28-12-01","cal28-12-28"]],
  ["printing",["cal28-04-23","cal28-07-05","cal28-08-07","cal28-10-17","cal28-10-21","cal28-12-05","cal28-12-16"]],
  ["diplomacy",["cal28-04-24","cal28-06-09","cal28-07-11","cal28-08-15","cal28-09-13","cal28-09-29","cal28-10-27","cal28-11-11","cal28-12-06","cal28-12-22"]],
  ["excavation",["cal28-04-25","cal28-05-18","cal28-06-08","cal28-06-18","cal28-07-03","cal28-07-20","cal28-09-10","cal28-10-25","cal28-12-15"]],
  ["crafts",["cal28-04-26","cal28-05-12","cal28-07-06","cal28-07-27","cal28-08-28","cal28-09-17","cal28-10-22","cal28-11-18"]],
  ["neva",["cal28-04-28","cal28-11-06"]],
  ["bronze",["cal28-04-29","cal28-08-22","cal28-09-12","cal28-10-29"]],
  ["india",["cal28-05-03","cal28-06-07","cal28-10-28","cal28-11-27","cal28-12-29"]],
  ["boulevard",["cal28-05-04"]],
  ["colonies",["cal28-05-07","cal28-07-16","cal28-11-09","cal28-12-19"]],
  ["persia",["cal28-05-08","cal28-06-17","cal28-07-19","cal28-12-10"]],
  ["rail",["cal28-05-10"]],
  ["angkor",["cal28-05-11"]],
  ["stage",["cal28-05-14","cal28-06-14","cal28-08-23"]],
  ["meiji",["cal28-05-16","cal28-12-13"]],
  ["han",["cal28-05-17","cal28-06-22","cal28-08-06","cal28-10-16","cal28-11-21","cal28-12-17"]],
  ["papyrus",["cal28-05-19","cal28-07-24","cal28-10-15"]],
  ["baghdad",["cal28-05-20","cal28-07-09","cal28-10-23"]],
  ["nile",["cal28-05-22","cal28-07-26","cal28-12-03"]],
  ["clay",["cal28-05-23","cal28-09-08","cal28-10-24","cal28-12-18"]],
  ["danube",["cal28-05-24"]],
  ["harbour",["cal28-05-25","cal28-06-20"]],
  ["sail",["cal28-05-26","cal28-06-28","cal28-09-27","cal28-12-23"]],
  ["malacca",["cal28-05-27","cal28-09-06"]],
  ["scribe",["cal28-05-28","cal28-06-13","cal28-08-25","cal28-09-15","cal28-11-01","cal28-12-21"]],
  ["andes",["cal28-05-29","cal28-06-24"]],
  ["steppe",["cal28-05-30","cal28-11-02","cal28-12-07"]],
  ["maya",["cal28-05-31","cal28-07-04","cal28-09-09","cal28-09-16","cal28-10-19","cal28-11-25","cal28-12-26"]],
  ["compass",["cal28-06-04","cal28-08-30","cal28-09-26","cal28-12-27"]],
  ["cairo",["cal28-06-05"]],
  ["bastille",["cal28-06-10","cal28-09-19","cal28-11-29"]],
  ["union",["cal28-06-15","cal28-11-13"]],
  ["sepoys",["cal28-06-16","cal28-08-18"]],
  ["rome",["cal28-06-19","cal28-07-22"]],
  ["senate",["cal28-06-23","cal28-07-12","cal28-10-08","cal28-11-10"]],
  ["electricity",["cal28-06-26","cal28-07-31","cal28-11-19"]],
  ["cannons",["cal28-06-27","cal28-07-29","cal28-08-16","cal28-08-31","cal28-10-06","cal28-12-08"]],
  ["zimbabwe",["cal28-07-01"]],
  ["aztec",["cal28-07-02"]],
  ["agra",["cal28-07-10"]],
  ["china",["cal28-07-13"]],
  ["indus",["cal28-07-14"]],
  ["cable",["cal28-07-17"]],
  ["ottomans",["cal28-07-18"]],
  ["freedom",["cal28-07-23"]],
  ["decembrists",["cal28-07-28"]],
  ["hanse",["cal28-07-30","cal28-09-20"]],
  ["benin",["cal28-08-03"]],
  ["cahokia",["cal28-08-09"]],
  ["square",["cal28-08-10","cal28-09-11"]],
  ["river",["cal28-08-17","cal28-11-15"]],
  ["ashoka",["cal28-08-19"]],
  ["election",["cal28-08-21"]],
  ["samurai",["cal28-08-27","cal28-11-14"]],
  ["pompeii",["cal28-08-29"]],
  ["mills",["cal28-09-02","cal28-11-03","cal28-12-30"]],
  ["plaza",["cal28-09-07","cal28-09-24","cal28-12-11"]],
  ["taino",["cal28-09-23"]],
  ["university",["cal28-09-30","cal28-12-04"]],
  ["naturalist",["cal28-10-04","cal28-11-08"]],
  ["maize",["cal28-10-11","cal28-11-24"]],
  ["letters",["cal28-10-13"]],
  ["lalibela",["cal28-10-14"]],
  ["london",["cal28-10-30"]],
  ["normans",["cal28-11-07"]],
  ["fez",["cal28-11-26"]],
  ["hospital",["cal28-11-30"]],
  ['harbour', ['rome-carthage', 'phoenician-sea', 'summer-rome-harbor']],
  ['pompeii', ['pompeii-city']],
  ['byzantium', ['byzantium-emperors', 'byzantine-neighbours', 'holiday-05-29']],
  ['crusades', ['jerusalem-crusades']],
  ['persia', ['sasanian-court', 'achaemenid-court', 'summer-persia-silver', 'day-2027-07-23', 'day-2027-08-12', 'day-2027-10-11', 'day-2027-12-10', 'day-2027-09-21']],
  ['legion', ['britain-rome']],
  ['aztec', ['tenochtitlan', 'aztec-neighbours', 'day-2027-10-18']],
  ['oaxaca', ['zapotec-monte-alban', 'oaxaca-war', 'day-2027-08-29']],
  ['indus', ['indus-cities']],
  ['angkor', ['angkor-khmer']],
  ['korea', ['korea-dynasties', 'day-2027-11-28', 'day-2027-07-31']],
  ['pueblo', ['pueblo-homes']],
  ['nubia', ['nubian-kingdoms']],
  ['zimbabwe', ['great-zimbabwe-trade', 'day-2027-08-06', 'holiday-04-27']],
  ['benin', ['medieval-0519', 'day-2027-08-16']],
  ['nordic', ['medieval-0603', 'viking-world', 'viking-north-atlantic']],
  ['highlands', ['holiday-11-12', 'culloden', 'holiday-01-18', 'holiday-04-04', 'holiday-08-30', 'holiday-06-24']],
  ['kremlin', ['russia-time-troubles', 'day-2027-07-17', 'day-2027-08-26', 'day-2027-09-15', 'day-2027-10-25', 'day-2027-11-14', 'day-2027-12-04', 'day-2027-12-24']],
  ['cannons', ['pugachev-uprising', 'holiday-07-10', 'holiday-12-24', 'holiday-09-12']],
  ['manuscript', ['holiday-05-02', 'holiday-01-24', 'holiday-10-14']],
  ['boulevard', ['day-2027-08-28', 'day-2027-10-07', 'day-2027-10-27', 'day-2027-11-16', 'day-2027-12-06']],
  ['balloon', ['early-flight', 'summer-route-14', 'day-2027-08-17']],
  ['printing', ['reformation-europe', 'early-printing', 'holiday-04-23', 'day-2027-09-01', 'holiday-10-05', 'summer-route-32', 'day-2027-10-05']],
  ['stage', ['russian-art', 'holiday-03-27', 'summer-route-23']],
  ['telescope', ['early-modern-astronomy', 'science-societies', 'day-2027-09-26', 'day-2027-10-16', 'day-2027-12-18']],
  ['crafts', ['summer-route-20', 'summer-route-56', 'day-2027-08-07', 'day-2027-08-27', 'day-2027-09-16', 'day-2027-11-18']],
  ['letters', ['holiday-12-12', 'holiday-2028-02-14', 'holiday-10-09']],
  ['papyrus', ['holiday-02-21', 'summer-scrolls', 'day-2027-10-31', 'summer-papyri']],
  ['naturalist', ['holiday-10-04', 'earth-life-science', 'holiday-04-22']],
  ['square', ['spain-golden-age', 'holiday-10-01']],
  ['crown', ['parliament-against-charles', 'medici-paris', 'summer-route-26', 'holiday-06-17', 'day-2027-07-22', 'day-2027-09-06', 'day-2027-12-15', 'day-2027-07-28', 'day-2027-11-05', 'day-2027-11-25', 'day-2027-07-08']],
  ['compass', ['russian-explorers', 'summer-route-47', 'day-2027-07-11', 'day-2027-08-03', 'day-2027-08-23', 'holiday-09-27', 'day-2027-10-22', 'holiday-06-10']],
  ['studio', ['bosch', 'bruegel', 'medieval-0531', 'durer']],
  ['court', ['day-2027-08-24']],
  ['bronze', ['bronze-age-china', 'summer-han-craft', 'day-2027-10-13', 'day-2027-12-12', 'day-2027-11-02']],
  ['clay', ['assyrian-palaces', 'bronze-east', 'day-2027-11-20']],
  ['andes', ['inca-empire', 'andin-coasts', 'spanish-conquest', 'day-2027-09-28', 'day-2027-12-17']],
  ['maya', ['maya-tikal', 'summer-maya-food', 'day-2027-07-30', 'day-2027-10-08', 'day-2027-11-17', 'day-2027-12-27', 'day-2027-07-20', 'day-2027-08-09', 'day-2027-09-08']],
  ['mexico', ['teotihuacan-city', 'teotihuacan-contact', 'day-2027-08-19', 'day-2027-10-28', 'day-2027-12-07']],
  ['rio', ['brazil-empire', 'summer-route-53', 'holiday-09-07']],
  ['maize', ['new-world-table', 'medieval-0618', 'holiday-11-25', 'day-2027-07-10']],
  ['river', ['new-france']],
  ['china', ['song-city-life', 'medieval-0615', 'tang-world', 'day-2027-09-19', 'day-2027-10-06']],
  ['japan', ['tokugawa-edo', 'medieval-0528', 'summer-route-50', 'day-2027-09-09', 'day-2027-10-09', 'day-2027-12-05', 'day-2027-08-30', 'day-2027-08-10']],
  ['india', ['early-buddhist-art', 'india-west', 'day-2027-11-15', 'day-2027-11-30', 'summer-india-stone', 'day-2027-09-11', 'day-2027-10-01', 'summer-india-craft', 'holiday-01-26']],
  ['caravan', ['silk-road-caravans', 'iran-caravan-cities', 'roman-arabia', 'summer-caravan', 'summer-silk', 'day-2027-07-18', 'day-2027-07-21', 'day-2027-08-15']],
  ['ur', ['mesopotamia-cuneiform', 'babylon-sumer', 'summer-water', 'day-2027-12-30']],
  ['sahel', ['sahel-empires', 'day-2027-07-27', 'day-2027-09-05', 'day-2027-09-25', 'day-2027-11-24', 'empire-of-mali', 'day-2027-07-07', 'day-2027-12-14']],
  ['hellas', ['delphi-olympia', 'athenian-democracy', 'summer-olympus', 'day-2027-07-16', 'day-2027-08-25', 'day-2027-09-14', 'day-2027-10-24', 'day-2027-12-03', 'day-2027-10-04']],
  ['rome', ['rome-frontier', 'summer-roman-home', 'summer-roman-last', 'day-2027-08-05', 'day-2027-11-13', 'day-2027-12-23']],
  ['rus', ['rus-start', 'holiday-05-24', 'day-2027-07-12', 'holiday-07-28', 'day-2027-08-01', 'day-2027-09-30', 'day-2027-10-20', 'day-2027-11-29', 'day-2027-12-19', 'medieval-novgorod']],
  ['neva', ['alexander-reforms', 'catherine-court', 'catherine-diplomacy', 'day-2027-07-26', 'day-2027-09-04', 'day-2027-09-24', 'day-2027-10-14', 'day-2027-11-03', 'day-2027-11-23']],
  ['colonies', ['franklin-workshop', 'american-revolution', 'summer-route-41', 'holiday-06-14', 'holiday-07-04', 'day-2027-09-12', 'day-2027-07-14', 'holiday-09-03']],
  ['industry', ['industry-world-fairs', 'may-day', 'summer-route-44', 'day-2027-07-19', 'day-2027-08-08', 'day-2027-09-22', 'communications-century', 'day-2027-10-12', 'day-2027-07-24']],
  ['nile', ['egyptian-pyramids', 'egyptian-afterlife', 'egypt-pharaohs', 'egypt-building', 'summer-egypt-museum', 'day-2027-07-09']],
  ['town', ['medieval-towns', 'medieval-0621', 'day-2027-08-11', 'day-2027-08-21', 'day-2027-09-10', 'day-2027-10-30', 'day-2027-11-09', 'day-2027-12-09', 'day-2027-12-29', 'medieval-0627', 'day-2027-09-20', 'holiday-10-24']],
  ['sail', ['peter-reforms', 'medieval-0522', 'holiday-06-08', 'holiday-07-07', 'holiday-08-09', 'crimean-shores', 'holiday-10-21']],
  ['rail', ['railways-century', 'day-2027-12-13']],
  ['steppe', ['mongol-khans', 'attila-huns', 'huns-steppe', 'day-2027-10-26']],
  ['kilwa', ['swahili-ports']],
  ['swahili', ['medieval-0609']],
  ['lalibela', ['ethiopian-churches']],
  ['agra', ['mogul-rulers']],
  ['goldrush', ['holiday-02-26']],
  ['sheriff', ['holiday-05-11']],
  ['plains', ['holiday-07-24']],
  ['freedom', ['holiday-10-06']],
  ['union', ['us-civil-war', 'holiday-04-09']],
  ['hospital', ['crimean-war', 'holiday-05-12']],
  ['sepoys', ['indian-rebellion', 'holiday-08-15']],
  ['sevastopol', ['holiday-2028-02-23']],
  ['senate', ['republic-power']],
  ['augustus', ['rome-augustus']],
  ['bastille', ['holiday-07-14', 'french-revolution']],
  ['flags', ['holiday-08-22']],
  ['polynesia', ['polynesia']],
  ['siberia', ['siberia', 'russia-frontiers']],
  ['sitka', ['holiday-12-19']],
  ['mexicoind', ['mexico-republic', 'holiday-05-05', 'holiday-09-16']],
  ['andescampaign', ['spanish-american-independence', 'holiday-07-09', 'holiday-09-18']],
  ['darial', ['russia-caucasus']],
  ['danube', ['balkan-states']],
  ['malacca', ['southeast-ports']],
  ['treatyports', ['day-2027-10-19', 'day-2027-11-08', 'day-2027-09-29']],
  ['napoleon', ['napoleonic-europe', 'day-2027-09-17', 'day-2027-12-26', 'holiday-06-18', 'holiday-12-02']],
  ['peipus', ['holiday-04-18']],
  ['kulikovo', ['holiday-09-21']],
  ['sejm', ['holiday-05-03', 'holiday-11-11']],
  ['diplomacy', ['holiday-06-09', 'holiday-03-30']],
  ['messolonghi', ['holiday-03-25']],
  ['helsinki', ['holiday-12-06']],
  ['lucerne', ['holiday-08-01']],
  ['meiji', ['meiji-transformation', 'meiji-life']],
  ['taino', ['taino-caribbean', 'holiday-10-12']],
  ['cabildo', ['holiday-05-25']],
  ['balkans', ['medieval-0516']],
  ['prussia', ['germany-unification', 'holiday-10-03']],
  ['cable', ['holiday-05-17']],
  ['toledo', ['iberian-kingdoms']],
  ['pharos', ['egypt-ptolemies', 'alexandrian-science', 'day-2027-07-29', 'day-2027-08-18', 'day-2027-10-17', 'day-2027-11-06', 'day-2027-11-26', 'day-2027-12-16', 'day-2027-09-27', 'day-2027-09-07']],
  ['han', ['han-confucian', 'summer-china-throne', 'day-2027-07-05', 'day-2027-07-25', 'day-2027-08-14', 'day-2027-09-23', 'day-2027-11-22', 'han-inventions', 'day-2027-09-03']],
  ['ashoka', ['india-maurya', 'ashoka-edicts', 'day-2027-07-13', 'day-2027-08-02', 'day-2027-11-10', 'day-2027-08-22']],
  ['cairo', ['geniza-merchants', 'mamluk-sultans', 'day-2027-09-13', 'mamluk-cairo', 'day-2027-11-12', 'day-2027-07-15']],
  ['baghdad', ['abbasid-baghdad', 'medieval-0606', 'medieval-0630', 'day-2027-12-22', 'day-2027-10-03', 'day-2027-12-02']],
  ['normans', ['hastings', 'medieval-0513', 'day-2027-08-31', 'day-2027-10-10', 'day-2027-11-19']],
  ['gupta', ['gupta-india', 'india-learning', 'day-2027-12-20', 'day-2027-10-21']],
  ['garibaldi', ['unifying-italy', 'holiday-06-02']],
  ['ottomans', ['ottoman-rise', 'habsburg-ottoman', 'day-2027-10-29', 'day-2027-12-08', 'day-2027-12-28']],
  ['plaza', ['day-2027-10-02', 'day-2027-12-01', 'day-2027-12-21', 'spain-america', 'day-2027-11-11']],
  ['fez', ['day-2027-08-04', 'day-2027-10-23', 'medieval-0624']],
  ['lepanto', ['holiday-10-07']],
  ['ireland', ['patrick-ireland']],
  ['grunwald', ['holiday-07-15']],
  ['palmares', ['holiday-11-20']],
  ['aachen', ['charlemagne']],
  ['orleans', ['hundred-years-war']],
  ['qin', ['qin-empire']],
  ['kongo', ['day-2027-10-15']],
  ['quebec', ['holiday-07-01']],
  ['impressionists', ['impressionist-art']],
  ['mills', ['day-2027-07-06']],
  ['pirates', ['holiday-09-19']],
  ['university', ['holiday-01-25', 'holiday-2028-01-25']],
  ['cahokia', ['mississippian-mounds']],
  ['broadway', ['day-2027-08-13', 'day-2027-11-21', 'summer-route-29']],
  ['americas', ['day-2027-09-02', 'day-2027-11-01', 'day-2027-12-11']],
  ['yokohama', ['day-2027-08-20', 'summer-route-59']],
  ['alexander', ['alexander-campaign', 'hellenistic-heirs']],
  ['hoplites', ['spartan-life', 'greco-persian-wars']],
  ['london', ['tudor-court', 'britain-stuart', 'holiday-11-05']],
  ['hanse', ['hansa']],
  ['scribe', ['maya-copan', 'summer-maya-sign', 'medieval-0525', 'day-2027-09-18']],
  ['samurai', ['samurai-shoguns']],
  ['marathas', ['summer-route-35']],
  ['truso', ['old-prussians']],
  ['decembrists', ['decembrists', 'holiday-12-14']],
  ['cinema', ['photography-cinema']],
  ['hantomb', ['han-tombs']],
  ['electricity', ['electric-city']],
  ['beethoven', ['holiday-03-26']],
  ['jester', ['april-jokes']],
  ['election', ['lublin-union']],
  ['chess', ['holiday-07-20']],
  ['yorktown', ['holiday-10-19']],
  ['excavation', ['day-2027-11-07']],
  ['picchu', ['day-2027-11-27']],
  ['phonograph', ['holiday-12-07']]
].flatMap(([name,ids])=>ids.map(id=>[id,name])));
const remoteCovers={"aachen":"a27ce9602e6253e7b7b32cffb96e10d6827b3699fd89882616dfa4585ef08638","agra":"ba1c1ba4862980a3a80f180b9bebb48a5902a56fe85a1e29ea550b9d1fac85a6","alexander":"ef9113a5b3817ef0eeaf7c38eb0514898e3db0acbd7ac8c3156b6a27bccfccaf","americas":"ae7a99009414ebe1c0620733be3634641d9d78753b5aa3c0bd93e91b937ffa08","andes":"738d028a3e4f1a40d6c851bba59e36fb8fc4cd280e44791036c2455dabe934fc","andescampaign":"2c409e534139461e1fce2fc62c84dc474d8bd091b58c05d29199ed9e1b973e31","angkor":"5276b86f362bbf064694b237fab254b814cabe87bcbf55c7092276532fd020f4","ashoka":"2cdc43577d40cc40c946b186caade11c4f66932d274a0ff479a07a1463636b6f","augustus":"9bc5ee4975915a23f7d792e7e31d466b7d2257355bfda99adfdc1c30405d8538","aztec":"4598a1b0b2a075c109b2c6f5a08aa473993e5e083ecbd9373374da28b236c4ac","baghdad":"547abeb24d8954b9f30af672bfaffe53bc75e34b3145ea25247140d8f50fdddd","balkans":"01b9714c6d3528a8f30e2d2302339ea9d8c9b13fb397c896ac9f77de46798b33","balloon":"a55aab2c973184d1d5af21d3b3219a25255cff2f5d3535b6c8a60365d0c982b4","bastille":"b32f49e33a62b5f4fe28effc07f39b2dbcfcf80b514e9739d737eafad61b4727","beethoven":"8da4948e281ceff0aaf5035cd8e2f64a91757aa145bfe4e62191ac21e95758aa","benin":"3fa7e94b51ad6d0cf3d77ca60c8b5f3b992cb85c9eb02db06b21aaebe660d7e0","boulevard":"f3ce92088f9401c59a5b3494f3364d33c8b0c5c0b5aaccd3a10112afe1ac812c","broadway":"c31dc679f1740dd39cf7975a05cfe6dabcb66d48cf968a90640c29937d738837","bronze":"5cefad4342201efa424231d80a5dbf009152abeb170d641e075fb6051beede2d","byzantium":"380c2b57e16ded182d86e8f28ce0d0299f9ec0001de8fe7359e24fe08e19da0a","cabildo":"81ca3293d401d64792fd8f10cac597592de372e388e41d5aa4a5cd0977b63837","cable":"bb007dfdce70ff6ac124cdccb236fd80f3454b4a0e8508b1f67f8ed92b8c5371","cahokia":"8c30fd8cb9dfe16657607e855ac1c75e8adb9fa95393cacb7afb0a44b4c2e12a","cairo":"82356653e886dc1cbc0fc38688ad8416e070ba6de9bcf83c09154733c5d134a1","cannons":"f3eb0365f76ae306a31f0690a1a6500afe418884f2950901dd9c1e6bed8c2c73","caravan":"ad335a49415cc600676a73b1d4585f7155d2b84bb1ab737080d8276b17fd41e7","chess":"2601ba6c3d197b4f673db310198c29cfebab13a3460c2629d1f1c00327cf1c4d","china":"b8b0125293a0c6a620049e663fb6955915c2e601d19231f260ee4bb5e3329c67","cinema":"1ea3f529d3b399e9150acef4b5e26eb83d6d0c05fea57fc971e7d7383d4965bf","clay":"646c1c12cd1f71cb91bf091cf384b4385e2691d5967193dcde31c9c9c2ab6146","colonies":"8b99bb3030fa9d197e0f32ebf024d16e8263dab5f94a76c9ed55a7df92dbd816","compass":"dc13f64d56a7a0b306c06cf6c31fb2fbf53f382c23d25ad7eb0aaf4d503bba84","court":"c13339f18cccdf02449370107dbdce414ea81ca87b0adcb7435cd9eea712c656","crafts":"2f9448ceb3964d3ed5362659263e41f9840830cb956e8f5ae847aafd61e43896","crusades":"42c4b9f3018d9246f3d7abc4f42644f9ded88990367c8fbf6e8f082fd3f6d7f9","danube":"9d12ec78280bacb18d2fa82d4ff151bec8b08a717688c471bfecddf107efcf2c","darial":"e9c6ddd52be3dca4cba8d7db3d660f344351c0915fcff5507380111dec37cc18","decembrists":"d5a5f7db17126289c2263ec2603bb57b1654aaf6188151617a996bf1518c0b9d","diplomacy":"97969a7c99fc7dadccea210ed94ba55583413ee02bc09551123942c4620facf8","election":"d269cef591ab07d28d6238a54a3c89ec5a63f3950e0e2a618d25649f0b08fd1f","electricity":"5b30a6ba06c1b6fe44ae699b505653cb2cbca15f09e660804ec0a8994407451b","excavation":"d1c8b985d64e5bf79daefa1ce75faad36ee7a14544e65a8fe2faa2601da39148","fez":"6cfd38690fec54e0fc87eb34a0dc4fdc0d1c40b92bc628ca36a6b14e07896893","flags":"86381f6635e3f835c6c642d0bae690af025938f7e12b2fb84d076e0543b6e935","freedom":"f28b05ab99db6407370c2e03722591d3cd78f8548187af97ebefa45b52422e10","garibaldi":"b4e9e77e1df19a42e52c549fd433f4abfd68cd2325316b9abce9a779aa538844","goldrush":"0cc34947da6a387f0e60d3aeeead4ff792ee35ca02bbc9baface9ef5533862fb","grunwald":"c381a48f1fbe651e725ffddf5bf59006259487ddd68d66edff374419e51a5812","gupta":"f8f9266b0821f1cb0e3b9b7a12a8bbd4df47a2bb7ff5f865f1a34097095ad8a6","hanse":"222404503784b6e5d30039d28f8c125071b834f5427296bb206669a0cad7103d","hantomb":"f690170fa68dc8fd6c5d468c8349d436bec32680f39a23f1d5b33cd0928ce846","harbour":"cedb7a93842d8c744a248cf2b17599e52403cfac33ba67f3fcfb4674c8a22878","helsinki":"0eaf69855a8f333a31005ccbbdcfa0e6eae180bef2a69a6526b901f46fcb72e4","highlands":"32a585e54bd2e0a5e4ea5356b1d7a664e63d4d041cfeb3d2ab9795d9a8b0c6cc","hoplites":"0b05d1125c5f813d099948d935c4ccc64a33aa2e56dd7e652b67a2dd9e19c88b","hospital":"f3b00d8b2048e4b609c9f7fa452cd1f46d5532182088874753a245cb7390401a","impressionists":"e69fb5e3778b4a1385b9cd0c4f9e894109482db1e3998aad90698df5849d1ed7","indus":"4a4ed514db9401f8b9702e7fd9845a51d5ee5e00bcc120069d3fc4f153e45db3","ireland":"a2f080f197b4b35ed5f7707cd3a5fd1f7eb3356e4f3ca95961f6e2f181066831","japan":"83cd34d6e1adadcb45db7fb6273898e79bd7f582847d86a1d710f5a156fe13ed","jester":"d23dd689947b0d35514acf537f18606a9b9f73a8451a2b79c58b5518a386f53d","kilwa":"3cb113aafcb6d5cf1b8ef46c84f961e0e6ff80196d630fa3b6cee10dba1020a0","kongo":"03ec5079b6ef9fcdd5c48149ba5ed3531bc66ed2c36aa5f1c87b0b6833fa87e6","korea":"77dc6dd39f194934de6099f5bc7b17a47d316785a610f0726428b4597431c336","kremlin":"f786738251799851d18f3f2088e65d9a28931d9b7c8ea50de28b29de5b7792c3","kulikovo":"a272b31c725b7070cf94784ed105f37bbe59ad9afca4c841973a443701d74cc5","lalibela":"44a8913ef1e3b2ec0f658204a3532b7cc98a7700384027222d5b1b1dfa318539","legion":"a13f44aab45686aa27258876a0e08d3ac0d6c1fed80e2480388eb77607690fdc","lepanto":"a75108c1a67edcbd7c2ae9c2e272455ace70c7b42ca75b9a562da97360057306","letters":"7df510a8c5c94447f589d5b7b8e7451c5b339b83b38be2ae75e5c2a5be9adaed","london":"c16fec877dd82c3b9d7e29ac2b5948c2b61f636264d147d0153f3632f159b0a7","lucerne":"13868baa804b7a772e198c47a3c98c2e7c2a402d1b2fdb4863c24beb1a4e401e","maize":"fc560efff9a0ac8f222f7f605f78b605ced46d9fc2342b0a082d082acc57ab82","malacca":"74a2a0a2ebaaee2b4e4ed25d800471a351e4272b7c4b968735dd4af7ba2afa44","manuscript":"e5de6c0bf121cfb516c8002ea42bf9b9b1cb2b39e909f7147e1521cd895b4914","marathas":"16a47c6d0a75838eacbd678bf6d340fc70f36190e4ae628bc66509dd5910ca24","meiji":"27df590729e436e712b146d3c4fb47a83ff7f3ac181ff581a0cb369388a7b646","messolonghi":"853d7e4c79c9e91b1da48674ba96b25aa6ba354a2dbc2d5656effb4872dc88e9","mexico":"a4c64573c389398b15c1b2f943cbbad297b542f174603f11bb2a50980ff3ea4d","mexicoind":"0422a9cb256168923c8a349c606a4416868b6a264b658d9ea55f379456d89944","mills":"1c91620ee935702d90c67aaa0cbc610fc82dec60db54611d55460b6f716e4418","napoleon":"90bd138155ba18dee459f246f072cfc60fc07e016f8a1766f44e543ddd60af70","naturalist":"796e50c9abbeb6ff81897060f3d193c0bb2db87d242ed55a0d53fa9a5f69429a","nile":"0d506c569a1d14b82f09509f9f6f991d2952aefd36fb379d501824816f71bdd3","nordic":"f5a3bfff10471dbfadb622b354041111a5c2de264ee8b914833939ba7ac82c0f","normans":"c442fc7d0fd2d7ff418c937215f10b2c6ef0214ff547a196f494c5ef4a18cf06","nubia":"628ced54eb0baf28b6b3ee994f2de2032d1f4574c5343c04a97206be0cccd669","oaxaca":"a830c37c5b15aea03ffa3accb79a91d040bc57037b2b03bbea0648fa98880754","orleans":"5104ecd0861bcc8c0bb39026a2b0a5e5dda7ddb4a5e8722fb22afab55cb9bd5a","ottomans":"42b3049f35b98eabc4a246c8d3ff2fd4b2a4f84c3896ada480b6e4cd3bad5fbf","palmares":"753995c7f7d56ac0f628ba44bc8965292f5e82d117b57a1b6c3b877699cd955d","papyrus":"699b2541346975302e69c4780d3382b94aefb39bccceae1e8fb7c2164f47777b","peipus":"623a24cbf4a7b2e06b02f81fbe90a14371b639078f644fe34320221379fe52d2","phonograph":"2f4c08d723601f6d696765a260c14c5d86f0da88dffdba5c3335f01f2ffd9860","picchu":"c1494e80bb37927703462cae2086ba12e92cab6043201e151baf4d48911c2c72","pirates":"05dbb1e1eec8ab9277bc408fc7b084ee73d181182e00a89e2bd1ab684918e5f0","plains":"cb1283a817585a52dca6007f91e39fefe35bfdad6ebbec3cfa57f63ec57747c0","plaza":"b43e36a19e274d630be797c6033b470c5a5c12b19c5d8c45d486e098a412d6b9","polynesia":"2741ea8fe6f2ef6d81b28a0e7f2f4aa29250fc52b5e013e9f931d741546b6f8d","pompeii":"bcfad131e930c25e5efdc61b7405bb8c40b8e7b2692f5fa9c9312ca93d301a78","printing":"6c38cf5027d6121d6086ffab2edbbad298d908d1f02448685731d6c69ab37c87","prussia":"4733ced60bec91369c3600c00ce8ac92f762673e5cf6d1f31b45814ba4987e03","pueblo":"d9947a68563c7c467ea92c8beb303af64c32f7eecce7958e9cc1fcc87c5a1c5e","qin":"7f1d477abec12106facd8b1df6ed73ad82a9dee3f089611e49999694591f60df","quebec":"003fbb3ec7b3577363259deefd6dd179956166794da14c3daa375ed62a9898b2","rail":"202b1444e0d976fd3e8337c09e7847386ef00b4b91c6b30bbda172de72bdbade","rio":"7ab238aa0a93586aec049e94849b2e38e54fa49020839514b3b830d3e9e90810","river":"c212f1c82351a786fac17a97c2c422bd015a7e05a30564db85ee5b6d0125fb09","rome":"2b98d14a5de2a12767d037ea95707d33c07cc63ecbc24210e122db6d231ec5a5","sahel":"777e5be45c0071e276fab8bea4fe5294447dacfec2a71a0d54fb71f9e518150c","sail":"26cd365fdf578fd9be9a87f0a8146a1f3e1a83526d2f493027f02cdbeb440812","samurai":"28cb708842609266268414a7c0fe54779a0a3d43bc9c23b27d9db946553a9e56","scribe":"46271ca94e633d82bf6de0cc847c66b5907710001b9684d0b9956c530310457d","sejm":"ed2b56e3c4d2833d89fae1480cc9211ba99133b8a16511a67830575bf67069c8","senate":"81a60b24200d64fffdb382c152965a4c5d4fc29727d59be284f2492b480fc4d7","sepoys":"192898e926613450a046d6ebc6b3f65234732d2b3506c8f05c9bf5b6435a7c1a","sevastopol":"e08edf0073fe53e58ad45e422f2f058b1d09d2c027c15656060026e90f767fa9","sheriff":"c72e006be8989e59561fdb6a952a3383b3683673f356fd25b906ae974d38de20","siberia":"d77dc7ed91a56f2f0ff90af33e42e3ccb758003f47569c8446033b72777fcb1d","sitka":"16aaae6ba766b4e4943d52110f3c91dc036d8a092c1363784d6be67ef6c4fd7f","square":"2aaf35725f49a1f1c29eb843ff53ed4fe07629625a03436830b72c2866e8b178","stage":"fd13647aa5d68713e93e07017b80b374044e19b1a621942b22df20441d67901f","steppe":"e48e419adec92873c21c33a167b09e49626934acc5368f3032f67ae7ed9b48fa","studio":"b173cb96e0bd9a10a7471828ae7472bdf18114dd52846e4ed9b7936f4555434b","swahili":"71b4fbd718253cf6ccd4a97e8f5dbd2bb34893449955ee5e8def7d76e3f0b672","taino":"79d13a5165d0e19771ddae7ee38eeea628d4979ffa788b25f33f10a9facf74b3","telescope":"5ad66c0b894c1541040d2ae53e9400c5d6b055798e64a7ea03651007816e30fb","toledo":"ac8832423adf4dfbfaa3565aafbbeb9ea20e1c7580b48c08be54ffab9c1efc51","treatyports":"cf2dfcca252944f9a646d81e27c361d32533be258be99ce96bda78aa789ce659","truso":"13b3141cb9993553e964eb4a02366de4eeafa05732bda01df7212d596b5d2b7a","union":"898c480c586e0e6110eed98f9e18126e141a2bd5e7b42c7a6d5b520b5ec8e24a","university":"f668516ea58ad4f16a9907b0ca8a95bb1dff9f00f8d168410aefcbf403d1f2b6","ur":"df2a286bb607a327b87eeaf3a18e41f1f6e927445719c19182aa67ceec776a15","yokohama":"66e7f79b57a018c5e6460412c1f60fdc54f242201fed6339d4eb4bb178df4cb1","yorktown":"607a87b35624fed5c2841f22a5fce583926c42e2bd3e5076b08b15d36d7c1462","zimbabwe":"6e95154172d2249ac62437645d6e74e9ba7a5f115c51d95a60fe55ddcdd2dac3"};
const basicCovers=new Set('library town crown rus pharos maya india hellas neva industry han persia'.split(' '));
function coverDigest(day){
  if(typeof day.coverSha256==='string' && /^[a-f0-9]{64}$/.test(day.coverSha256))return day.coverSha256;
  return remoteCovers[panoramaIds.get(day.id)];
}
function panorama(daily){
  const name=panoramaIds.get(daily.id);
  const local=basicCovers.has(name)?name:'library';
  const id=coverDigest(daily);
  return `<span aria-hidden="true" class="issue-illustration panorama"><img alt="" src="cover-${local}.jpg"${id?' data-cover="'+id+'"':''}></span>`;
}
const coverPending=new WeakSet();
function fillCovers(){
  for(const img of app.querySelectorAll('img[data-cover]')){
    if(coverPending.has(img))continue;
    coverPending.add(img);
    const id=img.dataset.cover;
    window.quizArt.load(id).then(async data=>{
      if(!img.isConnected)return;
      const next=new Image();
      next.src='data:image/webp;base64,'+data;
      await next.decode();
      if(img.isConnected && img.dataset.cover===id && next.naturalWidth===864 && next.naturalHeight===213){
        img.src=next.src;
        delete img.dataset.cover;
      }
    }).catch(()=>{}).finally(()=>coverPending.delete(img));
  }
}
let coverGeneration=0;
async function warmCovers(days){
  const generation=++coverGeneration;
  const ids=new Set(days.filter(d=>!newYearIssues.has(d.id)&&!holidayCovers.has(d.id)&&!coverObjects.has(d.id)).map(coverDigest));
  for(const id of ids){
    if(generation!==coverGeneration || navigator.onLine===false)return;
    if(id)await window.quizArt.load(id).catch(()=>{});
  }
}

function dailyCover(daily) {
  if (newYearIssues.has(daily.id)) return newYearCover();
  const holiday=holidayCovers.get(daily.id);
  if (holiday) return `<span aria-hidden="true" class="issue-illustration museum-cover holiday-cover"><img alt="" src="${holiday}"></span>`;
  const visual = daily.visual, object = coverObjects.get(daily.id);
  if (!object || visual?.question !== null || visual.rights !== 'CC0' ||
      visual.source !== 'https://www.metmuseum.org/art/collection/search/'+object ||
      !visual.data || !/^[A-Za-z0-9+/]+=*$/.test(visual.data))
    return panorama(daily);
  return `<span aria-hidden="true" class="issue-illustration museum-cover"><img alt="" ${artAttributes(visual)}></span>`;
}

const calendarOccasions=new Map([
  ['defenders','День защитника Отечества'],['women','8 Марта'],['april-jokes','День смеха'],
  ['early-flight','День космонавтики'],['rus-victories','День Победы'],
  ['summer-papyri','День защиты детей'],['medieval-0612','День России'],
  ['new-year','Новый год']
]);
function occasion(daily){
  const label=daily.id.startsWith('holiday-')?daily.subtitle:calendarOccasions.get(daily.id);
  return label ? `<p class="issue-kicker occasion">${label}</p>`:'';
}
function attemptScore(r) {
  return Number.isInteger(r.reviewScore)
    ? `Первая попытка · ${r.score}/10 · Последняя · ${r.reviewScore}/10`
    : `${r.score}/10`;
}

function dailyCard(daily,wide=false) {
  if (!daily) return `<section class="panel issue-empty"><h2 id="daily-title">Сегодня без выпуска</h2>
    <p>Сегодня выпуск ещё не опубликован. В архиве можно выбрать любой вышедший квиз.</p>
    <a class="secondary" href="#archive">Открыть архив</a></section>`;
  const completed = dailyResult(daily.day);
  return `<section class="panel issue-card" data-holiday="${window.chronographUI?.holiday(daily.id)||''}" aria-labelledby="daily-title">
    <div class="issue-body">
      <div class="issue-copy">
        ${wide ? `<p class="issue-kicker wide-label">Квиз дня　/　${dailyDate(daily.day,{day:'numeric',month:'long'})}</p>` : ''}
        ${occasion(daily)}
        <h2 id="daily-title" class="${daily.title.length>38?'long-title':''}">${daily.title}</h2>
        ${daily.subtitle && !daily.id.startsWith('holiday-') ? `<p class="issue-subtitle">${daily.subtitle}</p>` : ''}
        <p class="meta">${dailyScope(daily)}${wide?" · 10 вопросов":""}</p>
      </div>
      ${dailyCover(daily)}
      <div class="issue-actions">
        <button class="primary issue-action" data-play-day="${daily.day}">${completed?'Повторить':'Играть'}<span aria-hidden="true">→</span></button>
        ${completed ? `<a class="secondary issue-status done" href="#daily-review-${daily.day}" aria-label="Открыть результат. ${attemptScore(completed)}">${Number.isInteger(completed.reviewScore)?`Первая · ${completed.score}/10<br>Последняя · ${completed.reviewScore}/10`:`✓ Результат<br>${completed.score}/10`}</a>` : ''}
      </div>
    </div>
  </section>`;
}

function dateNavigation(day,today,weekly=false) {
  const current=weekly ? weeklyQuiz.weekOf(today) : today;
  const last=weekly ? weeklyQuiz.lastScheduled() : lastAvailableDay();
  const previous=Math.min(day-(weekly?7:1),last);
  const next=weekly ? (day>=last ? current : day+7) : day+1;
  const attr=weekly?'data-issue-week':'data-issue-day';
  return `<div class="issue-date" aria-label="Дата выпуска">
    <button class="secondary" ${attr}="${previous}" aria-label="Предыдущий выпуск" ${(weekly ? !weeklyQuiz.available(previous,today) : previous<firstDailyDay)?'disabled':''}>‹</button>
    <div><p class="issue-kicker">${weekly?(day===current?'Эта неделя':'Выпуск недели'):day===today?'Сегодня':'Дата выпуска'}</p>
      <strong aria-live="polite">${dailyDate(day,{day:'numeric',month:'long',year:'numeric'})}</strong></div>
    <button class="secondary" ${attr}="${next}" aria-label="Следующий выпуск" ${day>=(weekly?current:last)?'disabled':''}>›</button>
  </div>`;
}

function modeTabs(active) {
  const modes = [['home','Выпуски'],['setup','Свободный режим'],['experiment','Случайная тема']];
  return `<nav class="mode-tabs" aria-label="Режимы квиза">${modes.map(([page,label])=>
    `<a href="#${page}" ${page===active ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

function calendar(today,selected,month) {
  const inline=selected!==undefined;
  const lower = firstDailyDay;
  today = Math.min(today,lastDailyDay);
  if (today<lower) return '<p>Здесь появятся выпуски после первого квиза дня.</p>';
  if (!inline) {
    if (calendarDay === undefined || calendarDay < lower || calendarDay > today) {
      calendarDay = today;
      calendarMonth = monthOf(calendarDay);
    }
    if (!calendarMonth || calendarMonth < monthOf(lower) || calendarMonth > monthOf(today)) calendarMonth = monthOf(calendarDay);
    selected=calendarDay;
    month=calendarMonth;
  }
  const first = new Date(month+'-01T00:00:00Z');
  const start = first.getTime()/dayMs;
  const offset = (first.getUTCDay()+6)%7;
  const last = Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,1)/dayMs-1;
  const daily = selected >= start && selected <= last ? challenge(selected) : null;
  const completed = daily && dailyResult(daily.day);
  let hasWeekly=false, hasPartial=false, selectedCount;
  const dates = Array.from({length:last-start+1},(_,i)=>{
    const day = start+i;
    if (day<lower || day>today) return `<span class="calendar-date unavailable">${i+1}</span>`;
    const score = dailyResult(day);
    const weekly=weeklyQuiz.available(day,today);
    const weekScore=weekly ? weeklyQuiz.firstScore(day) : null;
    const count=Number(!!score)+Number(weekScore!==null);
    const partial=weekly && count===1;
    if (weekly && day===selected) selectedCount=count;
    hasWeekly ||= weekly;
    hasPartial ||= partial;
    const dayLabel=score ? 'пройден, '+attemptScore(score) : 'не пройден';
    const weekLabel=weekScore===null ? 'не пройден' : 'пройден, '+weekScore+' из 10';
    return `<button class="calendar-date${weekly?' double-issue':''}" data-calendar-day="${day}" aria-pressed="${day===selected}"
      aria-label="${shortDailyDate(day)}, квиз дня ${dayLabel}${weekly?', квиз недели '+weekLabel:''}">${i+1}${partial ? '<span aria-hidden="true" class="calendar-partial"></span>' : count ? '<span aria-hidden="true">✓</span>' : ''}</button>`;
  }).join('');
  return `<section class="panel daily-calendar" aria-labelledby="calendar-title">
    <div class="calendar-heading"><h2 id="calendar-title">Календарь</h2></div>
    <div class="calendar-month">
      <button class="secondary" data-calendar-month="${start-1}" aria-label="Предыдущий месяц" ${start<=lower?'disabled':''}>‹</button>
      <strong aria-live="polite">${dailyDate(start,{month:'long'})} ${first.getUTCFullYear()}</strong>
      <button class="secondary" data-calendar-month="${last+1}" aria-label="Следующий месяц" ${last>=today?'disabled':''}>›</button>
    </div>
    <div class="calendar-days">
      ${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(label=>`<span class="calendar-weekday">${label}</span>`).join('')}
      ${'<span aria-hidden="true"></span>'.repeat(offset)}${dates}
    </div>
    ${inline ? '<a class="wide-archive" href="#archive">Архив квизов <span aria-hidden="true">→</span></a>' : `
    <div class="calendar-key">${hasWeekly?`<p class="meta double-legend">Два квиза${hasPartial?'<span class="calendar-partial" aria-hidden="true"></span>Пройден один':''}</p>`:'<p class="meta">Только ежедневные квизы</p>'}</div>
    <p class="meta calendar-completed" role="status">${shortDailyDate(selected)} · ${selectedCount!==undefined?'Пройдено '+selectedCount+' из 2':completed?'Пройден':'Не пройден'}</p>
    ${daily ? `<div class="calendar-selection">
      <div><p class="meta">Квиз дня${completed ? ' · '+attemptScore(completed) : ''}</p>
      ${occasion(daily)}<strong>${daily.title}</strong>${completed ? `<a class="source calendar-review" href="#daily-review-${daily.day}">Разбор ответов</a>` : ''}</div>
      <button class="secondary" data-play-day="${daily.day}">${completed?'Повторить':'Играть'}</button>
    </div>${weeklyQuiz.card(daily.day)}` : ''}
    `}</section>`;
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
const moscowClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'2-digit',
  minute:'2-digit',second:'2-digit',hourCycle:'h23'});

function dayNumber(date = new Date()) {
  const values=Object.fromEntries(moscowCalendar.formatToParts(date).map(({type,value})=>[type,Number(value)]));
  return Date.UTC(values.year,values.month-1,values.day)/dayMs;
}

function updateIssueCountdown(date) {
  const timer = app.querySelector('#issue-countdown');
  if (!timer) return;
  const [hours,minutes,seconds] = moscowClock.format(date).split(':').map(Number);
  const remaining = dayMs/1000 - hours*3600 - minutes*60 - seconds;
  const display = [Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60]
    .map(value=>String(value).padStart(2,'0')).join(':');
  if (timer.textContent!==display) timer.textContent=display;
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
function badgeStats(rounds) {
  const thematic = rounds.filter(r=>r.dailyEdition && r.editionId);
  const weeks=rounds.filter(r=>Number.isInteger(r.weeklyDay));
  const free = rounds.filter(r=>!r.dailyEdition && !r.experiment && r.weeklyDay===undefined);
  return {
    weeks:new Set(weeks.map(r=>r.weeklyDay)).size,perfectWeek:weeks.some(r=>r.score===10),
    total:rounds.length, daily:new Set(thematic.filter(r=>!r.archivedDaily).map(r=>r.editionId)).size,
    archive:new Set(thematic.filter(r=>r.archivedDaily).map(r=>r.editionId)).size,
    best:Math.max(-1,...rounds.map(r=>r.score)), perfect:rounds.filter(r=>r.score===10).length,
    unassisted:Math.max(-1,...rounds.filter(r=>!r.hints).map(r=>r.score)),
    highWithHelp:rounds.some(r=>r.hints>0 && r.score>=8), perfectEdition:thematic.some(r=>r.score===10),
    perfectArchive:thematic.some(r=>r.archivedDaily && r.score===10),
    streak:streak(rounds).best, free:free.length, experiments:rounds.filter(r=>r.experiment).length,
    epochs:new Set(free.map(r=>r.epoch).filter(epoch=>epoch && epoch!=='all')).size,
    regions:Object.keys(regions).slice(1).every(key=>rounds.some(r=>[].concat(r.region).includes(key)))
  };
}
const badges = badgeGroups.flatMap(([,items])=>items);
const earned = (stats = badgeStats(progress)) => badges.filter(b=>b[3](stats)).length;

// Keep presentation-only details out of the portable profile.
function attachRewards(r) {
  if (r.unsaved || !progress.length) return;
  const previous=progress.slice(0,-1);
  const before=badgeStats(previous), after=badgeStats(progress);
  r.advanced=playerLevel(progress)>playerLevel(previous);
  r.newAwards=badges.flatMap((badge,i)=>!badge[3](before) && badge[3](after) ? [i] : []);
  r.newSeries=window.historyCollections?.unlockedBy(progress.at(-1),previous);
}
function rewardNotice(r) {
  if (!r || r.unsaved) return '';
  const {newSeries:series,newAwards:awards=[]}=r;
  const count=awards.length;
  const level=r.advanced?portrait(2):'';
  if (!series && !count && !level) return '';
  const prize=(section,index,icon,title,name)=>
    `<button type="button" class="prize" data-prize="${section}" data-index="${index}">
      <span class="prize-icon" aria-hidden="true">${section==='awards'?(portrait(3)||icon):icon}</span>
      <span><small>${title}</small><strong>${name}</strong></span><span aria-hidden="true">→</span>
    </button>`;
  return `<div class="prizes" aria-label="Получено за раунд">
    ${level?`<div class="portrait-up"><span>${level}</span><strong>Новый уровень · ${playerLevel(progress)}</strong></div>`:''}
    ${series?prize('collections',series.index,'▤','Открыта карточка · '+series.number+' из 3',series.name):''}
    ${count?prize('awards',awards[0],badges[awards[0]][0],count===1?'Новое достижение':'Новые достижения · '+count,badges[awards[0]][1]+(count>1?' и ещё '+(count-1):'')):''}
  </div>`;
}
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
const egyptOnly = s => s.epoch==='early' && s.region==='egypt';
const regionLabel = s => egyptOnly(s) ? 'Только Египет' : hasRegionFilter(s) ? selectedLabels(s.region,setupRegions(s)) : '';
const description = s => [period(s),regionLabel(s),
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
      <p>Новый выпуск «Квиза Дня» выходит в полночь по Москве. Чтобы начать квиз, нажмите «Играть». Если пропустили день, откройте нужную дату в архиве.</p>
      <p>После десятого ответа результат сохраняется на устройстве. Нажмите «Показать результат», чтобы прочитать факт дня. В статистику идёт первая попытка, а разбор показывает последнюю.</p>
      <p>По воскресеньям в 00:00 по Москве форматы чередуются. В «Что было раньше?» выберите более раннее событие. В «Правда или миф?» решите, верно ли утверждение. При верном ответе выбранная плашка станет зелёной, при ошибке — красной. Под ответами появится пояснение. В календаре воскресенья с двумя выпусками отмечены точкой.</p>
      <p>В «Свободном режиме» вы сами выбираете эпоху, темы и регионы, где доступен этот фильтр. В режиме «Случайная тема» эпоха, регион и тема выпадут случайно.</p>
      <p>Чтобы открыть карточки, выберите серию в разделе «Коллекции» в профиле. Пройдите свободный раунд с предложенными настройками. Каждый завершённый раунд открывает одну карточку при любом счёте. В серии три карточки.</p>
    </section>
    <section class="panel help-periods" aria-labelledby="help-periods-title">
      <h2 id="help-periods-title">Почему мы так назвали эпохи</h2>
      <p>Слово «Средневековье» пришло из истории Европы. В наших квизах за те же столетия можно побывать в городах Шёлкового пути и в империи Мали. Поэтому мы назвали этот период постклассическим. Даты помогают ориентироваться, хотя перемены в разных частях света происходили в своё время.</p>
      <dl>
        <dt>${epochNames.early} <span>${epochDates.early}</span></dt>
        <dd>В этом периоде можно узнать, как появлялись первые города, зачем людям понадобилась письменность и как складывались государства.</dd>
        <dt>${epochNames.classic} <span>${epochDates.classic}</span></dt>
        <dd>В классический период росли большие государства. Греческие философы спорили об устройстве общества, буддизм распространялся за пределы Индии, а китайский шёлк по цепочке торговых путей доходил до Римской империи.</dd>
        <dt>${epochNames.postclassic} <span>${epochDates.postclassic}</span></dt>
        <dd>В этом периоде викинги пересекали океан, а новгородцы писали друг другу на бересте. В городах майя возводили храмы и площади, в Китае пользовались бумажными деньгами, а через Сахару шли караваны в империю Мали.</dd>
        <dt>${epochNames.modern} <span>${epochDates.modern}</span></dt>
        <dd>В этом периоде мы рассказываем, как испанцы и их союзники завоевали Теночтитлан и как британские колонии в Северной Америке добились независимости. Морские пути меняли торговлю, а печатные книги ускоряли обмен идеями.</dd>
        <dt>${epochNames.late} <span>${epochDates.late}</span></dt>
        <dd>В наших квизах эта эпоха охватывает XIX век, время технических открытий. Железные дороги изменили повседневные поездки, телеграф ускорил распространение новостей, а новые научные теории меняли представления людей о мире.</dd>
        <dt>${epochNames.xx} <span>${epochDates.xx}</span></dt>
        <dd>В начале XX века самолёты впервые пересекли Ла-Манш, а на заводах Форда заработал движущийся конвейер. Вопросы о Первой мировой войне охватывают бои на разных континентах и жизнь в тылу.</dd>
      </dl>
      <p>Американский историк Джерри Бентли предложил делить всемирную историю на эпохи по тому, как менялись связи между обществами. Мы взяли из его статьи границы Классического периода, а два следующих отрезка, с 500 по 1500 год, объединили в один.</p>
      <p class="meta">Джерри Бентли, «Cross-Cultural Interaction and Periodization in World History», 1996. DOI 10.1086/ahr/101.3.749</p>
      <h3>Каким событием заканчивается игра?</h3>
      <p>В свободном режиме вопросы доходят до 11 ноября 1918 года. В этот день вступило в силу Компьенское перемирие и прекратились бои на Западном фронте. В архиве откройте «Спецвыпуски» и раздел «После перемирия». Там история продолжается до биржевого обвала 29 октября 1929 года.</p>
    </section>
    <section class="panel">
      <h2>Какие бывают вопросы</h2>
      <p>В каждом раунде чередуются 5 простых, 3 средних и 2 сложных вопроса. В свободном режиме и «Случайной теме» уже показанный вопрос не выпадет снова в течение десяти дней. Если вы вернётесь к выпуску в архиве, в нём будет та же подборка.</p>
      <p>Темы зависят от эпохи. Для ранних цивилизаций можно выбрать «Общество и власть», «Письмо и верования», «Строительство и технологии» или «Быт и традиции». В начале XX века можно выбрать «Войны начала века» или «Общество и культура». В остальных эпохах есть «Государство», «Войны», «Культура и наука», «Открытия и изобретения» и «Исторические личности». В Постклассическом периоде к ним добавляется «Быт и традиции», а в Классическом периоде, Раннем Новом и Новейшем времени доступны «Интересные факты».</p>
    </section>
    <section class="panel">
      <h2>Узнать больше</h2>
      <dl>
        <dt>Хроника</dt><dd>Пояснения можно читать без интернета, и этот режим включён по умолчанию.</dd>
        <dt>Читальный зал</dt><dd>Под пояснением можно открыть источник, статью по теме или поиск в Википедии. Чтобы открыть ссылку, понадобится интернет.</dd>
      </dl>
      <p>После ответа откройте «Узнать больше». Подсказка при этом не расходуется. Режим, выбранный в настройках, действует и в «Квизе Дня».</p>
    </section>
    <section class="panel">
      <h2>Подсказки</h2>
      <p>Пока вы не ответили на вопрос, можно использовать одну подсказку. Каждый тип подсказки доступен один раз за раунд. Замена тоже считается подсказкой, поэтому следующую можно взять после перехода к другому вопросу.</p>
      <dl>
        <dt><span class="secondary help-hint">50/50</span></dt><dd>Останутся два варианта, один из которых верный.</dd>
        <dt><span class="secondary help-hint">Историческая справка</span></dt><dd>Вы получите небольшую подсказку о событии, человеке или эпохе.</dd>
        <dt><span class="secondary help-hint">Заменить вопрос</span></dt><dd>В «Квизе Дня» для каждого вопроса есть замена той же темы и сложности. В «Свободном режиме» и «Случайной теме» замена доступна, когда в подборке есть подходящий вопрос.</dd>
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

function answerReference(question,topic) {
  const {event}=question;
  const note=window.referenceNotes.find(([pattern])=>pattern.test(event.title));
  const eventNote=window.eventReferences.get(event.title);
  const text=question.epoch ? question.explanation : note?.[1] || eventNote?.[0] || question.explanation;
  let link='';
  if (referenceMode==='reading-room') {
    const source=question.source ? [question.source,'Источник'] : note?.[2] ? note.slice(2) : eventNote?.slice(1) || window.referenceSources.find(([pattern])=>pattern.test(event.title))?.slice(1);
    const subject=topic || question.subject || (question.epoch && question.prompt.match(/«([^»]+)»/u)?.[1]) ||
      (question.epoch && question.options?.[0]) || event.title;
    link=window.readingLinks.section(source?.[0] || '',subject,source?.[1] || 'Источник','',topic || question.prompt);
  }
  if (!text && !link) return '';
  return `<details class="answer-reference"><summary>${text ? 'Узнать больше' : 'Источники по теме'}</summary>${text ? '<p>'+text+'</p>' : ''}${link}</details>`;
}

// Store references, so corrections to an answer also reach saved questions.
const shelfKey = 'chronograph-study-v1';
// A daily override may ask an entirely different question under the same bank ID.
const studyKey=(q,edition)=>JSON.stringify([edition?.id || null,q.identity]);
function readShelf() {
  const favorites = new Set(), mistakes = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(shelfKey));
    if (saved) return {favorites:new Set(saved.favorites), mistakes:new Set(saved.mistakes)};
  } catch {}
  for (const r of progress) {
    if (!r.dailyEdition || !Array.isArray(r.review)) continue;
    for (const a of r.review) {
      if (a?.identity && a.selected!==a.correct) mistakes.add(studyKey(a,{id:r.editionId}));
    }
  }
  return {favorites,mistakes};
}
const study = readShelf();
function saveShelf() {
  try {
    localStorage.setItem(shelfKey,JSON.stringify({favorites:[...study.favorites],mistakes:[...study.mistakes]}));
    return true;
  } catch {return false;}
}
function studyItems(collection) {
  const items=[];
  for (const item of collection) {
    let editionId,id;
    try {[editionId,id]=JSON.parse(item);} catch {continue;}
    const edition=editionId && themedEditions.find(d=>d.id===editionId);
    const question=editionId ? edition?.questions.find(q=>q.identity===id) : editionBank.get(id);
    if (question) items.push({question,edition});
  }
  return items;
}
function studyLinks() {
  const count=studyItems(study.mistakes).length;
  return `<div class="study-links"><a class="secondary" href="#mistakes">Работа над ошибками · ${count}</a>
    <a class="secondary" href="#favorites">Избранное · ${studyItems(study.favorites).length}</a></div>`;
}
let questionActions = [];
function studyActions(q,edition,mode,choices=q.choices || q.options,number) {
  const i=questionActions.push({q,edition,mode,choices,number})-1;
  const saved=study.favorites.has(studyKey(q,edition));
  return `<div class="study-actions"><button type="button" class="secondary" data-save="${i}" aria-pressed="${saved}">${saved?'★ В избранном':'☆ В избранное'}</button>
    <button type="button" class="secondary" data-report="${i}">Сообщить об ошибке</button></div>`;
}
function showStudy(favorites) {
  const items=studyItems(favorites?study.favorites:study.mistakes);
  const title=favorites?'Избранное':'Работа над ошибками';
  app.innerHTML=`<div class="quiz study"><h1>${title}</h1>
    ${!items.length ? '<p>'+(favorites?'После ответа здесь можно сохранить вопрос вместе со справкой.':'Пока нет вопросов для повторения.')+'</p>' :
    favorites ? items.reverse().map(({question:q,edition})=>`<section class="panel">
      <p class="meta">${edition?.title || epochNames[q.epoch]}</p><h2>${q.prompt}</h2>
      ${q.subject?'<p>'+q.subject+'</p>':''}<p><strong>${q.options[0]}</strong></p>
      ${answerReference(q,edition?.title)}${studyActions(q,edition,'Избранное')}</section>`).join('') :
    `<section class="panel"><p>Осталось вопросов: ${items.length}. После верного ответа вопрос исчезнет из списка.</p>
      <button class="primary" data-action="practice">Повторить · ${Math.min(10,items.length)}</button></section>`}
    <a class="secondary" href="#home">К квизам</a></div>`;
}
function practice() {
  const picked=studyItems(study.mistakes).slice(0,10).map(({question,edition})=>({...question,studyEdition:edition}));
  if (!picked.length) return showStudy(false);
  start(null,{practice:true},picked);
}
function reportQuestion({q,edition,mode,choices,number}) {
  if (feedbackSend.disabled || feedbackDialog.open) return;
  const fields=feedbackForm.elements;
  const origin=edition ? shortDailyDate(edition.day)+' · '+edition.title : mode;
  const subject=('Ошибка в вопросе'+(number?' №'+number:'')+'. '+q.prompt).slice(0,80);
  const context=[number && 'Вопрос №'+number,'Код: '+q.identity,origin,q.prompt,q.subject,'Верный по ключу: '+q.options[0],
    ...choices.map((v,i)=>'АБВГ'[i]+'. '+v)].filter(Boolean).join('\n');
  prepareFeedback(JSON.stringify([edition?.id || mode,q.identity,number]),subject,context,number);
  fields.details.focus();
  const caret=fields.details.value.length;
  fields.details.setSelectionRange(caret,caret);
  fields.details.scrollTop=0;
}

let weeklyTab = false, featuredWeek;

// Bind to the home card only. Native vertical scrolling and taps stay intact.
function enableIssueSwipe(view) {
  const slide=view.firstElementChild;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start,dragging=false,settling=false;
  const arrow=dx=>view.querySelector(dx>0?'.issue-date button:first-child':'.issue-date button:last-child');
  let preview,neighbor;
  function showNeighbor(button,dx){
    if(neighbor===button) return;
    neighbor=button;
    preview?.remove();
    if(button.disabled) return;
    const today=dayNumber(), week=Number(button.dataset.issueWeek);
    preview=document.createElement('div');
    preview.className='issue-slide issue-preview';
    preview.inert=true;
    preview.setAttribute('aria-hidden','true');
    preview.style.left=dx>0?'-100%':'100%';
    preview.innerHTML=issueSlide(Number(button.dataset.issueDay),today,!!week,
      week===weeklyQuiz.weekOf(today)?undefined:week);
    for(const clock of preview.querySelectorAll('[role=timer]')) clock.textContent=slide.querySelector('[role=timer]')?.textContent || '';
    preview.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    preview.querySelector('[data-week]')?.removeAttribute('data-week');
    slide.append(preview);
  }
  const move=x=>{slide.style.transform='translateX('+x+'px)'};
  function cancel(){
    start=null;
    dragging=false;
    slide.style.transition=reduced?'none':'transform 150ms ease-out';
    move(0);
  }
  slide.addEventListener('transitionend',e=>{
    if(e.target===slide && !dragging && !settling){
      preview?.remove();
      neighbor=null;
    }
  });
  view.addEventListener('touchstart',e=>{
    if(settling) return;
    if(e.touches.length!==1) return cancel();
    start=e.touches[0];
    slide.style.transition='none';
  },{passive:true});
  view.addEventListener('touchmove',e=>{
    if(!start) return;
    const dx=e.touches[0].clientX-start.clientX, dy=e.touches[0].clientY-start.clientY;
    if(!dragging){
      if(Math.max(Math.abs(dx),Math.abs(dy))<10) return;
      if(Math.abs(dx)<1.4*Math.abs(dy)) return cancel();
      dragging=true;
    }
    if(e.cancelable) e.preventDefault();
    if(!reduced){
      showNeighbor(arrow(dx),dx);
      move(arrow(dx).disabled ? dx*.12 : dx);
    }
  },{passive:false});
  view.addEventListener('touchcancel',cancel);
  view.addEventListener('touchend',e=>{
    if(settling || !start) return;
    if(!dragging) return cancel();
    if(e.cancelable) e.preventDefault();
    const dx=e.changedTouches[0].clientX-start.clientX;
    const target=arrow(dx);
    if(target.disabled || Math.abs(dx)<Math.min(75,view.clientWidth*.17)) return cancel();
    settling=true;
    start=null;
    const direction=Math.sign(dx)*view.clientWidth;
    function finish(){
      if(!view.isConnected) return;
      target.click();
    }
    if(reduced) return finish();
    showNeighbor(target,dx);
    slide.style.transition='transform 165ms ease-out';
    move(direction);
    setTimeout(finish,170);
  },{passive:false});
}
function issueSlide(day,today,showWeek,week) {
  if(showWeek) return dateNavigation(week ?? weeklyQuiz.weekOf(today),today,true)+weeklyQuiz.card(week,true);
  return `${dateNavigation(day,today)}
    <div class="featured-issue">
      ${dailyCard(challenge(day))}
    </div>
    ${challenge(today+1) ? `<section class="panel issue-countdown" aria-labelledby="countdown-title">
      <h2 class="issue-kicker" id="countdown-title">До нового выпуска «Квиза Дня»</h2>
      <p class="issue-countdown-clock" id="issue-countdown" role="timer" aria-labelledby="countdown-title"></p>
      <p class="meta">00:00 по Москве</p>
    </section>` : ''}
    `;
}

// Keep compact screens on the original home, including landscape phones.
const wideHomeQuery=window.matchMedia('(min-width: 900px) and (min-height: 560px), (min-width: 1100px) and (pointer: fine)');
function refreshWideHome(){
  if (app.querySelector('.edition-home') && !session) home();
}
if (wideHomeQuery.addEventListener) wideHomeQuery.addEventListener('change',refreshWideHome);
else if (wideHomeQuery.addListener) wideHomeQuery.addListener(refreshWideHome);

function wideHome(day,today,winter) {
  const selected=Math.min(day,lastDailyDay);
  const next=challenge(today+1);
  const week=weeklyQuiz.available(selected,today) && day!==today ? selected : undefined;
  return `${modeTabs('home')}
    <div class="edition-home wide-home${winter?' winter-home':''}">
      <div class="wide-heading">
        <h1>История каждый день</h1>
        ${next?`<div class="wide-timer">До нового выпуска <b id="issue-countdown" role="timer"></b></div>`:''}
      </div>
      <div class="featured-issue">${dailyCard(challenge(day),true)}</div>
      <aside class="wide-side">
        <div id="calendar">${calendar(today,selected,monthOf(selected))}</div>
        ${weeklyQuiz.card(week)}
        ${day!==today?'<button class="secondary" data-action="today">Вернуться к сегодняшнему выпуску</button>':''}
      </aside>
      <div class="wide-foot"><span>Десять вопросов и факт, который вам захочется пересказать.</span>
        <a href="#help">О квизе дня　?</a></div>
    </div>`;
}

function home() {
  const now = new Date();
  const today = dayNumber(now);
  const day = featuredDay ?? today;
  if (!weeklyQuiz.available(featuredWeek,today)) featuredWeek=undefined;
  const weeklyCard = weeklyQuiz.card(featuredWeek);
  const showWeek = weeklyTab && weeklyCard;
  const winterHome = today >= Date.UTC(2026,11,25)/dayMs && today < Date.UTC(2027,0,11)/dayMs;
  if (wideHomeQuery.matches) {
    app.innerHTML=wideHome(day,today,winterHome);
    updateIssueCountdown(now);
    weeklyQuiz.tick(now);
    return;
  }
  app.innerHTML = `${modeTabs('home')}
  <div class="edition-home${winterHome ? ' winter-home' : ''}">
    <section class="issue-intro" aria-labelledby="intro-title">
      <div class="intro-heading"><h1 id="intro-title">История каждый день</h1><a class="secondary intro-help" href="#help" aria-label="Справка: как играть">?</a></div>
      <p>${showWeek?'Каждое воскресенье выходит новый квиз из десяти вопросов.':'Десять вопросов и факт, который вам захочется пересказать.'}</p>
    </section>
    ${weeklyCard ? `<div class="issue-switch" role="group" aria-label="Выбор квиза">
      <button data-period="day" aria-pressed="${!showWeek}">Квиз дня</button>
      <button data-period="week" aria-pressed="${!!showWeek}">Квиз недели</button>
    </div>` : ''}
    <div class="issue-viewport"><div class="issue-slide">
    ${issueSlide(day,today,showWeek,featuredWeek)}
    </div></div>
    <div class="issue-links"><a class="secondary" href="#archive">Архив квизов</a>
      <button class="secondary" data-action="${showWeek?'this-week':'today'}" ${(showWeek?featuredWeek===undefined:day===today)?'disabled':''}>${showWeek?'Эта неделя':'Сегодня'}</button></div>
    <details class="issue-about"><summary>О квизе дня</summary>
      <p>Один выпуск «Квиза Дня» расскажет, как викинги пересекали океан, а другой приведёт в мастерскую Бенджамина Франклина. В каждом выпуске десять вопросов на одну историческую тему. После квиза откроется исторический факт по теме дня, который вам захочется пересказать.</p>
    </details>
  </div>`;
  enableIssueSwipe(app.querySelector(".issue-viewport"));
  updateIssueCountdown(now);
  weeklyQuiz.tick(now);
}

let archiveReturnPage = 'home';
let renderedPage;

// These local samples reuse normal questions and hints, outside the signed
// calendar, question history, saved rounds, mistakes and collections.
const specials = makeEditions(window.specialIssues105 || [], editionBank);
let specialOpen = false;
function specialList() {
  if (!specials.length) return '';
  return `<details class="special-list panel" ${specialOpen?'open':''}>
    <summary>Спецвыпуски <span>${specials.length} квизов</span></summary>
    <p class="meta">По 10 вопросов с подсказками. Можно играть без интернета. Результаты не сохраняются и не влияют на серию.</p>
    ${specials.map((d,i)=>`${i===0?'<h2>Памятные даты</h2>':i===4?'<h2>1901–1918</h2>':i===12?'<h2>После перемирия · 1918–1929</h2>':''}
      <button type="button" class="special-choice" data-special="${i}">
        <span><small>${d.label}</small><strong>${d.title}</strong></span>
        <span aria-hidden="true">→</span>
      </button>`).join('')}
  </details>`;
}

function specialSummary(r) {
  const d=r.special;
  displayedResultCard=null;
  app.innerHTML=`<div class="quiz special-result">
    <p class="meta">Спецвыпуск · ${d.label}</p><h1>${d.title}</h1>
    <section class="panel"><h2>Верно ${r.score} из ${r.review.length}</h2>
      <p class="meta">Подсказок использовано — ${r.hints}. Без начисления опыта.</p>
      <p>${d.fact}</p>
    </section>
    ${r.score<r.review.length?`<details class="panel"><summary>Разбор ошибок</summary>${mistakeList(r.review,d)}</details>`:''}
    <a class="primary" href="#archive">К спецвыпускам</a>
    <button class="secondary" data-special="${specials.indexOf(d)}">Пройти ещё раз</button>
    <a class="secondary" href="#home">На главную</a></div>`;
}

// Local archive cards, independent of rounds, daily availability and profiles.
const commemorations = (window.anniversaries || []).slice().sort((a,b)=>
  a.md.localeCompare(b.md) || a.year-b.year || a.id.localeCompare(b.id));
const anniversaryYears = commemorations[0]?.dates.map(d=>Number(d.date.slice(0,4))) || [];
const anniversaryCategories = [...new Set((window.anniversaries || []).map(q=>q.category))];
const anniversaryMonths = ['января','февраля','марта','апреля','мая','июня',
  'июля','августа','сентября','октября','ноября','декабря'];
let anniversaryState;
function anniversaryDate(q) {
  const [month,day]=q.md.split('-').map(Number);
  return day+' '+anniversaryMonths[month-1];
}
function anniversaryYearsText(n) {
  const end=n%100, last=n%10;
  return n+' '+(end>=11 && end<=14?'лет':last===1?'год':last>=2 && last<=4?'года':'лет');
}
function anniversaryList() {
  if (!commemorations.length) return '';
  if (!anniversaryState) {
    const today=new Date(dayNumber()*dayMs).toISOString();
    const current=anniversaryYears.indexOf(Number(today.slice(0,4)));
    anniversaryState={open:false,year:Math.max(current,0),category:'',round:false,
      id:current<0 ? null : commemorations.find(q=>q.md>=today.slice(5,10))?.id, choice:null};
  }
  return `<details class="anniversaries panel" ${anniversaryState.open?'open':''}>
    <summary>Памятные даты <span>${anniversaryYears[0]}–${anniversaryYears.at(-1)}</span></summary>
    <p class="meta">По одному вопросу на каждое событие. Без очков и записи в профиль.</p>
    <div class="ann-years" role="group" aria-label="Год календаря">
      ${anniversaryYears.map((year,i)=>`<button type="button" data-ann-year="${i}" aria-pressed="${i===anniversaryState.year}">${year}</button>`).join('')}
    </div>
    <div class="ann-filters">
      <select aria-label="Раздел памятных дат" data-ann-category>
        <option value="">Все разделы</option>
        ${anniversaryCategories.map(name=>`<option value="${name}" ${name===anniversaryState.category?'selected':''}>${name==='Независимость и государственность'?'Государственность':name}</option>`).join('')}
      </select>
      <label><input type="checkbox" data-ann-round ${anniversaryState.round?'checked':''}> Круглые даты</label>
    </div>
    <div class="ann-content"></div>
  </details>`;
}

function bindAnniversaries() {
  const root=app.querySelector('.anniversaries');
  if (!root) return;
  const state=anniversaryState, body=root.querySelector('.ann-content');
  const categories=root.querySelector('[data-ann-category]');
  const round=root.querySelector('[data-ann-round]');
  root.ontoggle=()=>{state.open=root.open;};
  let visible=[];
  const selected=()=>visible.find(q=>q.id===state.id);
  function card() {
    const q=selected();
    if (!q) return '';
    const anniversary=q.dates[state.year], answered=state.choice!==null;
    const titleDate=q.basis==='Дата праздника'?
      anniversaryDate(q)+' — дата праздника. Год события — '+q.year+'.':
      anniversaryDate(q)+' '+q.year+' года'+(q.basis?' · '+q.basis:'');
    const source=answered && referenceMode==='reading-room'
      ? window.readingLinks.section(q.source,q.answer,'Источник','',q.prompt) : '';
    return `<p class="ann-kicker">${q.category} · ${q.basis==='Год рождения спорный'?'Условно ':''}${anniversaryYearsText(anniversary.years)}${anniversary.round?' · Круглая дата':''}</p>
      ${q.basis?`<p class="ann-basis">${q.basis}</p>`:''}
      <h2 tabindex="-1">${q.prompt}</h2>
      <div class="ann-answers">${q.options.map((option,i)=>{
        const correct=answered && i===q.correct, wrong=answered && i===state.choice && !correct;
        return `<button type="button" data-ann-choice="${i}" class="answer${correct?' good':wrong?' bad':''}" ${answered?'disabled':''}>
          ${correct?'✓ ':wrong?'× ':''}${option}</button>`;
      }).join('')}</div>
      ${answered?`<div class="ann-result" tabindex="-1" role="status">
        <strong>${state.choice===q.correct?'Верно!':'Правильный ответ —'} ${q.answer}.</strong>
        <p>${titleDate}</p>
        <p>${q.note}</p>${source}
      </div>`:''}`;
  }
  function show(keepFocus='') {
    visible=commemorations.filter(q=>(!state.category || q.category===state.category) &&
      (!state.round || q.dates[state.year].round));
    if (!selected()) {state.id=visible[0]?.id;state.choice=null;}
    const index=visible.indexOf(selected());
    const count=visible.length;
    body.innerHTML=`${state.round?'<p class="meta">Годовщины, кратные 10 или 25 годам.</p>':''}
      ${count?`<div class="ann-jump">
        <select data-ann-jump aria-label="Памятная дата">
          ${visible.map((q,i)=>`<option value="${q.id}" ${i===index?'selected':''}>${i+1}. ${anniversaryDate(q)} · ${q.basis==='Дата праздника'?'праздник':q.year}</option>`).join('')}
        </select>
        <span class="meta" aria-live="polite">${index+1} из ${count}</span>
      </div>
      <section class="ann-card">${card()}</section>
      <div class="ann-actions">
        <button type="button" data-ann-step="-1" ${index===0?'disabled':''}>‹ Назад</button>
        <button type="button" data-ann-step="1" ${index===count-1?'disabled':''}>Дальше ›</button>
      </div>`:'<p role="status">Таких дат в этом году нет. Попробуйте другой год или снимите фильтр.</p>'}`;
    if (keepFocus) body.querySelector(keepFocus)?.focus({preventScroll:true});
  }
  function changeDate(id,keepFocus) {
    state.id=id;
    state.choice=null;
    show(keepFocus);
  }
  root.onchange=event=>{
    if (event.target===categories || event.target===round) {
      state.category=categories.value;
      state.round=round.checked;
      changeDate(null);
    } else if (event.target.hasAttribute('data-ann-jump')) {
      changeDate(event.target.value,'[data-ann-jump]');
    }
  };
  root.onclick=event=>{
    const button=event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.hasAttribute('data-ann-year')) {
      const year=Number(button.dataset.annYear);
      if (year===state.year) return;
      state.year=year;
      for (const other of root.querySelectorAll('[data-ann-year]'))
        other.setAttribute('aria-pressed',String(other===button));
      changeDate(state.id);
    } else if (button.hasAttribute('data-ann-step')) {
      const next=visible[visible.indexOf(selected())+Number(button.dataset.annStep)];
      if (!next) return;
      changeDate(next.id,'.ann-card h2');
      body.querySelector('.ann-jump').scrollIntoView({block:'nearest'});
    } else if (button.hasAttribute('data-ann-choice') && state.choice===null) {
      state.choice=Number(button.dataset.annChoice);
      body.querySelector('.ann-card').innerHTML=card();
      const result=body.querySelector('.ann-result');
      result.focus({preventScroll:true});
      result.scrollIntoView({block:'nearest'});
    }
  };
  show();
}


function showArchive() {
  app.innerHTML = `<div class="edition-archive">
    <div class="section-title"><h1>Архив квизов</h1><p class="meta">Выберите дату выпуска</p></div>
    ${specialList()}
    ${anniversaryList()}
    <div id="calendar">${calendar(dayNumber())}</div>
    <a class="secondary archive-home" href="#${archiveReturnPage}">Назад</a>
  </div>`;
  const list=app.querySelector('.special-list');
  if (list) list.ontoggle=()=>{specialOpen=list.open;};
  bindAnniversaries();
}

function showSetup(message='') {
  const cards = settings.epoch ? `<fieldset><legend>Эпоха</legend><div class="epoch-options">${Object.entries(epochNames).map(([key,label])=>
    `<button type="button" class="epoch-option" data-epoch="${key}" aria-pressed="${settings.epoch===key}">
    ${epochArt(key)}<strong>${label.replace('Постклассический','Постклас&shy;сический')}</strong>
    ${epochDates[key] ? '<small>'+epochDates[key]+'</small>' : ''}</button>`).join('')}</div></fieldset>` : '';
  app.innerHTML = `${modeTabs('setup')}
  <div class="layout setup-layout">
  <section class="panel setup-filters" aria-label="Настройки раунда">
  ${egyptOnly(settings) ? `<div class="preset-region"><strong>Только Египет</strong><button class="secondary" data-action="clear-egypt">Снять фильтр</button>
    ${window.historyCollections?.matching?.({...settings,topic:'build'},progress) ? '<p class="meta">Для коллекции «Древний Египет» оставьте этот фильтр и тему «Строительство и технологии».</p>' : ''}</div>` : ''}
  ${cards}<div class="form-grid">${settings.epoch ? '' : filterButton('century')}${hasRegionFilter(settings) ? filterButton('region') : ''}</div>
  <fieldset><legend>Тематика</legend><p class="meta topic-instructions">Отметьте одну или несколько тем.</p><div class="topics">${Object.entries(setupTopics(settings)).map(([k,t]) => `<button class="topic" data-topic="${k}" aria-pressed="${topicSelected(k)}"><img alt="" src="${topicImages[k] || k}.jpg"><span>${t}</span><span class="topic-check" aria-hidden="true">✓</span></button>`).join('')}</div></fieldset>
  </section>
  <section class="panel setup-launch" aria-label="Ваша подборка">
    <div role="status"><strong id="setup-selection"></strong><p id="availability" class="meta"></p></div>
    <div class="setup-actions"><button class="secondary" data-action="reset-setup" type="button">Сбросить</button>
      <button class="primary" data-action="start" type="button">Начать раунд</button></div>
  </section>
  </div>`;
  updateSetup(message);
}

function updateSetup(message='') {
  const plan=planRound(settings,()=>0.5);
  for (const name of Object.keys(filterLabels)) {
    const label = app.querySelector('#value-'+name);
    if (label) label.textContent = selectedLabels(settings[name],filterOptions(name));
  }
  app.querySelector('[data-action="start"]').disabled = !plan.picked;
  const many = selection => Array.isArray(selection) && selection.length>1;
  const region = many(settings.region) ? settings.region.length+(settings.region.length<5?' региона':' регионов') : regionLabel(settings);
  const topic = many(settings.topic) ? settings.topic.length+(settings.topic.length<5?' темы':' тем') : selectedLabels(settings.topic,setupTopics(settings));
  app.querySelector('#setup-selection').textContent = [period(settings),region,topic].filter(Boolean).join(' · ');
  const collection=window.historyCollections?.matching?.(settings,progress);
  const limited = settings.region!=='all' || settings.topic!=='all' || (settings.epoch ? settings.epoch!=='all' : settings.century!=='all');
  app.querySelector('[data-action="reset-setup"]').disabled = !limited;
  app.querySelector('#availability').textContent = !plan.picked ?
    collection ? 'Для этой серии пока не хватает свежих вопросов. Попробуйте позже. Уже открытые карточки сохранятся.' : limited ? 'Не хватает свежих вопросов. Сбросьте фильтры или выберите другую эпоху.' : bankExhausted :
    collection ? 'Коллекция «'+collection+'»' : message || '5 простых · 3 средних · 2 сложных';
  app.querySelectorAll('[data-topic]').forEach(button => {
    button.setAttribute('aria-pressed',String(topicSelected(button.dataset.topic)));
  });
}

// Eras without a regional selector still participate with their own topics.
const experimentOptions = Object.keys(epochNames).filter(epoch=>epoch!=='all').flatMap(epoch=>
  (epochRegions[epoch] ? Object.keys(epochRegions[epoch]).filter(region=>region!=='all') : ['all']).flatMap(region=>
    Object.keys(epochTopics[epoch] || topics).filter(topic=>topic!=='all')
      .map(topic=>({epoch,region,topic}))));

function chooseExperiment() {
  const choices = shuffle(experimentOptions).filter(option=>option!==experiment);
  if (experiment) choices.push(experiment);
  experiment = choices.find(option=>planRound(option,()=>0.5).picked);
}

function showExperiment(withDraw = false) {
  app.innerHTML = `${modeTabs('experiment')}
    <section class="panel experiment-panel"><h2>Случайная тема</h2>
      <p class="meta">Случайный выбор эпохи и темы.</p>
      <button class="primary" data-action="experiment">Выбрать наугад</button>
      ${experiment ? `<p class="experiment-selection" aria-live="polite">${description(experiment)}</p>
        <button class="secondary" data-action="play-experiment">Начать раунд</button>` :
        withDraw ? `<p class="meta" role="status">${bankExhausted}</p>` : ''}
    </section>`;
}

function start(daily = null, config = settings, retry = null) {
  const random=daily ? dailyRandom(daily.day) : Math.random;
  const {candidates,picked,priority}=retry ? {candidates:retry,picked:retry,priority:()=>0} : daily ?
    {candidates:daily.questions,picked:daily.fixed,priority:()=>0} : planRound(config,random);
  if (!picked) return;
  session={settings:{...config},daily,special:specials.includes(daily),candidates,priority,startedDay:dayNumber(),
    origin:location.hash.slice(1) || 'home',initialQuestions:picked.map(questionIdentity),
    questions:picked.map(q=>({...q,choices:shuffle(q.options,random)})),seen:new Set(picked.map(q=>q.event.id)),
    index:0,selected:null,hidden:[],questionHint:null,usedHints:new Set(),score:0,review:[],dateShown:picked.some(q=>q.dateQuestion)};
  go('round');
}

function reviewEntry(s,q,selected) {
  return {prompt:q.prompt,subject:q.subject,correct:q.options[0],selected,identity:q.identity,
    choices:q.choices,editionId:(s.daily || q.studyEdition)?.id,
    mode:s.settings.practice?'Работа над ошибками':s.settings.experiment?'Случайная тема':'Свободный режим'};
}

// One transient checkpoint outside the transferable profile. Android may
// recreate the WebView from index.html, while browser tabs play independently.
const draftKey='chronograph-round-draft-v1';
const draftStore=()=>isAndroidApp ? localStorage : sessionStorage;
function discardRound() {
  try {draftStore().removeItem(draftKey);} catch {}
}
function checkpoint(s) {
  if (s.special) return;
  if (s.settings.practice || result?.unsaved && s.finished) {discardRound();return;}
  try {
    draftStore().setItem(draftKey,JSON.stringify({
      localPack:usingLocalPack, count:progress.length,day:s.daily?.day,edition:s.daily?.id,startedDay:s.startedDay,
      origin:s.origin,config:s.settings,filters:settings,index:s.index,initial:s.initialQuestions,
      questions:s.questions.map(q=>[q.identity,q.prompt,q.options,q.choices]),
      answers:s.review.map(a=>a.selected),hidden:s.hidden,hint:s.questionHint,used:[...s.usedHints]
    }));
  } catch {discardRound();s.draftFailed=true;}
}

function readDraft() {
  if (location.hash && !['#round','#result'].includes(location.hash)) return;
  try {return JSON.parse(draftStore().getItem(draftKey));} catch {}
}
function restoreRound(d) {
  try {
    if (!d || d.count!==progress.length || !Number.isInteger(d.startedDay) || d.startedDay>dayNumber() ||
        !Number.isInteger(d.index) || d.index<0 || d.index>=10 || ![d.index,d.index+1].includes(d.answers.length) ||
        d.questions.length!==10 || d.initial.length!==10 || !d.used.every(a=>hintActions.includes(a)) ||
        (d.hint!==null && !d.used.includes(d.hint))) return;
    if (d.answers.length===10 && (d.startedDay!==dayNumber() || !location.hash)) return discardRound();
    const daily=d.day===undefined ? null : challenge(d.day);
    if (d.day!==undefined && (!daily || daily.id!==d.edition || d.day>d.startedDay)) return;
    const configOf=c=>{
      const {epoch,region,topic}=c;
      const valid=(v,labels)=>[].concat(v).every(k=>typeof k==='string' && Object.hasOwn(labels,k));
      if (typeof epoch!=='string' || !Object.hasOwn(epochNames,epoch) ||
          (!valid(region,setupRegions(c)) && !egyptOnly(c)) || !valid(topic,setupTopics(c))) throw Error('filters');
      return {epoch,region,topic};
    };
    const filters=configOf(d.filters);
    const config=d.config.experiment===true ? {...configOf(d.config),experiment:true} : {...settings,...filters};
    const candidates=daily ? daily.questions : epochCandidates(config);
    const lookup=new Map(candidates.map(q=>[q.identity,q]));
    // Rehydrate from the trusted bank only. A changed question must never
    // silently turn an old answer into a different answer.
    const questions=d.questions.map(([id,prompt,options,choices])=>{
      const q=lookup.get(id);
      if (!q || q.prompt!==prompt || JSON.stringify(q.options)!==JSON.stringify(options) ||
          choices.length!==4 || new Set(choices).size!==4 || !choices.every(v=>q.options.includes(v))) throw Error('question');
      return {...q,choices};
    });
    const q=questions[d.index];
    if (!d.hidden.every(v=>q.options.slice(1).includes(v)) ||
        !d.answers.every((v,i)=>questions[i].options.includes(v)) ||
        !d.initial.every(id=>lookup.has(id))) return;
    const s={daily,settings:config,candidates,priority:()=>0,questions,initialQuestions:d.initial,
      startedDay:d.startedDay,origin:['home','archive','experiment','setup'].includes(d.origin)?d.origin:'home',
      seen:new Set([...d.initial,...questions.map(questionIdentity)]),index:d.index,
      selected:d.answers[d.index]??null,hidden:d.hidden,questionHint:d.hint,usedHints:new Set(d.used),
      dateShown:questions.some(q=>q.dateQuestion)||d.initial.some(id=>lookup.get(id).dateQuestion)};
    s.review=d.answers.map((v,i)=>reviewEntry(s,questions[i],v));
    s.score=s.review.filter(a=>a.correct===a.selected).length;
    if (s.review.length===10) {
      // The record is already committed. Never call finish() on reload.
      const saved=daily ? dailyResult(d.day) : progress.at(-1);
      if (!saved || (!daily && (saved.dailyEdition || saved.weeklyDay!==undefined)) ||
          (saved.reviewScore??saved.score)!==s.score) return;
      s.finished=true;
      result={...latestAttempt(saved),review:s.review,level:playerLevel(progress),gain:0,badges:0};
      if (!Number.isInteger(result.firstScore) && saved===progress.at(-1)) {
        result.gain=saved.xp;
        attachRewards(result);
        result.badges=result.newAwards.length;
      }
    }
    Object.assign(settings,filters);
    if (config.experiment) experiment=experimentOptions.find(o=>o.epoch===config.epoch && o.region===config.region && o.topic===config.topic);
    if (s.finished && location.hash==='#result') return;
    history.replaceState(history.state,'','#round');
    session=s;
  } catch {discardRound();}
}

function canUseHint(session,action) {
  return session.selected===null && session.questionHint===null && !session.usedHints.has(action);
}

function round() {
  const s = session;
  checkpoint(s);
  const q = s.questions[s.index];
  questionActions=[];
  if (!s.special && !s.settings.practice) rememberQuestion(q);
  const answered = s.selected !== null;
  const correct = answered && s.selected === q.options[0];
  const hintsLeft=hintActions.length-s.usedHints.size-Number(!!s.settings.practice);
  const replaceAvailable=!s.settings.practice && canUseHint(s,'replace');
  const canReplace=replaceAvailable && replacements(s,q).length>0;
  app.innerHTML = `<div class="quiz round-screen">
  <div class="round-top">
    <a class="brand" href="#home" data-nav="home" aria-label="Хронограф"><span class="seal" aria-hidden="true">◈</span> Хронограф</a>
    <button class="secondary round-exit" data-action="exit">Выйти</button>
  </div>
  <div class="round-progress">
    <p class="meta">${s.settings.practice ? 'Работа над ошибками' : s.priority?.(q) > 0 ? questionScope(q) : s.daily ? s.daily.title : description(s.settings)}</p>
    <div class="actions round-status"><strong>Вопрос ${s.index+1} из ${s.questions.length} · ${difficultyNames[q.difficulty]}</strong><span>Верно: ${s.score}</span></div>
    <div class="round-segments" role="progressbar" aria-label="Прогресс раунда" aria-valuemin="0" aria-valuenow="${s.index+Number(answered)}" aria-valuemax="${s.questions.length}" style="grid-template-columns:repeat(${s.questions.length},minmax(0,1fr))">
      ${s.questions.map((_,i)=>'<span'+(i<s.index+Number(answered)?' class="complete"':'')+'></span>').join('')}
    </div>
  </div>
  <section class="round-body" aria-labelledby="question">
    <h1 class="question" id="question">${q.prompt}</h1>
    ${q.subject ? '<p class="round-subject"><strong>'+q.subject+'</strong></p>' : ''}
    ${s.daily?.visual?.question===q.identity ? illustration(s.daily.visual,answered) : ''}
    <div class="answers">${q.choices.map((choice,i) => {
      const cls = answered && choice === q.options[0] ? 'good' : answered && s.selected === choice ? 'bad' : s.hidden.includes(choice) ? 'eliminated' : '';
      return `<button class="answer ${cls}" data-answer="${i}" ${answered || s.hidden.includes(choice) ? 'disabled' : ''}><b>${'АБВГ'[i]}</b><span>${choice}</span>${cls==='good' ? '<span class="answer-mark" aria-hidden="true">✓</span>' : cls==='bad' ? '<span class="answer-mark" aria-hidden="true">×</span>' : ''}</button>`;
    }).join('')}</div>
    <p class="feedback ${answered ? (correct ? 'feedback-correct' : 'feedback-wrong') : ''}" role="status">${answered ? (correct ? '<strong>Верно!</strong>' : '<strong>Неверно. Правильный ответ — '+'АБВГ'[q.choices.indexOf(q.options[0])]+'.</strong>') : ''}</p>
    ${s.finished && !s.special && !s.settings.practice && !result.unsaved ? '<p class="meta round-saved" role="status">Результат сохранён</p>' : ''}
    ${answered ? answerReference(q,s.daily?.title) : ""}
    <div class="actions round-controls">${answered ? `<button class="primary" data-action="next">${s.index===s.questions.length-1?'Показать результат':'Следующий вопрос'}</button>` : `<div class="hint-tools">
      <p class="meta" role="status">${s.questionHint
        ? 'Подсказка уже взята.'+(s.index<s.questions.length-1 && hintsLeft?' На следующие вопросы осталось '+hintsLeft+'.':'')
        : hintsLeft ? 'Подсказки на раунд · Осталось '+hintsLeft+' из '+(hintActions.length-Number(!!s.settings.practice)) : 'Все подсказки использованы.'}</p>
      <div class="hint-buttons">
        <button class="secondary" data-action="hint" ${canUseHint(s,'hint')?'':'disabled'}>50/50</button>
        <button class="secondary" data-action="clue" ${canUseHint(s,'clue')?'':'disabled'}>Историческая справка</button>
        <button ${s.settings.practice?"hidden":""} class="secondary" data-action="replace" ${!canReplace?'disabled':''}>Заменить вопрос</button>
      </div>
      ${s.questionHint==='clue' ? '<p class="hint-note">'+q.clue+'</p>' : ''}
      </div>`}</div>
    ${answered && !s.special?studyActions(q,s.daily || q.studyEdition,s.settings.practice?'Работа над ошибками':s.settings.experiment?'Случайная тема':'Свободный режим',q.choices,s.index+1):''}
    ${s.storageFailed || s.finished && result.unsaved?'<p role="status">Изменения доступны только до закрытия приложения.</p>':s.draftFailed && !s.finished?'<p role="status">Не удалось сохранить место в раунде.</p>':''}
  </section></div>`;
}

// Commit on the last answer. The next button only opens this result, so the
// player can still read the final explanation or leave without losing credit.
function finish() {
  const s = session;
  if (s.finished) return;
  s.finished=true;
  if (s.special) {
    result={special:s.daily,score:s.score,hints:s.usedHints.size,review:s.review};
    return;
  }
  if (s.settings.practice) {
    result={practice:true,score:s.score,review:s.review,unsaved:s.storageFailed};
    return;
  }
  const previousLevel = playerLevel(progress);
  result = {score:s.score,hints:s.usedHints.size,day:dayNumber(),date:new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'}),...s.settings, review:s.review};
  if (s.daily) {
    const {epoch,region} = s.daily;
    Object.assign(result,{epoch,region});
    result.dailyEdition = true;
    result.archivedDaily = s.daily.day < s.startedDay;
    if (!result.archivedDaily) result.day = s.daily.day;
    result.dailyDay = s.daily.day;
    result.dailyTitle = s.daily.title;
    result.editionId = s.daily.id;
    result.dailyArticle = s.daily.url;
    result.dailyQuestions = s.initialQuestions;
  }
  const {review, ...record} = result;
  // Older qualifying records permanently grant the entire series.
  if (window.historyCollections?.matching(record)) record.singleCard=true;
  const previous = s.daily && dailyResult(s.daily.day);
  if (!previous) Object.assign(result,creditRound(s.daily ? {...record,review} : record));
  else {
    result.gain=0;
    result.badges=0;
    result.firstScore=previous.score;
    previous.dailyQuestions = s.initialQuestions;
    previous.review = review;
    previous.reviewScore = s.score;
    previous.reviewHints = s.usedHints.size;
  }
  // Give the permanent record priority when storage space is tight.
  discardRound();
  try {saveRounds();} catch {result.unsaved = true;}
  result.level = playerLevel(progress);
  result.promoted = titleIndex(result.level) > titleIndex(previousLevel);
  if (!previous) attachRewards(result);
}

function mistakeList(review,edition = null) {
  const mistakes = review.filter(item => item.selected !== item.correct);
  if (!mistakes.length) return '<p>Все ответы верны.</p>';
  return `<ol class="history">${mistakes.map(m => {
    const original=edition || (m.editionId && themedEditions.find(d=>d.id===m.editionId));
    const editionQuestion = original?.questions.find(q=>q.identity===m.identity && q.options[0]===m.correct);
    const question = editionQuestion ?? (!edition ? editionBank.get(m.identity) ??
      bank.find(q=>q.identity===m.identity) : undefined);
    return `<li><strong>${editionQuestion?.prompt ?? m.prompt}</strong>${m.subject ? '<br>'+m.subject : ''}<br>Ваш ответ — ${m.selected}. Верный — ${m.correct}.${question ? answerReference(question,original?.title) : ''}${question && !specials.includes(original) ? studyActions({...question,prompt:editionQuestion?.prompt || m.prompt || question.prompt,subject:m.subject,options:[m.correct]},original,m.mode || 'Разбор',m.choices || question.options,review.indexOf(m)+1) : ''}</li>`;
  }).join('')}</ol>`;
}

function latestAttempt(completed) {
  return Number.isInteger(completed.reviewScore)
    ? {...completed,firstScore:completed.score,score:completed.reviewScore,hints:completed.reviewHints ?? completed.hints}
    : completed;
}

function dailyReview(day) {
  const completed = dailyResult(day);
  if (!completed) {showArchive(); return;}
  dailySummary(latestAttempt(completed));
}

let displayedResultCard;
const canCopyResultCard = () => typeof window.ChronographAndroid?.exportResultImage==='function' ||
  (typeof ClipboardItem!=='undefined' && !!navigator.clipboard?.write);
const resultShareControls = () => `<div class="result-share">
  <button class="secondary" data-export-result="share">Поделиться PNG</button>
  ${canCopyResultCard() ? '<button class="secondary" data-export-result="copy">Скопировать PNG</button>' : ''}
</div><p class="meta" id="share-status" role="status"></p>`;

function dailySummary(r) {
  const daily = challenge(r.dailyDay);
  displayedResultCard = {daily:true,title:daily.title,date:dailyDate(daily.day,{day:'numeric',month:'long',year:'numeric'}),score:r.score,hints:r.hints ?? 0};
  app.innerHTML = `<div class="quiz daily-summary edition-summary">
    <a class="daily-back" href="#archive" data-archive-day="${daily.day}">‹ К архиву</a>
    <section class="panel score-card" data-holiday="${window.chronographUI?.holiday(daily.id)||''}">
      ${dailyCover(daily)}
      <div class="issue-body">
        <p class="issue-kicker">${Number.isInteger(r.firstScore)?'Последняя попытка':'Результат'} · ${shortDailyDate(daily.day)}</p>
        <h1>${daily.title}</h1>
        ${Number.isInteger(r.firstScore)?`<p class="meta">В зачёт идёт первая попытка · ${r.firstScore}/10</p>`:''}
        <div class="daily-result"><strong>${r.score} / 10</strong><span>верных ответов</span>
          <span class="score-track" aria-hidden="true">${Array.from({length:10},(_,i)=>`<i class="${i<r.score?'correct':''}"></i>`).join('')}</span>
        </div>
        ${resultPortrait(r.gain)}
        ${resultStats(r.score,r.hints ?? 0)}
        ${r===result ? rewardNotice(r) : ''}
      </div>
    </section>
    <section class="panel issue-fact" aria-labelledby="fact-title">
      <h2 id="fact-title">Факт на тему дня</h2><p>${daily.fact}</p>
      ${daily.visual?.question===null ? illustration(daily.visual,true) : ''}
      ${referenceMode==='reading-room' ? window.readingLinks.section(daily.url,daily.title) : ''}
    </section>
    ${weeklyQuiz.card()}
    ${r.unsaved ? '<p role="status">Браузер заблокировал сохранение прогресса.</p>':''}
    <div class="issue-links">
      <button class="secondary" data-play-day="${daily.day}">Повторить квиз дня</button>
    </div>${resultShareControls()}
    ${r.score<10 ? `<details class="panel" id="daily-errors"><summary>${Number.isInteger(r.firstScore)?'Ошибки последней попытки':'Разбор ошибок'}</summary>${mistakeList(r.review,daily)}</details>` : ''}
  </div>`;
  weeklyQuiz.tick(new Date());
}

function summary() {
  const r = result;
  if (r.special) return specialSummary(r);
  if (r.practice) {
    displayedResultCard=null;
    app.innerHTML=`<div class="quiz"><h1>Работа над ошибками</h1><section class="panel"><h2>Верно ${r.score} из ${r.review.length}</h2>
      ${r.unsaved?'<p>Не удалось сохранить изменения.</p>':''}
      ${studyItems(study.mistakes).length?'<button class="primary" data-action="practice">Продолжить</button>':'<p>Все ошибки исправлены.</p>'}
      <a class="secondary" href="#home">К квизам</a></section>
      ${r.score<r.review.length?'<section class="panel">'+mistakeList(r.review)+'</section>':''}</div>`;
    return;
  }
  if (r.dailyEdition) {dailySummary(r); return;}
  displayedResultCard = {title:description(r),date:r.date,score:r.score,hints:r.hints};
  const [headline,praise]=scoreMessages[r.score];
  app.innerHTML = `<div class="quiz free-summary"><p class="meta">${r.dailyTitle || description(r)}</p><h1>${headline}</h1><p class="sub">${praise}</p>
  <section class="panel"><h2>${r.score} из 10</h2>${portraitPrefs().areas[1]?resultPortrait(r.gain):`<p><strong>Уровень ${r.level} / ${MAX_LEVEL}</strong> ${r.gain ? `· +${r.gain} опыта` : ''}</p>${levelMeter(totalXP(progress))}`}${displayTitle(r.level, r.promoted)}
  <div class="stats"><div><strong>${r.hints}</strong>Подсказок</div><div>${portrait(4)}<strong>${streak(progress).current}</strong>Дней подряд</div><div><strong>${r.badges}</strong>Новых наград</div></div>
  ${rewardNotice(r)}
  ${r.unsaved ? '<p role="status">Браузер заблокировал сохранение прогресса.</p>':''}
  <div class="actions">${r.experiment ? '<button class="primary" data-action="next-experiment">Другая случайная тема</button>' :
    planRound(settings,()=>0.5).picked ? '<button class="primary" data-action="start">Сыграть ещё</button>' : ''}<a class="secondary" href="#setup">Настроить раунд</a></div>${resultShareControls()}</section>
  ${r.score < 10 ? `<section class="panel"><h2>Разбор ошибок</h2>${mistakeList(r.review)}</section>` : ''}</div>`;
}

let profileTarget;
function revealProfileSection(id,index) {
  if (renderedPage!=='progress') {
    profileTarget={id,index};
    go('progress');
    return;
  }
  const collections=id==='collections';
  const section=app.querySelector(collections ? '.collections' : '#profile-awards');
  if (!section) return;
  if (collections) section.open=true;
  const item=section.querySelectorAll(collections ? '.collection-row' : '.award')[index];
  if (item) item.closest('details').open=true;
  const target=collections ? (item || section).querySelector('summary') : item || section.querySelector('h2');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:item && !collections ? 'center' : 'start'});
}

function historyRow(r) {
  const mode=Number.isInteger(r.weeklyDay) ? 'Квиз недели' : (r.dailyEdition || Number.isInteger(r.dailyDay)) ? 'Квиз дня' :
    r.experiment ? 'Случайная тема' : 'Свободный режим';
  const canReview=r.dailyEdition && Number.isInteger(r.dailyDay) && r.dailyDay<=dayNumber() && dailyResult(r.dailyDay)===r;
  const text=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;');
  const row=`<span class="meta">${mode}${r.date?' · '+text(r.date):''}</span>
    <strong>${text(r.dailyTitle || description(r))}</strong>
    <span class="profile-scores">${attemptScore(r)}</span>`;
  return canReview ? `<li><a href="#daily-review-${r.dailyDay}">${row}<span class="profile-open">Открыть результат →</span></a></li>` :
    `<li>${row}</li>`;
}

function loadHistoryPage() {
  const list=app.querySelector('#round-history');
  const start=list.children.length;
  const end=Math.min(start+10,progress.length);
  list.insertAdjacentHTML('beforeend',progress.slice(progress.length-end,progress.length-start).reverse().map(historyRow).join(''));
  app.querySelector('[data-history-more]').hidden=end===progress.length;
  const first=list.children[start];
  first.tabIndex=-1;
  first.focus({preventScroll:true});
  first.scrollIntoView({block:'nearest'});
}

// Versions 1.2.1–3 and 1.2.4 wrote identical records but used different
// level formulas. Only the player can confirm which applied before the update.
function earlyLevelRecovery() {
  const old=progress.filter(r=>r.xp===undefined);
  if(damagedHistory!==null || !old.length || old.length>=LEGACY_MAX_LEVEL ||
     !old.every(r=>typeof r.century==='string' && typeof r.slice==='string' &&
       typeof r.topic==='string' && !('epoch' in r || 'review' in r || 'dailyQuestions' in r)))return null;
  let left=LEGACY_MAX_LEVEL;
  const restored=progress.map(r=>{
    if(r.xp!==undefined)return r;
    const levels=Math.min(left,1+r.score);
    left-=levels;
    return {...r,xp:levels*XP_PER_LEVEL};
  });
  return totalXP(restored)>totalXP(progress)?restored:null;
}
// Device-local appearance only. Never write game progress or the transfer file.
const portraitAreas=['Главное меню','Результаты квиза','Повышение уровня','Получение достижения','Серия дней','Статистика'];
const portraitFrames=['Без рамки','Бронза','Серебро','Золото','Империя'];
const portraitGoals=[0,1,5,15,30];
const portraitKey='chronograph-portrait-options-v1';
const playerKey='chronograph-player-card-v1';
const validPlayerName=name=>typeof name==='string' && name.length>=2 && name.length<=20 &&
  /^(?=.*[a-zа-яё])[a-zа-яё0-9]+(?:[ -][a-zа-яё0-9]+)*$/i.test(name);
function readPlayer(){
  try{
    const v=JSON.parse(localStorage.getItem(playerKey));
    if(v && validPlayerName(v.name) && Number.isInteger(v.avatar) && v.avatar>=-1 && v.avatar<15)return v;
  }catch{}
  return {avatar:-1,name:''};
}
function portraitPrefs(){
  let v;
  try{v=JSON.parse(localStorage.getItem(portraitKey));}catch{}
  const frame=Number.isInteger(v?.frame)&&v.frame>0&&portraitGoals[v.frame]<=earned()?v.frame:0;
  return {frame,areas:portraitAreas.map((_,i)=>typeof v?.areas?.[i]==='boolean'?v.areas[i]:i<4)};
}
function paintPortrait(face,i,frame){
  face.classList.toggle('silhouette',i<0);
  face.style.backgroundPosition=i<0?'':(i%5*25)+'% '+(Math.floor(i/5)*50)+'%';
  face.dataset.rim=frame;
}
function portrait(area,frame=portraitPrefs().frame){
  if(area!=null&&!portraitPrefs().areas[area])return '';
  const face=document.createElement('span');
  face.className='player-face';
  face.setAttribute('aria-hidden','true');
  paintPortrait(face,readPlayer().avatar,frame);
  return face.outerHTML;
}
function refreshMenuPortrait(){
  const link=document.querySelector('.profile-link');
  link.querySelector('.player-face')?.remove();
  if(portraitPrefs().areas[0]&&readPlayer().avatar>=0)link.insertAdjacentHTML('beforeend',portrait(0));
  link.querySelector('svg').style.display=link.querySelector('.player-face')?'none':'';
}
function resultPortrait(gain,weekly=false){
  const face=portrait(1);
  const xp=gain?'+'+gain+' опыта'+(weekly?' за первую попытку':''):'';
  if(!face)return xp?'<p class="meta">'+xp+'</p>':'';
  return `<div class="portrait-line">${face}<div><strong>${readPlayer().name||'Игрок'}</strong>
    <div class="meta">Уровень ${playerLevel(progress)} ${xp?' · '+xp:''}</div>${levelMeter(totalXP(progress))}</div></div>`;
}
function portraitSettings(card){
  const prefs=portraitPrefs(),count=earned();
  let selected=prefs.frame;
  const panel=document.createElement('section');
  panel.className='panel portrait-settings';
  panel.innerHTML=`<h1 tabindex="-1">Отображение портрета</h1>
   <div class="portrait-line">${portrait(null,0)}<div><strong>${readPlayer().name||'Игрок'}</strong><div class="meta">Уровень ${playerLevel(progress)}</div></div>
   <span class="menu-sample">${portrait(null,0)}<small>В меню</small></span></div>
   <h2>Рамка портрета</h2>
   <div class="rim-list">${portraitFrames.map((name,i)=>`<button type="button" aria-disabled="${count<portraitGoals[i]}" aria-label="${name}${count<portraitGoals[i]?', нужно достижений '+portraitGoals[i]:''}">${portrait(null,i)}${name}</button>`).join('')}</div>
   <p role="status" class="meta"></p>
   <h2>Где показывать портрет</h2>
   ${portraitAreas.map((name,i)=>`<label>${name}<input type="checkbox" role="switch" ${prefs.areas[i]?'checked':''}></label>`).join('')}
   <p class="meta">При отправке результата портрет не добавляется.</p>
   <div class="player-row"><button class="secondary">Отмена</button><button class="primary">Сохранить</button></div>`;
  const journal=card.closest('.journal-progress');
  journal.hidden=true;
  journal.before(panel);
  const switches=Array.from(panel.querySelectorAll('input'));
  const buttons=Array.from(panel.querySelectorAll('.rim-list button'));
  const note=panel.querySelector('[role=status]');
  function preview(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    panel.querySelectorAll('.portrait-line .player-face').forEach(el=>el.dataset.rim=selected);
    panel.querySelector('.menu-sample').hidden=!switches[0].checked;
    note.textContent='Достижения · '+count+' / '+badges.length;
  }
  buttons.forEach((button,i)=>button.onclick=()=>{
    if(count<portraitGoals[i]){
      note.textContent=portraitFrames[i]+' · нужно достижений '+portraitGoals[i]+', получено '+count;
      return;
    }
    selected=i;preview();
  });
  switches[0].onchange=preview;
  function close(){
    panel.remove();journal.hidden=false;
    card.querySelector('.portrait-open').focus();
  }
  panel.querySelector('.secondary').onclick=close;
  panel.onkeydown=e=>{if(e.key==='Escape')close();};
  panel.querySelector('.primary').onclick=()=>{
    try{localStorage.setItem(portraitKey,JSON.stringify({frame:selected,areas:switches.map(el=>el.checked)}));}
    catch{note.textContent='Не удалось сохранить настройки.';return;}
    close();refreshMenuPortrait();showProgress();
    app.querySelector('.portrait-open').focus();
  };
  preview();panel.querySelector('h1').focus();window.scrollTo(0,0);
}
function mountPlayerCard(card) {
  const preference=playerKey;
  const portraits=['Египтянка','Греческий философ','Китайская придворная','Скандинавский мореплаватель','Учёный из Мали',
    'Флорентийка','Самурай','Боярыня','Джентльмен','Исследовательница','Кечуа','Польский шляхтич','Монголка','Минойка','Индийская придворная'];
  const valid=validPlayerName;
  let saved=readPlayer();
  card.innerHTML=`<div class="player-row"><span aria-hidden="true" class="player-face"></span>
    <strong></strong><button class="secondary" type="button" aria-expanded="false" aria-controls="player-edit">Изменить</button></div>
    <button type="button" class="secondary portrait-open">Отображение портрета</button>
    <form id="player-edit" hidden>
      <label for="player-name">Имя в игре <output></output></label>
      <input id="player-name" maxlength="20" autocomplete="off" placeholder="Введите имя" aria-describedby="player-hint">
      <p class="meta" id="player-hint">2–20 знаков. Русские и латинские буквы, цифры, пробел и дефис.</p>
      <b>Выберите портрет</b>
      <div class="player-options" role="group" aria-label="Портреты"></div>
      <button type="button" class="portrait-reset secondary">Без портрета</button><p class="meta" role="alert"></p>
      <div class="player-row"><button type="button" class="secondary">Отмена</button>
      <button class="primary" type="submit">Сохранить</button></div>
    </form>`;
  const find=s=>card.querySelector(s),field=find('input'),form=find('form'),edit=find('button');
  const label=find('strong'),warning=find('[role=alert]'),grid=find('.player-options');
  let chosen=-1;
  function paint(face,i) {
    face.style.backgroundPosition=(i%5*25)+'% '+(Math.floor(i/5)*50)+'%';
  }
  function select(i) {
    chosen=i;
    paintPortrait(find('.player-face'),i,portraitPrefs().frame);
    Array.from(grid.children).forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)));
  }
  portraits.forEach((title,i)=>{
    const option=document.createElement('button');
    option.type='button';
    option.setAttribute('aria-label',title);
    option.innerHTML='<span class="player-face"></span>';
    paint(option.firstChild,i);
    option.onclick=()=>select(i);
    grid.appendChild(option);
  });
  function preview() {
    const name=field.value.trim(),ok=valid(name);
    label.textContent=ok?name:(saved.name||'Игрок');
    find('output').textContent=field.value.length+' / 20';
    find('[type=submit]').disabled=!ok;
    warning.textContent=ok || !field.value?'':'Нужна хотя бы одна буква. От 2 до 20 знаков, без эмодзи и двойных разделителей.';
  }
  function show(open) {
    find('.portrait-open').hidden=open;
    edit.hidden=open;
    edit.setAttribute('aria-expanded',String(open));
    form.hidden=!open;
    field.value=saved?saved.name:'';
    select(saved.avatar);
    preview();
  }
  field.oninput=preview;
  edit.onclick=()=>{show(true);field.focus();};
  function close(){show(false);edit.focus();}
  find('.portrait-reset').onclick=()=>select(-1);
  find('.portrait-open').onclick=()=>portraitSettings(card);
  find('form .player-row .secondary').onclick=close;
  form.onkeydown=e=>{if(e.key==='Escape')close();};
  form.onsubmit=e=>{
    e.preventDefault();
    const next={name:field.value.trim(),avatar:chosen};
    if(!valid(next.name))return;
    try{localStorage.setItem(preference,JSON.stringify(next));}
    catch{warning.textContent='Не удалось сохранить профиль. Проверьте свободное место.';return;}
    saved=next;
    close();refreshMenuPortrait();showProgress();
  };
  show(false);
}

function showProgress() {
  const restored=earlyLevelRecovery();
  const stats = streak(progress);
  const best = Math.max(0,...progress.map(r=>r.score));
  const average = progress.length ? (progress.reduce((sum,r)=>sum+r.score,0)/progress.length)
    .toLocaleString('ru-RU',{maximumFractionDigits:1}) : '—';
  const awards = badgeStats(progress);
  const awardCount=earned(awards);
  app.innerHTML = `<div class="progress journal-progress"><div class="section-title"><h1>Профиль</h1>
    <button class="secondary" data-profile-awards aria-controls="profile-awards">Достижения · ${awardCount}/${badges.length} ↓</button></div>
  <section class="panel"><div class="player-card"></div><h2>Уровень ${playerLevel(progress)} / ${MAX_LEVEL}</h2>${levelMeter(totalXP(progress))}${displayTitle(playerLevel(progress))}
  <div class="stats">
    <div>${portrait(5)}Завершено раундов<strong>${progress.length}</strong></div>
    <div>Средний балл<strong>${average}<small> из 10</small></strong></div>
    <div>Лучший результат<strong>${best}<small> из 10</small></strong></div>
    <div>${portrait(4)}Текущая серия<strong>${numDays(stats.current)}</strong><span>Рекорд · ${numDays(stats.best)}</span></div>
  </div>
  </section>
  <section class="panel profile-history"><h2>Последние раунды</h2>
    ${progress.length ? `<ul class="history" id="round-history">${historyRow(progress[progress.length-1])}</ul>
      ${progress.length>1 ? `<button data-history-more hidden>Показать ещё</button>
      <button data-history-toggle aria-controls="round-history" aria-expanded="false">Все раунды · ${progress.length}</button>` : ''}` :
      '<p class="meta">Здесь появятся результаты после первого раунда.</p>'}
  </section>${studyLinks()}
  ${window.historyCollections?.shelf(progress,description)||''}
  <details class="panel" id="profile-transfer"><summary>Перенос профиля</summary>
    ${isAndroidApp ? '<p class="meta">Автоматическое резервное копирование отключено. Перед удалением приложения или сменой телефона сохраните профиль в файл.</p>' : ''}
    <p class="meta">В файл войдут результаты, избранное, ошибки и настройки. Храните копию в надёжном месте.</p>
    <div class="actions"><button type="button" class="secondary" data-export>Сохранить в файл</button>
    <button type="button" class="secondary" data-import>Загрузить из файла</button></div>
    <input type="file" accept=".json,application/json" hidden>
    <p class="meta" role="status" id="transfer-status"></p>
    ${restored?`<details><summary>Восстановить уровень из 1.2.1–1.2.3</summary>
      <p>Только для прямого перехода с первых трёх версий. В них каждый верный ответ давал целый уровень. После пересчёта у вас будет уровень ${playerLevel(restored)}. Сначала сохраните копию профиля.</p>
      <label><input type="checkbox" data-early-confirm> До обновления у меня была версия 1.2.1, 1.2.2 или 1.2.3</label>
      <button type="button" class="secondary" data-early-restore>Восстановить уровень</button>
      <p role="status" data-early-status></p>
    </details>`:''}
  </details>
  <section class="panel" id="profile-awards"><h2 tabindex="-1">Достижения</h2><p class="meta">Получено ${awardCount} из ${badges.length}</p>
  ${badgeGroups.map(([group,items])=>`<details class="award-group">
    <summary>${group} <span>${items.filter(item=>item[3](awards)).length} из ${items.length}</span></summary>
    <div class="awards">${items.map(([icon,name,rule,check])=>{
    const unlocked = check(awards);
    return `<article tabindex="-1" class="award ${unlocked ? '' : 'locked'}"><span class="symbol" aria-hidden="true">${icon}</span><strong>${name}</strong><p class="meta">${rule}</p><small>${unlocked ? 'Получена' : 'Не получена'}</small></article>`;
  }).join('')}</div></details>`).join('')}</section>
  </div>`;
  mountPlayerCard(app.querySelector('.player-card'));
  profileTransfer.mount();
}

let lastPruneDay=null;
let pendingFeed=null, feedStatus='Вопросы доступны без интернета.';
let usingLocalPack=false;
function prepareFeed({rows,archive,editions,weekly},restoring=false,pins=[]) {
  if (weekly && weekly.length<window.weeklyIssues.length) throw Error('Incomplete weekly schedule');
  const bank=makeBank(rows);
  const index=new Map(bank.map(q=>[q.identity,q]));
  const days=makeEditions(archive.concat(editions),index);
  if (archive.length!==thematicArchive.length || days.length<themedEditions.length ||
      epochBank.some(q=>!index.has(q.identity))) throw Error('Incomplete content');

  // A verified local calendar can differ from the APK even on past dates:
  // yesterday's download may have replaced what is now today's edition.
  const today=dayNumber();
  for (const [i,next] of days.entries()) {
    if (next.date && next.date!==new Date(next.day*dayMs).toISOString().slice(0,10))
      throw Error('Misplaced edition');
    const old=themedEditions[i];
    if (!old || (restoring && session?.daily?.day!==old.day) ||
        (i>=archive.length && old.day>today && session?.daily?.day!==old.day)) continue;
    const ids=new Set(next.questions.map(questionIdentity));
    if (next.id===old.id && next.title===old.title && old.questions.every(q=>ids.has(q.identity))) continue;
    if (i<archive.length) throw Error('Incompatible published edition');
    // A missed change to a past date must not block later weeks. Preserve
    // played slots locally without altering the server bytes used for patches.
    if (old.day===today || session?.daily?.day===old.day || dailyResult(old.day)) {
      if (!old.rawEdition) throw Error('Missing local edition');
      pins.push([i-archive.length,old.rawEdition]);
      days[i]=old;
    }
  }
  // Also protect completed editions after clock changes and on cold start.
  for (const r of progress) {
    if (!r.dailyEdition || !Number.isInteger(r.dailyDay) || !r.editionId || !r.dailyTitle ||
        !Number.isInteger(r.score) || r.score<0 || r.score>10 ||
        !Array.isArray(r.review) || r.review.length!==roundOrder.length ||
        new Set(r.review.map(a=>a?.identity)).size!==roundOrder.length ||
        r.review.some(a=>!a?.identity || typeof a.selected!=='string' || typeof a.correct!=='string')) continue;
    const next=days[r.dailyDay-firstDailyDay];
    if (!next || next.id!==r.editionId || next.title!==r.dailyTitle ||
        r.review.some(a=>!next.questions.some(q=>q.identity===a.identity)))
      throw Error('Incompatible saved result');
  }
  return ()=>{
    pendingFeed=()=>{
      if (weekly) weeklyQuiz.install(weekly);
      epochBank=bank;
      editionBank=index;
      themedEditions=days;
      usingLocalPack=true;
      lastDailyDay=firstDailyDay+days.length-1;
      if (window.quizArt) warmCalendar();
      pendingFeed=null;
    };
    if (!session && (['home','archive','progress','mistakes','favorites'].includes(renderedPage) ||
        /^daily-review-\d+$/.test(renderedPage))) render();
    else if (!session && renderedPage==='settings') {
      pendingFeed();
      updateCalendarRange();
    }
  };
}
const feedRepository=repositoryUrl.includes('__')?'Lexxx20/Chronograph':repositoryUrl.slice('https://github.com/'.length);
const checkFeed=window.createQuizFeed('https://raw.githubusercontent.com/'+feedRepository+'/quiz-content/v1/',prepareFeed,message=>{
  feedStatus=message;
},'calendar.json',Object.values(remoteCovers));
function updateCalendarRange() {
  const range=app.querySelector('#calendar-range');
  if (!range) return;
  const end=dailyDate(lastDailyDay,{day:'2-digit',month:'2-digit',year:'numeric'});
  range.textContent=usingLocalPack ? `Выпуски загружены по ${end}` : `Встроенные выпуски по ${end}`;
}
function showSettings() {
  app.innerHTML = `<div class="quiz settings"><h1>Настройки</h1>
  <section class="panel"><h2>Оформление</h2><button class="secondary" data-action="theme" type="button"></button></section>
  <section class="panel">${referenceSettings()}</section>
  <section class="panel"><h2>Календарь квизов</h2><p class="sub" id="calendar-range" role="status">Проверяем сохранённые выпуски…</p></section>
  ${isAndroidApp ? `<section class="panel"><h2>Версия ${appVersion}</h2><p class="sub">Обновление загружается с GitHub прямо в приложении. Установку нужно подтвердить в Android.</p><button class="primary" data-action="update" type="button">Проверить обновления</button></section>` : `<section class="panel"><h2>Установка на телефон</h2><p class="sub">На iPhone откройте приложение в Safari, нажмите «Поделиться» и выберите «На экран Домой». На Android в меню Chrome выберите «Установить приложение» или «Добавить на главный экран».</p><button class="secondary" data-action="install">Установить приложение</button><p class="meta" id="install-status" aria-live="polite"></p> <a class="secondary" href="${updateUrl}">Скачать APK</a></section>`}
  <section class="panel"><a class="source" href="#help">Справка</a></section></div>`;
  checkFeed.restore.then(updateCalendarRange);
  applyTheme();
}

function go(page) {
  if (location.hash === '#'+page) render();
  else location.hash = '#'+page;
}
function render() {
  if (artViewer.open) artViewer.close();
  questionActions=[];
  let page = location.hash.slice(1) || 'home';
  // An expired or invalid checkpoint falls back to the current calendar.
  if ((page==='result' && !result) || (page==='round' && !session)) {
    page='home';
    history.replaceState(history.state,'','#home');
  }
  if (!session && page!=='result') pendingFeed?.();
  if (page === 'archive' && renderedPage && !['archive','round','result'].includes(renderedPage) && !renderedPage.startsWith('weekly-') && !renderedPage.startsWith('daily-review-')) {
    archiveReturnPage = renderedPage;
  }
  if (!session && page!=='round' && !page.startsWith('weekly')) window.chronographUI?.begin(dayNumber());
  renderedPage = page;
  document.documentElement.dataset.screen = page==='round' && session ? 'round' : '';
  document.documentElement.dataset.page = page || 'home';
  refreshMenuPortrait();
  document.querySelector('#streak').textContent = numDays(streak(progress).current);
  const section = ['progress','mistakes','favorites'].includes(page) ? 'progress'
    : ['settings','help'].includes(page) ? 'settings' : page==='archive' ? 'archive' : 'home';
  document.querySelectorAll('.journal-bar [data-nav]').forEach(link => {
    const active = link.dataset.nav === section;
    link.classList.toggle('active',active);
    if(active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  if (page === 'round' && session) round();
  else if (page === 'result' && result) summary();
  else if (/^daily-review-\d+$/.test(page)) dailyReview(Number(page.slice('daily-review-'.length)));
  else if (page === 'archive') showArchive();
  else if (page === 'favorites' || page === 'mistakes') showStudy(page==='favorites');
  else if (page === 'progress') showProgress();
  else if (page === 'weekly') {weeklyTab=true; weeklyQuiz.show();}
  else if (/^weekly-\d+$/.test(page)) {
    const date=Number(page.slice(7));
    if (weeklyQuiz.available(date)) {calendarDay=date;calendarMonth=monthOf(date);}
    weeklyQuiz.show(date);
  }
  else if (page === 'setup') showSetup();
  else if (page === 'experiment') showExperiment();
  else if (page === 'settings') showSettings();
  else if (page === 'help') showHelp();
  else home();
  window.chronographUI?.finish(app);
  window.scrollTo(0,0);
  if (page==='progress' && profileTarget) {
    revealProfileSection(profileTarget.id,profileTarget.index);
    profileTarget=null;
  }
  if (focusCalendar && page==='archive') {
    focusCalendar=false;
    app.querySelector('[data-calendar-day][aria-pressed=true]')?.focus({preventScroll:true});
    app.querySelector('#calendar')?.scrollIntoView({block:'nearest'});
  }
  showPendingUpdate();
}

const exitDialog = document.querySelector('#exit-dialog');
let exitDestination = 'home';
let exitToToday = false;
function confirmExit(destination, toToday = false) {
  if (session?.finished && !result.unsaved) {
    if (!session.special) discardRound();
    session=null;
    if (toToday) featuredDay=undefined;
    go(destination);
    return;
  }
  document.querySelector('#exit-description').textContent=session?.finished
    ? 'Не удалось сохранить итог на устройстве. После закрытия приложения он пропадёт.'
    : session?.special ? 'В этом выпуске ответы не сохраняются. Можно начать заново в архиве.'
    : session?.settings.practice ? 'Вопросы, на которые вы уже ответили верно, останутся исправленными.'
    : 'Раунд не зачтётся. Ошибки и избранное сохранятся.';
  exitToToday = toToday;
  exitDestination = destination;
  if (!exitDialog.open) exitDialog.showModal();
}
document.querySelector('#exit-cancel').addEventListener('click',()=>exitDialog.close());
document.querySelector('#exit-confirm').addEventListener('click',()=>{
  exitDialog.close();
  if (!session?.special) discardRound();
  session = null;
  if (exitToToday) featuredDay=undefined;
  go(exitDestination);
});
document.addEventListener('click',event=>{
  const menu = document.querySelector('#main-menu');
  if (menu?.open && (!menu.contains(event.target) || event.target.closest('a'))) menu.open=false;
  const link = event.target.closest('a[href^="#"]');
  if (link?.dataset.archiveDay) {
    calendarDay=Number(link.dataset.archiveDay);
    calendarMonth=monthOf(calendarDay);
    focusCalendar=true;
  }
  if (link?.dataset.nav==='home') {
    if (menu?.contains(link)) weeklyTab=false;
    if (location.hash==='#round' && session) {
      event.preventDefault();
      confirmExit('home', true);
      return;
    }
    featuredDay=featuredWeek=undefined;
    if (!location.hash || location.hash==='#home') render();
  }
  if (location.hash !== '#round' || !session || !link || link.hash === '#round') return;
  event.preventDefault();
  confirmExit(link.hash.slice(1));
});
document.addEventListener('keydown',event=>{
  const menu = document.querySelector('#main-menu');
  if (event.key==='Escape' && menu?.open) {
    menu.open=false;
    menu.querySelector('summary').focus();
  }
});


const filterDialog = document.querySelector('#filter-dialog');
const filterTitle = document.querySelector('#filter-title');
const filterChoices = document.querySelector('#filter-choices');
let filterName, filterDraft;
// Android's Back uses WebView.goBack(). Give the picker its own history
// entry so Back can discard the draft without leaving the setup screen.
window.addEventListener('popstate',()=>{
  if (filterDialog.open && !history.state?.setupPicker) filterDialog.close();
});
filterDialog.addEventListener('close',()=>{
  if (!filterDialog.open && history.state?.setupPicker) history.back();
});
document.querySelector('#filter-close').addEventListener('click',()=>filterDialog.close());
document.querySelector('#filter-apply').addEventListener('click',()=>{
  settings[filterName]=filterDraft;
  filterDialog.close();
  updateSetup();
});
filterChoices.addEventListener('click',event=>{
  const option = event.target.closest('button[data-value]');
  if (!option) return;
  const value = option.dataset.value;
  if (settings.epoch && filterName==='region' && value!=='all') {
    const selected = filterDraft==='all' ? [] : [].concat(filterDraft);
    const next = selected.includes(value) ? selected.filter(key=>key!==value) : [...selected,value];
    filterDraft = next.length ? next : 'all';
  } else filterDraft = value;
  renderFilterOptions();
  filterChoices.querySelector('[data-value="'+value+'"]')?.focus({preventScroll:true});
});
function renderFilterOptions() {
  const offset=filterChoices.scrollTop;
  filterChoices.innerHTML=Object.entries(filterOptions(filterName)).map(([value,label])=>{
    const checked=[].concat(filterDraft).includes(value);
    return `<button type="button" class="filter-option" data-value="${value}" aria-pressed="${checked}"><span>${label}</span><span aria-hidden="true">${checked?'✓':''}</span></button>`;
  }).join('');
  filterChoices.scrollTop=offset;
}
function openFilter(name) {
  filterName=name;
  filterDraft=settings[name];
  filterTitle.textContent=settings.epoch && name==='region' ? 'Регионы' : filterLabels[name];
  renderFilterOptions();
  if (!history.state?.setupPicker) history.pushState({setupPicker:true},'');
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
  if (button.hasAttribute('data-special') && !session) {
    const issue=specials[Number(button.dataset.special)];
    if (issue) {
      specialOpen=true;
      start(issue);
      session.origin='archive';
    }
    return;
  }
  if(button.hasAttribute('data-early-restore')){
    const status=app.querySelector('[data-early-status]');
    if(!app.querySelector('[data-early-confirm]').checked){
      status.textContent='Подтвердите прежнюю версию приложения.';
      return;
    }
    const restored=earlyLevelRecovery();
    if(!restored)return;
    const previous=progress;
    try{
      progress=restored;
      saveRounds();
    }catch{
      progress=previous;
      status.textContent='Не удалось сохранить уровень. Попробуйте ещё раз.';
      return;
    }
    showProgress();
    app.querySelector('#profile-transfer').open=true;
    app.querySelector('#transfer-status').textContent='Уровень восстановлен · '+playerLevel(progress);
    return;
  }
  if (button.hasAttribute('data-profile-awards')) {revealProfileSection('awards');return;}
  if (button.hasAttribute('data-history-more')) {loadHistoryPage();return;}
  if (button.hasAttribute('data-history-toggle')) {
    const expand=button.getAttribute('aria-expanded')==='false';
    button.setAttribute('aria-expanded',String(expand));
    button.textContent=expand ? 'Свернуть историю' : 'Все раунды · '+progress.length;
    if (expand) loadHistoryPage();
    else {
      const list=app.querySelector('#round-history');
      list.replaceChildren(list.firstElementChild);
      app.querySelector('[data-history-more]').hidden=true;
      list.scrollIntoView({block:'nearest'});
    }
    return;
  }
  if (button.dataset.collection!==undefined && renderedPage==='progress') {
    window.historyCollections?.select(button,config=>{
      Object.assign(settings,config);
      go('setup');
    });
    return;
  }
  if (button.dataset.period) {
    weeklyTab=button.dataset.period==='week';
    home();
    app.querySelector('.issue-switch [aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  if (button.classList.contains('view-art')) {
    enlarged.src=button.querySelector('img').src;
    artViewer.showModal();
    return;
  }
  if (button.dataset.prize) {
    revealProfileSection(button.dataset.prize,Number(button.dataset.index));
    return;
  }
  if (button.dataset.action==='review-errors') {
    const errors=app.querySelector('#daily-errors');
    errors.open=true;
    errors.querySelector('summary').focus({preventScroll:true});
    errors.scrollIntoView({block:'start'});
    return;
  }
  if (button.dataset.action==='practice') {practice();return;}
  if (button.dataset.report!==undefined) {reportQuestion(questionActions[button.dataset.report]);return;}
  if (button.dataset.save!==undefined) {
    const {q,edition}=questionActions[button.dataset.save];
    const remove=study.favorites.has(studyKey(q,edition));
    if (remove) study.favorites.delete(studyKey(q,edition));
    else study.favorites.add(studyKey(q,edition));
    const ok=saveShelf();
    if (remove && renderedPage==='favorites') {
      button.closest('section').remove();
      if (!studyItems(study.favorites).length) render();
    } else {
      button.setAttribute('aria-pressed',String(!remove));
      button.textContent=remove?'☆ В избранное':'★ В избранном';
    }
    if (!ok) app.insertAdjacentHTML('afterbegin','<p role="status">Изменения доступны только до закрытия приложения.</p>');
    return;
  }
  if (button.dataset.referenceMode) {setReferenceMode(button.dataset.referenceMode); return;}
  if (button.dataset.topic) {toggleTopic(button.dataset.topic); return;}
  if (button.dataset.action==='clear-egypt' || button.dataset.action==='reset-setup') {
    const clearRegion=button.dataset.action==='clear-egypt';
    const leavingEgypt=egyptOnly(settings) && window.historyCollections?.matching?.(settings,progress);
    settings.region='all';
    if (!clearRegion) {
      settings.topic='all';
      if (settings.epoch) settings.epoch='all';
      else settings.century='all';
    }
    showSetup(leavingEgypt ? 'Раунд больше не откроет карточки «Древнего Египта».' : 'Фильтры сброшены.');
    app.querySelector('[data-epoch][aria-pressed=true], [data-filter]')?.focus();
    return;
  }
  if (button.dataset.epoch) {
    if (settings.epoch!==button.dataset.epoch) {
      const hadFilters=settings.region!=='all' || settings.topic!=='all';
      Object.assign(settings,{epoch:button.dataset.epoch,region:'all',topic:'all'});
      showSetup(hadFilters ? 'При смене эпохи регион и тема сброшены.' : '');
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
  if (button.dataset.exportResult && displayedResultCard) {
    const status = app.querySelector('#share-status');
    const action = button.dataset.exportResult;
    button.disabled = true;
    try {
      status.textContent = await exportResultCard(displayedResultCard,action);
    } catch {
      status.textContent = action==='copy' ? 'Не удалось скопировать. Попробуйте «Поделиться PNG».' : 'Не удалось передать карточку.';
    } finally { button.disabled = false; }
    return;
  }
  if (button.dataset.issueWeek || button.dataset.action==='this-week') {
    const current=weeklyQuiz.weekOf(dayNumber());
    const requested=Number(button.dataset.issueWeek || current);
    if(requested!==current && !weeklyQuiz.available(requested)) return;
    featuredWeek=requested===current ? undefined : requested;
    home();
    return;
  }
  if (button.dataset.issueDay || button.dataset.action==='today') {
    const requested = Number(button.dataset.issueDay || dayNumber());
    const arrowLabel = button.getAttribute('aria-label');
    featuredDay = requested===dayNumber() ? undefined : requested;
    home();
    const arrow = arrowLabel && app.querySelector('[data-issue-day][aria-label="'+arrowLabel+'"]:not(:disabled)');
    (arrow ?? app.querySelector('.issue-action'))?.focus({preventScroll:true});
    return;
  }
  if (button.dataset.calendarDay || button.dataset.calendarMonth) {
    const today = dayNumber();
    const requested = Number(button.dataset.calendarDay ?? button.dataset.calendarMonth);
    if (button.closest('.wide-home')) {
      const chosen=Math.min(today,lastDailyDay,Math.max(firstDailyDay,requested));
      featuredDay=chosen===today?undefined:chosen;
      home();
      app.querySelector('[data-calendar-day][aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    if (button.dataset.calendarMonth) {
      calendarDay = Math.min(today,lastDailyDay,Math.max(firstDailyDay,requested));
      calendarMonth = monthOf(calendarDay);
    } else calendarDay=requested;
    app.querySelector('#calendar').innerHTML=calendar(today);
    app.querySelector('[data-calendar-day][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  if (button.dataset.playDay) {
    const day = Number(button.dataset.playDay);
    const daily = day<=lastAvailableDay() && challenge(day);
    if (daily) start(daily);
    return;
  }
  if (button.dataset.action === 'experiment') {
    chooseExperiment();
    showExperiment(true);
    app.querySelector('[data-action="experiment"]')?.focus({preventScroll:true});
    return;
  }
  if (button.dataset.action==='next-experiment') {
    chooseExperiment();
    if (experiment) start(null,{...experiment,experiment:true});
    else {
      button.disabled=true;
      button.insertAdjacentHTML('afterend','<p class="meta" role="status">'+bankExhausted+'</p>');
    }
    return;
  }
  if (button.dataset.action === 'play-experiment' && experiment) {
    start(null,{...experiment,experiment:true});
    return;
  }
  if (button.dataset.action === 'start') {start(); return;}
  if (!session) return;
  const s = session;
  const q = s.questions[s.index];
  if (button.dataset.answer !== undefined && s.selected === null) {
    s.selected = q.choices[Number(button.dataset.answer)];
    if (s.hidden.includes(s.selected)) {s.selected = null; return;}
    s.score += Number(s.selected === q.options[0]);
    if (!s.special) {
      const origin=s.daily || q.studyEdition;
      const item=studyKey(q,origin);
      study.mistakes.delete(item);
      if (s.selected!==q.options[0]) study.mistakes.add(item);
      s.storageFailed=!saveShelf();
    }
    s.review.push(reviewEntry(s,q,s.selected));
    if (s.index===s.questions.length-1) finish();
    round();
    const next = app.querySelector('[data-action="next"]');
    next.focus({preventScroll:true});
    app.querySelector('.feedback').scrollIntoView?.({block:'nearest'});
  }
  const action=button.dataset.action;
  if (hintActions.includes(action) && canUseHint(s,action)) {
    if (action==='hint') s.hidden=shuffle(q.options.slice(1)).slice(0,2);
    if (action==='replace') {
      if (s.settings.practice) return;
      const choices=replacements(s,q);
      if (!choices.length) return;
      const replacement=preferFresh(choices)[0];
      s.questions[s.index]={...replacement,choices:shuffle(replacement.options)};
      s.seen.add(replacement.event.id);
      s.dateShown ||= Boolean(replacement.dateQuestion);
    }
    s.usedHints.add(action);
    s.questionHint=action;
    round();
    app.querySelector('.answer:not(:disabled)').focus({preventScroll:true});
  }
  if (button.dataset.action === 'next' && s.selected !== null) {
    if (s.finished) {session=null;go('result');return;}
    s.index++; s.selected = null; s.hidden = []; s.questionHint = null; round();
    const question = app.querySelector('#question');
    question.tabIndex = -1;
    question.focus();
  }
  if (button.dataset.action === 'exit') confirmExit(s.origin);
});
window.addEventListener('hashchange',()=>{
  if (renderedPage==='result' && !session && !result?.special && location.hash!=='#result') discardRound();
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
  if (document.hidden) return;
  const now = new Date();
  const day = dayNumber(now);
  if (day !== displayedDay) {
    displayedDay = day;
    warmCalendar();
    if (['','#home','#archive'].includes(location.hash)) render();
  }
  updateIssueCountdown(now);
  weeklyQuiz.tick(now);
}
if(window.quizArt){
  new MutationObserver(records=>{
    if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1)))fillPictures();
  }).observe(app,{childList:true,subtree:true});
  window.addEventListener('online',warmCalendar);
  warmCalendar();
}
window.setInterval(refreshDailyTheme,1000);
document.addEventListener('visibilitychange', () => {
  refreshDailyTheme();
  if (!document.hidden) {checkUpdateOnEntry(); if (autoFeed) synchronize();}
});
function synchronize(){
  checkFeed();
  window.chronographUI?.sync('https://raw.githubusercontent.com/'+feedRepository+'/quiz-content/v1/ui-v2.json');
}
const autoFeed=isAndroidApp || location.hostname.endsWith('.github.io');
async function openQuiz() {
  const draft=readDraft();
  if (draft?.localPack) {
    // Normally the first screen needs no wait. A downloaded edition can
    // however differ from the APK. Wait only for local, verified content.
    const route=location.hash;
    await Promise.race([checkFeed.restore,new Promise(resolve=>setTimeout(resolve,2000))]);
    if (!session && location.hash===route) {
      pendingFeed?.();
      restoreRound(draft);
    }
  } else restoreRound(draft);
  render();
  checkUpdateOnEntry();
  window.chronographUI?.ready.then(()=>{
    if(!session && !renderedPage.startsWith('weekly')){
      window.chronographUI.begin(dayNumber());
      window.chronographUI.finish(app);
    }
  });
  if (autoFeed) synchronize();
}
openQuiz();
