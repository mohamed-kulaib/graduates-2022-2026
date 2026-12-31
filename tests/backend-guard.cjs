const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const guard=fs.readFileSync(__dirname+'/../.github/security/turnstile-guard.gs','utf8');
let hasSecret=true,response={success:true,hostname:'mohamed-kulaib.github.io',action:'complaint_submit'},code=200,n=0; const cache=new Map();
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>hasSecret?'MOCK_ONLY':null})},UrlFetchApp:{fetch:(url,o)=>{n++;assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(o.payload.secret,'MOCK_ONLY');assert.equal(o.payload.response,'mock-token');assert.equal(Object.keys(o.payload).length,2);return {getResponseCode:()=>code,getContentText:()=>JSON.stringify(response)}}},Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},computeDigest:(algo,s)=>Array.from(crypto.createHash('sha256').update(s).digest())},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v,ttl)=>{assert.equal(ttl,300);cache.set(k,v)}})}};
vm.createContext(ctx);vm.runInContext(guard,ctx);
const check=(d,a='complaint_submit')=>ctx.officeChallenge_(d,a);
const data={turnstile_token:'mock-token',phone:'not real',national_id:'not real'};
assert.equal(check({}), ''); assert.equal(check({turnstile_token:'a'.repeat(2049)}),'');assert.equal(n,0);
hasSecret=false;assert.equal(check(data),'');assert.equal(n,0);hasSecret=true;
for(const bad of [{success:false},{hostname:'evil.invalid'},{action:'graduate_submit'}]){response={success:true,hostname:'mohamed-kulaib.github.io',action:'complaint_submit',...bad};assert.equal(check(data),'')}
response={success:true,hostname:'mohamed-kulaib.github.io',action:'complaint_submit'};
code=500;assert.equal(check(data),'');code=200;
let key=check(data);assert.match(key,/^office_ts_[a-f0-9]{64}$/);assert.equal(ctx.officeUseChallenge_(key),true);assert.equal(ctx.officeUseChallenge_(key),false);assert.equal(ctx.officeUseChallenge_('bad'),false);
response.action='graduate_submit';assert.match(check(data,'graduate_submit'),/^office_ts_/);
console.log('Backend guard: missing/oversize, missing configuration, rejected challenge, host/action binding, upstream error, valid challenge and replay all passed; no real network or data.');
