// Editorial triage only. Writes a TSV to stdout without changing the bank.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const window = {};
for (const file of ['epoch-bank.js','thematic-editions.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web',file),'utf8'),{window});
}
const bank = new Map(window.epochRows.map(([,,,level,id,prompt,subject,options]) =>
  [id,[id,level,[prompt,subject].filter(Boolean).join(' '),options]]));
let total=0, marked=0;
function review(context,[id,level,prompt,options]) {
  total++;
  const flags=[];
  const cleaned=options.map(s=>s.replace(/^(?:При|К|У|От|Из|В|На|За|С|Под|По|О|Во) /u,''));
  if(cleaned.every(s=>/^[А-ЯЁ][а-яё-]+(?: [А-ЯЁIVX][а-яёIVX-]*){0,3}$/u.test(s)) &&
    /кто|кого|кем|кому|како[гй]|котор|при чь|назовите|чь[её]/iu.test(prompt)) flags.push('имена или названия');
  if(options.every(s=>/\b[IVX]{1,6}\b|\d{3,4}/u.test(s))) flags.push('даты или номера');
  if(/остракон|сигиллограф|эпиграф|палеограф|нумизмат|аконит|картуш|страт[ио]граф|диптих|антаблемент/iu.test(prompt)) flags.push('термин');
  if(!flags.length)return;
  marked++;
  console.log([context,level,flags.join(', '),prompt,...options,id].join('\t'));
}
console.log('Режим или выпуск\tСложность\tНа проверку\tВопрос\tКлюч\tВариант 2\tВариант 3\tВариант 4\tID');
for(const row of bank.values()) review('Свободный и случайный',row);
for(const day of window.thematicArchive.concat(window.thematicEditions)) {
  for(const key of ['questions','reserve'])for(const q of day[key]) {
    review(day.title+(key==='reserve'?' · запас':''),typeof q==='string'?bank.get(q):q);
  }
}
console.error({total,marked});
