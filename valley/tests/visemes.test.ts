import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {rainScript} from '../src/starWords.ts';
import {articulate,blendRound,lipRate,spelling,sunnyJaw} from '../src/visemes.ts';
import tracks from '../art/starfall/articulation.json' with {type:'json'};

const bank:Record<string,string>=tracks;
const script=rainScript();
function marks(key:string){
  const [hash,...s]=bank[key].split(' ');
  const units=s.map(item=>{
    const [start,end,py]=item.split(':');
    return {start:Number(start),end:Number(end),py};
  });
  return {hash,units};
}

test('每条最终录音的指纹和对白能逐字对应，时间向前且开度宽度有界',()=>{
  assert.deepEqual(Object.keys(bank).sort(),Object.keys(script.cues).sort());
  for(const [key,{text}] of Object.entries(script.cues)){
    const {hash,units}=marks(key);
    const data=readFileSync(new URL('../../game/assets/voice/'+key+'.mp3',import.meta.url));
    assert.equal(hash,createHash('sha256').update(data).digest('hex').slice(0,12),key);
    assert.equal(units.length,text.match(/[\u3400-\u9fff]/g)!.length,key);
    let prev=0;
    for(const {start,end,py} of units){
      assert.match(py,/^[a-z]+$/,key);
      assert.ok(Number.isInteger(start)&&Number.isInteger(end)&&start>=prev&&end>start,key);
      prev=end;
    }
    const power=new Float32Array(Math.ceil(prev*lipRate/100)+8).fill(1);
    const {opening,curve}=articulate(key,power,hash);
    assert.ok(opening.every(x=>x>=0&&x<=1)&&opening.some(x=>x>.1),key);
    assert.ok(curve.every(x=>x>=-1&&x<=1)&&curve.some(x=>Math.abs(x)>.01),key);
  }
});

test('安静处不做口型，旧音频与新时间表不匹配时仅随原声振幅',()=>{
  const key='milu-01',mute=new Float32Array(400);
  const silent=articulate(key,mute);
  assert.ok(silent.opening.every(v=>v===0)&&silent.curve.every(v=>v===0));
  const power=mute.fill(.42);
  for(const {curve,opening} of [articulate('missing',power),articulate(key,power,'stale')]){
    assert.ok(curve.every(v=>v===0));
    assert.deepEqual(opening,power);
  }
});

test('同一音量下，双唇音先合后开，衣展唇、鱼收圆，翘舌音不当作衣',()=>{
  const at=(py:string,offset:number)=>{
    for(const key of Object.keys(bank)){
      const item=marks(key).units.find(q=>q.py===py&&q.end-q.start>=21);
      if(!item)continue;
      const i=Math.round(((item.start+offset)/100-.016)*lipRate);
      const data=articulate(key,new Float32Array(i+4).fill(1));
      return {curve:data.curve[i],open:data.opening[i]};
    }
    throw Error('No sustained '+py);
  };
  for(const py of ['ma','bu','pao']){
    assert.ok(at(py,1).open<.12,py);
    assert.ok(at(py,13).open>.38,py);
  }
  assert.ok(at('yi',12).curve<-.62&&at('yu',12).curve>.62);
  assert.ok(at('shi',12).curve>-.3);
  assert.ok(at('a',12).open>at('yi',12).open);
  for(const py of ['ju','qu','xu','yu','lv','nv'])assert.equal(spelling(py).vowel,'v');
  for(const py of ['shi','zhi','chi','zi','si','ri','ci'])assert.equal(spelling(py).vowel,'apical');
  assert.equal(sunnyJaw(0,0),-.96);
  assert.equal(sunnyJaw(1,0),1);
  assert.ok(sunnyJaw(.52,-.85)<-.37&&sunnyJaw(.52,.92)<-.23);
  assert.ok(sunnyJaw(.92,-.09)>.4);
  assert.ok(blendRound(-1)>0&&blendRound(-1)<blendRound(0)&&blendRound(0)<blendRound(1)&&blendRound(1)<1);
});
