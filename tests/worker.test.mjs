import {planStream} from './stream-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {isolatedClient} from '../src/connector.js';
const script=readFileSync('dist/ai-worker.js','utf8');
const key=id=>'sk-'+('offline-'+id).repeat(4);
const model='gpt-4o-mini';
const record={summary:'Fictional case',observations:['Reported symptoms'],questions:['Question'],preparation:['Bring notes'],warning_signs:['Reminder']};
const intake={language:'English',symptoms:['Fever']};
function fakeWorker(fetch,wire=[]){
 // Simulate the structured-clone message boundary around the actual compiled worker.
 let dead=false;
 const w={terminate(){dead=true},postMessage(data){const input=structuredClone(data);queueMicrotask(()=>{if(!dead)self.onmessage({data:input})})}};
 const self={postMessage(data){const clone=structuredClone(data);wire.push(clone);queueMicrotask(()=>{if(!dead)w.onmessage({data:clone})})}};
 runInNewContext(script,{self,fetch,AbortController,setTimeout,clearTimeout,TextDecoderStream});
 return w;
}
function reply(message){return Response.json({choices:[{finish_reason:'stop',message:{content:message}}]})}
test('compiled worker, two isolated tabs, consent payload, streaming and disconnection',async()=>{
 const wire=[],calls=[];
 const network=async(url,init)=>{
  const body=JSON.parse(init.body);calls.push([init.headers.Authorization,body]);
  if(body.response_format)return planStream(record,{prompt_tokens:140,completion_tokens:30});
  if(body.stream)return new Response('data: {"choices":[{"delta":{"content":"Complete brief"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
  return reply('OK');
 };
 const a=isolatedClient(()=>fakeWorker(network,wire)),b=isolatedClient(()=>fakeWorker(network,wire));
 await a.connect(key('a'),model);assert.ok(a.connected);assert.ok(!b.connected);
 await assert.rejects(b.report(intake,model));
 await b.connect(key('b'),model);
 assert.deepEqual(await a.report(intake,model),record);
 const chunks=[];
 assert.equal(await b.full(intake,record,model,t=>chunks.push(t)),'Complete brief');
 assert.deepEqual(chunks,['Complete brief']);
 assert.deepEqual(calls.map(x=>x[0]),['a','b','a','b'].map(id=>'Bearer '+key(id)));
 assert.ok(!JSON.stringify(wire).includes('offline-'));
 a.disconnect();assert.ok(b.connected);assert.ok(!a.connected);await assert.rejects(a.report(intake,model));b.disconnect();
});
test('failure responses never return provider contents or retain rejected keys',async()=>{
 const c=isolatedClient(()=>fakeWorker(async()=>new Response('sensitive provider string',{status:401})));
 await assert.rejects(c.connect(key('b'),model),e=>e.message.includes('rejected')&&!e.message.includes('sensitive'));
 assert.ok(!c.connected);
});
test('cancelling terminates this worker and requires a fresh verification',async()=>{
 let terminated=false;const c=isolatedClient(()=>({postMessage(){},terminate(){terminated=true}}));
 const job=c.connect(key('a'),model);c.cancel();
 await assert.rejects(job,/stopped/);assert.ok(terminated);assert.ok(!c.connected);
});
test('worker launch failures do not fall back to any other provider',async()=>{
 const c=isolatedClient(()=>{throw new Error('blocked')});
 await assert.rejects(c.connect(key('a'),model),/cannot start/);
 assert.ok(!c.connected);
});
test('session loss locks the workspace exactly once after a 401 or 403',async()=>{
 for (const status of [401,403]){
  let calls=0,loss=0;
  const c=isolatedClient(()=>fakeWorker(async()=>calls++?new Response(null,{status}):reply('OK')),()=>loss++);
  await c.connect(key('a'),model);
  await assert.rejects(c.report(intake,model));assert.equal(c.connected,false);
  await assert.rejects(c.full(intake,record,model,()=>{}));c.disconnect();
  assert.equal(loss,1);assert.equal(calls,2);
 }
});
test('invalid handshake cannot mount the workspace',async()=>{
 for(const packet of [{connected:true},{connected:false,result:true},{connected:true,result:false}]){
  const c=isolatedClient(()=>({postMessage({id}){this.onmessage({data:{id,...packet}})},terminate(){}}));
  await assert.rejects(c.connect(key('a'),model));assert.equal(c.connected,false);
 }
});
test('cancelling generation preserves the session; retry requires a new explicit request',async()=>{
 let sent,step=0;
 const started=new Promise(resolve=>sent=resolve);
 const network=async(url,init)=>{
  step++;
  if(step===1)return reply('OK');
  if(step===2)return new Promise((resolve,reject)=>{
   init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true});sent();
  });
  return planStream(record);
 };
 const c=isolatedClient(()=>fakeWorker(network));
 await c.connect(key('a'),model);const job=c.report(intake,model);
 await started;c.cancel();await assert.rejects(job,/cancelled/);
 assert.equal(step,2);assert.ok(c.connected);
 assert.deepEqual(await c.report(intake,model),record);c.disconnect();
});
test('verified worker crash ends access even without another request',async()=>{
 let worker,locks=0;
 const c=isolatedClient(()=>worker=fakeWorker(async()=>reply('OK')),()=>locks++);
 await c.connect(key('a'),model);worker.onerror({});
 assert.equal(c.connected,false);assert.equal(locks,1);
 await assert.rejects(c.report(intake,model));assert.equal(locks,1);
});
test('economy models pass through the compiled worker with no reasoning and only validated token counts',async()=>{
 for(const id of ['gpt-5.4-nano','gpt-5.4-mini']){
  const calls=[],wire=[];
  const c=isolatedClient(()=>fakeWorker(async(_,init)=>{
   const body=JSON.parse(init.body);calls.push(body);
   if(body.response_format)return planStream(record,{prompt_tokens:140,completion_tokens:30});
  if(body.stream)return new Response('data: {"choices":[{"delta":{"content":"Visit brief"},"finish_reason":"stop"}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":91,"completion_tokens":13,"untrusted":"private-detail"}}\n\ndata: [DONE]\n\n');
   return Response.json({choices:[{finish_reason:'stop',message:{content:'OK'}}],
    usage:{prompt_tokens:15,completion_tokens:1,untrusted:'private-detail'}});
  },wire));
  await c.connect(key('z'),id);assert.deepEqual(c.lastUsage,{input:15,output:1});
  const r=await c.report(intake,id);assert.deepEqual(c.lastUsage,{input:140,output:30});
  assert.equal(await c.full(intake,r,id,()=>{}),'Visit brief');assert.deepEqual(c.lastUsage,{input:91,output:13});
  assert.ok(!JSON.stringify(wire).includes('private-detail'));
  assert.equal(calls.length,3);
  for(const call of calls){assert.equal(call.model,id);assert.equal(call.reasoning_effort,'none')}
  c.disconnect();assert.equal(c.lastUsage,null);
 }
});

test('plan streaming only exposes a progress signal until the whole response is valid',async()=>{
 const wire=[],signals=[];
 const c=isolatedClient(()=>fakeWorker(async(_,init)=>{
  const body=JSON.parse(init.body);
  if(!body.response_format)return reply('OK');
  assert.equal(body.stream,true);
  return planStream(record);
 },wire));
 await c.connect(key('z'),model);
 assert.deepEqual(await c.report(intake,model,(...args)=>signals.push(args)),record);
 assert.deepEqual(signals,[[]]);
 const interim=wire.filter(m=>m.receiving);
 assert.equal(interim.length,1);
 assert.deepEqual(Object.keys(interim[0]).sort(),['connected','id','receiving']);
 c.disconnect();
});
test('malformed plans never become a report or a canned fallback',async()=>{
 for(const res of [()=>planStream({summary:'Incomplete'}),()=>new Response('data: [DONE]\n\n')]){
  const c=isolatedClient(()=>fakeWorker(async(_,init)=>JSON.parse(init.body).response_format?res():reply('OK')));
  await c.connect(key('z'),model);
  await assert.rejects(c.report(intake,model),/incomplete/);
  assert.equal(c.lastUsage,null);
  c.disconnect();
 }
});
test('a verified key cannot be used with a different model in the same session',async()=>{
 let calls=0;
 const c=isolatedClient(()=>fakeWorker(async()=>{calls++;return reply('OK')}));
 await c.connect(key('z'),model);
 await assert.rejects(c.report(intake,'gpt-4.1'),/another model/);
 await assert.rejects(c.full(intake,record,'gpt-4.1',()=>{}),/another model/);
 assert.equal(calls,1);c.disconnect();
});
