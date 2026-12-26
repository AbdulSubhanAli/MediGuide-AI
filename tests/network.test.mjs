import {planStream} from './stream-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {client,parseReport,consume,payload,urgent,langs,models} from '../src/core.js';
const visit={alias:'Ali',language:'Urdu',notes:'fictional note'};
const result={summary:'Notes',observations:['ABC'],questions:['What changed?'],preparation:['Bring list'],warning_signs:['General reminder']};
const key=n=>'sk-'+('fixture-'+n).repeat(4);
const ok=content=>Response.json({choices:[{finish_reason:'stop',message:{content}}]});
const completion=(text,finish_reason=null)=>'data: '+JSON.stringify({choices:[{delta:{content:text},finish_reason}]})+'\r\n\r\n';
const sse=completion('آداب ')+completion('हिन्दी','stop')+'data: [DONE]\n\n';
test('no operator fallback even with environment value, no network when missing or malformed',async()=>{
 const old=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY=key('env');
 let calls=0;
 try{
  const c=client(()=>{calls++});
  await assert.rejects(c.report(visit,models[0]),/own OpenAI/);
  await assert.rejects(c.full(visit,result,models[0],()=>{}),/own OpenAI/);
  for(const bad of ['', 'wrong',key('a')+'\nSecret', 'sk-admin-'+('X'.repeat(20))])await assert.rejects(c.connect(bad,models[0]));
  assert.equal(calls,0);
 }finally{if(old===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=old}
});
test('two visitors have independent credentials; only OpenAI gets the authorization header',async()=>{
 const log=[];
 const fetch=async(url,init)=>{
  const body=JSON.parse(init.body);
  log.push({url,init,body});
  return body.response_format?planStream(result):body.stream?new Response(sse):ok('OK');
 };
 const a=client(fetch),b=client(fetch);
 await a.connect(key('A'),models[0]);assert.equal(b.connected,false);
 await b.connect(key('B'),models[1]);
 await assert.rejects(a.connect(key('other'),models[0]));
 assert.deepEqual(await a.report(visit,models[0]),result);
 assert.equal(await b.full(visit,result,models[1],()=>{}),'آداب हिन्दी');
 a.disconnect();assert.equal(a.connected,false);assert.equal(b.connected,true);
 await assert.rejects(a.report(visit,models[0]));b.disconnect();
 assert.deepEqual(log.map(x=>x.init.headers.Authorization),['A','B','A','B'].map(n=>'Bearer '+key(n)));
 for(const [i,{url,init,body}] of log.entries()){
  assert.equal(url,'https://api.openai.com/v1/chat/completions');
  assert.equal(init.method,'POST');assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');
  assert.equal(init.cache,'no-store');assert.equal(init.referrerPolicy,'no-referrer');
  assert.equal(body.store,false);assert.ok(!init.body.includes('fixture-'));
  assert.equal(init.body.includes(visit.notes),i>1);
  if(i>1)assert.equal(JSON.parse(body.messages.at(-1).content).intake.alias,visit.alias);
 }
});
test('all language/model pairs use strict outputs and separated untrusted context',()=>{
 for(const language of langs)for(const model of models){
  const p=payload('report',model,{...visit,language});
  assert.equal(p.response_format.json_schema.strict,true);assert.equal(p.stream,true);assert.ok(p.stream_options.include_usage);
  assert.equal(p.response_format.json_schema.schema.additionalProperties,false);
  assert.ok(p.messages[0].content.includes(language));assert.ok(!p.messages[0].content.includes(visit.notes));
 }
 assert.throws(()=>payload('report','unlisted',visit));
 assert.throws(()=>payload('report',models[0],{language:'not supported'}));
});
test('bad or unexpected schemas are refused without manufacturing a result',()=>{
 for(const obj of [null,{}, {...result,summary:''},{...result,questions:['']},{...result,other:[]},{...result,summary:'x'.repeat(2401)}]){
  assert.throws(()=>parseReport(JSON.stringify(obj)));
 }
 assert.throws(()=>parseReport('not json'));
});
test('SSE survives UTF-8 byte boundaries and rejects truncation and refusal',async()=>{
 const stream=new ReadableStream({start(c){for(const b of new TextEncoder().encode(sse))c.enqueue(Uint8Array.of(b));c.close()}});
 const chunks=[];assert.equal(await consume(stream,s=>chunks.push(s)),'آداب हिन्दी');
 assert.deepEqual(chunks,['آداب ','آداب हिन्दी']);
 for(const text of [completion('test'),sse.replace('[DONE]',''),completion('bad','length'), 'data: {"choices":[{"delta":{"refusal":"no"}}]}\n\n', 'data: {not-json}\n\n']){
  await assert.rejects(consume(new Response(text).body,()=>{}),/incomplete/);
 }
});
test('provider rejection clears expired credential and does not echo confidential strings',async()=>{
 let n=0;
 const c=client(async()=>n++?new Response('sensitive body '+key('A'),{status:401}):ok('OK'));
 await c.connect(key('A'),models[0]);
 await assert.rejects(c.report(visit,models[0]),e=>/rejected/.test(e.message)&&!e.message.includes('fixture-'));
 assert.equal(c.connected,false);
 const offline=client(async()=>{throw new Error('secret')});
 await assert.rejects(offline.connect(key('A'),models[0]),e=>!e.message.includes('secret'));
});
test('disconnection aborts an in-flight operation and no second send can race it',async()=>{
 const c=client((url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason))));
 const verifying=c.connect(key('A'),models[0]);
 await assert.rejects(c.connect(key('B'),models[0]),/already running/);
 c.disconnect();await assert.rejects(verifying,/cancelled/);assert.equal(c.connected,false);
});
test('local precaution prompt has a few tested English and multilingual phrases',()=>{
 for(const t of ['Chest pain Shortness of breath','severe chest pain','سانس نہیں آ','لا أستطيع التنفس','सांस नहीं आ','no puedo respirar','keine Luft'])assert.ok(urgent(t,3));
 assert.equal(urgent('Runny nose',3),false);
});
test('unexpected text in a successful verification response is not an access grant',async()=>{
 const c=client(async()=>ok('Some unexpected response'));
 await assert.rejects(c.connect(key('X'),models[0]));assert.equal(c.connected,false);
});
test('organization service keys are not personal access keys',async()=>{
 let calls=0;
 const c=client(async()=>{calls++;return ok('OK')});
 await assert.rejects(c.connect('sk-svcacct-'+'Q'.repeat(24),models[0]));
 assert.equal(calls,0);assert.equal(c.connected,false);
});
test('verification is a minimal request with no history, and all supported models use the same strict schema',()=>{
 for(const model of models){
  const check=payload('verify',model,visit,result);
  assert.deepEqual(check.messages,[{role:'user',content:'Reply with OK only.'}]);
  assert.equal(check.store,false);assert.equal(check.stream,undefined);
  const report=payload('report',model,visit);
  assert.ok(report.response_format.json_schema.strict);assert.equal(report.store,false);
  assert.throws(()=>payload('verify','not-an-allowed-model'));
 }
});
test('requests use short caps and omit redundant generated content from the brief',()=>{
 for(const model of models){
  assert.equal(payload('verify',model).max_completion_tokens,16);
  const plan=payload('report',model,visit);
  assert.equal(plan.max_completion_tokens,640);
  assert.match(plan.messages[0].content,/90 words/);
  const brief=payload('full',model,visit,result);
  assert.match(brief.messages[0].content,/50 words/);
  assert.equal(brief.max_completion_tokens,320);assert.ok(brief.stream_options.include_usage);
  assert.deepEqual(JSON.parse(brief.messages.at(-1).content),{intake:visit,prior:{questions:result.questions}});
 }
});
test('rejected economy models do not trigger hidden retry or fallback',async()=>{
 const tried=[];const c=client(async(_,init)=>{
  tried.push(JSON.parse(init.body).model);return new Response(null,{status:404});
 });
 await assert.rejects(c.connect(key('a'),'gpt-5.4-nano'),/available/);
 assert.deepEqual(tried,['gpt-5.4-nano']);assert.ok(!c.connected);
});
test('token counts reject untrusted values and never carry over from a previous call',async()=>{
 const mocks=[{prompt_tokens:12,completion_tokens:1},{prompt_tokens:-1,completion_tokens:9},null];
 const c=client(async()=>mocks.length===3?Response.json({usage:mocks.shift(),choices:[{finish_reason:'stop',message:{content:'OK'}}]}):planStream(result,mocks.shift()));
 await c.connect(key('a'),models[0]);assert.deepEqual(c.lastUsage,{input:12,output:1});
 await c.report(visit,models[0]);assert.equal(c.lastUsage,null);
 await c.report(visit,models[0]);assert.equal(c.lastUsage,null);
});
test('all 42 language and model combinations have a short brief without resending summaries',()=>{
 for(const language of langs)for(const model of models){
  const b=payload('full',model,{...visit,language},{...result,questions:['A','B','C','D']});
  const message=JSON.parse(b.messages[1].content);
  assert.equal(message.intake.language,language);
  assert.deepEqual(message.prior,{questions:['A','B']});assert.equal(b.max_completion_tokens,320);
 }
});
