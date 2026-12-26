import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionWindow} from '../src/session.js';
import {readFileSync} from 'node:fs';
test('nothing is usable before verification, even with JavaScript disabled',()=>{
 const page=readFileSync('dist/index.html','utf8').split('<script>')[0];
 const live=page.replace(/<template[\s\S]*?<\/template>/g,'');
 for(const id of ['intake','results','history','stats','lock','consent','print','download','extend','timelineExport']){
  assert.ok(page.includes('id="'+id+'"'));assert.ok(!live.includes('id="'+id+'"'));
 }
 assert.match(live,/id="secret"[^>]*disabled/);assert.match(live,/id="verify"[^>]*disabled/);
 assert.doesNotMatch(page,/name="mode"|sampleOpen|No key needed/i);
});
test('idle limit is exact; delayed events and tab restoration cannot revive a session',()=>{
 let now=0;const timer=sessionWindow(()=>now);
 now=899999;assert.equal(timer.remaining(),1);now++;
 assert.equal(timer.touch(),false);assert.equal(timer.remaining(),0);
 now+=300000;assert.equal(timer.touch(),false);
});
test('active sessions expire after one hour, and clock rollback fails closed',()=>{
 let now=0;const timer=sessionWindow(()=>now);
 for(let i=1;i<60;i++){now=i*60000;assert.ok(timer.touch())}
 assert.equal(timer.remaining(),60000);now+=60000;assert.equal(timer.touch(),false);
 const later=sessionWindow(()=>now);now-=5000;assert.ok(!later.touch());
});
