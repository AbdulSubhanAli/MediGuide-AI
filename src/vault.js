const enc = new TextEncoder(),dec = new TextDecoder();
const slot='mediguide.sealed.v1';
function to64(buffer){
 let output='';const b=new Uint8Array(buffer);
 for(let i=0;i<b.length;i+=8192)output+=String.fromCharCode(...b.subarray(i,i+8192));
 return btoa(output)
}
const from64=str=>Uint8Array.from(atob(str),s=>s.charCodeAt(0));
function random(n){return crypto.getRandomValues(new Uint8Array(n))}
async function derive(passphrase,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(passphrase),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export function vault(storage){
 let key=null,salt=null,last=null,serial=0;
 function read(){try{return storage.getItem(slot)}catch{throw new Error('Storage unavailable')}}
 function lock(){key=null;salt=null;last=null;serial++}
 async function save(rows){
  if(!key)throw new Error('Locked');
  const iv=random(12),order=++serial,token=key;
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},token,enc.encode(JSON.stringify(rows)));
  if(order!==serial||key!==token)return;
  if(last!==read())throw new Error('Concurrent change');
  const value=JSON.stringify({iv:to64(iv),salt:to64(salt),cipher:to64(cipher)});
  storage.setItem(slot,value);last=value;
 }
 return {
  get available(){try{read();return Boolean(globalThis.crypto?.subtle)}catch{return false}},
  get exists(){try{return Boolean(read())}catch{return false}},
  get open(){return Boolean(key)},
  async unlock(phrase,rows){
   if(!phrase.trim()||phrase.length<12||phrase.length>256)throw new Error('Invalid passphrase');
   const entry=read(),obj=entry?JSON.parse(entry):null,order=++serial;
   const s=obj?from64(obj.salt):random(16),k=await derive(phrase,s);
   let old=[];
   if(obj)old=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(obj.iv)},k,from64(obj.cipher))));
   if(!Array.isArray(old)||order!==serial||entry!==read())throw new Error('Storage changed');
   const merged=rows.concat(old.filter(x=>!rows.some(y=>x.id===y.id)));
   key=k;salt=s;last=entry;
   try{await save(merged);return merged}catch(e){lock();throw e}
  },
  lock,save,
  remove(){if(!key||last!==read())throw new Error('Locked');storage.removeItem(slot);lock()}
 }
}
