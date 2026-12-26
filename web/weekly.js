// Weeks use the same integer Moscow calendar days as the daily quiz.
const weeklyQuiz = (() => {
  const start = Date.UTC(2026,11,13)/86400000;
  const weekOf = day => day - new Date(day*86400000).getUTCDay();
  const storage = 'chronograph-weekly-v1';
  let state, unsaved = false;
  const rewards=new WeakMap();
  function install(issues) {
    window.weeklyIssues=issues;
    if (!state?.answers.length && state?.first==null) state=null;
  }
  function scheduled(week) {
    const n=(week-start)/7;
    if (!n) return {kind:'earlier',items:weeklyPilot};
    const issues=window.weeklyIssues;
    if (issues[n-1]) return issues[n-1];
    // No fresh edition offline. Only replay an issue of the scheduled kind.
    const cycle=issues.length-issues.length%2;
    return {...issues[(n-1)%cycle],repeat:true};
  }
  const title=issue=>issue.kind==='myth'?'Правда или миф?':'Что было раньше?';

  // Reading other Sundays for the calendar must not change the active round.
  function readWeek(week) {
    if (state?.week === week) return state;
    return loadWeek(week);
  }
  function loadWeek(week) {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storage+'-'+week) ?? localStorage.getItem(storage)); } catch {}
    const valid = saved?.week === week && Array.isArray(saved.answers) &&
      saved.answers.every(a=>a===0 || a===1) && Number.isInteger(saved.index) &&
      saved.index>=0 && saved.index<=saved.answers.length && saved.answers.length<=10 &&
      saved.answers.length<=saved.index+1 && (saved.first===null ||
      (Number.isInteger(saved.first) && saved.first>=0 && saved.first<=10));
    let state = valid ? saved : {week,index:0,answers:[],first:null};
    if (valid && saved.issue) {
      // Local storage is not trusted HTML. Check the stored snapshot as a
      // single issue before rendering an in-progress edition after an update.
      try {
        const n=(week-start)/7;
        if (!n || saved.issue.legacy) throw Error();
        const index=n%2 ? 0 : 1;
        const copy=window.weeklyIssues.slice(0,index+1);
        copy[index]={...saved.issue,date:copy[index].date};
        window.validateWeekly(copy);
      } catch {
        if (week===start) state.issue=scheduled(week);
        else if (saved.issue.legacy) delete state.issue;
        else state={week,index:0,answers:[],first:null};
      }
    }
    // Preserve a round begun with the 1.2.46 pairing rules.
    if (!state.issue && valid && week>start && (saved.answers.length || saved.first!==null))
      state.issue={kind:'earlier',legacy:true,items:weeklyPairs((week-start)/7)};
    state.issue ??= scheduled(week);
    return state;
  }

  function save() {
    try { localStorage.setItem(storage+'-'+state.week,JSON.stringify(state)); unsaved=false; }
    catch { unsaved=true; }
  }

  function countdown(week) {
    return `<div class="week-clock">До выпуска ${shortDailyDate(week+7)} · 00:00 МСК <b role="timer"></b></div>`;
  }

  function available(day,today=dayNumber()) {
    return Number.isInteger(day) && day>=start && day<=today &&
      (day-start)%7===0 && (day-start)/7<=window.weeklyIssues.length;
  }

  function card(archiveDay,homeSlide=false) {
    const archived=archiveDay!==undefined;
    if (archived && !available(archiveDay)) return '';
    const week=archived ? archiveDay : weekOf(dayNumber());
    if (week<start) return '';
    const {index,first,answers,issue}=readWeek(week);
    const label=index===10 ? 'Открыть результат' : answers.length ? 'Продолжить' : 'Начать квиз';
    const art = issue.kind==='myth' ? ['historian','griffin','siege'] : ['fleets','clocks','presses'];
    const cover = art[Math.floor((week-start)/14)%art.length];
    return `<a href="#weekly${archived?'-'+week:''}" class="week-card" ${archived&&!homeSlide?'':'data-week="'+(homeSlide?weekOf(dayNumber()):week)+'"'}>
      <span class="week-art week-${cover}" aria-hidden="true"></span>
      <span class="week-tags">Квиз недели · ${issue.repeat?'Повтор':first===null?(issue.kind==='myth'?'10 утверждений':'10 пар событий'):'✓ '+first+' из 10'}</span>
      <strong>${title(issue)}</strong>
      <span class="week-action">${label} <span aria-hidden="true">→</span></span>
      ${homeSlide?countdown(weekOf(dayNumber())):archived?'':countdown(week)}
    </a>`;
  }

  function tick(now) {
    const el=app.querySelector('[data-week]');
    if (!el) return;
    const week=weekOf(dayNumber(now));
    if (Number(el.dataset.week)!==week) {
      if (location.hash==='#weekly') { show(); return; }
      el.outerHTML=card();
    }
    const timer=app.querySelector('.week-clock b');
    if (!timer) return;
    const [h,m,s]=moscowClock.format(now).split(':').map(Number);
    const left=(week+7-dayNumber(now))*86400-h*3600-m*60-s;
    const clock=[Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
    timer.textContent=(left>=86400?Math.floor(left/86400)+' дн. ':'')+clock;
  }

  function show(archiveDay) {
    const archived=archiveDay!==undefined;
    if (archived && !available(archiveDay)) { go('archive');return; }
    const week=archived ? archiveDay : weekOf(dayNumber());
    if (week<start) {go('home');return;}
    state=readWeek(week);
    const run=state;
    const myth=run.issue.kind==='myth';
    const pairs=run.issue.items.map(p=>myth?{...p,options:[{title:'Правда'},{title:'Миф'}]}:p);
    const i=run.index;
    const score=run.answers.filter((answer,j)=>answer===pairs[j].correct).length;
    const q=pairs[i];
    const answered=run.answers.length>i;
    const chosen=answered ? run.answers[i] : null;
    const wasRight=answered && chosen===q.correct;
    const mythVerdict=(item,answer)=>(item.correct===answer?'Верно! ':'Неверно. ')+(item.correct?'Это миф':'Это правда');
    const choiceClass=j=>{
      if (myth) return j===chosen ? 'myth-choice myth-answer '+(wasRight?'right':'wrong') : 'myth-choice';
      if (!answered) return '';
      return j===q.correct ? 'right' : 'wrong';
    };
    const fact=p=>`<p>${p.fact}</p>`+(referenceMode==='reading-room'?
      myth ? window.readingLinks.section(p.url,p.claim) :
        p.options.map((o,j)=>window.readingLinks.section(o.url,o.title,'Источник',' '+'АБ'[j])).join(' · '):'');
    const body=q ? `<div class="week-line"><b>${myth?'Вопрос':'Пара'} ${i+1} из 10</b><span>Верно · ${score}</span></div>
      <div class="week-track">${pairs.map((p,j)=>`<i class="${j<run.answers.length?run.answers[j]===p.correct?'right':'wrong':j===i?'active':''}"></i>`).join('')}</div>
      ${myth?`<h2 class="myth-claim">${q.claim}</h2>`:''}
      ${q.options.map((o,j)=>`<button class="week-choice ${choiceClass(j)}" data-choice="${j}" ${myth && chosen===j ? 'aria-label="'+o.title+'. Ваш ответ '+(wasRight?'верный':'неверный')+'"' : ''} ${answered?'disabled':''}>
        <b>${answered && !myth ? (j===q.correct?'✓':'✗') : 'АБ'[j]}</b><span>${o.title}${answered&&!myth?`<small>${o.date}</small>`:''}</span>
      </button>`).join('')}
      ${answered?`<section class="week-note" role="status"><h2>${myth?mythVerdict(q,chosen):wasRight?'Верно!':'Наоборот!'}</h2>${fact(q)}</section>
      <button class="primary" data-week-next>${i===9?'Посмотреть результат':myth?'Следующий вопрос →':'Следующая пара →'}</button>`:''}`
      : `<div class="daily-result"><strong>${score} / 10</strong><span>верных ответов</span></div>
      ${resultPortrait(run.xp,true)}
      ${rewardNotice(rewards.get(run))}
      ${run.first!==score?`<p>Первая попытка · ${run.first} из 10</p>`:''}
      ${pairs.map((p,j)=>{
        const right=run.answers[j]===p.correct;
        if (myth) return `<details class="panel myth-result ${right?'right':'wrong'}">
          <summary aria-describedby="myth-verdict-${j}">${j+1}. ${p.claim}</summary>
          <p id="myth-verdict-${j}"><b>${mythVerdict(p,run.answers[j])}</b></p>${fact(p)}</details>`;
        return `<details class="panel"><summary>${right?'✓':'✗'} ${j+1}. ${p.options[p.correct].title}</summary>
          ${[p.correct,1-p.correct].map(k=>`<p><b>${p.options[k].date}</b><br>${p.options[k].title}</p>`).join('')}${fact(p)}</details>`;
      }).join('')}
      <button class="secondary" data-week-replay>Пройти ещё раз</button>`;
    app.innerHTML=`<div class="edition-summary daily-summary weekly" ${archived?'':'data-week="'+week+'"'}>
      ${archived?`<a class="daily-back" href="#archive" data-archive-day="${week}">‹ В календарь</a>`:'<a class="daily-back" href="#home">‹ На главную</a>'}
      <div class="issue-kicker">Квиз недели · ${shortDailyDate(week)}</div>
      <h1>${title(run.issue)}</h1>${body}
      ${unsaved?'<p role="status">Не удалось сохранить ответы на устройстве.</p>':''}
      ${archived?'':countdown(week)}</div>`;
    tick(new Date());
    const root=app.querySelector('.weekly');
    root.onclick=event=>{
      const button=event.target.closest('button');
      if (!button || button.disabled || !root.isConnected) return;
      if (!archived && week!==weekOf(dayNumber())) {show();return;}
      if (button.hasAttribute('data-choice') && !answered) {
        run.answers.push(Number(button.dataset.choice));
        if (i===9 && run.first===null) {
          run.first=score+Number(run.answers[i]===q.correct);
          const previousCount=progress.length;
          run.xp=creditWeek(week,run.first,title(run.issue));
          // The history and the weekly checkpoint use two different keys.
          // A failed history write must not consume the first attempt.
          const credited=progress.find(r=>r.weeklyDay===week);
          if (!credited) {
            run.answers.pop();
            run.first=null;
            delete run.xp;
            save();
            unsaved=true;
            show(archiveDay);
            return;
          }
          // If the app stopped after the history write, its first score wins.
          run.first=credited.score;
          if (progress.length>previousCount) {
            const notice={};
            attachRewards(notice);
            rewards.set(run,notice);
          }
        }
      } else if (button.hasAttribute('data-week-next') && answered) run.index++;
      else if (button.hasAttribute('data-week-replay')) {run.index=0;run.answers=[];delete run.xp;rewards.delete(run);}
      else return;
      save();
      show(archiveDay);
      const next=app.querySelector('[data-week-next]');
      if (next) next.focus({preventScroll:true});
      else window.scrollTo(0,0);
    };
  }
  return {card,tick,show,install,available,weekOf,firstScore:week=>readWeek(week).first,
    lastScheduled:()=>start+7*window.weeklyIssues.length};
})();
const weeklyPilot = [
  {
    "correct": 1,
    "options": [
      {
        "title": "В Киото основали Nintendo",
        "date": "Сентябрь 1889",
        "url": "https://en.wikipedia.org/wiki/Nintendo"
      },
      {
        "title": "В Париже достроили Эйфелеву башню",
        "date": "Март 1889",
        "url": "https://en.wikipedia.org/wiki/Eiffel_Tower"
      }
    ],
    "fact": "Пока в Париже принимали гостей Всемирной выставки, в Киото открылась мастерская игральных карт. Именно с них началась история Nintendo."
  },
  {
    "correct": 0,
    "options": [
      {
        "title": "В Оксфорде уже шли занятия",
        "date": "1096 или раньше",
        "url": "https://en.wikipedia.org/wiki/University_of_Oxford"
      },
      {
        "title": "Ацтеки основали Теночтитлан",
        "date": "По преданию, 1325",
        "url": "https://en.wikipedia.org/wiki/Tenochtitlan"
      }
    ],
    "fact": "Точной даты основания Оксфордского университета никто не знает. Но к тому времени, когда на острове посреди озера выросла будущая столица ацтеков, в Оксфорде преподавали уже больше двух веков."
  },
  {
    "correct": 1,
    "options": [
      {
        "title": "Александр Белл получил патент на телефон в США",
        "date": "1876",
        "url": "https://en.wikipedia.org/wiki/Telephone"
      },
      {
        "title": "Александр Бейн запатентовал предшественника факса",
        "date": "1843",
        "url": "https://en.wikipedia.org/wiki/Fax"
      }
    ],
    "fact": "Передавать по проводам копию рисунка придумали за 33 года до патента Белла. В проекте Бейна два маятника должны были двигаться в такт, один на каждом конце линии."
  },
  {
    "correct": 1,
    "options": [
      {
        "title": "В Лондоне открылось метро",
        "date": "1863",
        "url": "https://en.wikipedia.org/wiki/London_Underground"
      },
      {
        "title": "Александр II подписал манифест об отмене крепостного права",
        "date": "1861",
        "url": "https://en.wikipedia.org/wiki/Emancipation_reform_of_1861"
      }
    ],
    "fact": "Первые пассажиры лондонского метро ездили под землёй на поездах с паровозами. Уже в день открытия линия перевезла около 38 тысяч человек."
  },
  {
    "correct": 0,
    "options": [
      {
        "title": "В Руане казнили Жанну д’Арк",
        "date": "1431",
        "url": "https://en.wikipedia.org/wiki/Joan_of_Arc"
      },
      {
        "title": "В Майнце напечатали Библию Гутенберга",
        "date": "Около 1455",
        "url": "https://en.wikipedia.org/wiki/Gutenberg_Bible"
      }
    ],
    "fact": "Первые читатели могли принять эту Библию за рукопись. Гутенберг выбрал шрифт, похожий на почерк переписчиков, а цветные буквицы в отдельных экземплярах дорисовали вручную."
  },
  {
    "correct": 0,
    "options": [
      {
        "title": "Экспедиция Беллинсгаузена и Лазарева подошла ко льдам Антарктиды",
        "date": "Январь 1820",
        "url": "https://en.wikipedia.org/wiki/First_Russian_Antarctic_Expedition"
      },
      {
        "title": "Наполеон умер на острове Святой Елены",
        "date": "Май 1821",
        "url": "https://en.wikipedia.org/wiki/Napoleon"
      }
    ],
    "fact": "Когда «Восток» и «Мирный» подошли к ледяному барьеру, Наполеон ещё жил в ссылке. Он умер за несколько месяцев до возвращения моряков в Кронштадт."
  },
  {
    "correct": 1,
    "options": [
      {
        "title": "Вышла книга Дарвина «Происхождение видов»",
        "date": "1859",
        "url": "https://en.wikipedia.org/wiki/On_the_Origin_of_Species"
      },
      {
        "title": "В долине Неандер нашли кости древнего человека",
        "date": "1856",
        "url": "https://en.wikipedia.org/wiki/Neanderthal_1"
      }
    ],
    "fact": "На кости наткнулись рабочие в известняковом карьере. От названия долины и произошло слово «неандерталец». Первые споры о находке начались ещё до выхода книги Дарвина."
  },
  {
    "correct": 0,
    "options": [
      {
        "title": "В Японии при дворе уже читали «Повесть о Гэндзи»",
        "date": "К 1008 году",
        "url": "https://en.wikipedia.org/wiki/The_Tale_of_Genji"
      },
      {
        "title": "Вильгельм Завоеватель победил при Гастингсе",
        "date": "1066",
        "url": "https://en.wikipedia.org/wiki/Battle_of_Hastings"
      }
    ],
    "fact": "О том, что повесть уже ходила среди придворных, мы знаем из дневника самой писательницы, Мурасаки Сикибу. До завоевания Англии нормандцами оставалось больше полувека."
  },
  {
    "correct": 1,
    "options": [
      {
        "title": "В Афинах открылись первые Олимпийские игры современности",
        "date": "6 апреля 1896",
        "url": "https://en.wikipedia.org/wiki/1896_Summer_Olympics"
      },
      {
        "title": "Братья Люмьер устроили платный киносеанс в парижском Гран-кафе",
        "date": "28 декабря 1895",
        "url": "https://en.wikipedia.org/wiki/Auguste_and_Louis_Lumi%C3%A8re"
      }
    ],
    "fact": "От сеанса в подвале кафе до открытия Олимпиады прошло всего сто дней. Знаменитого «Прибытия поезда» в декабрьской программе ещё не было."
  },
  {
    "correct": 0,
    "options": [
      {
        "title": "Менделеев составил первый вариант периодической таблицы",
        "date": "Март 1869",
        "url": "https://en.wikipedia.org/wiki/Dmitri_Mendeleev"
      },
      {
        "title": "Суэцкий канал торжественно открыли для судоходства",
        "date": "Ноябрь 1869",
        "url": "https://en.wikipedia.org/wiki/Suez_Canal"
      }
    ],
    "fact": "В том же году, когда корабли получили короткий путь из Средиземного моря в Красное, Менделеев оставил в таблице места для элементов, которые ещё предстояло открыть."
  }
];

// Three sets alternate. A round-robin draw pairs each event with every
// other event in its set once before a pairing can repeat (57 Sundays).
function weeklyPairs(number) {
  const offset=((number-1)%3)*20;
  const round=Math.floor((number-1)/3)%19;
  const set=weeklyEvents.slice(offset,offset+20);
  const ring=set.filter((_,i)=>i%2===0).concat(set.filter((_,i)=>i%2).reverse());
  for (let i=0;i<round;i++) ring.splice(1,0,ring.pop());
  let seed=Math.imul(number,2654435761)>>>0;
  function mix(items) {
    for(let i=items.length-1;i>0;i--) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=Math.floor(seed/4294967296*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  const sides=mix([0,0,0,0,0,1,1,1,1,1]);
  return mix(sides.map((correct,i)=>{
    const options=[ring[i],ring[19-i]].sort((a,b)=>a.date-b.date);
    const fact=options[0].note+' '+options[1].note;
    if (correct) options.reverse();
    return {options,correct,fact};
  }));
}

const weeklyEvents=`
79|Извержение Везувия погребло Помпеи|Город засыпало пеплом, под которым уцелели даже надписи на стенах.|Eruption_of_Mount_Vesuvius_in_79_AD
80|В Риме открыли Колизей|Празднества по случаю открытия амфитеатра устроил император Тит.|Colosseum
800|В Риме Карла Великого короновали императором|Папа возложил корону на голову Карла в день Рождества.|Charlemagne
793|Викинги напали на монастырь на острове Линдисфарн|С этого набега часто ведут отсчёт эпохи викингов в Англии.|Lindisfarne
1206|Темучина провозгласили Чингисханом|Новое имя правитель получил на собрании монгольской знати.|Genghis_Khan
1215|Английский король Иоанн скрепил печатью Великую хартию вольностей|Соглашение короля с баронами заключили на лугу у Темзы.|Magna_Carta
1492|Экспедиция Колумба достигла Багамских островов|До материка Колумб добрался только в третьем плавании.|Voyages_of_Christopher_Columbus
1498|Васко да Гама морем добрался из Европы до Индии|На индийском побережье португальцы бросили якорь у Каликута.|Vasco_da_Gama
1564|В Москве напечатали «Апостол» Ивана Фёдорова и Петра Мстиславца|Это первая точно датированная московская печатная книга.|Ivan_Fyodorov_(printer)
1565|Испанцы основали город Сент-Огастин во Флориде|Город на берегу Атлантики до сих пор носит имя святого Августина.|St._Augustine,_Florida
1610|Галилей открыл четыре спутника Юпитера|Сначала Галилей принял светлые точки рядом с планетой за звёзды.|Galilean_moons
1605|Вышла первая часть «Дон Кихота»|Читателям пришлось ждать продолжения от Сервантеса десять лет.|Don_Quixote
1703|Пётр I основал Санкт-Петербург|Днём рождения города считают день закладки крепости на Заячьем острове.|Saint_Petersburg
1707|Англия и Шотландия объединились в Королевство Великобритания|Общий монарх у них появился больше чем за сто лет до объединения парламентов.|Acts_of_Union_1707
1783|Люди впервые поднялись в свободный полёт на воздушном шаре|Парижский полёт без привязи длился около 25 минут.|Montgolfier_brothers
1776|В Филадельфии приняли Декларацию независимости США|На знаменитом экземпляре из пергамента большинство подписей поставили позднее.|United_States_Declaration_of_Independence
1818|Вышел роман Мэри Шелли «Франкенштейн»|На титульном листе первого издания имени писательницы не было.|Frankenstein
1815|Наполеон потерпел поражение при Ватерлоо|После поражения Наполеон во второй раз отрёкся от престола.|Battle_of_Waterloo
1873|Леви Страусс и Джейкоб Дэвис получили патент на укрепление карманов заклёпками|Патент касался способа укрепить одежду в местах, где она часто рвалась.|Levi_Strauss
1872|В Японии открыли железную дорогу между Токио и Иокогамой|Поезда из столицы отправлялись со станции Симбаси.|History_of_rail_transport_in_Japan
330|Константин торжественно открыл новую столицу на Босфоре|Константинополь вырос на месте древнего города Византия.|Constantinople
313|Константин и Лициний договорились о веротерпимости в Римской империи|Их соглашение вошло в историю как Миланский эдикт.|Edict_of_Milan
862|По летописи, Рюрика призвали на княжение|Эту дату приводит «Повесть временных лет», составленная через несколько веков.|Rurik
843|Внуки Карла Великого разделили его империю в Вердене|Средняя часть с землями от Северного моря до Италии досталась Лотарю.|Treaty_of_Verdun
1240|Войско Александра Ярославича одержало победу на Неве|В память об этой битве князя прозвали Невским.|Battle_of_the_Neva
1258|Монгольское войско взяло Багдад|Вместе с падением города закончилось правление Аббасидов в Багдаде.|Siege_of_Baghdad_(1258)
1453|Османы взяли Константинополь|После завоевания города Мехмед II перенёс туда столицу.|Fall_of_Constantinople
1462|Иван III стал великим князем московским|Своё прозвище Великий Иван III делит с Петром I.|Ivan_III_of_Russia
1588|К берегам Англии отправилась испанская Непобедимая армада|Домой многим кораблям пришлось идти вокруг Шотландии и Ирландии.|Spanish_Armada
1599|В Лондоне открылся театр «Глобус»|Шекспир был одним из совладельцев театра.|Globe_Theatre
1666|В Лондоне вспыхнул Великий пожар|Огонь распространился по городу из пекарни на Паддинг-лейн.|Great_Fire_of_London
1648|Вестфальский мир завершил Тридцатилетнюю войну|Мирные переговоры шли сразу в двух городах, Мюнстере и Оснабрюке.|Peace_of_Westphalia
1721|Пётр I принял титул императора|Поводом для торжеств стало окончание Северной войны.|Peter_the_Great
1719|В Лондоне вышел роман «Робинзон Крузо»|В первом издании автором книги был назван сам Робинзон.|Robinson_Crusoe
1789|В Париже взяли Бастилию|В день штурма в крепости нашли всего семь узников.|Storming_of_the_Bastille
1791|В Вене состоялась премьера «Волшебной флейты» Моцарта|Партию птицелова Папагено исполнил автор либретто Эмануэль Шиканедер.|The_Magic_Flute
1837|Открылась Царскосельская железная дорога|Сначала поезда ходили из Петербурга только до Царского Села. До Павловска линию продлили позже.|Tsarskoye_Selo_Railway
1839|В Париже обнародовали секрет дагеротипии|Изображение получали на посеребрённой медной пластине.|Daguerreotype
1887|Читатели впервые познакомились с Шерлоком Холмсом|Первое расследование Холмса напечатали в рождественском ежегоднике.|A_Study_in_Scarlet
1886|В Нью-Йорке торжественно открыли статую Свободы|Статуя прибыла из Франции в разобранном виде.|Statue_of_Liberty
476|Одоакр низложил Ромула Августула|Эту дату принято считать концом Западной Римской империи.|Romulus_Augustulus
451|Войско Аттилы сразилось с римлянами и их союзниками на Каталаунских полях|Среди союзников Рима в этой битве были вестготы.|Battle_of_the_Catalaunian_Plains
988|По летописи, князь Владимир крестил киевлян|Летописец рассказывает о массовом крещении в реке.|Christianization_of_Kievan_Rus%27
1000|Исландский альтинг принял христианство|По традиции принятие христианства относят к 1000 году, хотя некоторые историки называют 999 год.|Christianization_of_Iceland
1380|Состоялась Куликовская битва|За победу над Мамаем князь Дмитрий получил прозвище Донской.|Battle_of_Kulikovo
1348|«Чёрная смерть» достигла Англии|Одним из первых мест, где заметили болезнь, был порт на юге Англии.|Black_Death_in_England
1480|Завершилось стояние на реке Угре|Войска Ивана III и хана Ахмата разошлись без генерального сражения.|Great_Stand_on_the_Ugra_River
1477|В битве при Нанси погиб герцог Бургундии Карл Смелый|После гибели Карла его владения унаследовала дочь Мария.|Battle_of_Nancy
1517|Мартин Лютер выступил с 95 тезисами|Главной темой спора стали индульгенции.|Ninety-five_Theses
1522|Завершилось первое кругосветное плавание|Из пяти кораблей экспедиции Магеллана кругосветный путь завершила только «Виктория».|Magellan_expedition
1636|В английской колонии Массачусетс был основан будущий Гарвардский университет|Имя Джона Гарварда колледж получил уже после основания.|Harvard_University
1632|Рембрандт написал «Урок анатомии доктора Тульпа»|Картину заказали амстердамские хирурги.|The_Anatomy_Lesson_of_Dr._Nicolaes_Tulp
1755|Основан Московский университет|Первое здание университета стояло рядом с Красной площадью.|Moscow_State_University
1752|Британия перешла на григорианский календарь|После 2 сентября в британском календаре сразу наступило 14 сентября.|Calendar_(New_Style)_Act_1750
1769|Джеймс Уатт получил патент на паровую машину с отдельным конденсатором|Благодаря отдельному конденсатору цилиндр не приходилось всякий раз охлаждать и нагревать заново.|James_Watt
1773|В Бостоне участники протеста выбросили за борт груз чая|Чай сбросили с трёх кораблей, стоявших в гавани.|Boston_Tea_Party
1851|В Лондоне открылась первая Всемирная выставка|Для выставки в Гайд-парке возвели Хрустальный дворец.|Great_Exhibition
1854|В журнале «Современник» впервые напечатали рассказ «Муму»|Тургенев написал рассказ за два года до публикации.|Mumu_(short_story)
1893|В Петербурге впервые исполнили Шестую симфонию Чайковского|На премьере дирижировал сам композитор.|Symphony_No._6_(Tchaikovsky)
1891|В США впервые сыграли в баскетбол|Вместо колец Джеймс Нейсмит использовал корзины из-под персиков.|History_of_basketball
`.trim().split('\n').map(line=>{
  const [year,title,note,article]=line.split('|');
  return {date:Number(year),title,note,url:'https://en.wikipedia.org/wiki/'+article};
});
