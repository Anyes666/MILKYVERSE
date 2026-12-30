import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {castFor,direction,type Line,type Part,type Cast} from '../../src/voyage/dialogueCast.ts';
import {blocking,business} from '../../src/voyage/stageDirections.ts';
import story from '../../art/night-script.json' with {type:'json'};
import cut from '../../art/starfall/robin.json' with {type:'json'};
import {starOrder} from '../../src/characters.ts';
import {lessonCard} from '../../src/catchLesson.ts';
import {portraitActor} from '../../src/starWords.ts';

function cue(n:number,page:'prologue'|'last',index:number,partner?:string):Line{
  const s=story.stations[n-1];
  return {chapter:s.chapter,...s[page][index],index,choosing:false,partner};
}
test('旁白不借用角色嘴形，镜头必须跟上有具体动作的听众',()=>{
  const events:[number,number,Part,string,string][]=[
    [25,0,'shiori','Greet','blush'],[28,0,'shiori','Greet','blush'],
    [31,0,'mio','Greet','curl'],[32,0,'mio','','rest'],
    [33,1,'milu','Greet','blush'],[35,0,'milu','Burst','rise'],[36,0,'milu','','rest']
  ];
  for(const [n,i,id,gesture,beat] of events){
    const line=cue(n,'last',i,'奶蛙');
    const cast=castFor(line);
    assert.equal(cast.focus,id);
    assert.equal(cast.speaker,undefined);
    assert.equal(cast.partnerVoice,undefined);
    assert.deepEqual(new Set(cast.parts).size,2);
    const acting=direction(line,id,false);
    assert.equal(acting.gesture,gesture);
    assert.equal(acting.cue?.beat,beat);
    if(beat==='rest')assert.equal(blocking(acting.cue,id,2.45,false).blink,1);
    if(beat==='blush')assert(blocking(acting.cue,id,2.55,false).blush>.32);
    if(beat==='rise')assert(blocking(acting.cue,id,2.55,false).light>.72);
    assert.equal(business({...line,solo:true}),undefined);
  }
});
test('冰兽撞门时米露在场，女王走到她身前。该对话可从任一行重放',()=>{
  let prev:Cast|undefined;
  for(let i=0;i<6;i++){
    const row=cue(37,'prologue',i,i===4?'雪绒':'瑟琳娜');
    prev=castFor(row,prev);
    if(i<3)continue;
    for(const shot of [prev,castFor(row)]){
      assert.deepEqual(new Set(shot.parts),new Set(['serenna','milu']));
      assert.equal(shot.speaker,i===4?'serenna':undefined);
    }
  }
  const action=business(cue(37,'prologue',5));
  const queen=blocking(action,'serenna',1,false);
  const child=blocking(action,'milu',1,false);
  assert(queen.forward>0&&child.forward<0);
  assert.deepEqual(blocking(action,'milu',1,true),blocking(action,'milu',7,true));
});
test('脱手后的镜头转给小晚和奶蛙。旧镜头不得把知更鸟带回来',()=>{
  const departing=cue(40,'last',0,'瑟琳娜');
  for(const previous of [undefined,castFor(cue(40,'prologue',4,'瑟琳娜')),castFor(cue(37,'prologue',4,'雪绒'))]){
    const hands=castFor(departing,previous);
    assert.deepEqual(hands.parts,['serenna','milu']);
    assert.equal(business(departing)?.beat,'fly');
    const child=castFor(cue(40,'last',1,'瑟琳娜'),hands);
    assert.equal(child.speaker,'echo');
    assert.deepEqual(new Set(child.parts),new Set(['frog','echo']));
  }
});
test('鸟身三角形与手套两道接缝对应本次打包的女王模型',()=>{
  const file=readFileSync(new URL('../../../game/assets/party-serenna.glb',import.meta.url));
  assert.equal(createHash('sha256').update(file).digest('hex'),cut.source);
  const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString('utf8'));
  const tri=glb.accessors[glb.meshes[0].primitives[0].indices].count/3;
  assert.equal(cut.count,tri);
  assert.equal(cut.pieces.length,new Set(cut.pieces).size);
  assert(cut.pieces.length>300&&cut.pieces.every(n=>Number.isInteger(n)&&n>=0&&n<tri));
  assert.deepEqual(cut.seams.map(loop=>loop.length).sort((a,b)=>a-b),[4,10]);
  assert(cut.seams.flat(2).every(Number.isFinite));
  assert.equal(glb.nodes.filter((p:{name:string})=>p.name==='Robin').length,1);
});
test('九篇双人对话的左右站位不随换人而改变，双人照没有口型',()=>{
  for(const id of starOrder){
    const p=lessonCard(id);
    for(const line of [...p.opening,...p.home]){
      const actor=portraitActor(line.who);
      assert(actor===id||actor===p.partner);
      const q={...line,chapter:3,index:0,choosing:false,who:actor,duet:{left:p.partner,right:id,poster:false}};
      const pair=castFor(q);
      assert.deepEqual(pair.parts,[p.partner,id]);
      assert.equal(pair.speaker,actor);
      assert.equal(castFor({...q,duet:{...q.duet,poster:true}}).speaker,undefined);
    }
  }
});


test('自寄信、救援与镜面两端的听众不受上一镜的说话人影响',()=>{
  const letter=cue(2,'prologue',3,'阿鼠');
  const twins=cue(47,'last',0,'月见里澪');
  const prev:Cast={chapter:12,focus:'mio',parts:['echo','mio']};
  assert.equal(castFor(letter).focus,'mouse');
  assert.deepEqual(new Set(castFor(letter).parts),new Set(['mouse','frog']));
  assert.deepEqual(new Set(castFor(twins,prev).parts),new Set(['echo','frog']));
  const mirror=business(twins);
  assert.equal(mirror?.beat,'mirror');
  assert.equal(blocking(mirror,'echo',3.8,false).grimace,1);
  assert.equal(blocking(mirror,'frog',3.8,false).grimace,0);
  for(const i of [2,4]){
    const row=cue(35,'prologue',i,'奶蛋'),d=direction(row,'milu',true);
    assert.equal(d.bright,false);
    assert.ok(d.smile<.08);
    assert.notEqual(d.gesture,'Greet');
    assert.equal(castFor(row).parts.includes('frog'),true);
    if(i===4){
      assert.equal(d.gesture,'Offer');
      const mark=blocking(d.cue,'milu',1.54,false);
      assert.ok(mark.light>.76&&mark.forward>0);
    }
  }
});

