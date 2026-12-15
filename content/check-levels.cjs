'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../web/app.js','utf8');
const progress=[];
let today=1;
const {totalXP,playerLevel,titles,titleIndex,roundXP,creditRound}=vm.runInNewContext(
  app.slice(app.indexOf('const MAX_LEVEL'),app.indexOf('function displayTitle'))+
  app.slice(app.indexOf('function streak('),app.indexOf('const numDays'))+
  '({totalXP,playerLevel,titles,titleIndex,roundXP,creditRound})',
  {progress,dayNumber:()=>today,earned:()=>progress.length?3:0});
for(const count of [0,1,19,20,149,150,151,400]){
  const rounds=Array.from({length:count},()=>({score:7}));
  for(let n=0;n<=402;n++){
    const expected=Math.min(24000,Math.min(count,150)*120+n*60);
    assert.equal(totalXP(rounds),expected);
    assert.equal(playerLevel(rounds),Math.floor(expected/120));
    assert(titles[titleIndex(playerLevel(rounds))]);
    rounds.push({xp:60});
  }
  assert.equal(playerLevel(JSON.parse(JSON.stringify(rounds))),200);
}
assert.equal(titles[15][1],'Император');
assert.equal(titles.length,21);
assert.equal(roundXP(10,0,3,true),120);
assert.equal(roundXP(0,1,0,false),30);
assert.equal(roundXP(6,0,0,false),47);
for(;today<=14;today++){
  const play=()=>creditRound({score:10,hints:0,day:today}).gain;
  assert.equal(play(),65+(today===1?30:0)+(today%7===0?25:0));
  assert.equal(play(),65);
}
console.log('Levels 0–200, legacy profiles, XP, achievements and streak OK');
