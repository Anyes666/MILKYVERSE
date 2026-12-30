import assert from 'node:assert/strict';
import test from 'node:test';
import {introParty,rest,type Rider} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,type Wind} from '../../src/voyage/wind/rules.ts';
import {target} from '../../src/voyage/wind/course.ts';
import {pilot} from './wind.ts';

function rider(id:Rider['id'],n=1){
  const lead:Rider={id,rank:0,style:'ember'};
  return create(makeLeg(n,'wind',[lead,...introParty.filter(c=>c.id!==id).slice(0,3)]));
}
function approach(a:Wind,err:'fall'|'miss'|'none'='none'){
  const m=a.mark!;
  const begin=a.ticks;
  while(a.mark===m&&a.ticks-begin<700){
    const o=pilot(a);
    o.evade=o.dash=false;
    delete o.slot;
    if(err==='fall')o.press=o.act=!m.high;
    if(err==='miss'){
      const dx=target(m,a.ticks+4).x-a.x-a.vx*.043-m.side*(a.spread+.66);
      o.x=Math.abs(dx)>.14?Math.sign(dx)*Math.SQRT1_2:0;
      o.z=o.x?Math.SQRT1_2:1;
    }
    a.step(o);a.sounds.length=0;
  }
  assert.notEqual(a.mark,m);
}

test('风信 · 高低不论顺序，重复同一面和接力都不能合信',()=>{
  let high=0,low=0,repeated=0;
  for(let n=1;n<=48;n++){
    const a=rider('gale',n);
    let fold=0,letters=0;
    while(a.mark){
      const m=a.mark;
      approach(a);
      if(m.kind!=='relay'){
        const half=m.high?1:2;
        if(fold===half)repeated++;
        if(fold&&fold!==half){if(fold===1)high++;else low++;fold=0;letters++;}
        else fold=half;
      }
      assert.equal(a.fold,fold);assert.equal(a.letters,letters);assert.equal(a.mail,Math.min(letters,2));
    }
    assert.ok(letters>=1);
  }
  assert.ok(high>0&&low>0&&repeated>0);
});

test('风信 · 逐羽能留两封，换人保留。每次红绸只扣一封，第三下才受伤',()=>{
  for(const id of ['gale','milu'] as const){
    const a=rider(id);
    while(a.mark&&a.letters<2)approach(a);
    const capacity=id==='gale'?2:1;
    assert.equal(a.mail,capacity);
    a.step({...rest(),slot:1});
    assert.equal(a.mail,capacity);
    let hits=0;
    while(a.mark&&hits<capacity+1){
      const m=a.mark;
      if(m.kind==='swoop'||m.kind==='hurdle'){
        const before=a.streak;
        approach(a,'fall');hits++;
        if(hits<=capacity){
          assert.equal(a.hurt,0);assert.equal(a.crashes,0);assert.equal(a.streak,before);
          assert.equal(a.saves,hits);assert.equal(a.shieldAt,a.ticks);assert.equal(a.mail,capacity-hits);
        }else{assert.ok(a.hurt>0);assert.equal(a.crashes,1);}
      }else if(m.kind==='relay')approach(a);
      else{
        const mark=a.mark;
        while(a.mark===mark)a.step({...rest(),z:1,x:0,act:!m.high});
      }
    }
    assert.equal(hits,capacity+1);
  }
});

test('风信 · 星柚派小满接回擦过的高环，只补金环，不赠白星和落款',()=>{
  for(const id of ['aster','milu'] as const){
    const a=rider(id);
    assert.ok(a.mark!.high);
    assert.equal(a.catReady,id==='aster');
    approach(a,'miss');
    const awarded=id==='aster'?1:0;
    assert.equal(a.gold,awarded);assert.equal(a.deputy,awarded);assert.equal(a.pounce,56*awarded);
    assert.equal(a.fold,0);assert.equal(a.centres,0);
    for(let k=0;k<56;k++)a.step(rest());
    assert.equal(a.pounce,0);
  }
});

test('风信 · 牵引可过 95 条线，持续前推、定时换人冲刺仍须自己找高低两面才能点亮二星',()=>{
  for(let n=1;n<=48;n++)for(const reply of n===1?[0] as const:[1,2] as const){
    const a=create(makeLeg(n,'wind',undefined,reply));
    while(a.status==='playing'&&a.ticks<a.leg.span*2){
      const cast=a.ticks%60===0,evade=a.ticks%180===0;
      a.step({...rest(),z:1,cast,skill:cast,evade,dash:evade,slot:cast?(a.slot+1)%4:undefined});
    }
    assert.equal(a.status,'clear');assert.equal(a.letters,0);assert.equal(a.meter().stars,1);
  }
});

test('风信 · 第十四站双闸里，小满只接擦肩的高环，不能穿过另一道红绸',()=>{
  for(const id of ['aster','frog'] as const)for(const left of [4,5,6,7]){
    const crew:Rider[]=[{id,style:'haven',rank:20},...introParty.filter(c=>c.id!==id).slice(0,3)];
    const a=create(makeLeg(14,'wind',crew,1));
    while(!a.next&&a.ticks<200){
      const lean=a.ticks<left;
      a.step({...rest(),x:lean?-Math.SQRT1_2:0,z:lean?Math.SQRT1_2:1,act:true,press:a.ticks===0});
    }
    assert.equal(a.next,1);
    assert.equal(a.crashes,left>4?1:0);
    assert.equal(a.deputy,left===4&&id==='aster'?1:0);
    assert.equal(a.gold,a.deputy);
  }
});
