import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {sessionWindow} from '../src/session.js';
import {PublicError,models} from '../src/shared.js';
const source=readFileSync('src/gate.js','utf8');
function page({framed=false,secure=true,protocol='https:',clock=()=>Date.UTC(2026,11,26)}={}){
 let now=0,disposeCount=0;
 const timers=new Map(),events={},workers=[],controls={};
 const on=(event,fn)=>events[event]=fn;
 const win={addEventListener:on,isSecureContext:secure,scrollTo(){}};
 win.top=framed?{}:win;
 const node=name=>controls[name]??=( {value:'',hidden:false,children:[],focus(){},classList:{toggle(){}},
  content:{cloneNode(){return {}}},replaceChildren(...nodes){this.children=nodes}} );
 const select=node('authModel');
 select.options=models.map(value=>({value,disabled:false}));select.value=models[0];
 const doc={getElementById:node,addEventListener:on,querySelectorAll:()=>[]};
 const build=(factory,onLoss)=>{
  const api={connected:false,disconnect(){api.connected=false},
   connect(){return new Promise((ok,fail)=>{
    api.finish=()=>{api.connected=true;ok(true)};
    api.refuse=()=>fail(new PublicError('Rejected'));
   })},
   lose(){api.connected=false;onLoss()}};
  workers.push(api);return api;
 };
 const context={Date:{now:clock,UTC:Date.UTC},window:win,document:doc,location:{protocol},Worker:class{},crypto:{subtle:{}},
  PublicError,isolatedClient:build,sessionWindow:()=>sessionWindow(()=>now),
  setTimeout(fn,ms){timers.set(fn,now+ms);return fn},clearTimeout:fn=>timers.delete(fn),
  mountWorkspace(api){assert.ok(api.connected);return ()=>disposeCount++}};
 runInNewContext(source,context);
 return {node,workers,events,get disposed(){return disposeCount},
  get open(){return node('gate').hidden&&node('workspace').children.length===1},
  start(){node('secret').value='synthetic request';return node('verify').onclick()},
  advance(t,run=true){
   now+=t;if(run)for(const [fn,deadline] of [...timers])if(now>=deadline){timers.delete(fn);fn()}
  }
 };
}
test('insecure, embedded and local file contexts cannot request a key',async()=>{
 for(const opts of [{framed:true},{secure:false},{protocol:'file:'}]){
  const p=page(opts);assert.ok(p.node('secret').disabled);await p.start();
  assert.equal(p.workers.length,0);assert.ok(!p.open);
 }
});
test('cancel, delayed success and rejected verification never release the workspace',async()=>{
 const p=page();await p.node('verify').onclick();assert.equal(p.workers.length,0);
 const stale=p.start();assert.equal(p.node('secret').value,'');assert.ok(!p.open);
 p.node('stopVerify').onclick();const next=p.start();
 p.workers[0].finish();await stale;assert.ok(!p.open);assert.ok(!p.workers[0].connected);
 p.workers[1].refuse();await next;assert.ok(!p.open);assert.equal(p.node('keyStatus').textContent,'Rejected');
});
test('the first interaction after a throttled idle timer is suppressed; stale workers cannot log out a new visitor',async()=>{
 const p=page();const initial=p.start();p.workers[0].finish();await initial;assert.ok(p.open);
 p.advance(785000);assert.ok(!p.node('expiry').hidden);
 p.advance(116000,false);let suppressed=false;
 p.events.click({stopImmediatePropagation(){suppressed=true}});
 assert.ok(suppressed);assert.ok(!p.open);assert.equal(p.disposed,1);assert.ok(!p.workers[0].connected);
 const next=p.start();p.workers[1].finish();await next;p.workers[0].lose();assert.ok(p.open);
 p.workers[1].lose();assert.ok(!p.open);assert.equal(p.disposed,2);
});
test('page exit locks the vault and unused key input times out without making a call',async()=>{
 const p=page();p.node('secret').value='unused';p.node('secret').oninput();
 p.advance(60000);assert.equal(p.node('secret').value,'');assert.equal(p.workers.length,0);
 const start=p.start();p.workers[0].finish();await start;p.events.pagehide();p.events.pageshow();
 assert.ok(!p.open);assert.equal(p.disposed,1);assert.ok(!p.workers[0].connected);
});

test('the model picker identifies retirement dates before confirmation without making any requests',()=>{
 const p=page(),select=p.node('authModel'),hint=p.node('modelNote');
 assert.equal(select.value,'gpt-5.4-nano');
 assert.match(hint.textContent,/April 1, 2027/);
 for(const id of models){
  select.value=id;select.onchange();
  if(id.startsWith('gpt-4'))assert.match(hint.textContent,/January 14, 2027/);
  if(id==='gpt-5.4-mini')assert.match(hint.textContent,/reasoning off/);
 }
 assert.equal(p.workers.length,0);
});
test('the picker disables retired options and blocks stale selections instead of silently sending to another model',async()=>{
 let today=Date.UTC(2027,0,14);
 const opts={clock:()=>today},p=page(opts),select=p.node('authModel');
 assert.deepEqual(select.options.filter(o=>!o.disabled).map(o=>o.value),['gpt-5.4-nano','gpt-5.4-mini']);
 today=Date.UTC(2027,3,1);
 await p.start();assert.equal(p.workers.length,0);assert.match(p.node('keyStatus').textContent,/another model/);
 const fresh=page(opts).node('authModel');
 assert.equal(fresh.value,'gpt-5.4-mini');
 assert.deepEqual(fresh.options.filter(o=>!o.disabled).map(o=>o.value),['gpt-5.4-mini']);
});
