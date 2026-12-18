'use strict';
// Exercise the same selector as "Случайная тема", including its retry logic.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const web=path.resolve(__dirname,'../web');
const runtime=vm.createContext({window:{addEventListener(){}},document:{querySelector(){}},navigator:{}});
const read=file=>fs.readFileSync(path.join(web,file+'.js'),'utf8');
for(const f of ['events','facts','extra-history','story-history','context-facts','balance-facts','reference-sources','epoch-bank','thematic-editions'])vm.runInContext(read(f),runtime);
const app=read('app');
const result=vm.runInContext(app.slice(0,app.indexOf('const MAX_LEVEL'))+
 app.slice(app.indexOf('function periodBounds'),app.indexOf('function streak'))+
 '\nlet experiment;\n'+app.slice(app.indexOf('const experimentOptions'),app.indexOf('function showExperiment'))+`
(()=>{
 const options=new Set(), ids=new Set();
 const covered=new Set(experimentOptions.flatMap(epochCandidates));
 const free=new Set(epochCandidates({epoch:'all',region:'all',topic:'all'}));
 const omitted=epochBank.filter(q=>!covered.has(q));
 if(free.size!==epochBank.length || omitted.length)throw Error('Missing questions in pools');
 let count=0;
 const day=dayNumber();
 for(let seed=1;seed<=5000;seed++){
  Math.random=dailyRandom(seed*1237);
  experiment=undefined;
  questionHistory.clear();
  for(let i=0;i<7;i++){
   const prev=experiment;
   chooseExperiment();
   if(!experiment || prev===experiment)throw Error('Missing random choice, seed '+seed);
   options.add(experiment);
   const {picked,extra}=planRound(experiment);
   if(!picked||extra||picked.length!==10||new Set(picked.map(q=>q.identity)).size!==10||
    new Set(picked.map(q=>q.explanation)).size!==10)throw Error('Random round '+JSON.stringify(experiment));
   const candidates=new Set(epochCandidates(experiment));
   for(const [j,q]of picked.entries()){
    if(!candidates.has(q)||q.difficulty!==roundOrder[j]||questionHistory.has(q.identity)||new Set(q.options).size!==4)throw Error(q.identity);
    ids.add(q.identity);questionHistory.set(q.identity,day);
   }
   count++;
  }
 }
 return {rounds:count,distinctQuestions:ids.size,pools:options.size,choices:experimentOptions.length,bank:epochBank.length,free:free.size,randomCandidates:covered.size,noRegionalSelector:omitted.length};
})()`,runtime);
console.log(result);
assert.equal(result.rounds,35000);
assert.equal(result.pools,result.choices);
assert.equal(result.distinctQuestions,result.bank);
assert.equal(result.randomCandidates,result.free);
