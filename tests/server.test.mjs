import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {common,workerPolicy,pagePolicy} from '../server/headers.mjs';
import {handler} from '../server/handler.mjs';
function inspect(url,method='GET'){
 const out={setHeader(){},writeHead(status,h){this.status=status;this.headers=h},end(b){this.body=b?.toString()}};
 handler({url,method},out);
 return out;
}
test('only the page, its worker and basic health status are served',()=>{
 for(const u of ['/','/index.html','/ai-worker.js','/healthz'])assert.equal(inspect(u).status,200);
 for(const u of ['/package.json','/.env','/src/core.js','/api/key','/internal','/.git/config','/README.md'])assert.equal(inspect(u).status,404);
 for(const method of ['POST','PUT','DELETE','OPTIONS'])assert.equal(inspect('/',method).status,405);
 assert.equal(inspect('/', 'HEAD').body,undefined);
 assert.equal(JSON.parse(inspect('/healthz').body).status,'ok');
 assert.equal(inspect('/?anything=example').body,inspect('/').body);
});
test('static host policies forbid framing and prevent application network traffic except the worker',()=>{
 for(const [path,csp] of [['/',pagePolicy],['/index.html',pagePolicy],['/ai-worker.js',workerPolicy]]){
  const {headers}=inspect(path);
  assert.equal(headers['content-security-policy'],csp);
  assert.equal(headers['cache-control'],'no-store');
  assert.equal(headers['x-frame-options'],'DENY');
  assert.equal(headers['x-content-type-options'],'nosniff');
  assert.equal(headers['access-control-allow-origin'],undefined);
 }
 assert.ok(pagePolicy.includes("connect-src 'none'"));
 assert.ok(workerPolicy.includes('connect-src https://api.openai.com/v1/chat/completions;'));
});
test('Vercel policy matches application and worker, no shared secrets or service URLs configured',()=>{
 const config=JSON.parse(readFileSync('vercel.json'));
 assert.equal(config.outputDirectory,'dist');assert.equal(config.env,undefined);
 const generic=config.headers.find(r=>r.source==='/(.*)');
 assert.deepEqual(Object.fromEntries(generic.headers.map(x=>[x.key,x.value])),common);
 for(const [path,csp] of [['/',pagePolicy],['/index.html',pagePolicy],['/ai-worker.js',workerPolicy]]){
  const h=config.headers.find(h=>h.source===path).headers.find(h=>h.key.toLowerCase()==='content-security-policy');
  assert.equal(h.value,csp);
 }
});
