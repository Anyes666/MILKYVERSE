// From valley/ use Node 24: node --experimental-transform-types tests/voice_controls.mjs
import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__VALLEY_KIT_URL__='';
const hooks=registerHooks({resolve(id,ctx,next){
  if(id==='@babylonjs/loaders/glTF')id+='/index.js';
  if(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js'))id+='.js';
  return next(id,ctx);
}});
const {Interface}=await import('../src/ui.ts');
const {VoyageMenu}=await import('../src/voyage/menu.ts');
const {Theatre}=await import('../src/voyage/theatre.ts');
const {StarVoices}=await import('../src/starDubbing.ts');
const {ValleyAudio}=await import('../src/audio.ts');
const {StarMenu}=await import('../src/starMenu.ts');
const {lessonCard}=await import('../src/catchLesson.ts');
const {caught}=await import('../src/voyage/tickets.ts');
const {stations,makeLeg}=await import('../src/voyage/levels.ts');
hooks.deregister();

const flush=()=>new Promise(done=>setImmediate(done));
const noop=()=>{};
function fixture(t){
  const doc=globalThis.document,fetch=globalThis.fetch,calls=[];
  globalThis.document={hidden:false,addEventListener:noop};
  globalThis.fetch=async url=>{
    calls.push(url);
    return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
  };
  t.after(()=>{globalThis.fetch=fetch; if(doc)globalThis.document=doc;else delete globalThis.document;});
  const context={
    state:'suspended',currentTime:0,sampleRate:22050,sources:[],
    async suspend(){this.state='suspended';},
    async resume(){this.state='running';},
    createGain(){return {connect:noop,disconnect:noop,gain:{setValueAtTime:noop,setTargetAtTime:noop,cancelScheduledValues:noop}};},
    createBuffer(n,length){return {getChannelData:()=>new Float32Array(length)};},
    createBufferSource(){
      const src={context:this,connect:noop,disconnect:noop,start:noop,stop(at){this.ends=at;},ends:Infinity};
      this.sources.push(src);return src;
    },
    async decodeAudioData(){return {sampleRate:22050,duration:4,getChannelData:()=>new Float32Array(88200)};}
  };
  const audio=new ValleyAudio(()=>context),voices=new StarVoices(audio);
  const ui=Object.assign(Object.create(Interface.prototype),{audio,voices,soundIcon:noop,onSound:noop,openPanel:''});
  return {ui,voices,audio,context,calls};
}

test('自由冒险关闭声音时结束当前配音，重新开声音不续播旧句',async t=>{
  const {ui,voices,audio,context}=fixture(t);
  await audio.set(true);
  assert.equal(await voices.say('哞哞','回家一个，就敲一下碗报平安。那晚只响了四声。你去对岸找找阿鼠的饭帖吧。'),true);
  const source=context.sources.at(-1);
  context.currentTime=1;
  ui.sound(false);await flush();
  assert.equal(context.state,'suspended');
  assert.equal(voices.speaking,false);
  assert.ok(Number.isFinite(source.ends));
  ui.sound(true);await flush();
  assert.equal(context.state,'running');
  assert.equal(voices.cue,'');
});

test('夜渡静音后，从已听对话点听先前一句，只加载所选角色和台词',async t=>{
  const {ui,audio,voices,calls}=fixture(t);
  await audio.set(true);await audio.set(false);
  const lines=stations[0].prologue;
  assert.ok(lines.length>1);
  const talk=Object.assign(Object.create(Theatre.prototype),{piece:{lines},index:1,shown:true,suspended:true,muted:true,voices});
  const menu=Object.assign(Object.create(VoyageMenu.prototype),{talk,ui,dialog:'history',page:'lines',screen:{querySelector:()=>null},notice:noop});
  await menu.route('listen','0');await flush();
  const expected=voices.key(lines[0].who,lines[0].text);
  assert.ok(expected);
  assert.equal(audio.enabled,true);
  assert.equal(voices.playing,expected);
  assert.deepEqual(calls,['assets/voice/'+expected+'.mp3']);
});

test('静音完成拾音后，点击结算页喇叭应播放灯背留言',async t=>{
  const {ui,audio,voices,calls}=fixture(t);
  await audio.set(true);await audio.set(false);
  const leg=makeLeg(1,'loom'),line=caught(leg);
  const menu=Object.assign(Object.create(VoyageMenu.prototype),{ui,page:'result',claim:{leg,ok:true,issue:''},screen:{querySelector:()=>null},notice:noop});
  await menu.route('echo','');await flush();
  const expected=voices.key(line.who,line.text);
  assert.ok(expected);
  assert.equal(audio.enabled,true);
  assert.equal(voices.playing,expected);
  assert.deepEqual(calls,['assets/voice/'+expected+'.mp3']);
});

test('双人课自动播放的句间空隙点击重听，不得中途切到下一句',async t=>{
  const {ui,audio,voices,context}=fixture(t);
  await audio.set(true);
  const pairLines=lessonCard('sunny').opening,first=pairLines[0];
  assert.ok(pairLines.length>1);
  const oldWindow=globalThis.window;
  let timer,steps=0;
  globalThis.window={setTimeout(fn,delay){timer={fn,delay};return 0;}};
  t.after(()=>{if(oldWindow)globalThis.window=oldWindow;else delete globalThis.window;});
  const menu=Object.assign(Object.create(StarMenu.prototype),{
    ui,mode:'pair',line:0,pairLines,autoplay:true,root:{hidden:false},
    currentVoice:[first.who,first.text],advance(){steps++;}
  });
  menu.schedule();
  timer.fn(); // first line has ended; player starts a replay inside the pause
  assert.equal(timer.delay,420);
  const gap=timer;
  await menu.replay();
  assert.equal(voices.playing,voices.key(first.who,first.text));
  if(timer===gap)gap.fn();
  assert.equal(steps,0);
  context.sources.at(-1).onended();
  for(let i=0;i<4&&!steps;i++)timer.fn();
  assert.equal(steps,1);
});
