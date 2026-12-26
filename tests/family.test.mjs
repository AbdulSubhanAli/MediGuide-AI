import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {ageLabel,intakeIssue,childVisit,allowAdultAI,parentNotes,careFor} from '../src/care.js';
import {outbound,reportText} from '../src/visit.js';
import {payload,models,symptoms} from '../src/core.js';
import {visitPDF} from '../src/pdf.js';
const intake={alias:'AB',age:18,duration:'1–3 days',language:'English',symptoms:['Cough'],severity:4};
const minor={...intake,age:17,share:true};
const html=readFileSync('dist/index.html','utf8');

test('identity is required while allowing initials and non-Latin names',()=>{
 assert.match(html,/name="alias" required/);
 assert.match(html,/name="age" min="0"[^>]*required/);
 for(const alias of ['','    ','1234','name@example.org'])assert.ok(intakeIssue({...intake,alias},true));
 for(const alias of ['A. B.','علی','रवि'])assert.equal(intakeIssue({...intake,alias},false),'');
 for(const age of [-1,126,null,undefined,12.5,Infinity])assert.ok(intakeIssue({...intake,age},true));
 assert.equal(intakeIssue(intake,false),'');
 assert.equal(allowAdultAI(intake),true);
});
test('ages zero to seventeen require adult guardian, including newborn and eleven months',()=>{
 for(const age of [0,1,2,10,17]){
  const f={...minor,age,...(age===0?{months:5}:{})};
  assert.ok(childVisit(f));assert.ok(intakeIssue(f,false));assert.equal(intakeIssue(f,true),'');
 }
 for(const months of [undefined,null,-1,1.2,12])assert.ok(intakeIssue({...minor,age:0,months},true));
 assert.equal(ageLabel({age:0,months:0}),'Under 1 month');
 assert.equal(ageLabel({age:0,months:11}),'11 months');
 assert.equal(ageLabel({age:1}),'1 year');
});
test('neither full sharing nor ordinary sharing can forward a child or unconfirmed age',()=>{
 for(const age of [0,6,17,null,undefined]){
  for(const share of [true,false])assert.throws(()=>outbound({...minor,share,age}));
 }
 for(const mode of ['report','full']){
  for(const model of models)assert.throws(()=>payload(mode,model,minor,{questions:[]}),/device/);
  assert.throws(()=>payload(mode,models[0],{...intake,months:0}),/device/);
 }
 const minimal=outbound(intake);
 assert.ok(!('age' in minimal||'alias' in minimal));
 assert.equal(outbound({...intake,share:true}).alias,'AB');
});
test('breathlessness takes precedence over routine comfort guidance at any discomfort score',()=>{
 for(const age of [0,5,17,18,50]){
  for(const severity of [1,4,9]){
   const guide=careFor({...intake,age,severity,symptoms:['Cough','Runny nose','Sore throat','Shortness of breath']});
   assert.ok(guide.stop);assert.match(guide.lines.join(),/emergency/i);
   assert.doesNotMatch(guide.lines.join(),/honey|humidifier/i);
  }
 }
 assert.ok(careFor({...intake,extra:'I am short of breath'}).stop);
 assert.ok(careFor({...minor,extra:'سانس لینے میں دشواری'}).stop);
 assert.ok(careFor({...intake,symptoms:['Chest pain']}).stop);
});
test('infant fever, fever and rash, and severe symptoms suppress routine tips',()=>{
 assert.ok(careFor({...minor,age:0,months:1,symptoms:['Fever']}).stop);
 assert.ok(careFor({...minor,symptoms:['Fever','Skin rash']}).stop);
 assert.ok(careFor({...minor,notes:'hard to wake'}).stop);
 assert.doesNotMatch(careFor({...intake,severity:9}).lines.join(),/honey|humidifier/i);
 const baby=careFor({...minor,age:0,months:9});
 assert.ok(baby.lines.some(x=>x.includes('Do not give honey')));
 assert.doesNotMatch(baby.lines.join(),/honey can/i);
 assert.match(careFor({...minor,age:1}).lines.join(),/honey can/i);
});
test('each common selection has a local warning or a home guide with only specific NHS or CDC links',()=>{
 for(const label of symptoms){
  const g=careFor({...intake,symptoms:[label]});
  assert.ok(g.lines.length);
  assert.ok(g.sources.length,label);
  for(const [,url] of g.sources)assert.match(url,/^https:\/\/www\.(nhs\.uk|cdc\.gov)\//);
 }
 assert.equal(careFor({...intake,symptoms:[]}),null);
 assert.ok(careFor({...intake,symptoms:['Cough','Sore throat','Runny nose']}).lines.some(x=>x.includes('saline')));
});
test('guardian notes include care, age and name in both TXT and PDF, not a fabricated AI reply',async()=>{
 const input={...minor,notes:'Bring notebook',age:0,months:8,questions:'What should I monitor?'};
 const r={input,model:'local',date:'2026-12-01T05:04:12Z',report:parentNotes(input),brief:''};
 const txt=reportText(r);
 const bytes=Buffer.from(await visitPDF(r).arrayBuffer()).toString('latin1');
 const pdf=[...bytes.matchAll(/<([0-9a-f]+)> Tj/g)].map(m=>Buffer.from(m[1],'hex').toString('latin1')).join(' ');
 for(const output of [txt,pdf])for(const s of ['AB','8 months','Home care for mild symptoms','Bring notebook','What should I monitor?','No AI'])assert.ok(output.includes(s),s);
});

function mount(){
 const saved={},calls=[];
 const node=()=>({value:'',checked:false,children:[],classList:{toggle(){}},selectedOptions:[{textContent:'Model'}],
  append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},
  addEventListener(k,fn){this['on'+k]=fn},querySelectorAll(){return []},setAttribute(){},reset(){},
  showModal(){this.open=true},close(){this.open=false}});
 const get=id=>saved[id]??=node();
 get('form').elements={namedItem:get};
 const doc={getElementById:get,createElement:node,createTextNode:t=>t,body:node()};
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1].replace('\nboot();','\nglobalThis.mount=mountWorkspace;');
 const ctx={TextEncoder,TextDecoder,Blob,document:doc,window:{scrollTo(){}},crypto:webcrypto,btoa,atob,queueMicrotask};
 runInNewContext(script,ctx);
 ctx.mount({report(){calls.push('report')},full(){calls.push('full')}},models[0],()=>{},()=>true);
 get('alias').value='AB';get('severity').value='3';get('duration').value='1–3 days';get('language').value='English';
 get('choices').children[1].children[0].checked=true;
 return {get,calls,submit:()=>get('form').onsubmit({preventDefault(){}}),edit:()=>get('form').oninput()};
}
test('actual bundled form uses guardian mode, never opens AI consent, and keeps a completed plan',async()=>{
 const {get,calls,submit,edit}=mount();
 get('share').checked=true;get('age').value='17';edit();
 assert.ok(get('aiOptions').hidden);assert.ok(!get('share').checked);assert.ok(get('guardian').required);
 submit();assert.match(get('formStatus').textContent,/guardian/);
 get('guardian').checked=true;submit();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(get('results').hidden,false);
 assert.equal(get('planCare').hidden,false);
 assert.equal(get('briefBox').hidden,true);
 assert.ok(!get('consent').open);
 assert.match(get('feedback').textContent,/on this device/);
 await get('extend').onclick();assert.deepEqual(calls,[]);
});
test('switching patient age clears consent, hides months and still needs adult review',()=>{
 const {get,calls,edit,submit}=mount();
 get('age').value='0';edit();assert.ok(get('months').required);
 get('months').value='3';get('guardian').checked=true;edit();
 get('age').value='18';edit();assert.equal(get('months').value,'');
 assert.equal(get('guardian').checked,false);assert.equal(get('aiOptions').hidden,false);
 submit();assert.ok(get('consent').open);assert.ok(get('sendNow').disabled);assert.deepEqual(calls,[]);
});
test('shortness of breath stops the form and hides the cold card',()=>{
 const {get,calls,edit,submit}=mount();
 get('age').value='18';edit();assert.equal(get('liveCare').hidden,false);
 get('choices').children[4].children[0].checked=true;edit();
 assert.equal(get('submit').disabled,true);assert.equal(get('liveCare').hidden,true);
 assert.match(get('urgent').textContent,/urgent medical help/i);
 submit();assert.ok(!get('consent').open);assert.deepEqual(calls,[]);
});
