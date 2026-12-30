import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WhaleOrbit,whaleAt,whalePeriod,chaseFloor} from '../src/whaleCourse.ts';
import {Valley} from '../src/world.ts';
import {MailFlight,flights,airRecord,recordFlight,airWidth,airHeight,airLens,skyRest,stampGoal,gateSize,centreSize} from '../src/mailFlight.ts';

test('云上家书 · 邮路按弧长排布，三条均可用相同手速通过，松手不能代飞',()=>{
  assert.equal(flights.length,3);
  for(let c=0;c<flights.length;c++){
    const full=new MailFlight(c),neutral=new MailFlight(c);
    const distances=full.path.gates.map(g=>g.dist);
    assert.equal(distances.length,12);
    assert.ok(distances.every((s,i)=>!i||Math.abs((s-distances[i-1])-(distances[1]-distances[0]))<.001));
    while(!full.complete&&full.time<50){
      full.step({...skyRest,target:full.next});
      neutral.step(skyRest);
    }
    assert.ok(full.time>30&&full.time<42&&full.reward);
    assert.ok(neutral.complete&&!neutral.reward&&neutral.stamps<stampGoal);
    assert.equal(full.stamps,12);assert.equal(full.centres,12);
    assert.equal(full.score,2925);assert.equal(full.longest,12);
    assert.equal(full.events.length,12);
    full.step(skyRest);assert.equal(full.events.length,12);
  }
});

test('云上家书 · 邮戳按圆心判定，连续盖章蓄风，转弯和抬升都能稳住',()=>{
  const at=(offset:number)=>{
    const flight=new MailFlight(0);
    flight.station=flight.next.dist-.001;flight.side=offset;
    flight.step(skyRest);
    return flight.events[0];
  };
  assert.equal(at(centreSize).kind,'centre');
  assert.equal(at(centreSize+.001).kind,'stamp');
  assert.equal(at(gateSize).kind,'stamp');
  assert.equal(at(gateSize+.001).kind,'miss');
  for(let c=0;c<3;c++){
    const f=new MailFlight(c);
    assert.ok(!f.accelerate());
    while(!f.complete){
      if(f.charge===3&&f.gust<=0){
        assert.ok(f.accelerate()&&!f.accelerate());
        assert.equal(f.charge,0);assert.ok(f.radius>3);
      }
      f.step({...skyRest,target:f.next});
    }
    assert.equal(f.stamps,12);assert.ok(f.score>2925&&f.time<40);
    assert.equal(f.boosts,4);assert.equal(f.longest,12);assert.ok(!f.accelerate());
  }
  const f=new MailFlight(0);
  while(!f.events.length)f.step(skyRest);
  assert.equal(f.longest,1);
  while(f.events.length<2)f.step(skyRest);
  assert.equal(f.streak,0);assert.equal(f.longest,1);
  for(let k=0;k<90;k++)f.step({dx:30,dy:-25});
  assert.equal(f.side,airWidth);assert.equal(f.lift,-airHeight);
  f.step({dx:NaN,dy:Infinity});assert.equal(f.vx,0);assert.equal(f.vy,0);
});

test('云上家书 · 破损记录不能解锁，中途退出保留上一次成绩',()=>{
  assert.throws(()=>new MailFlight(7));
  assert.throws(()=>new MailFlight(.4));
  const none=airRecord(undefined);
  assert.deepEqual(airRecord({best:-10,stamps:13,centres:'12'}),none);
  assert.deepEqual(airRecord({best:-1,stamps:12,centres:'bogus'}),none);
  assert.deepEqual(airRecord({best:70,stamps:8}),none);
  const old=airRecord({best:2345,stamps:10,centres:11});
  assert.equal(old.centres,10);
  const f=new MailFlight(0);assert.equal(recordFlight(old,f),old);
  while(!f.complete)f.step(skyRest);
  assert.deepEqual(recordFlight(old,f),old);
  const g=new MailFlight(1);
  while(!g.complete)g.step({...skyRest,target:g.next});
  assert.deepEqual(recordFlight(old,g),{best:2925,stamps:12,centres:12});
});

test('云上家书 · 每半米校验地形、镜头和两翼在树冠、屋顶、风桅、谷钟上方的净空',()=>{
  const dir=new URL('../../game/assets/',import.meta.url);
  const world=new Valley(JSON.parse(readFileSync(new URL('valley.json',dir),'utf8')));
  const bounds=new Map<string,{r:number,h:number}>();
  for(const name of ['kit','homes','canopy','monuments','camp','highworks','siller']){
    const b=readFileSync(new URL('valley-'+name+'.glb',dir));
    const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    for(const n of g.nodes){
      if(n.mesh==null)continue;
      const box={r:0,h:0};
      for(const p of g.meshes[n.mesh].primitives){
        const a=g.accessors[p.attributes.POSITION];
        for(const v of [a.min,a.max]){
          box.r=Math.max(box.r,Math.hypot(v[0],v[2]));box.h=Math.max(box.h,v[1]);
        }
      }
      bounds.set(n.name,box);
    }
  }
  const obstacles=[...world.data.props,...world.data.village].flatMap(p=>{
    // These legacy markers are excluded by sceneryKit and render.ts.
    if(p.k.startsWith('Spire'))return [];
    const ext=bounds.get(p.k);if(!ext)return [];
    const [sx,sy,sz]=typeof p.s==='number'?[p.s,p.s,p.s]:p.s;
    const h=(p.k.startsWith('Tree')?Math.max(9.25,ext.h):ext.h)*sy;
    if(h<1.8)return [];
    return [{...p,top:p.y+h,r:Math.max(sx,sz)*ext.r}];
  });
  assert.ok(obstacles.length>1700);
  // The camera can orbit in either direction, at any zoom. The floor
  // limit must be clear of the tallest tree, tower and ledge underneath.
  const orbit=new WhaleOrbit(),path=[];
  for(let i=0;i<whalePeriod*8;i++){
    const t=i/8,a=whaleAt(t),b=whaleAt(t+whalePeriod),next=whaleAt(t+.01);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-8);
    assert.ok((next.x-a.x)*Math.sin(a.heading)+(next.z-a.z)*Math.cos(a.heading)>.06);
    assert.ok(a.y>70&&a.y<112);
    path.push(a);
    for(const p of obstacles){
      if((p.x-a.x)**2+(p.z-a.z)**2>(p.r+60)**2)continue;
      // Negative elevation is bounded by the length of the camera boom.
      const d=Math.max(0,Math.hypot(p.x-a.x,p.z-a.z)-p.r-1.6);
      const minY=Math.max(chaseFloor(a.z)-.2,a.y-.3-Math.sqrt(Math.max(0,58*58-d*d)));
      assert.ok(minY>p.top+.2,`chase lens over ${p.k} at ${t}: ${minY} < ${p.top}`);
    }
    for(const n of ['head','back','belly'] as const){
      orbit.select(n);const {eye}=orbit.frame(t);
      assert.ok(eye.y>world.ground(eye.x,eye.z)+3);
      assert.ok(Math.hypot(eye.x-a.x,eye.y-a.y,eye.z-a.z)>19);
    }
  }
  for(let c=0;c<flights.length;c++){
    const f=new MailFlight(c);f.lift=-airHeight;
    for(let m=0;m<=Math.ceil(f.path.length*2);m++){
      f.station=Math.min(m*.5,f.path.length);
      const centre=f.path.frame(f.station);
      // All approach times, including a paused flight. Includes 16m for
      // the animated whale and 17m for the player and the pause boom.
      for(const a of path)assert.ok((a.x-centre.x)**2+(a.y-centre.y)**2+(a.z-centre.z)**2>34**2);
      // Clearance includes the entire steering lane, the wing radius and banking.
      const close=obstacles.filter(p=>Math.abs(p.x-centre.x)<p.r+17&&Math.abs(p.z-centre.z)<p.r+17);
      function clear(x:number,z:number,y:number,pad:number){
        for(const p of close){
          if((x-p.x)**2+(z-p.z)**2>(p.r+pad)**2)continue;
          assert.ok(y>p.top+.2,`route ${c} at ${m/2}m intersects ${p.k} by ${p.top-y}`);
        }
      }
      clear(centre.x,centre.z,centre.y-airHeight-1.6,airWidth+2.25);
      // A pause can orbit through 360° up to ten metres away from the kite.
      // Even while fully displaced, keep the whole sweep above or clear.
      clear(centre.x,centre.z,centre.y-airHeight-.28,airWidth+10.52);
      for(const side of [-airWidth,0,airWidth]){
        f.side=side;
        const {eye,aim,kite}=airLens(f);
        clear(eye.x,eye.z,eye.y-.5,2);
        assert.ok(eye.y>world.ground(eye.x,eye.z)+1);
        assert.ok(kite.y>world.ground(kite.x,kite.z)+2);
        assert.ok(Math.hypot(aim.x-eye.x,aim.z-eye.z)>20);
      }
    }
  }
});
