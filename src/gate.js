// A verified session mounts its own DOM, worker and vault. A new session never
// reuses a previous visitor's controller or its pending callbacks.
function boot(){
 const $=id=>document.getElementById(id);
 const secret=$('secret'),workspace=$('workspace'),gate=$('gate');
 const supported=window.top===window&&window.isSecureContext&&
  ['https:','http:'].includes(location.protocol)&&typeof Worker==='function'&&Boolean(crypto.subtle);
 const unavailable='Open the app directly in a modern browser over HTTPS or localhost to connect.';
 let current=null,opening=null,timer,clearKey;
 function message(text,bad=false){
  $('keyStatus').textContent=text;$('keyStatus').classList.toggle('bad',bad);
 }
 function controls(busy){
  secret.disabled=$('authModel').disabled=$('verify').disabled=!supported||busy;
  $('verify').textContent=busy?'Verifying access…':'Verify and continue';
  $('stopVerify').hidden=!busy;
 }
 function lock(reason='',bad=false){
  const old=current,attempt=opening;current=opening=null;clearTimeout(timer);clearTimeout(clearKey);
  attempt?.disconnect();old?.client.disconnect();
  old?.dispose?.();
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  workspace.replaceChildren();gate.hidden=false;
  secret.value='';controls(false);message(supported?reason:unavailable,bad||!supported);
  if(reason){window.scrollTo(0,0);if(supported)secret.focus({preventScroll:true})}
 }
 function valid(visit){
  if(!visit||visit!==current)return false;
  if(!visit.client.connected||!visit.window.remaining()){
   lock('Session expired. Verify your key again to continue.');return false;
  }
  return true;
 }
 function schedule(visit){
  clearTimeout(timer);
  const left=visit.window.remaining(),notice=$('expiry');
  const warning=left<=120000;
  notice.hidden=!warning;
  if(warning){
   const text=visit.window.nearLimit()?'Your session ends in under two minutes. Save completed plans in Journal or export them now.':'Your session will lock soon. Interact with the planner to stay connected.';
   if(notice.textContent!==text)notice.textContent=text;
  }
  timer=setTimeout(()=>{if(valid(visit))schedule(visit)},(warning?left:left-120000)+1);
 }
 function activity(event){
  if(!current)return;
  if(!valid(current)||!current.window.touch()){
   if(current)lock('Session expired. Verify your key again to continue.');
   event.stopImmediatePropagation();if(event.cancelable)event.preventDefault();return;
  }
  schedule(current);
 }
 for(const name of ['input','pointerdown','keydown','click','submit','scroll'])document.addEventListener(name,activity,true);
 for(const name of ['focus','pageshow'])window.addEventListener(name,()=>valid(current));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)valid(current)});
 window.addEventListener('pagehide',()=>lock());
 const select=$('authModel'),hint=$('modelNote');
 // Never change the model during verification or retry on a different model.
 // The published retirement dates are reviewed with the model list before release.
 const retired=(id,now)=>id.startsWith('gpt-4')?now>=Date.UTC(2027,0,14):
  id==='gpt-5.4-nano'&&now>=Date.UTC(2027,3,1);
 const openedAt=Date.now();
 for(const option of select.options)option.disabled=retired(option.value,openedAt);
 if(retired(select.value,openedAt))select.value='gpt-5.4-mini';
 function describeModel(){
  const legacy=select.value.startsWith('gpt-4'),nano=select.value==='gpt-5.4-nano';
  hint.classList.toggle('legacy',legacy||nano);
  hint.textContent=legacy?'Scheduled to retire January 14, 2027.':
   nano?'Costs less per token than GPT-5.4 mini. Retires April 1, 2027.':
   'Short replies with extra reasoning off.';
 }
 select.onchange=describeModel;describeModel();
 $('gateInfo').onclick=()=>$('private').showModal();
 $('privClose').onclick=()=>$('private').close();
 $('stopVerify').onclick=()=>lock('Verification cancelled.');
 secret.oninput=()=>{
  message('');clearTimeout(clearKey);
  if(secret.value)clearKey=setTimeout(()=>{
   if(secret.value&&!opening&&!current){secret.value='';message('Unused key cleared. Enter it again to continue.')}
  },60000);
 };
 secret.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('verify').click()}};
 $('verify').onclick=async()=>{
  if(!supported||current||opening)return;
  if(!secret.value.trim()){message('Enter your own OpenAI project key to continue.',true);secret.focus();return}
  const model=select.value;
  if(retired(model,Date.now())){
   message('This model reached its scheduled retirement. Choose another model.',true);
   select.focus();return;
  }
  const client=isolatedClient(undefined,()=>{
   if(current?.client===client)lock('Access ended. The workspace was cleared. Verify your key to reconnect.',true);
  });
  opening=client;clearTimeout(clearKey);controls(true);message('Checking the selected model with OpenAI…');
  try{
   const pending=client.connect(secret.value,model);secret.value='';
   await pending;
   if(opening!==client){client.disconnect();return}
   if(!client.connected)throw new Error();
   const visit={client,window:sessionWindow(),dispose:null};
   current=visit;opening=null;
   workspace.replaceChildren($('workspaceTemplate').content.cloneNode(true));
   visit.dispose=mountWorkspace(client,model,lock,()=>valid(visit));
   gate.hidden=true;schedule(visit);window.scrollTo(0,0);
   $('intakeTitle').focus({preventScroll:true});
  }catch(e){
   if(opening===client||current?.client===client)lock(e instanceof PublicError?e.message:'Could not open the workspace. Please verify again.',true);
  }
 };
 lock();
}
boot();
