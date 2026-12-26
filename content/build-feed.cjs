'use strict';
const fs=require('node:fs'),path=require('node:path');
const {hash,makePatch}=require('./feed-patch.cjs');
const validate=require('../web/content-feed.js');
// Inline snapshots are still consumed by 1.2.44.
const legacyInlineBytes=16*1024*1024;
const encode=value=>Buffer.from(JSON.stringify(value));
const isHash=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);

// Normalize a previous monolithic snapshot or write the current image files.
// Substituting just data preserves field order for reproducible patch hashes.
function splitPack(pack,write) {
  function convert(day) {
    const data=day.visual.data;
    if (isHash(data)) return day;
    const bytes=Buffer.from(data,'base64'),id=hash(bytes);
    if (write) write(id+'.webp',bytes);
    return {...day,visual:{...day.visual,data:id}};
  }
  return {...pack,archive:pack.archive.map(convert),editions:pack.editions.map(convert)};
}
function build(pack,dir,version,bases=[],legacyDir,manifestName='latest.json') {
  if (!dir || !Number.isSafeInteger(version) || version<=0) throw Error('Invalid output or version');
  fs.mkdirSync(dir,{recursive:true});
  const write=(name,bytes)=>fs.writeFileSync(path.join(dir,name),bytes);
  validate(pack);
  // Only latest.json has readers that need inline images. Avoid allocating
  // a second full calendar of base64 pictures for the modern channel.
  const {weekly,...legacyPack}=pack;
  const bytes=manifestName==='calendar.json' ? null : encode(legacyPack);
  let legacy;
  if (!bytes) {
    // All clients supporting the revised calendar use split images.
    legacy={};
  } else if (bytes.length<=legacyInlineBytes) {
    legacy={format:1,version,sha256:hash(bytes)};
    write(legacy.sha256+'.json',bytes);
  } else {
    // Older clients cannot read the split format. Keep their last compatible
    // file and version reachable, including for a freshly installed APK.
    if (!legacyDir) throw Error('Provide --legacy-dir with the previous v1 release');
    const old=JSON.parse(fs.readFileSync(path.join(legacyDir,'latest.json')));
    if (old.format!==1 || !isHash(old.sha256) || !Number.isSafeInteger(old.version) ||
        old.version<=0 || old.version>=version) throw Error('Invalid previous version');
    const previous=fs.readFileSync(path.join(legacyDir,old.sha256+'.json'));
    if (previous.length>legacyInlineBytes || hash(previous)!==old.sha256) throw Error('Invalid legacy snapshot');
    validate(JSON.parse(previous));
    legacy={format:1,version:old.version,sha256:old.sha256};
    write(old.sha256+'.json',previous);
    console.warn('1.2.44 retains content version',old.version);
  }
  const images=new Set();
  let total=0;
  const split=validate(splitPack(pack,(name,data)=>{
    if (images.has(name)) return;
    images.add(name);
    total+=data.length;
    if (total>64*1024*1024) throw Error('Image cache exceeds 64 MiB');
    write(name,data);
  }),true);
  const text=encode(split),sha256=hash(text);
  write(sha256+'.json',text);
  const patches=[];
  for (const filename of new Set(bases)) {
    if (patches.length===5) break;
    const old=validate(splitPack(JSON.parse(fs.readFileSync(filename))),true);
    const previous=encode(old),from=hash(previous);
    if (from===sha256 || patches.some(p=>p.from===from)) continue;
    // A previous client cannot add a top-level key with a patch.
    if (!!old.weekly!==!!split.weekly) continue;
    const delta=makePatch(old,split);
    if (delta.length>=text.length) continue;
    const rebuilt=validate.applyPatch(previous,JSON.parse(delta));
    if (hash(Buffer.from(rebuilt))!==sha256) throw Error('Patch verification failed');
    const patch={from,sha256:hash(delta),size:delta.length};
    write(patch.sha256+'.json',delta);
    patches.push(patch);
  }
  const manifest={...legacy,split:{format:1,version,sha256,patches,size:text.length}};
  const json=encode(manifest);
  if (json.length>2048) throw Error('Manifest exceeds 2 KiB');
  write(manifestName,json);
  console.log({version,questions:pack.rows.length,days:pack.archive.length+pack.editions.length,
    weeks:weekly?.length,manifestName,fullBytes:bytes?.length,textBytes:text.length,imageBytes:total,sha256,patches});
  return manifest;
}
// After the first dual release the previous legacy feed is the source of
// truth for old clients. Never try to reverse an arbitrary series of moves.
function previousSplit(dir,name) {
  const {split}=JSON.parse(fs.readFileSync(path.join(dir,name)));
  if (!isHash(split.sha256)) throw Error('Invalid previous manifest');
  const file=path.join(dir,split.sha256+'.json');
  if (hash(fs.readFileSync(file))!==split.sha256) throw Error('Invalid previous calendar');
  return file;
}
function legacyCalendar(current,dir){
  const old=validate(JSON.parse(fs.readFileSync(previousSplit(dir,'latest.json'))),true);
  const ids=e=>e.questions.concat(e.reserve).map(q=>typeof q==='string'?q:q[0]);
  const currentDays=new Map([...current.archive,...current.editions].map(d=>[d.id,d]));
  function compatible(day){
    const next=currentDays.get(day.id);
    // Transfers between dates must not strand corrections on the new
    // calendar. Keep the old slot, including dates that were implicit.
    if (next && next.title===day.title &&
        Boolean(next.visual.question)===Boolean(day.visual.question) &&
        ids(day).every(id=>ids(next).includes(id))) {
      if (next.date===day.date) return next;
      const revised={...next,date:day.date};
      if (!day.date) delete revised.date;
      return revised;
    }
    const bytes=fs.readFileSync(path.join(dir,day.visual.data+'.webp'));
    if(hash(bytes)!==day.visual.data) throw Error('Invalid legacy image');
    day.visual.data=bytes.toString('base64');
    return day;
  }
  return {...current,archive:old.archive.map(compatible),editions:old.editions.map(compatible)};
}
module.exports={build,splitPack,legacyCalendar};
if (require.main===module) {
  const [dir,v,...args]=process.argv.slice(2);
  const previous=args[0]==='--legacy-dir' ? args.splice(0,2)[1] : undefined;
  global.window={};
  require('../web/epoch-bank.js');
  require('../web/thematic-editions.js');
  const {epochRows:rows,thematicArchive:archive,thematicEditions:editions}=window;
  require('./check-art.cjs')(archive.concat(editions),true);
  const current={format:1,rows,archive,editions,weekly:require('./build-weekly.cjs')};
  // Keep the five patch bases for each manifest separate. After a schedule
  // change a latest.json hash usually has no readers on calendar.json.
  const index=args.indexOf('--calendar-bases');
  const calendarBases=index<0 ? args.slice() : args.splice(index).slice(1);
  const dual=previous && fs.existsSync(path.join(previous,'calendar.json'));
  const compatible=dual ? legacyCalendar(current,previous) :
    {...current,editions:require('./holiday-calendar.cjs').previousCalendar(editions)};
  if (!dual) require('./check-art.cjs')(archive.concat(compatible.editions),true);
  if (dual) {
    const file=previousSplit(previous,'calendar.json');
    const before=JSON.parse(fs.readFileSync(file));
    if (before.editions.length>editions.length || before.archive.length!==archive.length ||
        (before.weekly?.length||0)>current.weekly.length) throw Error('Calendar would lose published dates');
    const bank=new Set(rows.map(r=>r[4]));
    if (before.rows.some(r=>!bank.has(r[4]))) throw Error('Missing published bank IDs');
    // Without explicit history the latest revision is still patchable.
    if (!calendarBases.some(f=>path.basename(f)===path.basename(file))) calendarBases.unshift(file);
  }
  build(compatible,dir,Number(v),args,previous);
  build(current,dir,Number(v),calendarBases,previous,'calendar.json');
}
