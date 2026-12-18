'use strict';
const fs=require('node:fs');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {calendarKey,signedText}=require('../web/content-feed.js');
const [file,previous]=process.argv.slice(2);
const built=JSON.parse(fs.readFileSync(file));
const old=JSON.parse(fs.readFileSync(previous));
const {split,signature}=JSON.parse(process.env.CALENDAR_PROOF);
assert(Number.isSafeInteger(split.version) && split.version>old.split.version);
assert(split.version>50139926792 && split.format===1);
assert.deepEqual(split,{...built.split,version:split.version,patches:split.patches});
// The offline signer may have fewer patch bases. Only distribute signed patches
// that were independently reproduced in this build. Full snapshots stay available.
assert(Array.isArray(split.patches) && split.patches.length<=5);
for(const patch of split.patches)
  assert.deepEqual(patch,built.split.patches.find(candidate=>candidate.from===patch.from));
assert(typeof signature==='string' && /^[A-Za-z0-9+/]{86}==$/.test(signature));
const key=crypto.createPublicKey({key:Buffer.from(calendarKey,'base64'),type:'spki',format:'der'});
assert(crypto.verify('sha256',Buffer.from(signedText(split)),{key,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64')));
const out=Buffer.from(JSON.stringify({split,signature}));
assert(out.length<=2048);
fs.writeFileSync(file,out);
