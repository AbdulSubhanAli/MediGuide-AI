// Check absolute deadlines on interaction and resume, not just in timers:
// background tabs may defer their timers for many minutes.
export function sessionWindow(now=Date.now){
 const start=now();
 let last=start,closed=false;
 function remaining(){
  const t=now();
  const ms=Math.min(last+900000,start+3600000)-t;
  if(t<last||ms<=0)closed=true;
  return closed?0:ms;
 }
 return {remaining,nearLimit:()=>now()-start>=3480000,touch(){
  if(!remaining())return false;
  last=now();return true;
 }};
}
