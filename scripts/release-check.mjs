// Conservative local release check. Git mode reads index objects rather than the working tree.
// It reports paths only. It is not a substitute for reviewing files or Git history.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const staged=process.argv.includes('--staged');
const skip=new Set(['.git','node_modules','.openai','.vercel','.vscode','.idea','coverage']);
const files=[];
function walk(folder){
 for(const name of readdirSync(folder)){
  if(skip.has(name))continue;
  const p=join(folder,name),stat=lstatSync(p);
  const path=relative(root,p).replaceAll('\\','/');
  if(stat.isSymbolicLink()){files.push({path,unsafe:true});continue}
  if(stat.isDirectory()){walk(p);continue}
  files.push({path,unsafe:!stat.isFile()||stat.size>3e6,load:()=>readFileSync(p)});
 }
}
function git(...args){return execFileSync('git',args,{cwd:root,stdio:['ignore','pipe','ignore'],maxBuffer:4e6})}
if(staged){
 try{
  for(const line of git('ls-files','--stage','-z').toString().split('\0').filter(Boolean)){
   const [meta,...rest]=line.split('\t'),[mode,hash,stage]=meta.split(' ');
   const path=rest.join('\t');
   files.push({path,unsafe:!['100644','100755'].includes(mode)||stage!=='0'||path.startsWith('dist/'),load:()=>git('cat-file','blob',hash)});
  }
 }catch{console.error('Run git init and stage the intended files before checking the index.');process.exit(1)}
 if(!files.length){console.error('No files staged for review.');process.exit(1)}
}else walk(root);
const denied=/(?:^|\/)(?:\.env(?:\..*)?|\.openai|\.private|\.vercel|\.git|\.npmrc|\.netrc|\.ssh|\.aws|node_modules|backups?|exports?|reports?|credentials[^/]*|secrets?[^/]*)($|\/)|\.(?:env|key|db\d*|sqlite\d*|pdf|zip|tar|gz|csv|log|har|pfx|p12|pem|crt|bak|token|local)$/i;
const token=/(?:sk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[a-z0-9]{26,}|github_pat_[a-z0-9_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAKIA[A-Z0-9]{16}\b|appgprj_[a-z0-9]{25,}|https:\/\/[^\/\s:]+:[^\/\s]+@|(?:OPENAI_API_KEY|GITHUB_TOKEN|VERCEL_TOKEN)\s*[:=]\s*["']?[A-Za-z0-9_-]{14,})/i;
let failed=0;
for(const f of files){
 let err=f.unsafe||denied.test(f.path);
 try{
  if(!err){
   const bytes=f.load();
   err=bytes.length>3e6||token.test(bytes.toString('utf8'));
  }
 }catch{err=true}
 if(err){console.error('Review or remove: '+JSON.stringify(f.path));failed++}
}
if(failed){console.error('Release blocked by local checks. Never publish actual credentials.');process.exit(1)}
console.log((staged?'Git index':'Project')+': checked '+files.length+' files. No flagged filenames or known secret patterns. Manual review is still necessary.');
