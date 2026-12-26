import test from 'node:test';
import assert from 'node:assert/strict';
import {vault} from '../src/vault.js';
const phrase='fictional passphrase for tests';
const rows=[{id:'one',input:{alias:'Sample Name',notes:'private detail'},brief:'visit-keyword'}];
function memory(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};
}
test('device storage is opt-in; locked, unavailable and wrong-password reads fail closed',async()=>{
 assert.equal(vault(null).available,false);
 const disk=memory(),a=vault(disk);
 assert.ok(a.available);assert.equal(a.open,false);
 await assert.rejects(a.save(rows));await assert.rejects(a.unlock('short',[]));assert.equal(disk.map.size,0);
 await a.unlock(phrase,rows);
 const raw=[...disk.map.values()][0];assert.ok(raw&& !/Sample Name|private detail|visit-keyword|passphrase/.test(raw));
 a.lock();assert.equal(a.open,false);
 const b=vault(disk);assert.ok(b.exists&&!b.open);
 await assert.rejects(b.unlock('incorrect passphrase',[]));assert.equal(b.open,false);
 assert.throws(()=>b.remove());
 assert.deepEqual(await b.unlock(phrase,[]),rows);
 await b.save([{...rows[0],brief:'updated'}]);b.lock();
 assert.equal((await a.unlock(phrase,[]))[0].brief,'updated');a.remove();assert.equal(a.exists,false);
});
test('concurrent stale tab cannot overwrite or delete updated records',async()=>{
 const disk=memory(),a=vault(disk),b=vault(disk);
 await a.unlock(phrase,rows);await b.unlock(phrase,[{id:'two'}]);
 await assert.rejects(a.save([]),/Concurrent change/);assert.throws(()=>a.remove());
 b.lock();assert.deepEqual(await b.unlock(phrase,[]),[{id:'two'},...rows]);
});
test('corrupted ciphertext cannot be opened or silently replaced',async()=>{
 const disk=memory(),a=vault(disk);await a.unlock(phrase,rows);a.lock();
 const [name,raw]=[...disk.map.entries()][0],obj=JSON.parse(raw);
 obj.cipher=(obj.cipher[0]==='a'?'b':'a')+obj.cipher.slice(1);
 const damaged=JSON.stringify(obj);disk.setItem(name,damaged);
 await assert.rejects(a.unlock(phrase,[]));assert.equal(disk.getItem(name),damaged);
});
