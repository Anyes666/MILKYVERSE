import test from 'node:test';
import assert from 'node:assert/strict';
import {characters,partyOrder} from '../../src/characters.ts';
import {bondStory,invitation,pairRecord} from '../../src/field/friendsStory.ts';
import {readVoyage,voyageEvent,type Order,type Voyage} from '../../src/voyage/book.ts';
import {letters,shortest,stations} from '../../src/voyage/levels.ts';
import {rest} from '../../src/voyage/base.ts';
import {MeetingGame,meetings} from '../../src/voyage/meeting.ts';
import {frame} from '../../src/voyage/dialogueCast.ts';
import {windowLens} from '../../src/voyage/pane/framing.ts';
import {MistGlass} from '../../src/voyage/pane/glass.ts';
import {destinations,origin} from '../../src/voyage/pane/trace.ts';

function save(v:Voyage,request:Order,expected=v.revision){
  assert.equal(voyageEvent(v,{type:'voyage',request,expected}),true,JSON.stringify(request));
}
function stationDone(v:Voyage,station:number,answer:1|2){
  save(v,{do:'arrive',station});
  for(let index=0;index<8;index++)
    save(v,{do:'finish',station,index,mark:{stars:1,score:0,frames:shortest(station,index),team:v.team}});
  save(v,{do:'answer',station,answer});
}

test('同行现场 · 21 人三段故事的两条回复、重温及重载均保留原进度',()=>{
  for(const id of partyOrder)for(const pick of [1,2] as const){
    const v=readVoyage(),letter=letters[id],start=bondStory(v,id,0)!;
    assert.equal(start.text,letter.stages[0].text);
    assert.equal(bondStory(v,id,1),undefined);
    save(v,start.order()!,start.rev);
    assert.equal(bondStory(v,id,1),undefined);
    stationDone(v,1,1);
    const choice=bondStory(v,id,1)!;
    assert.deepEqual(choice.choices,letter.forks);
    assert.equal(choice.order(),undefined);
    const request=choice.order(pick)!;
    save(v,request,choice.rev);
    assert.equal(voyageEvent(v,{type:'voyage',request,expected:choice.rev}),false);
    assert.equal(bondStory(v,id,2),undefined);
    save(v,{do:'rank',id,to:4});
    for(let n=2;n<=4;n++)stationDone(v,n,1);
    const gift=bondStory(v,id,2)!;
    assert.equal(gift.text,letter.forks[pick-1].ending);
    save(v,gift.order()!,gift.rev);
    const reloaded=readVoyage(v);
    assert.equal(reloaded.training[id].bond,3);
    assert.equal(reloaded.training[id].reply,pick);
    for(const stage of [0,1,2]){
      const review=bondStory(reloaded,id,stage)!;
      assert.equal(review.review,true);
      assert.equal(review.order(pick===1?2:1),undefined);
    }
    assert.equal(bondStory(reloaded,id,2)?.text,gift.text);
    assert.equal(bondStory(reloaded,id,3),undefined);
  }
});

function run(chapter:number,pick:1|2){
  const game=new MeetingGame(chapter,pick);
  for(let i=0;i<3000&&game.phase!=='done';i++){
    const o=rest(),goal=game.goal;
    if(goal&&!game.atGoal){
      const x=goal.x-game.feet.x,z=goal.z-game.feet.z,d=Math.hypot(x,z);
      o.x=x/d;o.z=z/d;
    }
    game.step(o);
  }
  assert.equal(game.phase,'done');return game;
}
test('赴约现场 · 练习不写、两封回信分别进入十二处双人路线、半途不写、只收最好成绩',()=>{
  const practice=readVoyage();
  assert.deepEqual(invitation(practice,0)?.lines,meetings[0].join);
  assert.equal(pairRecord(practice,run(0,1)),undefined);
  for(const pick of [1,2] as const){
    let v=readVoyage();
    for(let n=1;n<=12;n++){
      assert.equal(invitation(v,n),undefined);
      for(let i=n*4-3;i<=4*n;i++)stationDone(v,i,pick);
      const offer=invitation(v,n)!;
      assert.equal(offer.pick,pick);
      assert.equal(offer.token,stations[4*n-1].forks[pick-1].token);
      assert.deepEqual(offer.lines,[meetings[n].start[pick-1],...meetings[n].join]);
      assert.equal(pairRecord(v,new MeetingGame(n,pick)),undefined);
      const done=run(n,pick);
      save(v,pairRecord(v,done)!,offer.rev);
      v=readVoyage(v);
      assert.equal(v.meetings?.[n],done.earned);
      assert.equal(pairRecord(v,done),undefined);
    }
  }
});

test('现场雾窗 · 单一帧驱动，可撤销在途手势、重画和释放监听',()=>{
  const original=new Map<string,PropertyDescriptor|undefined>();
  function stub(key:string,value:unknown){
    original.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,value});
  }
  try{
    stub('matchMedia',()=>({matches:false}));
    stub('document',{hidden:false,createElementNS:()=>({setAttribute(){},getTotalLength:()=>100})});
    stub('devicePixelRatio',1);
    stub('Path2D',class {moveTo(){}quadraticCurveTo(){}lineTo(){}});
    stub('requestAnimationFrame',()=>assert.fail('雾窗不得创建单独时钟'));
    let draws=0;
    const brush=new Proxy({clearRect(){draws++;},createRadialGradient(){return {addColorStop(){}}},
      createLinearGradient(){return {addColorStop(){}}}},{get:(obj,k)=>Reflect.get(obj,k)??(()=>{})});
    const host=Object.assign(new EventTarget(),{dataset:{},clientWidth:500,clientHeight:400,
      removeAttribute(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:500,height:400}),
      querySelector:()=>({getContext:()=>brush})});
    const pointer=(type:string,p:typeof origin)=>host.dispatchEvent(Object.assign(new Event(type),{
      clientX:p.x*500,clientY:p.y*400,isPrimary:true,pointerType:'touch',button:0,pointerId:1}));
    const choices:string[]=[];
    const sheet=new MistGlass(host as unknown as HTMLElement,'frog',k=>choices.push(k));
    assert.equal(draws,1);sheet.frame(0);assert.equal(draws,1);sheet.frame(.04);assert.equal(draws,2);
    pointer('pointerdown',origin);pointer('pointermove',destinations.a);
    assert.equal(sheet.cancelStroke(),true);
    pointer('pointerup',destinations.a);assert.deepEqual(choices,[]);
    pointer('pointerdown',origin);pointer('pointerup',destinations.b);
    assert.equal(sheet.status.written,true);assert.deepEqual(choices,['b']);
    sheet.answer('a');assert.deepEqual(choices,['b']);
    sheet.reset('frog');sheet.answer('a');sheet.frame(.9);
    assert.equal(sheet.status.written,false);assert.deepEqual(choices,['b','a']);
    sheet.reset('frog');sheet.dispose();pointer('pointerdown',origin);pointer('pointerup',destinations.a);
    assert.deepEqual(choices,['b','a']);
  }finally{
    for(const [key,prev] of original){
      if(prev)Object.defineProperty(globalThis,key,prev);else Reflect.deleteProperty(globalThis,key);
    }
  }
});

test('雾窗取景 · 21 人横竖屏都在窗边，框底不沉到脚下，脸与台词错开',()=>{
  for(const id of partyOrder)for(const aspect of [.4,.46,.58,.92,1.2,1.77,2.2]){
    const bottom=aspect<=1?.92:.87;
    const lens=windowLens(id,aspect,bottom);
    const {height,distance,pitch,range,turn,back,fov,size}=lens;
    assert.ok(height>.85);
    const bottomY=height-distance*Math.sin(pitch)-size*(bottom-.5)*Math.cos(pitch);
    assert.ok(bottomY>=.20,id+' '+aspect+' '+bottomY);
    const depth=back*Math.cos(turn)-characters[id].scale*frame[id][1];
    const eyeZ=depth*Math.cos(pitch);
    const col=.5-back*Math.sin(turn)/(2*aspect*eyeZ*Math.tan(.5*fov));
    const row=.5-depth*Math.sin(pitch)/(2*eyeZ*Math.tan(.5*fov));
    assert.ok(Math.abs(range-depth)<1e-6);
    assert.ok(Math.abs(col-(aspect<=1?.25:.2))<1e-6);
    assert.ok(Math.abs(row-(aspect<=1?.277:.369))<1e-6);
    assert.ok(Math.abs(2*distance*Math.tan(fov/2)-size)<1e-6);
  }
});
