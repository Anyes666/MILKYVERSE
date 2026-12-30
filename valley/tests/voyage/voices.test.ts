import test,{type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {setImmediate} from 'node:timers/promises';
import {words as dawn} from '../../src/morning/book.ts';
import script from '../../art/night-script.json' with {type:'json'};
import type {ValleyAudio} from '../../src/audio.ts';
import {characters,isStar,partyOrder} from '../../src/characters.ts';
import {StarVoices} from '../../src/starDubbing.ts';
import {allEpisodes,readStars} from '../../src/starBook.ts';
import {chapterLines,rainCast,tales} from '../../src/starTales.ts';
import {callouts,rainScript} from '../../src/starWords.ts';
import {valleyLine,valleyLines} from '../../src/valleyVoices.ts';
import {Festival} from '../../src/festival.ts';
import {initial} from '../../src/save.ts';
import {readVoyage} from '../../src/voyage/book.ts';
import {JourneyVoice} from '../../src/voyage/journeyVoice.ts';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import through from '../../art/starfall/under-script.json' with {type:'json'};
import {prepare as prepareWake} from '../wake_fixture.mjs';
import {Dispatch} from '../../src/voyage/rail/rules.ts';
import {broadcasts} from '../../src/voyage/stationCalls.ts';
import {Toll} from '../../src/voyage/toll/rules.ts';
import {gathering} from '../../src/voyage/toll/score.ts';
import type {Activity,Meter} from '../../src/voyage/base.ts';
import type {Adventure} from '../../src/simulation.ts';
import type {Place} from '../../src/world.ts';
import type {Say} from '../../src/voyage/theatre.ts';
import {bondMemory,letterMemory} from '../../src/voyage/records.ts';

const {seen,cues}=rainScript();
const picks=[1,2] as const;
const meter:Meter={progress:1,aim:'',hint:'',score:0,stars:1};
// Test-side casting contract. An unlisted speaker must never quietly inherit the narrator.
const actors=new Map<string,string>([
  ...partyOrder.map(id=>[characters[id].name,id] as const),
  ['阿鼠','mouse'],['旧时的奶蛙','frog'],['去年的声音','sunny'],['两个人','verna'],['奶蛙和奶蛋','frog'],
  ['小晚','wan'],['门内','wan'],['哞哞','moo'],['石鼓','drum'],['果果','fruit'],['呼呼','wind'],
  ['米粒','rice'],['卷叶','leaf'],['眨眨','blink'],['守护兽','beast'],['孩子','kid'],
  ['浇花人','gardener'],['小满','cat'],['知更鸟','robin'],
  ...['旁白','屋檐下','花钟','旧哨亭','炉边','听星台','玻璃窗','调度室','床脚','麦田']
    .map(who=>[who,'radio'] as const),
]);

function cue(who:string,text:string){
  const label=`${who}｜${text}`,actor=actors.get(who),key=seen.get(who+'\n'+text);
  assert.ok(actor,'未指定配音说话人 '+label);
  assert.ok(text.trim()&&key,'缺少配音 '+label);
  assert.match(key,/^[a-z]+-(?:\d{2,}|v[0-9a-z]+)$/);
  assert.ok(key.startsWith(actor+'-'),label);
  assert.deepEqual(cues[key],{actor,text},label);
  return key;
}

test('对白按原文及说话人查询，覆盖旧章节、旧冒险和两种分支',()=>{
  assert.deepEqual(new Set(seen.values()),new Set(Object.keys(cues)));
  for(const line of seen.keys()){
    const separator=line.indexOf('\n');
    cue(line.slice(0,separator),line.slice(separator+1));
  }
  for(const id of allEpisodes){
    const tale=tales[id];
    for(const [who,text] of [...tale.lines,...tale.forks.flatMap(fork=>fork.reply),...tale.last])cue(who,text);
  }
  const book=readStars();
  for(const pick of picks){
    for(const id of partyOrder)if(isStar(id))book.choices[id]=pick;
    for(const [who,text] of chapterLines('dawn',book))cue(who,text);
  }
  for(const [who,text] of valleyLines){
    assert.deepEqual(valleyLine(who,text),[who,text]);
    cue(who,text);
  }
  assert.equal(seen.has('奶蛋\n'+callouts.frog.swap),false);
});

test('过桥以后的所有行程和两种回信选择都能按角色播放留言',async t=>{
  const {voices,hear}=playback(t);
  const heard=new Set<string>();
  for(const side of picks){
    const {table}=prepareWake(side);
    assert.equal(Object.keys(table).length,48);
    for(const rows of Object.values(table)){
      assert.equal(rows.length,8);
      for(const {who,text,cue:key} of rows){
        assert.equal(key,cue(who,text));
        if(heard.has(key))continue;
        assert.ok(await voices.say(who,text));
        await hear({who,text});
        heard.add(key);
      }
    }
  }
  assert.equal(heard.size,435);
  assert.deepEqual(voices.faults,[]);
});

function playback(t:TestContext){
  const started:string[]=[],mixed:Float32Array[]=[];
  t.mock.method(globalThis,'fetch',async (path:string)=>new Response(path));
  const doc={hidden:false,addEventListener(){}};
  const win={setTimeout:()=>0,clearTimeout(){}};
  for(const [key,value] of Object.entries({document:doc,window:win})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>original?Object.defineProperty(globalThis,key,original):Reflect.deleteProperty(globalThis,key));
  }
  // Exercise the production lookup, URL, decode and start calls without a browser audio device.
  const context={
    currentTime:1,
    async decodeAudioData(data:ArrayBuffer){
      return {path:new TextDecoder().decode(data),getChannelData:()=>new Float32Array([.5]),sampleRate:32000};
    },
    createBuffer(channels:number,count:number,sampleRate:number){
      assert.equal(channels,1);
      assert.equal(sampleRate,32000);
      const samples=new Float32Array(count);mixed.push(samples);
      return {path:'mixed',getChannelData:()=>samples,sampleRate};
    },
    createGain:()=>({gain:{setTargetAtTime(){}},connect(){}}),
    createBufferSource(){
      return {context,buffer:{path:''},connect(){},stop(){},start(){started.push(this.buffer.path);}};
    },
  };
  const audio={enabled:true,dialogueBus:{context,output:{}}};
  const voices=new StarVoices(audio as unknown as ValleyAudio);
  let heard=0;
  return {audio,voices,async hear({who,text}:Say){
    const key=cue(who,text);
    await setImmediate();
    assert.equal(started.length,++heard,`应播放一次 ${who}｜${text}`);
    const chorus=who==='两个人'&&text==='换哨！'||who==='奶蛙和奶蛋'&&text==='小晚！',reply=who==='薇尔娜'&&text==='收班！';
    if(chorus||reply){
      assert.equal(started.at(-1),'mixed');
      const x=mixed.at(-1)!;
      assert.equal(x.length,chorus?1665:6082);
      assert.ok(Math.abs(x[0]-(chorus?.325:.5))<1e-5);
      assert.ok(Math.abs(x.at(-1)!-(chorus?.275:.415))<1e-5);
      assert.equal(x.filter(Boolean).length,2);
    }else assert.equal(started.at(-1),'assets/voice/'+key+'.mp3');
    assert.equal(voices.playing,key);
  }};
}

test('换哨和门外呼唤使用双人合声，屋里的回答在薇尔娜收班后才响',async t=>{
  const {voices,hear}=playback(t);
  for(const [who,text] of [['两个人','换哨！'],['奶蛙和奶蛋','小晚！'],['薇尔娜','收班！']]){
    assert.equal(await voices.say(who,text),true);
    await hear({who,text});
    voices.stop();
  }
});

test('旧冒险的签名对白、寄信两种回答和阿鼠别名经原声播放入口命中',async t=>{
  const {voices,hear}=playback(t),save=initial(),labels:string[]=[];
  const game={save,places:[],hero:{mode:'ground'},now:0,profile:characters.frog,commit(){},
    sound(type:string,_place:unknown,label:string){if(type==='dialogue')labels.push(label);}};
  const festival=new Festival(game as unknown as Adventure);
  festival.interact({kind:'guide',id:'moomoo',title:'哞哞'} as Place);
  assert.match(labels[0],/^哞哞｜/);
  save.mail.sent=true;save.mail.read=true;
  for(const pick of [0,1] as const){
    save.mail.word=pick;
    festival.interact({kind:'notice',id:'homePost'} as Place);
  }
  assert.equal(new Set(labels).size,3);
  for(const [index,label] of labels.entries()){
    const text=index?label.match(/“([^”]+)”/)![1]:label.split('｜')[1];
    voices.valley(label);
    await hear({who:index?'石鼓':'哞哞',text});
  }
  for(const [who,text] of valleyLines){
    voices.stop();
    voices.valley(who==='阿鼠'?characters.mouse.name:who,text);
    await hear({who,text});
  }
});

test('行记按已保存的选择重播夜渡故事及同行对白，回信保有独立录音',async t=>{
  const {voices,hear}=playback(t),voyage=readVoyage();
  const play=async (rows:Say[])=>{
    assert.ok(rows.length);
    for(const {who,text} of rows){
      assert.ok(await voices.say(who,text),`${who}｜${text}`);
      await hear({who,text});
    }
  };
  for(const {id} of stations){
    const {prologue,arrival,forks,last}=script.stations[id-1];
    voyage.pages[id]={reply:0,result:[]};
    assert.equal(letterMemory(voyage,id),undefined);
    for(const pick of picks){
      voyage.pages[id]!.reply=pick;
      const memory=letterMemory(voyage,id);
      assert.ok(memory);
      assert.deepEqual(memory.lines,[...prologue,...arrival,
        ...(id===48?[dawn.wish,dawn.two,dawn.tomorrow]:[]),forks[pick-1],...last]);
      await play(memory.lines);
      await play([script.responses[id-1][pick-1]]);
      assert.equal(voyage.pages[id]!.reply,pick);
    }
    const [left,right]=script.responses[id-1];
    assert.notEqual(cue(left.who,left.text),cue(right.who,right.text),'两种回信须有自己的录音');
    const recovered=through[id-1];
    assert.equal(recovered.station,id);
    assert.ok(!prologue.some(line=>line.text===recovered.text));
    await play([recovered]);
  }
  for(const id of partyOrder){
    const who=characters[id].name,letter=script.letters[id];
    assert.equal(bondMemory(voyage,id,0),undefined);
    voyage.training[id].bond=3;
    for(const pick of picks){
      voyage.training[id].reply=pick;
      const fork=letter.forks[pick-1];
      const expected=[[letter.stages[0].text],[letter.stages[1].text,fork.answer],[fork.ending]];
      for(const [step,texts] of expected.entries()){
        const memory=bondMemory(voyage,id,step);
        assert.ok(memory);
        assert.deepEqual(memory.lines,texts.map(text=>({who,text})));
        await play(memory.lines);
      }
      assert.equal(voyage.training[id].reply,pick);
    }
  }
  assert.deepEqual(voices.faults,[]);
});

test('全员声线档案的问候、闲置、天气及战斗台词都能播放自己的录音',async t=>{
  const {greeting,records}=await import('../../src/valleyChatter.ts');
  const {voices,hear}=playback(t);
  assert.deepEqual(Object.keys(script.weather).sort(),partyOrder.slice().sort());
  for(const id of partyOrder){
    const who=characters[id].name,{hello,rest,rain,snow,dusk}=script.weather[id];
    assert.equal(hello==='',isStar(id),who);
    const intro=isStar(id)?rainCast[id].intro:hello;
    assert.equal(greeting(id),intro,who);
    const entries=records(id);
    assert.deepEqual(entries.map(({key,text})=>[key,text]),
      Object.entries({hello:intro,rest,rain,snow,dusk,...callouts[id]}),who);
    for(const {text} of entries){
      assert.ok(await voices.say(who,text),`${who}｜${text}`);
      await hear({who,text});
    }
  }
});

test('行程实际播出沿途对白、调度广播与全家到站回答',()=>{
  const heard:Say[]=[],voices={speaking:false,say(who:string,text:string){cue(who,text);heard.push({who,text});}};
  const listener=()=>{
    const caption={textContent:''};
    const banter=new JourneyVoice(voices as unknown as StarVoices,{querySelector:()=>caption} as unknown as HTMLElement);
    return {caption,banter};
  };
  const transmissions=new Set<string>();
  for(const [index,station] of stations.entries()){
    for(const route of ['trail','wind'] as const){
      const {banter,caption}=listener(),leg=makeLeg(station.id,route),start=heard.length;
      const activity={leg,ticks:1,status:'playing'} as Activity;
      banter.step(activity,{...meter,progress:0});
      assert.equal(heard.length,start);
      for(const line of script.chats[index][route]){
        banter.step(activity,meter);
        assert.deepEqual(heard.at(-1),line);
        assert.equal(caption.textContent,line.who+'　'+line.text);
        activity.ticks+=1000;
        banter.step(activity,meter);
        assert.equal(caption.textContent,'');
        activity.ticks+=20;
      }
      assert.deepEqual(heard.slice(start),script.chats[index][route]);
    }

    for(const pick of [0,...picks] as const){
      const train=new Dispatch(makeLeg(station.id,'rail',undefined,pick));
      for(let run=0;run<train.runs.length;run++){
        train.index=run;train.ticks=1;
        const sample=()=>{
          const before=heard.length;
          listener().banter.step(train,meter);
          if(heard.length===before)return;
          const line=heard.at(-1)!;
          assert.equal(line.who,characters.mio.name);
          transmissions.add(line.text);
        };
        sample();
        train.slow=100;sample();train.slow=0;
        train.cars[0].back=true;sample();train.cars[0].back=false;
        train.cars.forEach(car=>{car.branch=car.lane;car.aboard=true;});
        sample();
        train.cars[0].docked=true;sample();train.cars[0].docked=false;
        train.cars.forEach(car=>{car.branch=null;car.aboard=false;});
      }
    }
  }
  assert.deepEqual(transmissions,new Set(broadcasts));

  const toll=new Toll(makeLeg(stations.at(-1)!.id,'toll'));
  const start=heard.length,{banter,caption}=listener();
  for(let index=0;index<toll.strokes.length;index++){
    toll.progress=index;toll.ticks=index+1;
    banter.step(toll,meter);
    assert.equal(caption.textContent,gathering[Math.floor(index/2)].join('　'));
  }
  const finale=heard.slice(start);
  assert.deepEqual(finale,gathering.map(([who,text])=>({who,text})));
  assert.deepEqual(finale.map(({who})=>actors.get(who)).sort(),[...partyOrder,'wan'].sort());
});

// MP3 structure check for the offline speech assets. Skip metadata and walk
// complete Layer III frames so an empty file, renamed text or a truncated take fails.
function mp3Frames(bytes:Buffer){
  const v1Rates=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
  const v2Rates=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
  let at=0,end=bytes.length,frames=0;
  if(bytes.subarray(0,3).toString()==='ID3'){
    if(end<10||bytes.subarray(6,10).some(b=>b&128))return 0;
    at=10+bytes.subarray(6,10).reduce((size,b)=>size*128+b,0)+(bytes[5]&16?10:0);
  }
  if(bytes.subarray(-128,-125).toString()==='TAG')end-=128;
  while(at+4<=end){
    const version=(bytes[at+1]>>3)&3,layer=(bytes[at+1]>>1)&3;
    const rate=(version===3?v1Rates:v2Rates)[bytes[at+2]>>4];
    const frequency=[44100,48000,32000][(bytes[at+2]>>2)&3] / (version===3?1:version===2?2:4);
    if(bytes[at]!==255||(bytes[at+1]&224)!==224||version===1||layer!==1||!rate||!frequency)return 0;
    at+=Math.floor((version===3?144000:72000)*rate/frequency)+((bytes[at+2]>>1)&1);
    frames++;
  }
  return at===end?frames:0;
}

test('每条运行期配音都有完整非空的 MP3，同一录音不能冒充另一位说话人',()=>{
  const assets=new URL('../../../game/assets/voice/',import.meta.url);
  const missing:string[]=[],invalid:string[]=[],copied:string[]=[];
  const hashes=new Map<string,string>();
  for(const [key,{actor}] of Object.entries(cues)){
    let bytes:Buffer;
    try{bytes=readFileSync(new URL(key+'.mp3',assets));}
    catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
      missing.push(key);continue;
    }
    if(mp3Frames(bytes)<2){invalid.push(key);continue;}
    const hash=createHash('sha256').update(bytes).digest('hex'),other=hashes.get(hash);
    if(other&&cues[other].actor!==actor)copied.push(`${other} / ${key}`);
    hashes.set(hash,key);
  }
  const summary=(items:string[])=>items.length?`${items.length}（${items.slice(0,12).join('、')}${items.length>12?'…':''}）`:'0';
  assert.ok(!(missing.length||invalid.length||copied.length),
    `共 ${Object.keys(cues).length} 条，缺文件 ${summary(missing)}，MP3 损坏或为空 ${summary(invalid)}，跨角色复用了同一录音 ${summary(copied)}`);
});
