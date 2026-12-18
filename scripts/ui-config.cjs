'use strict';
// Run with Node 22+. Signing keys must stay outside the checkout.
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const {verify,validate}=require('../web/ui-config.js');
async function main(){
  const [action,file,target]=process.argv.slice(2);
  const input=fs.readFileSync(file,'utf8');
  if(action==='sign'){
    const payload=JSON.stringify(validate(JSON.parse(input)));
    const key=fs.realpathSync(process.env.CHRONOGRAPH_UI_KEY);
    if(!path.relative(path.resolve(__dirname,'..'),key).startsWith('..'+path.sep))throw Error('Use an external key');
    const signature=crypto.sign('sha256',Buffer.from(payload),{key:fs.readFileSync(key),dsaEncoding:'ieee-p1363'}).toString('base64');
    const body=JSON.stringify({payload,signature});
    await verify(body);
    if(Buffer.byteLength(body)>16384)throw Error('Too large');
    fs.writeFileSync(target,body+'\n');
  }else if(action==='verify'){
    if(Buffer.byteLength(input)>16384)throw Error('Too large');
    const current=await verify(input);
    // Keep old clients on schema 1 and check the editor's JSON against the signed copy.
    const name=path.basename(file);
    if(name==='ui.json' || name==='ui-v2.json'){
      const v2=name==='ui-v2.json';
      if(current.schema!==(v2?2:1))throw Error('Incorrect UI schema for '+name);
      const source=path.join(path.dirname(file),v2?'ui-settings-v2.json':'ui-settings.json');
      if(fs.existsSync(source))require('node:assert/strict').deepEqual(current,JSON.parse(fs.readFileSync(source)));
    }
    if(target && fs.existsSync(target)){
      const previous=await verify(fs.readFileSync(target,'utf8'));
      if(current.revision<previous.revision || (current.revision===previous.revision &&
        JSON.stringify(current)!==JSON.stringify(previous)))throw Error('Increase UI revision');
    }
    console.log('Verified UI revision',current.revision);
  }else throw Error('Expected verify or sign');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
