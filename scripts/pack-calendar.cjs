'use strict';
// Preserve the split feed's exact IDs and text. Keep 30 days of artwork in memory.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file=path.resolve(process.argv[2],'thematic-editions.js');
if(fs.realpathSync(file)===fs.realpathSync(path.resolve(__dirname,'../web/thematic-editions.js')))
  throw Error('Expected a staging copy');
const source=fs.readFileSync(file,'utf8');
const today=process.argv[3] || new Date(Date.now()+3*3600000).toISOString().slice(0,10);
const start=(Date.parse(today)-Date.parse('2026-12-02'))/86400000;
if(!Number.isInteger(start))throw Error('Invalid day');
const art={};
// New holiday pictures are absent from the live feed. Package them separately
// for on-demand loading, unless already in the initial 30-day window.
const holidays=new Set(Object.values(require('../content/holidays/art.json')).map(x=>x.sha256));
// Until the 2028 atlas is available on the feed, local review builds can
// include the missing pictures as lazy assets with the same digest and reader.
if(process.argv.includes('--local-atlas') || process.env.CHRONOGRAPH_LOCAL_ATLAS==='1'){
  for(const record of Object.values(require('../content/atlas-2028/records.json'))) holidays.add(record.sha256);
}
const extras=new Set();
let i=0;
const result=source.replace(/"data":\s*"(UklGR[A-Za-z0-9+/]+=*)"/g,(_,data)=>{
  const id=crypto.createHash('sha256').update(Buffer.from(data,'base64')).digest('hex');
  if(i>=start && i<start+30) art[id]=data;
  else if(holidays.has(id)){
    fs.writeFileSync(path.join(path.dirname(file),id+'.json'),JSON.stringify(data));
    extras.add(id);
  }
  i++;
  return '"data": "'+id+'"';
});
if(!i || i!==(source.match(/"visual":/g)||[]).length)throw Error('Incomplete artwork index');
if(new Set([...extras,...Object.keys(art).filter(id=>holidays.has(id))]).size!==holidays.size)
  throw Error('Incomplete holiday artwork');
fs.writeFileSync(file,result+'\nwindow.bundledPictures='+JSON.stringify([...extras].filter(id=>!art[id]))+';'+'\nwindow.monthArt='+JSON.stringify(art)+';\n');
console.log(today,i,'days,',Object.keys(art).length,'offline pictures');
