'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const catalog=require('./illustrations.json');
const extended=new Map(require('./H2-draft.json').filter(x=>x.questions).map(d=>['day-'+d.date,d]));
const holidays=require('./holidays/art.json');
const atlas=require('./atlas-2028/records.json');
const moved=Object.values(require('./holiday-additions.cjs').slots).map(row=>row[0]);
const firstQuestion={'medieval-novgorod':2,'mogul-rulers':4,'day-2027-07-08':3, 'day-2027-11-11':2};
const web=path.resolve(__dirname,'../web');
const checksum=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function inspectSource(a) {
  assert.match(a.checked,/^\d{4}-\d{2}-\d{2}$/);
  if (a.coords) {
    assert.equal(a.rights,'Public Domain');
    assert.equal(a.source,'https://www.naturalearthdata.com/about/terms-of-use/');
    assert.ok(a.coords.length===2 && a.coords.every(Number.isFinite));
    return;
  }
  assert.equal(a.rights,'CC0');
  assert.match(a.id,/^\d+$/);
  assert.equal(a.source,'https://www.metmuseum.org/art/collection/search/'+a.id);
  assert.ok(a.image.startsWith('https://collectionapi.metmuseum.org/api/collection/v1/iiif/'+a.id+'/'));
  assert.match(a.originalSha256,/^[a-f0-9]{64}$/);
}
function artwork(days,verifyOnly=false){
  const covers=JSON.parse(fs.readFileSync(path.join(web,'app.js'),'utf8').match(/^const remoteCovers=(.*);$/m)[1]);
  assert.deepEqual(covers,Object.fromEntries(Object.entries(catalog.remoteCovers).map(([k,v])=>[k,v.sha256])));
  for(const [k,v] of Object.entries(catalog.remoteCovers)){
    assert.match(k,/^[a-z]+$/);
    assert.equal(v.rights,'Project original');
    for(const id of [v.sha256,v.fromJpeg,v.originalSha256]) assert.match(id,/^[a-f0-9]{64}$/);
    assert.ok(!catalog.interface['cover-'+k+'.jpg']);
  }
  const files=fs.readdirSync(web).filter(name=>/\.(jpe?g|png|gif|webp|svg|avif)$/i.test(name));
  for (const name of files) {
    if (['icon-192.png','icon-512.png'].includes(name)) continue;
    const record=catalog.interface[name];
    assert.ok(record,'Unverified image '+name);
    if (/^cover-[a-z]+[.]jpg$/.test(name)) {
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,['decembrists', 'cinema', 'hantomb', 'electricity', 'beethoven', 'jester', 'election', 'chess', 'yorktown', 'excavation', 'picchu', 'phonograph', 'fleets', 'clocks', 'presses', 'historian', 'griffin', 'siege'].includes(name.slice(6,-4))?'Chronograph panoramas 2026-12-23':['polynesia', 'siberia', 'sitka', 'mexicoind', 'andescampaign', 'darial', 'danube', 'malacca', 'treatyports', 'napoleon', 'peipus', 'kulikovo', 'sejm', 'diplomacy', 'messolonghi', 'helsinki', 'lucerne', 'meiji', 'taino', 'cabildo', 'balkans', 'prussia', 'cable', 'toledo', 'pharos', 'han', 'ashoka', 'cairo', 'baghdad', 'normans', 'gupta', 'garibaldi', 'ottomans', 'plaza', 'fez', 'lepanto', 'ireland', 'grunwald', 'palmares', 'aachen', 'orleans', 'qin', 'kongo', 'quebec', 'impressionists', 'mills', 'pirates', 'university', 'cahokia', 'broadway', 'americas', 'yokohama', 'alexander', 'hoplites', 'london', 'hanse', 'scribe', 'samurai', 'marathas', 'truso'].includes(name.slice(6,-4))?'Chronograph panoramas 2026-12-22':'Chronograph panoramas 2026-12-21');
      assert.match(record.originalSha256,/^[a-f0-9]{64}$/);
      assert.ok(record.row>=1 && record.row<=6);
      } else if (/^april-29-(?:0[1-9]|[12]\d|30)\.svg$/.test(name)) {
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,'Chronograph April 2029:web/'+name);
     } else if (/^march-29-(?:0[1-9]|[12]\d|3[01])\.svg$/.test(name)) {
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,'Chronograph March 2029:web/'+name);
     } else if (/^february-29-(?:0[1-9]|1\d|2[0-8])\.svg$/.test(name)) {
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,'Chronograph February 2029:web/'+name);
     } else if (/^january-29-(?:0[1-9]|[12][0-9]|3[01])\.svg$/.test(name)) {
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,'Chronograph January 2029:web/'+name);
    } else if(name==='player-portraits.jpg'){
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,'Chronograph profile portraits 2026-12-22');
      assert.match(record.originalSha256,/^[a-f0-9]{64}$/);
    } else if(name==='epoch-art.jpg'){
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,catalog.interface['epoch-art.png'].source);
    } else if (/^festival-[0-9]{2}-[0-9]{2}\.svg$/.test(name)) {
      assert.equal(record.rights,'Project original');
      assert.equal(record.source,'Chronograph 2028 panoramas 2026-12-26:web/'+name);
    } else if (record.rights==='Project original') {
      const origin=["venice.jpg", "neva.jpg", "borodino.jpg", "moscow.jpg", "halloween.jpg", "marigolds.jpg"].includes(name)?'v1.2.57':['unity.svg','victories.svg'].includes(name)?'v1.2.56':['christmas.svg','march.svg'].includes(name)?'v1.2.53':'v1.2.41';
      assert.equal(record.source,origin+':web/'+name);
    } else (record.tiles || [record]).forEach(inspectSource);
    assert.equal(checksum(fs.readFileSync(path.join(web,name))),record.sha256,name);
  }
  for(const [i,day] of days.entries()){
    const added=extended.get(day.id);
    const special=holidays[day.id];
    const record=atlas[day.id] || special || (added ? added.visual : catalog.days[day.id]);
    const item={...record};
    if(special || (moved.includes(day.id) && day.date?.startsWith('2028-'))){
      const n=special?.slot || firstQuestion[day.id];
      const q=special?day.questions.find(row=>row[0]==='edition:'+day.id+'-'+n):day.questions[n-1];
      if(i%2 && !item.question)assert.ok(q,day.id);
      item.question=i%2 ? item.question || (typeof q==='string'?q:q[0]) : null;
    }
    assert.ok(item,'Missing image rights for '+day.id);
    inspectSource(item);
    const {source,rights,question,caption}=item;
    assert.ok(caption.trim() && !caption.includes('<'));
    assert.ok(i%2 ? question && day.questions.some(q=>(typeof q==='string'?q:q[0])===question) : question===null,day.id);
    const bytes=fs.readFileSync(atlas[day.id]?path.join(__dirname,'atlas-2028',day.id+'.webp'):special?path.join(__dirname,'holidays',day.id.slice(8)+'.webp'):path.join(__dirname,added?'h2-preview':'illustrations',(added?added.date:day.id)+'.webp'));
    assert.equal(checksum(bytes),item.sha256,'Unverified replacement '+day.id);
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    const visual={source,rights,question,caption,data:bytes.toString('base64')};
    if (verifyOnly) assert.deepEqual(day.visual,visual,day.id);
    else day.visual=visual;
  }
}
module.exports=artwork;
if (require.main===module){
  global.window={};
  require('../web/thematic-editions.js');
  const days=window.thematicArchive.concat(window.thematicEditions);
  artwork(days,true);
  console.log('Verified illustrations:',days.length);
}
