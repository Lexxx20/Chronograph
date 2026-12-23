'use strict';
const assert=require('node:assert/strict');
const {makePatch,hash}=require('./feed-patch.cjs');
const {applyPatch}=require('../web/content-feed.js');
const bytes=value=>Buffer.from(JSON.stringify(value));
function check(before,after) {
  const delta=makePatch(before,after);
  const updated=applyPatch(bytes(before),JSON.parse(delta));
  assert.equal(hash(Buffer.from(updated)),hash(bytes(after)));
  return delta;
}
const picture='unchanged'.repeat(500);
const base={format:1,rows:[['текст',['А','Б']]],archive:[],
  editions:[{id:'one',fact:'Факт',visual:{data:picture}}]};
const next=structuredClone(base);
next.rows[0][1][0]='Ё';
next.editions[0].fact+=' дня';
assert.ok(!check(base,next).includes(picture));
next.editions.push({id:'two',visual:{data:'new'}});
next.rows.push(['новая строка']);
assert.ok(!check(base,next).includes(picture));
const later=structuredClone(next);
later.editions[0].visual.data='new picture';
check(base,later);
check(next,later);
check(later,base);
check(later,later);
for(const path of [['__proto__','bad'],['rows',8],['rows',0,'length'],
  ['editions',0,'constructor','prototype'],['editions',0,'visual','__proto__'],['rows',-1]]){
  assert.throws(()=>applyPatch(bytes(base),{format:1,changes:[[path,'bad']]}));
}
assert.equal({}.bad,undefined);
console.log('Проверены изменения текста, вариантов и картинок, пропуск версий и некорректные пути.');

// Reopening a transient URL can display the home page before IndexedDB has
// restored the cached editions. It must not stay on the bundled calendar.
const vm=require('node:vm');
const app=require('node:fs').readFileSync(require('node:path').join(__dirname,'../web/app.js'),'utf8');
function section(start,end) {
  const i=app.indexOf(start),j=app.indexOf(end,i+1);
  assert(i>=0&&j>i);
  return app.slice(i,j);
}
for (const [hash,session,result] of [
  ['#round',null,null],['#result',null,null],['#daily-review-1',null,null],
  ['#round',{},null],['#result',null,{}]
]) {
  const location={hash};
  const screens=[];
  const ctx=vm.createContext({
    session,result,location,history:{replaceState(s,t,h){location.hash=h}},
    document:{documentElement:{dataset:{}},querySelector:()=>({}),querySelectorAll:()=>[]},
    window:{scrollTo(){}},artViewer:{},app:{},questionActions:[],progress:[],focusCalendar:false,
    streak:()=>({current:0}),numDays:String,showPendingUpdate(){},refreshMenuPortrait(){},renderedPage:undefined,
    home:()=>screens.push('home'),summary:()=>screens.push('result'),round:()=>screens.push('round'),
    dailyReview:()=>screens.push('review'),makeBank:rows=>rows,makeEditions:days=>days,
    themedEditions:[],epochBank:[],thematicArchive:[],firstDailyDay:1,dayNumber:()=>1
  });
  vm.runInContext(section('let pendingFeed=', 'const feedRepository=')+
    section('function render() {','const exitDialog =')+
    'render(); prepareFeed({rows:[],archive:[],editions:[{id:"saved"}]})();',ctx);
  if (session||result) {
    assert.deepEqual(screens,[hash.slice(1)]);
    assert.equal(ctx.themedEditions.length,0);
    vm.runInContext('session=null; location.hash="#home"; render()',ctx);
  } else if (hash.startsWith('#daily-review')) {
    assert.deepEqual(screens,['review','review']);
  } else {
    assert.equal(location.hash,'#home');
    assert.deepEqual(screens,['home','home']);
  }
  assert.equal(ctx.themedEditions[0].id,'saved');
}
console.log('Проверено восстановление календаря при перезапуске и отложенное обновление во время квиза.');
