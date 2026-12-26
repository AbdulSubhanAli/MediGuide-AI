import {readFileSync} from 'node:fs';
import {common,pagePolicy,workerPolicy} from './headers.mjs';
const page=readFileSync(new URL('../dist/index.html',import.meta.url));
const worker=readFileSync(new URL('../dist/ai-worker.js',import.meta.url));
const health=Buffer.from('{"status":"ok"}');
export function handler(req,res){
 const send=(code,type,content,csp=pagePolicy)=>{
  res.writeHead(code,{...common,'content-type':type+'; charset=utf-8','content-security-policy':csp,'content-length':content.length});
  res.end(req.method==='HEAD'?undefined:content);
 };
 if(!['GET','HEAD'].includes(req.method)){
  res.setHeader('Allow','GET, HEAD');
  return send(405,'text/plain',Buffer.from('Method not allowed'));
 }
 const path=req.url.split('?')[0];
 if(path==='/'||path==='/index.html')return send(200,'text/html',page);
 if(path==='/ai-worker.js')return send(200,'text/javascript',worker,workerPolicy);
 if(path==='/healthz')return send(200,'application/json',health);
 return send(404,'text/plain',Buffer.from('Not found'));
}
