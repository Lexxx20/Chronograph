'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../web/weekly.js'),'utf8');
const {pilot,pairs}=vm.runInNewContext(source+'\n;({pilot:weeklyPilot,pairs:weeklyPairs})');
const seen=new Set();
for(let i=0;i<=57;i++){
  const issue=i?pairs(i):pilot;
  if(i)assert.deepEqual(issue,pairs(i));
  assert.equal(issue.length,10);
  assert.equal(new Set(issue.flatMap(q=>q.options.map(o=>o.title))).size,20);
  assert.equal(issue.filter(q=>q.correct===1).length,5);
  for(const {options,correct,fact} of issue){
    assert.equal(options.length,2);
    assert.ok(fact && options.every(o=>o.title && o.date && o.url.startsWith('https://')));
    if(i)assert.ok(options[correct].date<options[1-correct].date);
    const id=options.map(o=>o.title).sort().join('|');
    assert.ok(!seen.has(id),id);
    seen.add(id);
  }
}
console.log(seen.size,'legacy pairs (1.2.46 migration)');
const issues=require('./build-weekly.cjs');
const validate=require('../web/content-feed.js').weekly;
validate(issues);
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../web/weekly-data.js'),'utf8'),ctx);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.weeklyIssues)),issues);
for (const mutate of [
  a=>a[0].date='2026-12-21', a=>a[0].items.pop(), a=>a[0].kind='earlier',
  a=>a[1].items[0].correct^=1,a=>a[1].items[0].options[0].date=1700,
  a=>a[0].items[0].claim='<img>', a=>a[0].items[0].url='javascript:alert()',
  a=>a[0].items[0].claim=a[0].items[1].claim
]) {
  const copy=structuredClone(issues);
  mutate(copy);
  assert.throws(()=>validate(copy));
}
console.log('Scheduled',issues.length,'editions,',issues.at(-1).date);
const review=require('./weekly-review.json');
const newReview=require('./weekly-2028-extension-review.json');
const digest=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
const audited=new Set();
for (const record of [...review.issues,...newReview.issues,...require('./weekly-2029-review.json').issues]) {
  const issue=issues.find(x=>x.date===record.date);
  assert(issue && !audited.has(record.date),record.date);
  audited.add(record.date);
  assert.equal(record.items.length,issue.items.length);
  for(const [i,item] of issue.items.entries()){
    const entry=record.items[i], where=issue.date+' № '+(i+1);
    assert.equal(entry.position,i+1,where);
    assert.equal(entry.digest,digest(item),'Нужна повторная сверка '+where);
    assert(entry.note.trim() && entry.sources.every(u=>new URL(u).protocol==='https:'),where);
    for(const ref of item.options || [item])assert(entry.sources.includes(ref.url),where);
  }
  assert.equal(record.digest,digest(issue),'Изменился контекст '+issue.date);
}
for (const issue of issues) assert(audited.has(issue.date),issue.date);
console.log('Reviewed',audited.size);

// Pin the complete pre-extension calendar, including H2 and both January Sundays.
const original=[...require('./weekly.json'),...require('./H2-draft.json').filter(x=>x.kind),
  ...require('./weekly-2028.json')];
assert.equal(original.length,56);
assert.equal(digest(original),'df1514b261d3cfb8a4ae2e7da50e7e7fe335b82b5eabb4222d7f1681894b2779');
assert.deepEqual(issues.slice(0,original.length),original);
const extension=issues.slice(original.length,107);
assert.equal(issues.length,124);
assert.deepEqual(issues.slice(107),require('./weekly-2029.json'));
assert.equal(issues[110].date,'2029-01-28');
assert.equal(issues[111].date,'2029-02-04');
assert.equal(issues[114].date,'2029-02-25');
assert.equal(issues[118].date,'2029-03-25');
assert.equal(issues.at(-1).date,'2029-04-29');
assert.equal(extension.length,51);
assert.equal(extension.at(-1).date,'2028-12-31');
assert.deepEqual(extension,require('./weekly-2028-extension.json'));
assert.deepEqual(newReview.issues.map(x=>x.date),extension.map(x=>x.date));
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]+/g,' ').trim();
const seenTitles=new Set(),seenFacts=new Set(),seenPairs=new Set();
for (const [i,issue] of issues.entries()) {
  const fresh=i>=original.length;
  if(fresh){
    assert.equal(issue.date,new Date(Date.UTC(2028,0,16+(i-original.length)*7)).toISOString().slice(0,10));
    assert.equal(issue.kind,i%2?'earlier':'myth');
    assert.equal(issue.items.filter(q=>q.correct===1).length,5,issue.date);
  }
  for(const item of issue.items){
    const titles=item.options?.map(o=>normalize(o.title))??[normalize(item.claim)];
    if(fresh){
      assert.ok(item.fact.length<=280,issue.date);
      assert(!seenFacts.has(normalize(item.fact)),item.fact);
      for(const t of titles)assert(!seenTitles.has(t),t);
    }
    for(const t of titles)seenTitles.add(t);
    seenFacts.add(normalize(item.fact));
    if(item.options){
      const key=titles.sort().join('|');
      if(fresh)assert(!seenPairs.has(key),key);
      seenPairs.add(key);
    }
  }
}
const day=date=>Date.parse(date+'T00:00:00Z')/86400000;
const last=day(issues.at(-1).date);
const saved=new Map();
const runtime={
  window:{weeklyIssues:original,validateWeekly:validate},
  localStorage:{getItem:key=>saved.get(key)??null},
  app:{querySelector:selector=>selector==='.weekly'?{}:null},
  referenceMode:'',dayNumber:()=>last,shortDailyDate:String,rewardNotice:()=>'',resultPortrait:(xp,weekly)=>{assert.equal(weekly,true);return xp?'+'+xp+' опыта за первую попытку':''}
};
const quiz=vm.runInNewContext(source+'\n;weeklyQuiz',runtime);
assert.equal(quiz.lastScheduled(),day('2028-01-09'));
for(const [i,issue] of original.entries()){
  const week=day(issue.date), complete=i%2===0;
  const answers=issue.items.slice(0,complete?10:4).map(q=>q.correct);
  saved.set('chronograph-weekly-v1-'+week,JSON.stringify({
    week,issue,answers,index:answers.length,first:complete?10:null
  }));
}
quiz.install(issues);
assert.equal(quiz.lastScheduled(),last);
for(const [i,issue] of original.entries()){
  const week=day(issue.date);
  quiz.show(week);
  const html=runtime.app.innerHTML;
  assert(html.includes(i%2?'Верно · 4':'10 / 10'),issue.date);
  const question=issue.items[i%2?4:0];
  assert(html.includes(question.claim??question.options[question.correct].title),issue.date);
}
for(const issue of issues.slice(original.length)){
  const week=day(issue.date);
  assert(!quiz.available(week,week-1));
  assert(quiz.available(week,week));
  assert.equal(quiz.weekOf(week+6),week);
  assert.doesNotMatch(quiz.card(week),/Повтор/);
  quiz.show(week);
  const first=issue.items[0];
  assert(runtime.app.innerHTML.includes(first.claim??first.options[0].title),issue.date);
}
assert(!quiz.available(last+7,last+7));
console.log('Restored',saved.size,'previous rounds, checked',issues.length-original.length,'new Sundays');
