import test from 'node:test';
import assert from 'node:assert/strict';
import {reportText,outbound,journalFilter,findMatch,isSensitive,looksIdentifying,formatCalendar} from '../src/visit.js';
import {payload} from '../src/core.js';
const entry={alias:'Fictional',severity:4,age:38,gender:'Female',duration:'1–3 days',language:'English',symptoms:['Cough'],
 extra:'private text',questions:'Question A\nQuestion B',notes:'private notes',visit:'2027-02-05',changes:'Changed locally',conditions:'Not shared',medications:'Specific'};
test('report combines the personal agenda, notes and completed multilingual brief',()=>{
 const row={input:entry,model:'gpt-4o-mini',date:new Date().toISOString(),report:{summary:'Test',observations:['Details'],questions:['AI question'],preparation:['Prepare'],warning_signs:['Reminder']},brief:'آداب नमस्ते العربية'};
 const result=reportText(row);
 for(const field of [row.brief,entry.notes,entry.changes,entry.questions,'AI question','not diagnosis'])assert.ok(result.includes(field));
 assert.equal(formatCalendar(''), '');assert.ok(formatCalendar(entry.visit).includes('2027'));
});
test('minimal sharing excludes every free-text field, alias and age from both calls',()=>{
 const shared=outbound(entry);
 assert.deepEqual(shared,{symptoms:['Cough'],duration:'1–3 days',language:'English',severity:4});
 for(const op of ['report','full']){
  const wire=JSON.stringify(payload(op,'gpt-4o-mini',shared,{summary:'structured'}));
  for(const k of ['alias','extra','notes','visit','changes','questions','medications','conditions'])assert.ok(!wire.includes(entry[k]));
 }
});
test('expanded sharing is opt-in and never includes the agenda or credential-like properties',()=>{
 const shared=outbound({...entry,secret:'secret-field',share:true});
 assert.equal(shared.notes,entry.notes);assert.equal(shared.alias,entry.alias);
 for(const k of ['visit','changes','questions','secret','share'])assert.equal(Object.hasOwn(shared,k),false);
 assert.ok(isSensitive('sk-'+'X'.repeat(45)));
 assert.ok(looksIdentifying('me@example.org'));assert.ok(looksIdentifying('123 456 7890'));
});
test('timeline selects only the requested person and period, newest first',()=>{
 const now=Date.UTC(2026,11,25);
 const rows=[['A',10],['A',2],['A',0],['B',1]].map(([alias,n])=>({input:{alias},date:new Date(now-n*86400000).toISOString()}));
 assert.deepEqual(journalFilter(rows,'A',7,now),[rows[2],rows[1]]);
 assert.equal(journalFilter(rows,null,0,now).length,4);assert.deepEqual(journalFilter(rows,'B',7,now),[rows[3]]);
});
test('AI cache is exact, not used for local visits, and expires in 24 hours',()=>{
 const m='gpt-4o-mini',now=Date.now(),r={input:entry,date:new Date(now).toISOString(),model:m};
 assert.equal(findMatch([r],entry,m,now),r);
 for(const [input,model,t] of [[entry,'local',now],[{...entry,notes:'change'},m,now],[entry,m,now+86400000],[entry,'gpt-4.1',now]]){
  assert.equal(findMatch([r],input,model,t),undefined);
 }
});
