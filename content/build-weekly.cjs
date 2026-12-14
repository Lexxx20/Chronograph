'use strict';
const fs=require('node:fs');
const weekly=require('./weekly.json');
require('../web/content-feed.js').weekly(weekly);
fs.writeFileSync(__dirname+'/../web/weekly-data.js',
  '// Generated from content/weekly.json\nwindow.weeklyIssues = '+JSON.stringify(weekly)+';\n');
