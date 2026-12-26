import {readFileSync,mkdirSync,writeFileSync,lstatSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const read=path=>readFileSync(path,'utf8').replace(/\r\n?/g,'\n');
const data=p=>readFileSync('assets/'+p).toString('base64');
const hash=t=>createHash('sha256').update(t).digest('base64');
function bundle(files){
 const js="(()=>{'use strict';\n"+files.map(f=>read('src/'+f+'.js')
  .replace(/^(?:import|export) \{[^\n]*from '[^\n]*;\n/gm,'').replace(/^export /gm,'')).join('\n')+'\n})();';
 new Script(js);
 return js;
}
const js=bundle(['shared','care','visit','pdf','vault','connector','session','app','gate']);
const worker=bundle(['shared','core','worker']);
const css=read('src/mascot.css')+'\n'+read('src/theme.css').replace('REG_DATA',data('DMSans_400Regular.ttf')).replace('BOLD_DATA',data('DMSans_700Bold.ttf'))
 .replace('ARABIC_DATA',data('NotoNaskhArabic-Regular.ttf'))
 .replace('DEVANAGARI_DATA',data('NotoSansDevanagari-Regular.ttf'))+'\n'+read('src/access.css');
const csp="default-src 'none'; script-src 'sha256-"+hash(js)+"'; style-src 'sha256-"+hash(css)+"'; worker-src 'self'; connect-src 'none'; img-src data:; font-src data:; base-uri 'none'; object-src 'none'; form-action 'none'";
const html=read('src/page.html').replace('CSP_TOKEN',csp).replace('STYLE_TOKEN',()=>css).replace('APP_TOKEN',()=>js).replace('FONT_LICENSE',()=>(read('assets/DM-Sans-OFL.txt')+'\n'+read('assets/Noto-OFL.txt')).replaceAll('--','–'));
// Refuse a preview transport or stray files. Do not delete unrecognised local files.
if(!worker.includes('https://api.openai.com/v1/chat/completions')||
   !worker.includes('globalThis.fetch.bind(globalThis)')||
   !js.includes("new Worker('./ai-worker.js')")||
   !html.includes('id="secret" type="password"')||
   /exampleReport|fakeWorker|Valid test key|Open preview|Load example/.test(html+worker))
 throw Error('Refusing a non-live build.');
mkdirSync('dist',{recursive:true});
if(!lstatSync('dist').isDirectory())throw Error('Expected a local dist directory.');
for(const item of readdirSync('dist',{withFileTypes:true})){
 if(!item.isFile()||!['index.html','ai-worker.js'].includes(item.name))
  throw Error('Review unexpected content in dist before building.');
}
writeFileSync('dist/index.html',html);
writeFileSync('dist/ai-worker.js',worker);
