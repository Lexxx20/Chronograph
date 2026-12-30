'use strict';
// Editorial overlay for isolated previews. No phone or publishing code imports it.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function apply(daily,weekly,sources,changes){
  const edits=new Map(changes.map(r=>[r.id,r]));
  assert.equal(edits.size,changes.length);
  const review=(date,id,before)=>{
    const row=edits.get(id);
    if(!row)return before;
    assert.equal(date,row.date,id);
    assert.equal(hash(before),row.beforeHash,id+' changed since review');
    assert(row.urls.length && row.urls.every(u=>new URL(u).protocol==='https:'),id);
    sources[id]=row.urls.slice();
    const after=row.after??before;
    if(id.startsWith('edition:')){
      assert.deepEqual(after.slice(0,2),before.slice(0,2),id);
      assert.equal(after.length,7);assert.equal(new Set(after[3]).size,4);
      assert([...after[5]].length<=280 && row.urls.includes(after[6]),id);
    }else if(id.startsWith('weekly-')){
      assert.equal(after.correct,before.correct,id);
      assert([...after.fact].length<=280 && (after.options||[after]).every(x=>row.urls.includes(x.url)),id);
    }else{
      assert.equal(after.length,2);
      assert([...after[0]].length<=550 && row.urls.includes(after[1]),id);
    }
    edits.delete(id);
    return after;
  };
  for(const d of daily){
    for(const key of ['questions','reserve'])d[key]=d[key].map(q=>review(d.date,q[0],q));
    [d.fact,d.source]=review(d.date,d.id,[d.fact,d.source]);
  }
  for(const w of weekly)w.items=w.items.map((q,i)=>review(w.date,'weekly-'+w.date+'-'+(i+1),q));
  assert.equal(edits.size,0,'Unknown review items '+Array.from(edits.keys()).join(', '));
}
module.exports=apply;
