import {PublicError} from './shared.js';
export function isolatedClient(factory=()=>new Worker('./ai-worker.js'),onLoss=()=>{}){
 let worker=null,pending=null,serial=0,connected=false,lastUsage=null;
 function drop(reason='Session ended.',notify=true){
  const lost=connected;connected=false;lastUsage=null;worker?.terminate();worker=null;
  if(pending){const old=pending;pending=null;clearTimeout(old.timer);old.reject(new PublicError(reason))}
  if(lost&&notify)onLoss();
 }
 function start(){
  const current=factory();worker=current;
  current.onmessage=({data})=>{
   if(current!==worker||!pending||data?.id!==pending.id)return;
   if(data.receiving===true&&pending.op==='report'){pending.draw?.();return}
   if(typeof data.progress==='string'&&pending.op==='brief'){pending.draw?.(data.progress);return}
   if(data.connected!==true||(pending.op==='verify'&&(data.error||data.result!==true))){
    drop(data.error||'Access could not be verified. Please reconnect.');return;
   }
   connected=true;lastUsage=data.error?null:(data.usage||null);
   const done=pending;pending=null;clearTimeout(done.timer);
   if(data.error)done.reject(new PublicError(data.error));else done.resolve(data.result);
  };
  current.onerror=e=>{e.preventDefault?.();if(current===worker)drop('AI could not start. Open the app directly over HTTPS or localhost.')};
  current.onmessageerror=()=>{if(current===worker)drop('AI disconnected. Reconnect to try again.')};
 }
 function run(op,data,draw){
  if(pending)return Promise.reject(new PublicError('A request is already running.'));
  if(op!=='verify'&&!connected)return Promise.reject(new PublicError('Connect your own key first.'));
  if(op==='verify'&&connected)return Promise.reject(new PublicError('End this session before switching keys.'));
  return new Promise((resolve,reject)=>{
   lastUsage=null;const id=++serial;
   const timer=setTimeout(()=>drop('AI timed out. Reconnect to try again.'),96000);
   pending={op,id,resolve,reject,draw,timer};
   try{if(!worker)start();worker.postMessage({id,op,...data})}
   catch{drop('AI cannot start here. Use a trusted HTTPS site or localhost.')}
  });
 }
 return Object.freeze({
  get connected(){return connected},
  get lastUsage(){return lastUsage},
  connect:(key,model)=>run('verify',{key,model}),
  report:(input,model,onStart)=>run('report',{input,model},onStart),
  full:(input,prior,model,draw)=>run('brief',{input,prior,model},draw),
  cancel(){
   if(!pending)return;
   if(!connected){drop('Verification stopped.');return}
   try{worker.postMessage({op:'cancel'})}catch{drop('Request stopped. Reconnect to continue.')}
  },disconnect:()=>drop('Session ended.',false)
 });
}
