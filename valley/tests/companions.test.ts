import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {applyChange,initial,MemoryJournal,type Progress} from '../src/save.ts';
import {Valley,riverX,waterY,distance,type WorldData} from '../src/world.ts';
import {herd} from '../src/companions.ts';
import {cartFits} from '../src/cartPath.ts';
import {canReply} from '../src/enemy.ts';
import {frameCourt} from '../src/courtCamera.ts';
const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
function game(save:Partial<Progress>={}){
  const j=new MemoryJournal();
  j.state={...initial(),...save};
  const g=new Adventure(new Valley(data),structuredClone(j.state),j,()=>4000);
  function tick(...keys:Key[]){
    const input=neutral();keys.forEach(k=>input.press.add(k));
    g.step(1/60,input);
  }
  return {g,j,tick};
}

test('分果原子扣费，退去的守护兽只在营地来吃。篡改、重复和空口袋不扣费',()=>{
  let s=initial();
  const share={type:'share' as const,id:'warden',atCamp:false};
  for(const id of ['boss','ford','__proto__','toString',''])assert.equal(applyChange(s,{...share,id}).ok,false);
  assert.equal(applyChange(s,{...share,atCamp:true}).ok,false);
  assert.equal(applyChange({...s,fruit:0},share).ok,false);
  s=applyChange(s,share).state;
  assert.deepEqual(s.friends,['warden']);assert.deepEqual(s.fallen,['warden']);assert.equal(s.fruit,0);
  assert.equal(applyChange({...s,fruit:4},{...share,atCamp:true}).ok,false);
  assert.equal(applyChange({...s,fruit:4},share).ok,false);
  const altered={...s,friends:['boss','ford','warden','warden'],bloom:['warden','ridge','creek']};
  const checked=applyChange(altered,{type:'dusk',on:true}).state;
  assert.deepEqual(checked.friends,['warden']);assert.deepEqual(checked.bloom,['warden']);
  const legacy=initial();
  delete (legacy as Partial<Progress>).friends;delete (legacy as Partial<Progress>).bloom;
  const guest=applyChange({...legacy,fallen:['creek']},{...share,atCamp:true,id:'creek'});
  assert.ok(guest.ok);assert.deepEqual(guest.state.friends,['creek']);
});

test('野外金圈分果不打掉生命值，解除裂岩阻挡。浇水及采摘均需到场',async()=>{
  const {g,j,tick}=game({rift:true});
  const e=g.foes.find(f=>f.id==='warden')!;
  g.teleport({x:e.x,z:e.z-2.43});
  tick();
  assert.equal(g.cart.gift,undefined);
  for(let i=0;i<200&&!canReply(g,e);i++)tick();
  assert.ok(canReply(g,e));
  tick('bowl');assert.equal(g.near?.kind,'share');
  tick('use');await g.settle();tick();
  assert.equal(e.mode,'down');assert.equal(e.health,e.max);assert.equal(g.save.fruit,0);
  assert.deepEqual(j.state.friends,['warden']);
  assert.equal(g.inBattle,false);
  const p=g.cart.garden.find(t=>t.id==='orchard-warden')!;
  assert.equal(g.cart.tree(p),1);
  g.teleport(g.cart.parked);tick('wave');await g.settle();assert.equal(g.cart.tree(p),1);
  g.teleport(p);
  for(let i=0;i<540&&g.ability>0;i++)tick();
  tick('wave');await g.settle();tick();
  assert.equal(g.cart.tree(p),3);assert.equal(g.near?.id,p.id);
  tick('use');await g.settle();tick();
  assert.equal(g.save.fruit,2);assert.equal(g.cart.tree(p),2);
  assert.equal(applyChange(g.save,{type:'harvest',id:e.id,now:4000+179999}).ok,false);
  assert.equal(applyChange(g.save,{type:'harvest',id:e.id,now:4000+180000}).ok,true);
});

test('未接招或已经反击不能分果，营地补交朋友后可以摸头、休息催果、重新召车',async()=>{
  const {g,tick}=game({fallen:['trail0']});
  const e=g.foes.find(f=>f.id==='creek')!;
  g.teleport({x:e.x,z:e.z-2.64});tick();
  assert.equal(g.cart.start(),false);
  for(let i=0;i<100&&!canReply(g,e);i++)tick();
  tick('bowl');assert.equal(g.cart.offer?.id,e.id);
  g.harm(e,1,0);assert.equal(g.cart.offer,undefined);
  g.teleport(g.cart.parked);tick();assert.equal(g.near?.kind,'stable');tick('use');await g.settle();
  tick();assert.equal(g.context(g.cart.parked),'摸摸团团');tick('use');await g.settle();
  assert.equal(g.save.fruit,0);assert.equal(g.save.bloom.length,0);
  g.teleport(g.world.places.get('camp')!);tick();tick('use');await g.settle();
  assert.deepEqual(g.save.bloom,['trail0']);tick('cart');assert.ok(g.cart.active);
  assert.ok(g.festival.safeTravel('camp'));assert.ok(!g.cart.active);
  assert.ok(g.cart.garden.length===Object.keys(herd).length);
});

test('栗壳车双向走两段踏石和吊桥共 42 种起点，刹车、下车、原位重载',async()=>{
  for(const z of [-32,233,248]){
    const center=z===233?data.bridge.x:riverX(z);
    for(const direction of [-1,1])for(const offset of [-.77,-.48,-.27,0,.27,.48,.77]){
      const {g,j,tick}=game({fallen:['creek','ford'],friends:['creek'],groveBridge:z===233});
      g.teleport({x:center-direction*11,z:z+offset});g.cameraYaw=direction*Math.PI/2;
      tick();tick('cart');assert.ok(g.cart.active);
      const o=neutral();o.z=1;o.press.add('bowl');let peak=0;
      for(let i=0;i<150;i++){
        g.step(1/60,o);o.press.clear();peak=Math.max(peak,g.cart.speed);
        assert.ok(!g.world.deep(g.hero.x,g.hero.z)||g.hero.y>=waterY(g.hero.z));
      }
      assert.ok(peak>=12.69&&peak<=12.700001);assert.ok(g.cart.active);
      assert.ok((g.hero.x-center)*direction>8);
      tick('dodge');assert.equal(g.cart.speed,0);assert.equal(g.cart.boost,false);
      tick('use');assert.equal(g.cart.active,false);await g.settle();
      const back=new Adventure(new Valley(data),await j.read(),j);
      assert.ok(distance(g.hero,back.hero)<.35);assert.ok(back.cart.unlocked&&!back.cart.active);
    }
  }
});
test('带偏角的桥头进出，342 组上车点都要开过两岸的第一棵树和汤摊',()=>{
  const b=data.bridge;
  let runs=0;
  for(const sign of [-1,1])for(const along of [6.9,7.8,8.95,9.8,10.9,12.8,14.7]){
    for(const dz of [-1.85,-1.4,-1,-.65,0,.65,1,1.4,1.85])for(const yaw of [-.24,0,.24]){
      if(along<7.6&&Math.abs(dz)>.91)continue;
      const {g,tick}=game({fallen:['creek','ford'],friends:['creek'],groveBridge:true});
      g.teleport({x:b.x-sign*along,z:b.z+dz});
      g.cameraYaw=Math.PI/2*sign+yaw;tick();tick('cart');
      const tag=JSON.stringify({sign,along,dz,yaw});
      assert.ok(g.cart.active,tag);
      const input=neutral();input.z=1;
      for(let i=0;i<300&&(g.hero.x-b.x)*sign<14;i++){
        g.step(1/60,input);
        if(Math.abs(g.hero.x-b.x)<7.56){
          assert.ok(Math.abs(g.hero.z-b.z)<.5,tag);
          assert.ok(g.hero.y>=b.y-.005,tag);
        }
      }
      assert.ok((g.hero.x-b.x)*sign>=14,tag);runs++;
    }
  }
  assert.equal(runs,342);
});

test('交互键也能正常施放真实战技，进入相同冷却，冷却期不能绕过',async()=>{
  for(const key of ['wave','use'] as const){
    const {g,tick}=game({fallen:['grove1','grove2']});
    const east=g.world.places.get('chime-east')!,west=g.world.places.get('chime-west')!;
    g.teleport({x:east.x,z:east.z-1.93});tick();
    assert.equal(g.near?.id,east.id);
    tick(key);await g.settle();
    assert.deepEqual(g.save.chimes,['chime-east']);
    assert.equal(g.ability,g.profile.cooldown);
    for(let i=0;i<70;i++)tick();
    g.teleport({x:west.x,z:west.z+1.72});tick();
    assert.equal(g.near?.id,west.id);
    assert.match(g.context(west),/恢复中/);
    tick(key);await g.settle();
    assert.deepEqual(g.save.chimes,['chime-east']);
  }
});

test('车架不进深水、不越过断桥，不冲进战场；接力、小獭护送和小游戏禁止召车',()=>{
  const {g,tick}=game({fallen:['creek'],friends:['creek']});
  const b=data.bridge;
  g.teleport({x:b.x-11,z:b.z});g.cameraYaw=Math.PI/2;tick();tick('cart');
  assert.ok(g.cart.active);
  const c=neutral();c.z=1;
  for(let i=0;i<240;i++)g.step(1/60,c);
  assert.ok(g.hero.x<b.x-3);assert.ok(!g.world.deep(g.hero.x,g.hero.z));
  assert.equal(cartFits(g,b.x,b.z,0),false);tick('cart');assert.equal(g.cart.active,false);
  const foe=g.foes.find(e=>e.id==='trail0')!;
  g.teleport({x:foe.x,z:foe.z-8.4});g.cameraYaw=0;tick();
  g.wildlife.guiding=0;assert.equal(g.cart.start(),false);g.wildlife.release();
  g.kitchen.phase='choose';assert.equal(g.cart.start(),false);g.kitchen.phase='idle';
  g.festival.race={} as NonNullable<typeof g.festival.race>;assert.equal(g.cart.start(),false);g.festival.race=null;
  tick('cart');assert.ok(g.cart.active);
  for(let i=0;i<80&&g.cart.active;i++)g.step(1/60,c);
  assert.equal(g.cart.active,false);assert.equal(g.inBattle,true);assert.equal(g.cart.start(),false);
});
test('入场到贴身，镜头按可用高度为守卫头顶与玩家站位留出空间',()=>{
  const h={x:5,y:37.2,z:0};
  for(const height of [308,390,720])for(const d of [1.65,3.1,5,8,10,12,14,16,18]){
    const e={...h,z:d};
    const w=Math.max(0,Math.min(1,(18.9-d)/7));
    const pitch=.39+Math.max(0,Math.min(6,9-d))*.027;
    const eye={x:h.x,y:h.y+1.05+.42*w+10.65*Math.sin(pitch),z:w*Math.min(.375*d,4.18)-10.65*Math.cos(pitch)};
    const shot=frameCourt(eye,0,h,e,-pitch,height);
    const screen=(p:typeof h,shift:number)=>height*(.5-Math.tan(Math.atan2(p.y+shift-eye.y,p.z-eye.z)-shot.angle)/(2*Math.tan(shot.fov/2)));
    assert.ok(screen(e,3.75)>=(height>590?92:60),'角和血条相交 '+JSON.stringify({d,height}));
    assert.ok(screen(h,0)<height*.90,'脚部被挤出');
  }
});
