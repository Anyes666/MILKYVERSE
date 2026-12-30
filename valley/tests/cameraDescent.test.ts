import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {followCamera,lookoutBlend,postInLens} from '../src/followCamera.ts';
import {Valley,solidAt,solidFootprints} from '../src/world.ts';
import {snowMarks,snowLens} from '../src/snowFrame.ts';

const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));

test('沿钟庭两侧的真实陡坡下行，摄像机不跳顶、不穿坡，也不挤到身后',()=>{
  for(const x of [-30,-23,-17,-14,-11,16,19,22,25,31,38,44,55,98]){
    const yaw=.105;
    let last:number|undefined;
    for(let i=1;i<=120;i++){
      const z=434+i*.1,y=w.ground(x,z)+1.05;
      const f=followCamera(w,{x,y,z},yaw,.05,6.7,true);
      assert.ok(!f.steep&&f.pitch<1.12&&f.length>=6.69);
      if(last!==undefined)assert.ok(Math.abs(last-f.pitch)<.05,[x,z,last,f.pitch].join(' / '));
      last=f.pitch;
      for(let d=.02;d<f.length;d+=.0625){
        const reach=Math.cos(f.pitch)*d;
        const hill=w.ground(x-Math.sin(yaw)*reach,z-Math.cos(yaw)*reach);
        assert.ok(y+Math.sin(f.pitch)*d-hill>.304);
      }
    }
  }
});

test('旧门柱挡住跟拍时仅退去前景，留出门洞及穿行碰撞',()=>{
  const gate=w.data.village.find(p=>p.k==='MemoryArch'&&p.x===-191)!;
  const [left,right]=solidFootprints(gate);
  const h={x:-193.6,z:235.9,y:w.ground(-193.6,235.9)+1.05};
  const fit=followCamera(w,h,19*Math.PI/180,.041,6.3,true);
  assert.equal(fit.length,6.3);assert.equal(fit.pitch,.041);
  assert.ok(w.nearby(left.x,left.z).some(p=>p.x===left.x&&p.z===left.z&&solidAt(p,gate.y)));
  const eye={x:left.x,z:-left.z+5,y:gate.y+1.17};
  const focus={...eye,z:eye.z-8};
  assert.equal(postInLens(eye,focus,left),true);
  assert.equal(postInLens(eye,focus,right),false);
  assert.equal(postInLens(eye,null,left),false);
  assert.equal(postInLens({...eye,z:-left.z},null,left),true);
  assert.equal(postInLens({...eye,y:30},{...focus,y:30},left),false);
  for(const p of [left,right]){
    assert.equal(postInLens({...eye,x:gate.x},{...focus,x:gate.x},p),false);
  }
});

test('星盘上站位及北侧开口可通行，两侧石栏和狐灯保留碰撞',()=>{
  const free=(x:number,z:number)=>w.nearby(x,z).every(o=>!solidAt(o,36.1)||Math.hypot(o.x-x,o.z-z)>o.c+.37);
  for(let i=0;i<15;i++)for(let j=0;j<180;j++){
    const a=j*Math.PI/90,r=i*.4;
    if(r<=5.61)assert.ok(Math.abs(w.ground(5+r*Math.sin(a),441+r*Math.cos(a))-36.1)<.001);
  }
  for(let i=0;i<=150;i++)assert.ok(free(5,431+i*.1));
  for(const s of [-1,1]){
    assert.ok(!free(5+s*4.2,443.25));
    for(let i=14;i<=53;i++){
      const a=i*Math.PI/180;
      assert.ok(!free(5+s*5.22*Math.sin(a),441+5.22*Math.cos(a)));
    }
  }
  for(let count=1;count<=12;count++){
    const members=snowMarks(count);
    assert.equal(members.length,count);
    for(const a of members){
      assert.ok(free(a.x,a.z));
      assert.ok(Math.hypot(a.x-5,a.z-441)<4.48);
      for(const b of members)if(b!==a)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1.33);
    }
  }
  assert.throws(()=>snowMarks(0));assert.throws(()=>snowMarks(13));
});

test('望雪台只在面向北湖时抬高跟拍臂，近景、回头、观星和俯视保留手动镜头',()=>{
  assert.equal(lookoutBlend(5,441,0,.22,7),1);
  for(const [x,z,yaw,pitch,zoom] of [[5,441,0,-.17,7],[5,441,0,.76,7],[5,441,0,.22,3.7],[5,441,1.57,.22,7],[5,419,0,.22,7],[44,441,0,.22,7]])
    assert.equal(lookoutBlend(x,z,yaw,pitch,zoom),0);
  let prev=0;
  for(let i=0;i<=180;i++){
    const k=lookoutBlend(5,428+i*.1,0,.14,7);
    assert.ok(k>=prev&&k-prev<.016);prev=k;
  }
});

test('一至十二人默认全家福的面部与脚点都在实际保存区域内',()=>{
  for(const [w,h,left,right,top,foot] of [[1920,1080,96,132,59,65],[1366,768,68,132,59,65],[680,308,27,108,50,53],[844,390,34,108,50,53],[1024,768,51,132,59,65]]){
    const box={canvasWidth:w,canvasHeight:h,left,top,width:w-left-right,height:h-top-foot};
    for(let n=1;n<=12;n++){
      const c=snowLens(box,n);
      const {sin,cos,tan}=Math;
      const sh=sin(c.heading),ch=cos(c.heading),se=sin(c.elevation),ce=cos(c.elevation);
      for(const a of snowMarks(n))for(const side of [-.48,.48])for(const y of [.03,1.86]){
        const x=a.x+side-c.x,z=a.z-c.z,dy=36.1+y-c.y,dp=sh*x+ch*z;
        const scale=.5*h/(tan(c.fov*.5)*(ce*dp+se*dy));
        const u=w/2+scale*(ch*x-sh*z),v=h/2-scale*(ce*dy-se*dp);
        assert.ok(u>left&&u<w-right&&v>top&&v<h-foot,JSON.stringify({n,w,h,a,u,v}));
      }
    }
  }
});
