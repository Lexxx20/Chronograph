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
// Only omit out-of-window holiday extras already verified in quiz-content.
// Unpublished art stays bundled until its exact hash is available in the feed.
const published=new Set(require('../content/holidays/published-art.json').sha256);
const holidays=new Set(Object.values(require('../content/holidays/art.json')).map(x=>x.sha256));
const extras=[], deferred=new Set();
let i=0;
const result=source.replace(/"data":\s*"(UklGR[A-Za-z0-9+/]+=*)"/g,(_,data)=>{
  const id=crypto.createHash('sha256').update(Buffer.from(data,'base64')).digest('hex');
  if(i>=start && i<start+30) art[id]=data;
  else if(holidays.has(id) && published.has(id)) deferred.add(id);
  else if(holidays.has(id)){
    fs.writeFileSync(path.join(path.dirname(file),id+'.json'),JSON.stringify(data));
    extras.push(id);
  }
  i++;
  return '"data": "'+id+'"';
});
if(!i || i!==(source.match(/"visual":/g)||[]).length)throw Error('Incomplete artwork index');
if([...holidays].some(id=>!art[id] && !extras.includes(id) && !deferred.has(id)))
  throw Error('Incomplete holiday artwork');
fs.writeFileSync(file,result+'\nwindow.bundledPictures='+JSON.stringify(extras)+';'+'\nwindow.monthArt='+JSON.stringify(art)+';\n');
console.log(today,i,'days,',Object.keys(art).length,'offline pictures');
