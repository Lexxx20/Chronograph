'use strict';
const assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(require.resolve('../web/app.js'),'utf8');
const {badges,badgeStats}=require('node:vm').runInNewContext(
  src.slice(src.indexOf('const badgeMilestones'),src.indexOf('const settings ='))+
  src.slice(src.indexOf('function badgeStats('),src.indexOf('const scoreMessages ='))+
  ';({badges,badgeStats})',{regions:{all:1},streak:()=>({best:0})});
assert.equal(badges.length,50);
assert.equal(new Set(badges.map(b=>b[1])).size,50);
for(const n of [0,1,3,4,11,12]) {
  const weeks=Array.from({length:n},(_,i)=>({weeklyDay:20000+7*i,score:7}));
  const stats=badgeStats(weeks.concat(weeks));
  assert.equal(stats.free,0);
  assert.equal(stats.weeks,n);
  assert.equal(stats.perfectWeek,false);
  assert.equal(badges.filter(b=>['Первое воскресенье','Воскресная привычка','Двенадцать выпусков'].includes(b[1])&&b[3](stats)).length,[1,4,12].filter(x=>n>=x).length);
}
assert(badgeStats([{weeklyDay:20000,score:10}]).perfectWeek);
assert(!badgeStats([{score:10}]).perfectWeek);
