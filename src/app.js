function mountWorkspace(api,sessionModel,lockSession,isActive){
// Browser controller. Nothing in this closure is exported into the page.
const $=id=>document.getElementById(id);
const root=$('workspace');
const find=selector=>Array.from(root.querySelectorAll(selector));

let local;
try{local=window.localStorage}catch{}
const journal=vault(local);
const form=$('form');
const verification=api.lastUsage;
const languageCodes={English:'en',Urdu:'ur',Arabic:'ar',Hindi:'hi',Spanish:'es',French:'fr',German:'de'};
const sections=['intake','results','history','stats'];
const displayName=r=>r.input.alias||'No name';
const sensitive=isSensitive;

let records=[],active=null,view='intake',expanded=false,stage='',epoch=0,confirmAction=null;
const el=(tag,text,klass)=>{
 const n=document.createElement(tag);if(text!==undefined)n.textContent=text;
 if(klass)n.className=klass;return n;
};
const action=(label,fn,klass)=>{
 const b=el('button',label,klass);b.type='button';b.addEventListener('click',fn);return b;
};
function status(id,text='',bad=false){
 const label=$(id);label.textContent=text;label.classList.toggle('bad',bad);
 if(id==='feedback')label.hidden=!text;
}
function failureText(err){return err instanceof PublicError?err.message:'This action could not be completed. Please retry.'}
function busy(mode=''){
 stage=mode;
 for(const n of find('nav button, #form input, #form textarea, #form button:not(#cancel), #form select, #new, #refreshPlan, #extend, #print, #downloadPdf, #download, .toPast, #unlock, #pass, #repeat, #clear, #follow, #vaultBtn, #rows button, #privacy')){
  n.disabled=Boolean(stage);
 }
 $('cancel').hidden=mode!=='report';$('cancelBrief').hidden=mode!=='brief';
 $('submit').textContent=mode==='report'?'Preparing plan…':'Review AI request';
 if(!mode){safety();if(view==='history')showHistory()}
}
function ask(message,fn){
 if(!isActive()||stage==='unlock')return;
 $('confirmText').textContent=message;confirmAction=fn;$('confirmBox').showModal();
}
$('confirmYes').onclick=()=>{const task=confirmAction;confirmAction=null;$('confirmBox').close();task?.()};
$('confirmBox').onclose=()=>{confirmAction=null};
find('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('privacy').onclick=()=>$('private').showModal();
function go(name){
 if(!isActive()||!sections.includes(name))return;
 view=name;status('feedback');
 for(const page of sections)$(page).hidden=page!==name;
 for(const b of find('nav [data-page]')){
  if(b.dataset.page===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 if(name==='results')showReport();
 else{$('refreshPlan').hidden=true;$('refreshPlan').onclick=null}
 if(name==='history')showHistory();
 if(name==='stats')showStats();
 window.scrollTo(0,0);
}
find('[data-page]').forEach(b=>b.onclick=()=>{if(!stage)go(b.dataset.page)});
find('.toForm').forEach(b=>b.onclick=()=>go('intake'));
find('.toPast').forEach(b=>b.onclick=()=>go('history'));
$('new').onclick=()=>{form.reset();go('intake')};

$('verifiedModel').textContent='Connected · '+$('authModel').selectedOptions[0].textContent;
if(verification)$('verifiedModel').textContent+=' · '+(verification.input+verification.output)+' verification tokens';
function end(){
 ask('End this session and clear the key, intake and reports from this tab? Unsaved entries will be lost. Encrypted history will be locked, not deleted.',()=>lockSession('Session ended. Your key and unsaved entries were cleared.'));
}
$('end').onclick=end;

// Keep the entire intake explicit; a selection cannot silently disappear on collapse.
const picks=symptoms.map((text,i)=>{
 const label=el('label'),input=el('input');input.type='checkbox';input.value=text;
 label.append(input,document.createTextNode(text));$('choices').append(label);
 return {label,input,i};
});
function readIntake(){
 const get=name=>form.elements.namedItem(name).value.trim();
 const age=get('age')?Number(get('age')):null;
 const months=age===0?{months:get('months')?Number(get('months')):null}:{};
 return {alias:get('alias'),age,...months,gender:get('gender'),
  symptoms:picks.filter(x=>x.input.checked).map(x=>x.input.value),extra:get('extra'),
  duration:get('duration'),severity:Number(get('severity')),conditions:get('conditions'),medications:get('meds'),
  notes:get('notes'),language:get('language'),changes:get('changes'),visit:get('visit'),questions:get('questions'),share:$('share').checked};
}
function displayCare(box,guide){
 box.hidden=!guide;
 const signature=JSON.stringify(guide);
 if(box.careKey===signature)return;
 box.careKey=signature;box.replaceChildren();
 if(!guide)return;
 box.classList.toggle('attention',guide.stop);
 box.append(el('h3',guide.title));
 const list=el('ul');
 for(const line of guide.lines)list.append(el('li',line));
 box.append(list);
 if(!guide.stop)box.append(el('p','General guidance, not a diagnosis. These tips cannot rule out serious illness.','muted'));
 if(guide.sources.length){
  const refs=el('div',undefined,'reading');
  for(const [name,url] of guide.sources){
   const a=el('a',name+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
   refs.append(a);
  }
  box.append(refs);
 }
}
function safety(){
 const f=readIntake(),child=childVisit(f),baby=f.age===0;
 const months=form.elements.namedItem('months');
 $('monthField').hidden=!baby;months.disabled=!baby||Boolean(stage);months.required=baby;
 if(!baby)months.value='';
 $('guardianPanel').hidden=$('childCost').hidden=!child;
 $('guardian').required=child;$('guardian').disabled=!child||Boolean(stage);
 if(!child)$('guardian').checked=false;
 $('aiOptions').hidden=child;
 $('share').disabled=child||Boolean(stage);
 if(child)$('share').checked=false;
 $('language').disabled=child||Boolean(stage);
 $('planTitle').textContent=child?'Prepare private notes':'Build your visit plan';
 const care=careFor(f),warn=Boolean(care?.stop);
 $('urgent').hidden=$('urgentReminder').hidden=!warn;
 const warning=warn?care.title+'. '+care.lines.join(' '):'';
 if($('urgent').textContent!==warning){
  $('urgent').textContent=warning;
  $('urgentReminder').textContent=warning;
 }
 displayCare($('liveCare'),warn?null:care);
 $('submit').disabled=Boolean(stage)||warn;
 if(!stage)$('submit').textContent=warn?'Planning paused':child?'Create private visit notes':'Review AI request';
 $('score').textContent=f.severity+' / 10';
 for(const x of picks)x.label.hidden=!expanded&&x.i>=8&&!x.input.checked;
 $('more').textContent=expanded?'Show fewer':'Show all symptoms';
 $('more').setAttribute('aria-expanded',String(expanded));$('all').hidden=!expanded;
 return warn;
}
$('more').onclick=()=>{expanded=!expanded;safety()};
function choose(val){picks.forEach(p=>p.input.checked=val);safety();status('formStatus')}
$('all').onclick=()=>choose(true);$('clearChoice').onclick=()=>choose(false);
form.oninput=()=>{status('formStatus');status('feedback');safety()};
form.onreset=()=>{
 expanded=false;$('context').open=false;status('formStatus');status('feedback');
 queueMicrotask(()=>{if(isActive())choose(false)});
};
$('cancel').onclick=$('cancelBrief').onclick=()=>api.cancel();
async function persist(){
 if(!isActive()||!journal.open)return '';
 try{await journal.save(records);return ''}
 catch{
  journal.lock();
  return 'Device history was not updated. This tab still contains the changes. Export them before closing. Check storage space or close other tabs.';
 }
}
function showSaveError(text){if(text){status('feedback',text,true);window.scrollTo(0,0)}}
function review(data,model,prior,send){
 if(!isActive())return;
 const panel=$('outbound');panel.replaceChildren();
 const labels={alias:'Name or initials',age:'Age',gender:'Gender',symptoms:'Symptoms',duration:'Duration',severity:'Discomfort (out of 10)',language:'Language',extra:'Other symptoms',medications:'Current medications',conditions:'Existing conditions',notes:'Doctor’s notes'};
 function lines(items,names){
  const dl=el('dl');
  for(const [k,v] of Object.entries(items)){
   const text=el('dd',Array.isArray(v)?v.join('\n'):String(v));text.dir='auto';dl.append(el('dt',names[k]||k),text);
  }
  panel.append(dl);
 }
 lines(data,labels);
 if(prior){panel.append(el('h3','Questions from your plan'));lines(prior,titles)}
 $('cost').textContent='Billable '+(prior?'visit brief':'summary')+' · '+model+' · Up to '+(prior?outputLimits.full:outputLimits.report)+' output tokens. Input billed separately by OpenAI.';
 $('agree').checked=false;$('sendNow').disabled=true;
 $('agree').onchange=()=>{$('sendNow').disabled=!$('agree').checked};
 $('sendNow').onclick=()=>{
  if(!isActive()||stage||!$('agree').checked||!$('consent').open)return;
  $('consent').close();send();
 };
 $('consent').onclose=()=>{if(epoch)return;panel.replaceChildren();$('agree').checked=false;$('sendNow').onclick=null};
 $('consent').showModal();$('consent').scrollTop=0;panel.scrollTop=0;
}
async function createCheck(data,model,shared){
 if(!isActive()||stage||!shared||!allowAdultAI(data)||careFor(data)?.stop)return;
 const session=epoch;busy('report');status('formStatus','Waiting for OpenAI…');
 try{
  const report=await api.report(shared,model,()=>{
   if(session===epoch&&isActive())status('formStatus','Receiving your plan from OpenAI…');
  });
  if(epoch!==session||!isActive())return;
  if(isSensitive(JSON.stringify(report)))throw new PublicError('Potential credential detected in response. No report saved.');
  const entry={id:to64(random(16)),date:new Date().toISOString(),input:data,report,model,brief:'',planUsage:api.lastUsage||null};
  records.unshift(entry);active=entry;
  const err=await persist();if(epoch!==session||!isActive())return;
  status('formStatus');go('results');status('feedback','Live AI response · Check for mistakes before sharing. '+(journal.open?'Saved to your encrypted journal.':'In this tab only. Use Journal to save on this device.'));showSaveError(err);
 }catch(e){if(epoch===session)status('formStatus',failureText(e),true)}
 finally{if(epoch===session&&isActive())busy()}
}
async function saveParentNotes(data){
 if(!isActive()||stage||!childVisit(data)||!$('guardian').checked||careFor(data)?.stop)return;
 const session=epoch;
 busy('local');
 try{
  const input={...data,share:false,language:'English'};
  const entry={id:to64(random(16)),date:new Date().toISOString(),input,report:parentNotes(input),model:'local',brief:''};
  records.unshift(entry);active=entry;
  const err=await persist();
  if(epoch!==session||!isActive())return;
  go('results');
  status('feedback','Parent or guardian notes · Prepared on this device. No child intake was sent to OpenAI. '+(journal.open?'Saved to your encrypted journal.':'In this tab only.'));
  showSaveError(err);
 }catch{if(epoch===session)status('formStatus','Could not prepare these notes. Please check the entry.',true)}
 finally{if(epoch===session&&isActive())busy()}
}
form.onsubmit=event=>{
 event.preventDefault();if(!isActive()||stage||safety())return;
 const data=readIntake();
 const issue=intakeIssue(data,$('guardian').checked);
 if(issue){status('formStatus',issue,true);return}
 if(!data.symptoms.length&&!data.extra){status('feedback','Choose a symptom or add your own.',true);window.scrollTo(0,0);return}
 if(isSensitive(JSON.stringify(data))){status('formStatus','Remove the possible key from your notes.',true);return}
 if(childVisit(data)){saveParentNotes(data);return}
 const model=sessionModel,shared=outbound(data);
 if(!shared.symptoms.length&&!shared.extra){status('formStatus','Select at least one symptom to share, or explicitly include your other symptoms.',true);return}
 if(looksIdentifying(JSON.stringify(shared))){status('formStatus','Remove contact details or long ID numbers before sending.',true);return}
 const prior=findMatch(records,data,model);
 if(prior){
  active=prior;go('results');
  status('feedback','Cache hit · Saved plan from the past 24 hours. No new API charge.');
  const refresh=$('refreshPlan');
  refresh.hidden=false;
  refresh.onclick=()=>{
   if(!isActive()||stage||active!==prior||!allowAdultAI(data)||careFor(data)?.stop)return;
   review(shared,model,null,()=>{
    go('intake');createCheck(data,model,shared);
   });
  };
  return;
 }
 review(shared,model,null,()=>createCheck(data,model,shared));
};
function tokenLine(label,usage){
 if(!usage||!Number.isSafeInteger(usage.input)||!Number.isSafeInteger(usage.output))return '';
 return label+' · '+usage.input.toLocaleString()+' input tokens · '+usage.output.toLocaleString()+' output tokens';
}
function showReport(){
 $('refreshPlan').hidden=true;$('refreshPlan').onclick=null;
 const r=active;
 $('follow').hidden=!r;
 $('print').hidden=$('downloadPdf').hidden=$('current').hidden=!r;$('empty').hidden=Boolean(r);
 for(const id of ['output','facts','brief','agendaReport'])$(id).replaceChildren();
 const care=r?careFor(r.input):null;
 displayCare($('planCare'),care);
 status('briefStatus');$('copy').textContent='Copy text';if(!r)return;
 $('output').append(el('div',dateString(r.date)+' · '+sourceName(r),'meta'));
 const usage=tokenLine('Original plan',r.planUsage);
 if(usage)$('output').append(el('div',usage,'muted hidePrint'));
 const briefUsage=tokenLine('Visit brief',r.briefUsage);
 $('briefUsage').hidden=!briefUsage;$('briefUsage').textContent=briefUsage;
 $('briefBox').hidden=r.model==='local'||(!r.brief&&(!allowAdultAI(r.input)||Boolean(care?.stop)));
 const extras=[['Planned visit',formatCalendar(r.input.visit)],['My questions',r.input.questions],['Changes since onset',r.input.changes]].filter(x=>x[1]);
 $('agendaReport').hidden=!extras.length;
 for(const [k,v] of extras){
  const note=el('p',v,'prose');note.dir='auto';$('agendaReport').append(el('h3',k),note);
 }
 for(const [field,title] of Object.entries(titles)){
  const group=el('div'),value=r.report[field],node=el(Array.isArray(value)?'ul':'p');
  node.dir='auto';node.lang=languageCodes[r.input.language];
  if(Array.isArray(value))for(const item of value){const line=el('li',item);line.dir='auto';node.append(line)}
  else node.textContent=value;
  group.append(el('h3',title),node);$('output').append(group);
 }
 const list=el('dl');
 for(const [key,val] of facts(r)){if(['Planned visit','My questions','Changes since onset'].includes(key))continue;const dd=el('dd',val);dd.dir='auto';list.append(el('dt',key),dd)}
 $('facts').append(list);$('brief').textContent=r.brief;$('brief').lang=languageCodes[r.input.language];
 $('extend').hidden=$('briefInfo').hidden=Boolean(r.brief);$('copy').hidden=!r.brief;
}
$('extend').onclick=async()=>{
 if(!active||active.model==='local'||active.brief||stage||!allowAdultAI(active.input)||careFor(active.input)?.stop)return;
 if(!isActive())return;
 const session=epoch,r=active;
 const shared=outbound(r.input),prior=briefContext(r.report);
 if(looksIdentifying(JSON.stringify([prior,shared]))||isSensitive(JSON.stringify([prior,shared]))){status('briefStatus','Possible identifying details detected. No information sent.',true);return}
 review(shared,sessionModel,prior,async()=>{
 busy('brief');status('briefStatus','Writing your visit brief…');
 try{
  const text=await api.full(shared,prior,sessionModel,value=>{if(epoch===session&&isActive()&&!isSensitive(value))$('brief').textContent=value});
  if(session!==epoch||!isActive())return;
  if(isSensitive(text))throw new PublicError('Potential credential detected. Brief not saved.');
  r.brief=text;r.briefUsage=api.lastUsage||null;
  const err=await persist();if(epoch!==session||!isActive())return;
  showReport();showSaveError(err);
 }catch(e){if(session===epoch){$('brief').textContent='';status('briefStatus',failureText(e),true)}}
 finally{if(session===epoch&&isActive())busy()}
 });
};
$('copy').onclick=async()=>{
 if(!isActive()||!active?.brief)return;
 try{await navigator.clipboard.writeText(active.brief);if(isActive())$('copy').textContent='Copied'}
 catch{if(isActive())status('briefStatus','Copy is unavailable. Select the text to copy it manually.')}
};
$('print').onclick=()=>{if(active&&!stage&&isActive())window.print()};
$('downloadPdf').onclick=()=>downloadPDF(active);
async function downloadPDF(r){
 if(!r||stage||!isActive())return;
 const session=epoch;
 busy('pdf');
 const trigger=$('downloadPdf');
 trigger.textContent='Preparing PDF…';
 try{
  // The local fonts are served inside this page. Never send a report to a converter.
  const content=reportText(r);
  if(document.fonts){
   const fonts=[document.fonts.load('16px DM','A')];
   if(/[\u0600-\u08ff]/u.test(content))fonts.push(document.fonts.load('16px "MG Arabic"','اردو'));
   if(/[\u0900-\u097f]/u.test(content))fonts.push(document.fonts.load('16px "MG Devanagari"','हिन्दी'));
   if(fonts.length)await Promise.all(fonts);
  }
  if(session!==epoch||!isActive())return;
  const file=visitPDF(r);
  if(session!==epoch||!isActive())return;
  saveFile(file,'MediGuide-Visit-'+r.date.slice(0,10)+'.pdf');
 }catch{
  if(session===epoch&&isActive()){
   status('feedback','PDF could not be created. Choose Print, then select Save as PDF as the destination.',true);
   $('feedback').scrollIntoView({block:'center'});
  }
 }finally{
  if(session===epoch&&isActive()){trigger.textContent='Download PDF';busy()}
 }
}
function download(r){
 if(!isActive())return;
 const text=reportText(r);
 saveFile(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}),'MediGuide-'+r.date.slice(0,10)+'.txt');
}
function saveFile(blob,name){
 if(!isActive())return;
 const url=URL.createObjectURL(blob);
 const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('download').onclick=()=>{if(active)download(active)};

$('follow').onclick=()=>{
 if(stage||!active)return;
 const prev=active.input;
 ask('Start a new entry with the same name or initials, age and symptoms? This replaces any unfinished draft. Your old plan will not change.',()=>{
  form.reset();
  queueMicrotask(()=>{
   if(!isActive())return;
   form.elements.namedItem('alias').value=prev.alias;
   form.elements.namedItem('age').value=prev.age??'';
   form.elements.namedItem('months').value=prev.months??'';
   $('guardian').checked=$('share').checked=false;
   for(const x of picks)x.input.checked=prev.symptoms.includes(x.input.value);
   safety();go('intake');status('feedback','Follow-up · Check age, symptoms, duration and discomfort before saving.');
  });
 });
};
function showHistory(){
 clearStats();const open=journal.open,exists=journal.exists;
 $('storageLabel').textContent=open?'Encrypted history unlocked':exists?'Device history locked':'Tab only';
 $('storageInfo').textContent=open?'New entries and completed briefs are saved in this browser. Locking also clears this tab and disconnects your key.':
  (exists?'Unlock to merge saved entries with this tab. ':'')+'Unsaved entries disappear on refresh, after 15 minutes of inactivity, after one hour, or when you end the session.'+
  (journal.available?'':' Secure browser storage is not available here.');
 $('vaultBtn').textContent=open?'Lock and end session':exists?'Unlock history':'Save on this device';
 $('vaultBtn').disabled=!journal.available||Boolean(stage);
 $('clear').disabled=(!records.length&&!open)||Boolean(stage);
 $('clear').textContent=open?'Delete device history':'Clear tab history';
 const root=$('rows');root.replaceChildren();
 if(!records.length){
  const empty=el('article',undefined,'card stack');
  empty.append(el('h2','No entries in this tab'),el('div','When you create a report, you can return here to reopen or export it.'));
  const line=el('div',undefined,'line left');line.append(action('New entry',()=>go('intake'),'primary'));empty.append(line);
  root.append(empty);return;
 }
 for(const r of records){
  const card=el('article',undefined,'card stack');
  card.append(el('div',dateString(r.date)+' · '+sourceName(r),'meta'),el('h3',displayName(r),'rowLabel'),
   el('p',r.input.symptoms.join(', ')||r.input.extra));
  const controls=el('div',undefined,'line left');
  controls.append(action('Open plan',()=>{active=r;go('results')},'primary'),
   action('Download PDF',()=>downloadPDF(r)),
   action('Print',()=>{active=r;go('results');if(isActive())window.print()}),
   action('Download TXT',()=>download(r)),action('Delete',()=>ask('Remove this check from the tab and any unlocked history?',async()=>{
    const session=epoch;busy('delete');if(active===r)active=null;
    records=records.filter(x=>x!==r);showReport();const err=await persist();if(session!==epoch||!isActive())return;busy();showSaveError(err);
   }),'textbtn bad'));
  card.append(controls);root.append(card);
 }
}
$('clear').onclick=()=>ask(journal.open?'Delete all entries and the encrypted journal in this browser? This cannot be undone.':'Clear all reports in this tab? This does not affect locked history.',()=>{
 if(journal.open){try{journal.remove()}catch{status('feedback','History changed in another tab. Lock and reopen it before deleting.',true);return}}
 active=null;records=[];$('filter').onchange=null;showReport();showHistory();$('filter').replaceChildren();$('metrics').replaceChildren();$('bars').replaceChildren();
});
let expectedVault=false;
$('vaultBtn').onclick=()=>{
 if(journal.open){end();return}
 expectedVault=journal.exists;
 $('lockText').textContent=expectedVault?'Enter your passphrase to unlock the saved checks and add the entries in this tab.':'Choose a unique passphrase. Checks and briefs will be encrypted on this device until you delete them. Your API key is not saved.';
 $('repeatLabel').hidden=expectedVault;$('unlock').textContent=expectedVault?'Unlock and merge':'Enable encrypted history';
 status('lockMsg');$('lock').showModal();$('pass').focus();
};
$('lock').onclose=()=>{
 if(epoch)return;
 $('pass').value=$('repeat').value='';
 if(stage==='unlock')journal.lock();
};
$('unlock').onclick=async()=>{
 if(!isActive()||stage)return;
 const pass=$('pass').value;
 if(expectedVault!==journal.exists){status('lockMsg','History changed. Reopen this dialog.',true);return}
 if(pass.trim().length<12||sensitive(pass)){status('lockMsg','Use 12 or more characters, not an API key.',true);return}
 if(!expectedVault&&pass!==$('repeat').value){status('lockMsg','The passphrases do not match.',true);return}
 const session=epoch;busy('unlock');status('lockMsg','Opening encrypted history…');
 $('pass').value=$('repeat').value='';
 try{
  const merged=await journal.unlock(pass,records);
  if(epoch!==session||!isActive()||!$('lock').open)return;
  records=merged;busy();$('lock').close();
 }catch{if(session===epoch)status('lockMsg','Could not unlock or save. Check your passphrase, open tabs and browser storage.',true)}
 finally{if(session===epoch&&isActive())busy()}
};
function clearStats(){
 $('filter').onchange=null;$('period').onchange=null;$('timelineExport').onclick=null;
 for(const name of ['filter','metrics','trend','bars'])$(name).replaceChildren();
}
function showStats(){
 clearStats();
 const filter=$('filter');filter.add(new Option('All names','*'));
 const names=Array.from(new Set(records.map(x=>x.input.alias)));
 names.forEach((n,i)=>filter.add(new Option(n||'No name',String(i))));
 function paint(){
  const list=journalFilter(records,filter.value==='*'?null:names[Number(filter.value)],Number($('period').value));
  const counts=new Map();
  for(const r of list)for(const label of r.input.symptoms)counts.set(label,(counts.get(label)||0)+1);
  $('metrics').replaceChildren();
  for(const [label,n] of [['Entries',list.length],['Average discomfort',list.length?(list.reduce((sum,r)=>sum+r.input.severity,0)/list.length).toFixed(1)+' / 10':'—'],['Visit briefs',list.filter(r=>r.brief).length]]){
   const box=el('div',label);box.append(el('b',String(n)));$('metrics').append(box);
  }
  $('trend').replaceChildren();$('bars').replaceChildren();
  $('timelineExport').disabled=!list.length;
  if(!list.length)$('trend').append(el('p','No entries for this period.','muted'));
  for(const r of list){
   const row=el('div',undefined,'timelineRow'),meter=el('progress'),top=el('div',undefined,'line');
   top.append(el('b',dateString(r.date)+' · '+displayName(r)),action('Open plan',()=>{active=r;go('results')},'textbtn'));
   meter.max=10;meter.value=r.input.severity;meter.setAttribute('aria-label','Discomfort on '+dateString(r.date));
   const words=r.input.symptoms.join(', ')||r.input.extra;
   row.append(top,el('p',r.input.severity+' / 10 · '+words),meter);
   if(r.input.changes)row.append(el('p',r.input.changes,'muted'));
   $('trend').append(row);
  }
  $('timelineExport').onclick=()=>ask('Download all entries in this filter as an unencrypted text timeline? It includes names or initials, symptoms, discomfort and change notes.',()=>{
   const rows=list.map(r=>[dateString(r.date),displayName(r),r.input.symptoms.join(', '),r.input.extra,'Discomfort: '+r.input.severity+' / 10',r.input.changes].filter(Boolean).join(' | '));
   const text=['MediGuide AI • Personal timeline','Self-reported notes only. Not a diagnosis. Consult a clinician. In an emergency, call local emergency services now.',...rows].join('\n\n');
   saveFile(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}),'Visit-timeline.txt');
  });
  if(!counts.size)$('bars').append(el('p','Free-text notes are not counted here.','muted'));
  for(const [label,n] of [...counts].sort((a,b)=>b[1]-a[1])){
   const box=el('div'),bar=el('progress');bar.max=list.length;bar.value=n;
   bar.setAttribute('aria-label',label);box.append(el('p',label+' · '+n+' of '+list.length),bar);$('bars').append(box);
  }
 }
 filter.onchange=paint;$('period').onchange=paint;paint();
}
form.reset();busy();
return ()=>{
 epoch++;journal.lock();active=null;records=[];confirmAction=null;
 for(const d of find('dialog')){d.onclose=null;if(d.open)d.close()}
 for(const field of find('input:not([type=checkbox]),textarea'))field.value='';
 form.onreset=null;
};
}
