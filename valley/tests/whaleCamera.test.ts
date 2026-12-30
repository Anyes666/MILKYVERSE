import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {whaleFov,whalePeriod,WhaleOrbit} from '../src/whaleCourse.ts';

const hook=registerHooks({resolve(id,context,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {Acting}=await import('../src/acting.ts');
hook.deregister();

test('隐藏吃饭或分享中的伙伴时，手边的碗、果子和护壳也要隐藏',()=>{
  const prop=()=>({visible:true,setEnabled(state:boolean){this.visible=state;}});
  for(const playing of ['Taste','Offer']){
    const dish=prop(),shell=prop(),fruit=prop();
    const a=Object.assign(Object.create(Acting.prototype),{
      v:{hero:{isEnabled:()=>false},playing},g:{festival:{feast:false},character:'egg',now:.4},
      hands:new Map([['egg',{dish}]]),shell,fruit,started:0
    });
    a.attach();
    assert.ok(!dish.visible&&!fruit.visible&&!shell.visible);
  }
});

// Read actual positions. A vertex moves only in local Y. Check both
// extremes of its wing and tail displacement, for all camera presets.
function whaleHull(){
  const b=readFileSync(new URL('../../game/assets/valley-whale.glb',import.meta.url));
  const size=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+size));
  const a=g.accessors[g.meshes[0].primitives[0].attributes.POSITION],view=g.bufferViews[a.bufferView];
  assert.equal(a.componentType,5126);assert.equal(a.type,'VEC3');
  const start=size+28+(view.byteOffset??0)+(a.byteOffset??0);
  const smooth=(x:number)=>{const v=Math.min(1,Math.max(0,x));return v*v*(3-2*v);};
  const out:number[]=[];
  for(let i=0;i<a.count;i++){
    const offset=start+i*(view.byteStride??12);
    const x=b.readFloatLE(offset),y=b.readFloatLE(offset+4),z=b.readFloatLE(offset+8);
    const wing=smooth((Math.abs(x)-3.8)/6.5)*(1-smooth((z-5.6)/1.9)),tail=smooth(z/12.9);
    const dy=1.75*wing+2.38*tail;
    out.push(x,y+.26*wing-dy,z,x,y+.26*wing+dy,z);
  }
  return Float64Array.from(out);
}
test('追鲸的预设角度 · 摆鳍与拂尾的极值不越过横屏相框',()=>{
  const hull=whaleHull();
  const orbit=new WhaleOrbit();
  const {sin,cos,hypot,abs}=Math;
  let peakX=0,peakY=0;
  for(const name of ['head','back','belly'] as const){
    orbit.select(name);
    for(let t=0;t<whalePeriod;t+=.25){
      const {eye,whale:w}=orbit.frame(t);
      // Cancel the common yaw. Local -Z is the whale's nose.
      const cx=sin(orbit.azimuth),cz=-cos(orbit.azimuth);
      const elevation=Math.atan2(eye.y-w.y+.27,hypot(eye.x-w.x,eye.z-w.z));
      const radius=hypot(eye.x-w.x,eye.z-w.z,eye.y-w.y+.27);
      const rise=sin(elevation),run=cos(elevation);
      const a=cos(w.roll),b=sin(w.roll),c=cos(w.pitch),d=sin(w.pitch);
      for(let i=0;i<hull.length;i+=3){
        const x=a*hull[i]-b*hull[i+1],q=b*hull[i]+a*hull[i+1];
        const y=q*c-hull[i+2]*d+.27,z=q*d+hull[i+2]*c;
        const along=x*cx+z*cz,depth=radius-along*run-y*rise;
        peakX=Math.max(peakX,abs(x*cz-z*cx)/depth);
        peakY=Math.max(peakY,abs(y*run-along*rise)/depth);
      }
    }
  }
  for(const [w,h] of [[640,360],[866,308],[844,390],[1280,720],[1920,1080],[1024,768]]){
    const left=w*(h<=480?.04:.05),right=h<=480?108:132,top=h<=480?50:59,bottom=h<=480?53:65;
    const fov=whaleFov({left,top,width:w-left-right,height:h-top-bottom,canvasWidth:w,canvasHeight:h});
    const focal=h/2/Math.tan(fov/2);
    assert.ok(focal*peakX<=w/2-Math.max(left,right)-4,`X at ${w}, ${peakX}`);
    assert.ok(focal*peakY<=h/2-Math.max(top,bottom)-4,`Y at ${h}, ${peakY}`);
  }
});
