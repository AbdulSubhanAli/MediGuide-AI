import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const html=readFileSync('dist/index.html','utf8');
test('compiled page and isolated worker only, valid scripts and exact CSP hashes',()=>{
 assert.deepEqual(readdirSync('dist').sort(),['ai-worker.js','index.html']);
 for(const tag of ['script','style']){
  const matches=[...html.matchAll(new RegExp('<'+tag+'>([\\s\\S]+?)</'+tag+'>','g'))];
  assert.equal(matches.length,1);
  const body=matches[0][1];
  if(tag==='script')new Script(body);
  const hash=createHash('sha256').update(body).digest('base64');
  assert.ok(html.includes(tag+"-src 'sha256-"+hash+"'"));
 }
 assert.ok(html.includes("connect-src 'none';"));
 assert.ok(html.includes("worker-src 'self';"));
 assert.doesNotMatch(html,/api\.openai\.com|\bfetch\s*\(|\bXMLHttpRequest\b/);
 const worker=readFileSync('dist/ai-worker.js','utf8');
 new Script(worker);
 assert.match(worker,/https:\/\/api\.openai\.com\/v1\/chat\/completions/);
 assert.doesNotMatch(worker,/localStorage|sessionStorage|console\.|importScripts|indexedDB/);
 assert.doesNotMatch(html,/sk-[a-zA-Z0-9_-]{17,}|OPENAI_API_KEY|unsafe-inline|unsafe-eval|innerHTML\s*=|document\.cookie|sessionStorage|console\.log|APP_TOKEN|PNG_TOKEN/);
});
test('no missing named controls or duplicate identifiers',()=>{
 const ids=[...html.matchAll(/ id="([\w-]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const m of html.matchAll(/\$\('([\w-]+)'\)/g))assert.ok(ids.includes(m[1]),'missing '+m[1]);
});

test('the released selector and all three request types agree on economy models and legacy choices',async()=>{
 const {models,payload}=await import('../src/core.js');
 const ids=['gpt-5.4-nano','gpt-5.4-mini','gpt-4o-mini','gpt-4o','gpt-4.1-mini','gpt-4.1'];
 const choices=html.match(/<select id="authModel"[^>]*>(.*?)<\/select>/s)[1];
 const options=Array.from(choices.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g));
 assert.deepEqual(options.map(match=>match[1]),ids);
 assert.deepEqual(options.map(match=>match[2]),['GPT-5.4 nano','GPT-5.4 mini','GPT-4o mini','GPT-4o','GPT-4.1 mini','GPT-4.1']);
 assert.deepEqual(models,ids);
 for(const mode of ['verify','report','full']){
  for(const id of ids){
   const body=payload(mode,id,{language:'English',symptoms:['Cough']},{summary:'Example'});
   assert.equal(body.model,id);assert.equal(body.reasoning_effort,ids.slice(0,2).includes(id)?'none':undefined);assert.equal(body.store,false);
  }
  assert.throws(()=>payload(mode,'unsupported-model',{language:'English'}),/available model/);
 }
});

test('shipped entry point is key-only, with no preview connector, credentials or sample content',()=>{
 const worker=readFileSync('dist/ai-worker.js','utf8');
 assert.match(html,/<input id="secret" type="password"[^>]*disabled/);
 assert.match(html,/new Worker\('\.\/ai-worker\.js'\)/);
 assert.match(html,/Verify and continue/);
 assert.doesNotMatch(html+worker,/Simulated key|Valid test key|Open preview|Load example|exampleReport|fakeWorker|planStream|fixture-|Simulated response|gpt-6-luna|gpt-5\.6-luna/i);
 assert.equal((worker.match(/https:\/\//g)||[]).length,1);
 assert.ok(worker.includes("Authorization:'Bearer '+key"));
 assert.ok(worker.includes('globalThis.fetch.bind(globalThis)'));
});
