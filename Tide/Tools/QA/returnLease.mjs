// Run with node. All browser objects are disposable, with no storage or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../Desktop/launch.js',import.meta.url),'utf8');
const lease=source.slice(source.indexOf('async function enterWithSaveLease()'));

async function run(query, lock) {
  const events={}, starts=[], errors=[];
  const location=new URL('https://example.invalid/game/tide/'+query);
  let release;
  const navigator=lock==='absent'?{}:{locks:{async request(name,options,acquire){
    assert.equal(name,'milkwa-tide-player-v2');
    assert.equal(options.ifAvailable,true);
    if(lock==='throws') throw new Error('locks blocked');
    release=acquire(lock==='owner'?{}:null);
    return release;
  }}};
  const ctx={location,navigator,URL,globalThis:null,failureDisplayed:false,
    start(){starts.push(ctx.tideWriteAccess);},
    showError(heading){errors.push(heading);ctx.failureDisplayed=true;},
    addEventListener(name,cb){events[name]=cb;}
  };
  ctx.globalThis=ctx.window=ctx;
  const done=runInNewContext(lease,ctx);
  if (lock==='owner') {
    assert.equal(ctx.tideWriteAccess,true);
    assert.equal(typeof events.pagehide,'function');
    assert.equal(typeof events.pageshow,'function');
    events.pagehide();
  }
  await done;
  assert.equal(ctx.tideWriteAccess,false);
  const protectedReturn=location.searchParams.get('road')==='west' && lock!=='owner';
  assert.deepEqual(starts,protectedReturn?[]:[lock==='owner']);
  assert.deepEqual(errors,protectedReturn?[lock==='busy'?'另一页正在记录旅程':'浏览器暂时无法保存旅程']:[]);
  assert.equal(location.search,query);
}
for(const lock of ['absent','throws','busy','owner']){
  for (const query of ['?journey=3','?journey=2&road=west','?road=west&journey=1','?journey=3&road=west','?road=east&journey=1']){
    await run(query,lock);
  }
}
console.log('TIDE 20 desktop return lease cases passed');