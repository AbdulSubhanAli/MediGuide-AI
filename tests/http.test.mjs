import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {handler} from '../server/handler.mjs';
import {pagePolicy,workerPolicy} from '../server/headers.mjs';

test('real loopback HTTP serves the exact compiled bytes and policies',async()=>{
 const server=createServer(handler);
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const root='http://127.0.0.1:'+server.address().port;
  for(const [path,file,policy] of [['/','index.html',pagePolicy],['/ai-worker.js','ai-worker.js',workerPolicy]]){
   const response=await fetch(root+path);
   assert.equal(response.status,200);
   assert.equal(response.headers.get('content-security-policy'),policy);
   assert.equal(response.headers.get('cache-control'),'no-store');
   assert.equal(response.headers.get('set-cookie'),null);
   assert.equal(await response.text(),readFileSync('dist/'+file,'utf8'));
  }
  assert.deepEqual(await (await fetch(root+'/healthz')).json(),{status:'ok'});
  assert.equal((await fetch(root+'/',{method:'POST'})).status,405);
 }finally{server.closeAllConnections();server.close()}
});

import {verifySite} from '../scripts/verify-site.mjs';
test('post-deploy verifier checks only two public files and detects release mismatches',async()=>{
 const server=createServer(handler);
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const calls=[];
  await verifySite(origin,(url,opts)=>{
   assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert.equal(opts.headers,undefined);
   calls.push(url);return fetch(url,opts);
  });
  assert.deepEqual(calls,[origin+'/',origin+'/ai-worker.js']);
  await assert.rejects(verifySite(origin,async(url,opts)=>{
    const r=await fetch(url,opts);
    return new Response('Not the build',{headers:r.headers});
  }),/differs/);
  await assert.rejects(verifySite(origin,async(url,opts)=>{
    const r=await fetch(url,opts),headers=new Headers(r.headers);headers.delete('content-security-policy');
    return new Response(r.body,{headers});
  }),/security policy/);
 }finally{server.close();server.closeAllConnections()}
});
test('post-deploy verifier will not send credentials or use remote plaintext HTTP',async()=>{
 let requests=0;
 for(const u of ['http://example.org','https://visitor@example.org','https://example.org/?q=x','https://example.org/key']){
  await assert.rejects(verifySite(u,()=>requests++));
 }
 assert.equal(requests,0);
});
