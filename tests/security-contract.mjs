import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const pages=['index.html','stats/index.html','track/index.html'].filter(p=>fs.existsSync(p));
for(const p of pages){const h=fs.readFileSync(p,'utf8');assert.match(h,/Content-Security-Policy/);assert.match(h,/script-src 'self'/);assert.match(h,/form-action 'none'/);assert.match(h,/object-src 'none'/);assert.match(h,/name="referrer" content="no-referrer"/);assert.doesNotMatch(h,/<script(?:\s[^>]*)?>\s*[^<\s]/i);assert.doesNotMatch(h,/\son\w+=/i);assert.match(h,/assets\/theme-security\.js/);}
for(const p of ['assets/app.js','assets/stats.js','assets/track.js','assets/visit.js','assets/theme-security.js'].filter(p=>fs.existsSync(p))){execFileSync(process.execPath,['--check',p]);const s=fs.readFileSync(p,'utf8');if(s.includes('fetch(')){assert.match(s,/credentials: 'omit'/);assert.match(s,/referrerPolicy: 'no-referrer'/);assert.match(s,/cache: 'no-store'/);}}
console.log('Portal security contract passed: '+pages.length+' pages; no production requests.');
