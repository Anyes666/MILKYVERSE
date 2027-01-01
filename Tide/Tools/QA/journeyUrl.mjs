// Isolated browser-API harness. Never opens user profiles or contacts a server.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const plugin=readFileSync(new URL('../../Assets/Plugins/WebGL/TideRoad.jslib',import.meta.url),'utf8');
const select=readFileSync(new URL('../Desktop/launch.js',import.meta.url),'utf8').match(/function selectDefaultJourney\(\) \{[\s\S]*?\n}/)[0];
function test(path,slot,suffix,blocked='',pref='1'){
 const url=new URL(path,'https://example.invalid/game/tide/');
 const changes=[];
 const bag=new Map([['echo-valley.journey',pref]]);
 const localStorage={
  setItem(k,v){if(blocked=='storage')throw new Error('storage');bag.set(k,v)},
  getItem(k){if(blocked=='storage')throw new Error('storage');return bag.get(k)}
 };
 const history={state:{marker:4},replaceState(state,_,path){
  if(blocked=='history')throw new Error('history');
  assert.equal(state.marker,4);url.href=new URL(path,url).href;changes.push(url.href);
 }};
 const ctx={URL,URLSearchParams,history,location:url,localStorage,LibraryManager:{library:{}},mergeInto:Object.assign};
 ctx.window=ctx;
 runInNewContext(plugin,ctx);
 const api=ctx.LibraryManager.library;
 api.TideRememberJourney(slot);
 assert.deepEqual(Object.keys(api),["TideRememberJourney"]);
 assert.equal(url.search+url.hash,suffix);
 assert.equal(bag.get('echo-valley.journey'),blocked!='storage'&&[1,2,3].includes(slot)?String(slot):pref);
 const n=changes.length;
 api.TideRememberJourney(slot);assert.equal(changes.length,n);
 if(blocked!='history'&&[1,2,3].includes(slot)){
   runInNewContext(select+'\nselectDefaultJourney()',ctx);
   assert.equal(url.search+url.hash,suffix);
   assert.deepEqual(url.searchParams.getAll('journey'),[String(slot)]);
 }
}
test('?journey=1',3,'?journey=3');
test('?road=west&journey=2&%6Aourney=1&v=%20%2f#camp',3,'?journey=3');
test('?journey=2',1,'?journey=1','storage','2');
test('?journey=1',3,'?journey=1','history');
test('?tideMeasure=1',2,'?journey=2');
for(const bad of [-1,0,4,3.5,'2',null])test('?journey=1',bad,'?journey=1');
test('?fromPier=1&trial=play&legacy=1&event=home#journey',1,'?journey=1');
console.log('TIDE 12 journey URL and refresh cases passed');
