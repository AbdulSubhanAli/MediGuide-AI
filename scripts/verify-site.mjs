// Public asset check for an installation you control. No API keys or provider calls.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {common,pagePolicy,workerPolicy} from '../server/headers.mjs';

function siteOrigin(value){
 const u=new URL(value);
 const loopback=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&loopback))throw Error('Use HTTPS or loopback HTTP.');
 if(u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Expected an origin with no paths, credentials, query or fragment.');
 return u.origin;
}

export async function verifySite(value,request=fetch){
 const origin=siteOrigin(value);
 for(const [path,file,policy,type] of [
  ['/','index.html',pagePolicy,/^text\/html(?:;|$)/i],
  ['/ai-worker.js','ai-worker.js',workerPolicy,/^(application|text)\/javascript(?:;|$)/i]
 ]){
  const response=await request(origin+path,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
   signal:AbortSignal.timeout(15000),cache:'no-store'});
  const check=(ok,why)=>{if(!ok)throw Error(path+' — '+why)};
  check(response.status===200,'expected HTTP 200');
  check(type.test(response.headers.get('content-type')||''),'wrong content type');
  for(const k of ['x-content-type-options','x-frame-options','referrer-policy']){
   check(response.headers.get(k)?.toLowerCase()===common[k].toLowerCase(),'check '+k);
  }
  check(/\bno-store\b/i.test(response.headers.get('cache-control')||''),'missing no-store policy');
  const csp=response.headers.get('content-security-policy')||'';
  const tokens=s=>s.split(';').map(p=>p.trim().replace(/\s+/g,' ')).filter(Boolean).sort().join(';');
  check(tokens(csp)===tokens(policy),'unexpected content security policy');
  const expected=readFileSync(new URL('../dist/'+file,import.meta.url));
  let offset=0;
  for await(const part of response.body){
   check(expected.subarray(offset,offset+part.length).equals(part),'asset differs from this build');
   offset+=part.length;
  }
  check(offset===expected.length,'incomplete asset');
 }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  if(process.argv.length!==3)throw Error('Usage: npm run verify:site -- https://your-host');
  await verifySite(process.argv[2]);
  console.log('Page, worker and required headers match the local release. No OpenAI request made.');
 }catch(e){
  console.error('Site check failed. '+(typeof e.message==='string'&&/^(\/|Usage:|Expected |Use HTTPS)/.test(e.message)?e.message:'Confirm the origin, access and TLS; redirects are not followed.'));
  process.exitCode=1;
 }
}
