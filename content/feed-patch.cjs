'use strict';
const {createHash}=require('node:crypto');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

// Only change existing fields or append to arrays. A change of shape replaces
// the whole record, including key order, so its original JSON hash is reproducible.
function makePatch(before,after) {
  const changes=[];
  function diff(a,b,path) {
    if (a===b) return;
    if (Array.isArray(a) && Array.isArray(b) && a.length<=b.length) {
      b.forEach((value,i)=>diff(a[i],value,path.concat(i)));
    } else if (a && b && typeof a==='object' && typeof b==='object' &&
        !Array.isArray(a) && !Array.isArray(b) &&
        JSON.stringify(Object.keys(a))===JSON.stringify(Object.keys(b))) {
      for (const key of Object.keys(b)) diff(a[key],b[key],path.concat(key));
    } else {
      changes.push([path,b]);
    }
  }
  diff(before,after,[]);
  return Buffer.from(JSON.stringify({format:1,changes}));
}
module.exports={hash,makePatch};
