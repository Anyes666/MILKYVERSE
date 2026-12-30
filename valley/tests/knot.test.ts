import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {characters,partyOrder,type CharacterId} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';
import {MemoryJournal} from '../src/save.ts';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {SleeveBook,sleeves} from '../src/knot/book.ts';
import {craft,strength} from '../src/knot/craft.ts';
import {gap} from '../src/knot/sleeve.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
function garden(actor:CharacterId='sunny',captain:CharacterId=actor==='frog'?'mouse':'frog'){
  const journal=new MemoryJournal();
  journal.state.party=normalizeParty({unlocked:[...partyOrder],order:[captain,actor,'egg'],active:captain});
  const g=new Adventure(world,structuredClone(journal.state),journal);
  g.hero.yaw=0;
  for(const f of g.foes)f.mode='down';
  function foe(i:number,dx:number,dz:number){
    const x=g.hero.x+dx,z=g.hero.z+dz;
    return Object.assign(g.foes[i],{x,z,kind:'wisp' as const,y:world.ground(x,z),origin:{x,z},
      mode:'recover' as const,health:800,max:800,clock:180});
  }
  const e=foe(0,0,1.37),s=g.sleeve;
  s.walking=()=>actor;
  tick(g,1);
  return {g,e,s,foe,actor,captain,knots:()=>g.signals.filter(x=>x.type==='sleeve')};
}
function tick(g:Adventure,n:number,key?:Key){
  for(let i=0;i<n;i++){
    const a=neutral();
    if(!i&&key)a.press.add(key);
    g.step(1/60,a);
  }
}
test('二十一位伙伴每人两种选择，收齐当天小事',()=>{
  const lines=new Set<string>();
  for(const id of partyOrder){
    const slot=sleeves[id],skill=craft[id];
    assert.ok(slot.scene&&skill.strike&&skill.cover);
    for(const k of [slot.home,slot.strike.text,slot.cover.text]){assert.ok(k);lines.add(k);}
  }
  assert.equal(lines.size,63);
});
for(const id of partyOrder)test(characters[id].name+' · 实际按键命中、追击、闪避护身，一人只记一页',()=>{
  const {g,s,e,knots}=garden(id);
  assert.equal(s.partner,id);
  tick(g,37,'attack');
  assert.ok(s.available,'一次命中后应可选择');
  assert.equal(s.response,undefined);
  tick(g,80,'attack');
  assert.equal(s.book.mask(id),1);
  assert.equal(knots().length,1);
  assert.ok(g.signals.some(x=>x.type==='hit'&&x.source===id&&x.target===e.id&&x.value>0));
  assert.ok(s.cooling>5&&s.cooling<=gap);
  assert.equal(s.available,undefined);
  assert.equal(s.response,undefined);
  tick(g,Math.ceil(s.cooling*60)+2);
  g.hero.hp-=30;g.party.current.energy=0;g.ability=7;
  const hp=g.hero.hp,cap=strength(g,id);
  tick(g,42,'attack');
  assert.ok(s.available);
  tick(g,13,'dodge');
  assert.equal(knots().length,2);
  assert.equal(s.status.action,'cover');
  assert.equal(s.guard?.hp,cap);
  assert.equal(s.status.story,true);
  assert.equal(g.hero.hp,hp+(craft[id].heal??0));
  assert.ok(g.party.current.skillCd<=7-.88-(craft[id].rest??0));
  assert.equal(s.book.mask(id),3);
  assert.equal(s.book.completed,1);
  assert.equal(s.book.mark(id,'strike'),false);
  tick(g,10);g.hitPlayer(6);
  assert.equal(g.hero.hp,hp+(craft[id].heal??0));
  assert.ok((s.guard?.hp??0)<cap);
  tick(g,270);assert.equal(s.guard,undefined);
});
test('扫到多只只开一扇窗，空挥、擦过或过期均不会出手',()=>{
  const {g,s,e,foe,knots}=garden();
  e.z=g.hero.z+6;e.origin.z=e.z;
  tick(g,36,'attack');assert.ok(!s.available);
  foe(1,0,1.1);foe(2,.25,1.2);tick(g,33,'attack');
  assert.ok(s.available);
  tick(g,253);tick(g,79,'dodge');
  assert.equal(s.available,undefined);assert.equal(knots().length,0);
});
test('同伴没入队、倒下、切成领队、结束同行或目标脱离，不能隔空出招',()=>{
  for(const stop of ['gone','party','hp','swap','target','out','blocked','port']){
    const {g,e,s,actor,knots}=garden();
    g.combat.normalHit(g.character,e,3);tick(g,22);
    g.combat.normalHit(g.character,e,3);
    assert.equal(s.response?.kind,'strike');
    if(stop==='gone')s.walking=()=>undefined;
    if(stop==='party')g.party.state.unlocked=g.party.state.unlocked.filter(id=>id!==actor);
    if(stop==='hp')g.party.state.members[actor].hp=0;
    if(stop==='swap')assert.ok(g.switchCharacter(actor));
    if(stop==='target')e.mode='down';
    if(stop==='out')e.z=g.hero.z+16;
    if(stop==='blocked')g.combat.inSight=()=>false;
    if(stop==='port')g.teleport(g.hero);
    tick(g,60);
    assert.equal(knots().length,0,stop);
    assert.equal(s.book.mask(actor),0);
    assert.equal(s.response,undefined);
  }
});
test('米露身边的威胁越多、队友伤得越重，护盾越亮',()=>{
  const {g,foe}=garden('milu');
  const low=strength(g,'milu');
  foe(1,1,1);foe(2,1,2);
  const mid=strength(g,'milu');g.hero.hp=5;
  const high=strength(g,'milu');
  assert.ok(low<mid&&mid<high&&high<=29);
});
test('袖结两面跨窗口合并、按旅程隔离、损坏数据不影响本地战果',()=>{
  const data=new Map<string,string>();
  const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)};
  function open(slot='a'){const book=new SleeveBook();book.connect(store,slot);return book;}
  const a=open(),b=open();
  assert.equal(a.mark('milu','cover'),false);
  assert.equal(b.mark('milu','strike'),true);
  a.mark('aster','strike');
  assert.equal(open().completed,1);assert.equal(open('test').completed,0);
  data.set([...data.keys()][0],'{"milu":257,"aster":"3","other":3}');
  assert.equal(open().completed,0);
  const bad=new SleeveBook(),fail=()=>{throw Error('no disk');};
  bad.connect({getItem:fail,setItem:fail},'b');
  for(const k of ['cover','strike'] as const)bad.mark('frog',k);
  assert.equal(bad.completed,1);assert.equal(bad.temporary,true);
});


for(const id of partyOrder)test('纸鱼灯借用 · '+characters[id].name+' · 完成与中途离开都还原旅程',async()=>{
  for(const early of [true,false]){
    const db=new MemoryJournal(),g=new Adventure(world,structuredClone(db.state),db);
    const original=g.party.state;
    g.hero.hp-=14;g.hero.stamina=57;g.cameraYaw=.258;
    g.party.current.energy=8;g.ability=3.4;g.echoCooldown=1.88;
    g.party.switchCd=.166;
    const before=structuredClone(original);
    const location=()=>[g.hero.x,g.hero.y,g.hero.z,g.hero.yaw,g.hero.stamina,g.echoCooldown,g.party.switchCd,g.combatTime,g.uptime,g.now];
    const here=location(),saved=structuredClone(db.state),pending:any[]=[],end:any[]=[];
    g.ensureActors=async ids=>{pending.push(...ids);};
    g.stars.onSleeves=(who,done)=>end.push([who,done]);
    assert.ok(await g.stars.practiseWith(id),g.stars.error);
    assert.notEqual(id,g.character);
    assert.equal(g.sleeve.partner,id);
    assert.deepEqual(pending,[g.character,id]);
    assert.equal(g.rainStage.fish?.actor,id);
    assert.equal(g.switchCharacter(id),false);
    assert.equal(await g.stars.practiseWith('milu'),false);
    assert.ok(g.rainStage.target?.id.startsWith('rain-fish'));
    tick(g,37,'attack');assert.ok(g.sleeve.available);
    if(early)g.rainStage.cancel();
    else{
      tick(g,99,'attack');
      assert.equal(g.rainStage.fish?.strike,true);
      tick(g,38,'attack');tick(g,19,'dodge');
      assert.equal(g.sleeve.book.mask(id),3);assert.ok(g.rainStage.dawn);
      tick(g,Math.round(g.rainStage.dawn*60));
    }
    assert.deepEqual(end,[[id,!early]]);
    assert.equal(g.rainStage.active,false);
    assert.equal(g.rainStage.fish,undefined);
    assert.equal(g.sleeve.partner,undefined);
    assert.equal(g.sleeve.guard,undefined);
    assert.equal(g.sleeve.response,undefined);
    assert.deepEqual(here,location());
    assert.equal(g.party.state,original);
    assert.deepEqual(g.party.state,before);
    assert.deepEqual(db.state,saved);
    assert.equal(g.pending.size,0);
  }
});
test('借来的纸鱼不能发放星雨奖励，载入失败或遇险不借人',async()=>{
  const db=new MemoryJournal(),g=new Adventure(world,structuredClone(db.state),db);
  const original=g.party.state;
  g.ensureActors=async()=>{throw Error('network');};
  assert.equal(await g.stars.practiseWith('mio'),false);
  assert.equal(g.deskBusy,false);
  g.ensureActors=async()=>{g.inBattle=true;};
  assert.equal(await g.stars.practiseWith('milu'),false);
  assert.equal(g.party.state,original);assert.equal(g.rainStage.active,false);
  g.inBattle=false;g.ensureActors=async()=>{};
  assert.equal(await g.stars.practiseWith('shiori'),true);
  const e=g.rainStage.target!;
  for(let j=0;j<100;j++)g.harm(e,100000);
  assert.equal(e.health,1);assert.equal(g.rainStage.dawn,0);
  g.rainStage.cancel();
  assert.equal(g.stars.receipt,undefined);assert.equal(g.party.state,original);
});


test('纸鱼暂停岸上的护盾、听风和未冷却技能，归来后一帧一帧继续',async()=>{
  for(const captain of ['egg','mouse','peach','milu'] as const){
    const db=new MemoryJournal();
    db.state.party=normalizeParty({unlocked:[...partyOrder],order:[captain,'frog'],active:captain});
    const g=new Adventure(world,structuredClone(db.state),db);
    tick(g,100,'wave');
    const signature=()=>[g.now,g.shellGuard,g.combat.shieldHp,g.heard?.id,g.heardUntil,g.ability,g.combat.star.woven];
    const before=signature(),road=g.combat;
    if(captain==='mouse')assert.ok(g.heard);
    else assert.ok(g.shellGuard>0);
    assert.ok(await g.stars.practiseWith('sunny'));
    assert.notEqual(g.combat,road);
    assert.equal(g.shellGuard,0);
    assert.equal(g.heard,null);
    tick(g,560,'burst');
    g.rainStage.cancel();
    assert.deepEqual(signature(),before);
    assert.equal(g.combat,road);
    const time=g.shellGuard;
    tick(g,1);
    if(time>0)assert.ok(Math.abs(g.shellGuard-time+1/60)<1e-6);
    else assert.ok(g.heard);
  }
});
test('回到岸上不能用纸鱼跳过相邻两次出手之间的歇息',async()=>{
  const {g,e,s}=garden();
  tick(g,37,'attack');tick(g,55,'attack');
  assert.ok(s.cooling>0);
  e.mode='down';tick(g,31);
  const left=s.cooling;
  assert.ok(left>0&&!g.inBattle);
  assert.ok(await g.stars.practiseWith('serenna'));
  assert.equal(s.cooling,0);tick(g,60);
  g.rainStage.cancel();assert.equal(s.cooling,left);
});
test('贴身攻击可擦到树背，伙伴的远程追击须有一条能通过的路线',()=>{
  const {g,e,s}=garden('sunny','aban');
  g.teleport({x:23.218,z:26.421});
  g.move(0,0);
  const x=22.001,z=26.51,y=world.ground(x,z);
  Object.assign(e,{x,z,y,origin:{x,z}});
  assert.equal(g.combat.inSight(e),true);
  assert.equal(g.combat.inSight(e,true),false);
  g.combat.normalHit(g.character,e,3);tick(g,18);
  g.combat.normalHit(g.character,e,3);tick(g,36);
  assert.equal(s.book.mask('sunny'),0);
});

