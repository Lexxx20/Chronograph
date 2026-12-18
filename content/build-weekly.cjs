'use strict';
const fs=require('node:fs');
const first=require('./weekly.json');
const second=require('./H2-draft.json').filter(x=>x.kind);
const weekly=require('../web/content-feed.js').weekly([...first,...second,...require('./weekly-2028.json')]);

// Both the embedded calendar and the remote feed must use this schedule.
module.exports=weekly;
if (require.main===module) {
  fs.writeFileSync(__dirname+'/../web/weekly-data.js',
    '// Generated from content/weekly.json and content/H2-draft.json and content/weekly-2028.json\nwindow.weeklyIssues = '+JSON.stringify(weekly)+';\n');
}
