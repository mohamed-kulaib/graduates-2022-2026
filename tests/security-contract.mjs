import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const pages=['index.html','stats/index.html','track/index.html'].filter(p=>fs.existsSync(p));
for(const p of pages){const h=fs.readFileSync(p,'utf8');assert.match(h,/Content-Security-Policy/);assert.match(h,/script-src 'self'(?: https:\/\/challenges\.cloudflare\.com)?;/);assert.match(h,/form-action 'none'/);assert.match(h,/object-src 'none'/);assert.match(h,/name="referrer" content="no-referrer"/);assert.doesNotMatch(h,/<script(?:\s[^>]*)?>\s*[^<\s]/i);assert.doesNotMatch(h,/\son\w+=/i);assert.match(h,/assets\/theme-security\.js/);}
for(const p of ['assets/app.js','assets/stats.js','assets/track.js','assets/visit.js','assets/theme-security.js'].filter(p=>fs.existsSync(p))){execFileSync(process.execPath,['--check',p]);const s=fs.readFileSync(p,'utf8');if(s.includes('fetch(')){assert.match(s,/credentials: 'omit'/);assert.match(s,/referrerPolicy: 'no-referrer'/);assert.match(s,/cache: 'no-store'/);}}
console.log('Portal security contract passed: '+pages.length+' pages; no production requests.');

const main=fs.readFileSync('index.html','utf8'), app=fs.readFileSync('assets/app.js','utf8');
assert.match(main,/class="cf-turnstile"/);
assert.match(main,/https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/);
assert.match(main,/frame-src https:\/\/challenges\.cloudflare\.com/);
assert.match(app,/window\.turnstile\?\.getResponse\(\)/);
assert.match(app,/turnstile_token: challenge/);
assert.match(app,/window\.turnstile\?\.reset\(\)/);
assert.ok(app.indexOf('if (!challenge') < app.indexOf('const res = await fetch('));
assert.doesNotMatch(app,/TURNSTILE_SECRET|siteverify/);
console.log('Challenge contract passed; no real submission.');


// Security regression: the optional external link matches the HTTPS-only UI.
const linkRule = app.split('\n').find(line=>line.trim().startsWith('linkedin_url:'));
const linkPattern = linkRule.match(/\/\^.*?\/i/)[0];
const linkRegex = new RegExp(linkPattern.slice(1,-2),'i');
assert.equal(linkRegex.test('https://example.test/path'),true);
assert.equal(linkRegex.test('http://example.test/path'),false);
assert.equal(linkRegex.test('javascript:alert(1)'),false);
console.log('HTTPS-only link contract passed.');
