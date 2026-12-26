import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {visitPDF} from '../src/pdf.js';

const sample={
 date:'2026-12-01T08:45:00Z',model:'gpt-5.4-nano',
 input:{alias:'Test user',age:29,severity:2,gender:'Prefer not to say',
  symptoms:['Cough'],duration:'1–3 days',language:'English',
  notes:'Appointment memo',changes:'Noticed yesterday',visit:'2027-01-08',questions:'Next steps?'},
 report:{summary:'Fictional example',observations:['An observation'],questions:['What should I record?'],
  preparation:['Bring notes'],warning_signs:['Safety reminder']},
 brief:'My completed brief.'
};
async function readPDF(file){
 assert.equal(file.type,'application/pdf');
 const raw=Buffer.from(await file.arrayBuffer()).toString('latin1');
 assert.ok(raw.startsWith('%PDF-1.4'));
 const start=Number(raw.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
 assert.ok(raw.startsWith('xref\n',start));
 const lines=raw.slice(start).split('\n'),count=Number(lines[1].split(' ')[1]);
 for(let i=1;i<count;i++){
  const offset=Number(lines[2+i].slice(0,10));
  assert.ok(raw.startsWith(i+' 0 obj\n',offset));
 }
 return raw;
}
function words(raw){
 return [...raw.matchAll(/<([0-9a-f]+)> Tj/g)].map(m=>Buffer.from(m[1],'hex').toString('latin1')).join(' ');
}
test('direct PDF is a real single-page document with the agenda, notes, summary and saved brief',async()=>{
 const raw=await readPDF(visitPDF(sample));assert.ok(raw.includes('/Count 1 '));
 const text=words(raw);
 for(const s of [sample.input.notes,sample.input.changes,sample.input.questions,sample.report.summary,sample.brief,'Page 1 of 1','For visit planning, not diagnosis.'])assert.ok(text.includes(s));
});
test('the PDF writer wraps long data, numbers its pages and never interprets submitted PDF syntax',async()=>{
 const payload=') /OpenAction /JS (';
 const raw=await readPDF(visitPDF({...sample,input:{...sample.input,extra:'Q'.repeat(680),
  notes:'A long line. '.repeat(90)+payload},brief:'a detailed note '.repeat(250)+'ENDMARK'}));
 const count=Number(raw.match(/\/Count (\d+)/)[1]);
 assert.ok(count>1);
 assert.doesNotMatch(raw,/\/OpenAction|\/JS /);
 const text=words(raw);
 assert.ok(text.includes('ENDMARK'));
 for(let i=1;i<=count;i++)assert.ok(text.includes('Page '+i+' of '+count));
});
test('unsupported Unicode rendering fails closed rather than handing back mislabeled text',()=>{
 assert.throws(()=>visitPDF({...sample,brief:'اردو العربية हिन्दी'},()=>({getContext:()=>null})),/Drawing unavailable/);
});
const html=readFileSync('dist/index.html','utf8');
function clickHarness(){
 // Exercise the production controller with a minimal DOM adapter, not a test-only export routine.
 const received=[],nodes={},state={live:true,prints:0};
 const node=()=>({
  value:'',checked:false,children:[],classList:{toggle(){}},selectedOptions:[{textContent:'Example'}],
  append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},
  addEventListener(k,fn){this['on'+k]=fn},querySelectorAll(){return []},
  setAttribute(){},reset(){},remove(){},scrollIntoView(){},click(){received.push([this.download,this.href])}
 });
 const get=id=>nodes[id]??=node();
 get('form').elements={namedItem:get};
 const doc={getElementById:get,createElement:node,createTextNode:t=>t,body:node(),fonts:{load:()=>Promise.resolve([])}};
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('\nboot();','\nglobalThis.mount=mountWorkspace;')
  .replace('form.reset();busy();','records=[saved];active=saved;showReport();showHistory();');
 const ctx={TextEncoder,TextDecoder,Blob,URL:{createObjectURL:f=>f},document:doc,window:{print(){state.prints++},scrollTo(){}},
  setTimeout:()=>{},saved:structuredClone(sample)};
 runInNewContext(script,ctx);
 ctx.mount({},sample.model,()=>{},()=>state.live);
 const buttons=get('rows').children[0].children.at(-1).children;
 return {get,doc,state,received,action:label=>buttons.find(b=>b.textContent===label).onclick()};
}
test('Visit plan and Journal download PDF without printing; Print and TXT are distinct actions',async()=>{
 assert.match(html,/id="downloadPdf" hidden>Download PDF</);
 assert.ok(!html.includes('Print / Save PDF'));
 const {get,state,received,action}=clickHarness();
 await get('downloadPdf').onclick();await action('Download PDF');
 assert.equal(state.prints,0);assert.equal(received.length,2);
 for(const [name,file] of received){
  assert.equal(name,'MediGuide-Visit-2026-12-01.pdf');
  assert.ok(words(await readPDF(file)).includes(sample.brief));
 }
 get('print').onclick();action('Print');
 assert.equal(state.prints,2);assert.equal(received.length,2);
 get('download').onclick();action('Download TXT');
 for(const [name,file] of received.slice(2)){
  assert.match(name,/\.txt$/);assert.match(file.type,/^text\/plain/);
 }
 assert.equal(received.length,4);
});
test('ending a session while export fonts load cancels the download',async()=>{
 const {get,state,received}=clickHarness();
 const job=get('downloadPdf').onclick();state.live=false;await job;
 assert.equal(received.length,0);
});
test('a font failure offers a Print fallback without initiating an unwanted download',async()=>{
 const {get,doc,state,received}=clickHarness();
 doc.fonts.load=()=>Promise.reject(new Error('Unavailable'));
 await get('downloadPdf').onclick();
 assert.match(get('feedback').textContent,/Save as PDF/);
 assert.equal(received.length,0);assert.equal(state.prints,0);
});
