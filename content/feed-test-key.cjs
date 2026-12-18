'use strict';
// Temporary key pair for isolated browser fixtures. Never copied to web or Android.
const sign=require('../scripts/sign-calendar.cjs');
const {calendarKey}=require('../web/content-feed.js');
const {privateKey,publicKey}=require('node:crypto').generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const pin=publicKey.export({format:'der',type:'spki'}).toString('base64');
exports.client=text=>text.replace(calendarKey,pin);
exports.signed=m=>sign(m,privateKey,pin);
