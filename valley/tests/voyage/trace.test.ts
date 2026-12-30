import {test} from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import {speed,reach,glyph} from '../../src/voyage/trace/bridges.ts';
import {create,type Trace} from '../../src/voyage/trace/rules.ts';
import {pilot} from './trace.ts';

function advance(a:Trace,done:(a:Trace)=>boolean,o:(a:Trace)=>Orders=pilot){
  for(let i=0;i<12000;i++){
    if(done(a))return;
    a.step(o(a));a.sounds.length=0;
  }
  assert.fail(JSON.stringify([a.leg.station,a.probe(),a.pose(),a.meter()]));
}

test('48 站 × 三种信物，逐步核对纵向下界、落脚、回放、换人、计分与冻结',()=>{
  let sum=0,lower=0;
  const signatures=new Set<string>();
  for(const station of stations)for(const c of [0,1,2] as const){
    const team=c?introParty.map(s=>({...s,rank:20})):introParty;
    const a=create(makeLeg(station.id,'trace',team,c));
    const bounds=a.rooms.map(b=>b.marks.length*b.pitch-reach);
    const distance=bounds.reduce((sum,d)=>sum+d*2,0);
    assert.ok(Math.abs(distance/speed-a.leg.span)<1e-7);
    assert.ok(a.rooms.every(b=>b.pitch>reach*4));
    const id=a.rooms.map(b=>[b.reverse,b.marks.map(m=>[m.seal,m.path])]);
    signatures.add(JSON.stringify(id));
    let portion=0;
    while(a.status==='playing'&&a.ticks<2*a.leg.span){
      const z=a.z,room=a.room,replay=a.replay,completed=a.completed;
      const o=pilot(a);
      a.step(o);portion++;a.sounds.length=0;
      assert.ok(a.z-z<=speed+1e-8);
      if(room!==a.room||replay!==a.replay||a.status==='clear'){
        assert.ok(portion>=bounds[room]/speed-1e-6);
        assert.ok(z+speed+1e-6>=bounds[room]);
        assert.ok(a.z===0||a.status==='clear');
        portion=0;
      }
      if(completed<a.completed){
        assert.equal(completed+1,a.completed);
        assert.ok(o.press);
        const m=a.meter();
        assert.equal(m.progress,a.completed/a.count);
        assert.ok(m.aim.length<=16&&m.hint.length<=23);
      }
      if(a.ticks%17===0){
        const echo=a.echo();
        assert.equal(!!echo,a.replay);
        if(echo){
          assert.ok(a.x*echo.x<0);
          assert.ok(Math.abs(a.height(echo.x,echo.z)-echo.ground!)<1e-7);
        }
      }
    }
    assert.equal(a.status,'clear');assert.ok(a.ticks>=a.leg.span);
    assert.equal(a.errors,0);assert.equal(a.duets,a.count/2);assert.equal(a.meter().stars,3);
    const finish=JSON.stringify([a.pose(),a.echo(),a.ticks,a.meter()]);
    a.step({...rest(),x:1,z:-1,slot:3,cast:true,evade:true,press:true});
    assert.equal(JSON.stringify([a.pose(),a.echo(),a.ticks,a.meter()]),finish);
    if(!c){sum+=a.ticks;lower+=a.leg.span;}
  }
  assert.equal(signatures.size,48);
  console.log({stations:signatures.size,lower,pilot:sum});
});

test('原地等候、一直按住和横穿护栏都不会自动记步',()=>{
  const a=create(makeLeg(1,'trace'));
  for(let i=0;i<=a.leg.span;i++)a.step(rest());
  assert.equal(a.frames.length,1);assert.equal(a.completed,0);
  for(let i=0;i<=a.leg.span;i++)a.step({...rest(),x:1,z:1,press:!i,act:true,skill:true,dash:true,cast:!i,evade:!i});
  assert.equal(a.completed,0);assert.ok(a.z<a.bridge.pitch*2);
  assert.ok(a.bank*a.x>0);
  advance(a,g=>g.replay);
  const there=a.echo();
  for(let i=0;i<900;i++)a.step(rest());
  assert.deepEqual(a.echo(),there);
});

test('只用键盘八方向及按键也能完成所有站，速度仍受同一上限约束',()=>{
  for(const station of stations){
    const a=create(makeLeg(station.id,'trace'));
    advance(a,g=>g.status==='clear',g=>{
      const o=pilot(g),dx=Math.abs(o.x),dz=Math.abs(o.z);
      o.x=dx>dz*.22?Math.sign(o.x):0;
      o.z=dz>dx*.22?Math.sign(o.z):0;
      return o;
    });
    assert.ok(a.ticks>=a.leg.span);
    assert.equal(a.errors,0);
  }
});

test('录下绕行、跳跃和换人，另一岸按原轨迹重演，迟到也能同时敲碗',()=>{
  const a=create(makeLeg(1,'trace'));
  for(let i=0;i<53;i++)a.step({...rest(),x:-1,z:.57,slot:i===6?2:undefined,evade:i===12});
  advance(a,g=>g.replay);
  const first=a.stamps[0].steps;
  assert.ok(first.some(p=>p.clip==='Jump'&&p.slot===2));
  let jumped=false,turn=false;
  while(a.along<1&&a.ticks<1800){
    a.step({...rest(),z:1});
    const p=a.echo()!,q=first[Math.round(a.along*(first.length-1))];
    assert.equal(p.x,q.x);assert.equal(p.z,q.z);assert.equal(p.slot,q.slot);
    if(p.x<-5.9)turn=true;
    if(p.clip==='Jump')jumped=true;
  }
  assert.ok(jumped&&turn);assert.equal(a.along,1);
  for(let i=0;i<600;i++)a.step(rest());
  assert.equal(a.beat,0);advance(a,g=>g.beat===1);
});

test('选择不同的月印或星印会改变影子与答案，踩错后只须移到旁边',()=>{
  const answers=[];
  for(const n of [0,1]){
    const a=create(makeLeg(9,'trace'));
    const p=a.plates()[n];
    advance(a,g=>g.beat===1,g=>({...rest(),x:p.x-g.x,z:p.z-g.z,press:!!g.near()}));
    advance(a,g=>g.replay);
    assert.equal(a.reply(),glyph(p.x));
    const wrong=a.plates().find(v=>!v.valid)!;
    answers.push(a.plates().find(v=>v.valid)!.x);
    advance(a,g=>!!g.near(),g=>({...rest(),x:wrong.x-g.x,z:wrong.z-g.z}));
    a.step({...rest(),act:true,press:true});
    assert.equal(a.errors,1);assert.equal(a.beat,0);assert.ok(a.helping);
    const ticks=a.ticks;advance(a,g=>g.beat===1);assert.ok(a.ticks-ticks<90);
  }
  assert.notEqual(answers[0],answers[1]);
});

test('反向踏桥从最后一印读起，倒转坐标后每一落点保持原位',()=>{
  const a=create(makeLeg(7,'trace'));
  advance(a,g=>g.turned);
  const n=a.stamps.length;
  for(let i=0;i<n;i++){
    advance(a,g=>!!g.near()?.valid);
    const shadow=a.echo()!,record=a.stamps[n-i-1].steps.at(-1)!;
    assert.equal(shadow.x,-record.x);assert.equal(shadow.z,a.bridge.end-record.z);
    assert.equal(shadow.y,record.y);
    a.step(pilot(a));
  }
  assert.equal(a.room,1);assert.equal(a.replay,false);
});

test('雨幕与配重桥看灯在谁手里，递灯可以当场解开',()=>{
  for(const [station,kind] of [[48,'rain'],[2,'lift']] as const){
    const a=create(makeLeg(station,'trace'));
    advance(a,g=>g.replay&&g.arch().kind===kind);
    if(!a.blocked())a.step({...rest(),cast:true,skill:true});
    const barrier=a.arch(),z=barrier.z-.44,done=a.completed;
    assert.ok(a.blocked());
    for(let i=0;i<240;i++)a.step({...rest(),z:1});
    assert.equal(a.z,z);assert.equal(a.completed,done);
    a.step({...rest(),cast:true,skill:true,z:1});
    assert.ok(a.z>z);assert.ok(!a.blocked());
    advance(a,g=>g.completed===done+1);
  }
});

test('同踏不能代替递灯，接过后下一处还要主动送还',()=>{
  const a=create(makeLeg(1,'trace'));
  advance(a,g=>g.replay&&g.mark.seal==='take'&&!!g.near());
  for(const seal of ['take','send']){
    assert.equal(a.mark.seal,seal);assert.ok(a.needPass);
    const n=a.completed;
    a.step({...rest(),press:true,act:true});assert.equal(a.completed,n);
    a.step({...rest(),cast:true,skill:true});assert.equal(a.completed,n);
    assert.equal(a.carrier,seal==='take'?'self':'echo');
    a.step({...rest(),press:true,act:true});assert.equal(a.completed,n+1);
    advance(a,g=>!!g.near());
  }
});

test('红槛必须实际离地，缺一次跳跃仍能贴着门槛起跳',()=>{
  const a=create(makeLeg(2,'trace'));
  advance(a,g=>g.arch().kind==='hurdle');
  const z=a.arch().z;
  for(let i=0;i<240;i++)a.step({...rest(),z:1});
  assert.ok(a.z<z);assert.equal(a.errors,1);
  for(let i=0;i<23;i++)a.step({...rest(),evade:i===0,dash:true,z:1});
  assert.ok(a.z>z&&a.pose().clip==='Jump');
  advance(a,g=>g.status==='clear');
});

test('关闭的一扇门不能硬闯，沿门横移补救，过门中途不能穿过门柱',()=>{
  const a=create(makeLeg(13,'trace'));
  advance(a,g=>g.arch().kind==='fork');
  const {open,z}=a.arch(),wrong=Math.sign(open)*7.82-open;
  for(let i=0;i<240;i++)a.step({...rest(),x:wrong-a.x,z:1});
  assert.equal(a.z,z-.44);
  advance(a,g=>g.z>z-.44);
  for(let i=0;i<70;i++)a.step({...rest(),x:Math.sign(wrong-open)});
  assert.ok(Math.abs(a.x-open)<=1.36+1e-7);
  advance(a,g=>g.status==='clear');
});
