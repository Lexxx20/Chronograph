'use strict';
const fs=require('node:fs');
const crypto=require('node:crypto');
const {calendarKey,signedText}=require('../web/content-feed.js');
function signCalendar(manifest,key,pin=calendarKey) {
  const {split}=manifest;
  const pub=crypto.createPublicKey(key);
  if(pub.export({type:'spki',format:'der'}).toString('base64')!==pin)
    throw Error('Calendar signing key mismatch');
  if(split.format!==1 || !Number.isSafeInteger(split.version) || split.version<=50139926792 ||
     !/^[a-f0-9]{64}$/.test(split.sha256)) throw Error('Invalid calendar');
  const bytes=Buffer.from(signedText(split));
  const signature=crypto.sign('sha256',bytes,{key,dsaEncoding:'ieee-p1363'});
  if(!crypto.verify('sha256',bytes,{key:pub,dsaEncoding:'ieee-p1363'},signature))
    throw Error('Invalid signature');
  const result=Buffer.from(JSON.stringify({...manifest,signature:signature.toString('base64')}));
  if(result.length>2048) throw Error('Manifest exceeds 2 KiB');
  return result;
}
module.exports=signCalendar;
if(require.main===module){
  const filename=process.argv[2];
  const path=require('node:path');
  if(!process.env.CHRONOGRAPH_CALENDAR_KEY) throw Error('Missing external key path');
  const key=fs.realpathSync(process.env.CHRONOGRAPH_CALENDAR_KEY);
  if(!path.relative(path.resolve(__dirname,'..'),key).startsWith('..'+path.sep))
    throw Error('Use an external calendar key');
  const m=JSON.parse(fs.readFileSync(filename));
  if(!/^[a-f0-9]{64}$/.test(m.split.sha256))throw Error('Invalid calendar digest');
  const bytes=fs.readFileSync(path.join(path.dirname(filename),m.split.sha256+'.json'));
  if(m.split.size!==undefined && m.split.size!==bytes.length) throw Error('Calendar length mismatch');
  if(crypto.createHash('sha256').update(bytes).digest('hex')!==m.split.sha256)
    throw Error('Calendar digest mismatch');
  require('../web/content-feed.js')(JSON.parse(bytes),true);
  fs.writeFileSync(filename,signCalendar(m,crypto.createPrivateKey(fs.readFileSync(key))));
}
