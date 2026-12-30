import test from 'node:test';
import assert from 'node:assert/strict';
import {footprints,masonry} from '../src/plinths.ts';
import {bellwork} from '../src/bellwork.ts';
import {bedPixels,bedSpan,shadeFeet} from '../src/meadowShade.ts';

const shelf={ground:(x:number,z:number)=>1.2-.11*x+.095*z-.24*Math.exp(-24*(x-1.5)**2)};
const shape=(x:number,z:number)=>[-1,1].flatMap(u=>[-1,1].flatMap(v=>[x+.18*u,0,-z+.16*v]));
const arch={x:0,z:0,y:1.75,k:'MemoryArch',a:0,s:1,q:0,c:0,tag:''};

test('斜坡上分开托住门柱与四脚凳，倾斜与旋转后的门洞净宽保留',()=>{
  for(const a of [0,.41,1.31,Math.PI]){
    const feet=footprints(shelf,{...arch,a},[...shape(-2.47,0),...shape(2.47,0),0,4.6,0]);
    assert.equal(feet.length,2);
    const d=masonry(feet);
    assert.equal(d.piers,2);assert.ok(d.deepest>.45);
    assert.equal(d.positions.length,d.normals.length);
    assert.ok(d.indices.every(n=>Number.isInteger(n)&&n>=0&&n<d.positions.length/3));
    for(let i=0;i<d.positions.length;i+=3){
      const [x,y,z]=d.positions.slice(i,i+3);
      assert.ok(Math.hypot(x,z)>2.19);
      const n=Math.hypot(...d.normals.slice(i,i+3));
      assert.ok(Math.abs(n-1)<1e-6);
      if(y<1)assert.ok(y<shelf.ground(x,-z)+.13);
    }
    const bottom=[-1,1].flatMap(x=>[-1,1].flatMap(z=>shape(x*1.27,z*.75)));
    const table=footprints(shelf,{...arch,k:'SupperTable',s:1.23,a},bottom);
    assert.equal(table.length,4);
    for(const p of table){
      const r=Math.hypot(p.x,p.z);
      assert.ok(Math.abs(r-Math.hypot(.75,1.27)*1.23)<.001);
      assert.ok(p.gap>0&&p.bottom<shelf.ground(p.x,p.z)-.1);
    }
    assert.equal(masonry(table).piers,4);
    const mark=new Uint8Array(bedPixels**2);
    const field=shadeFeet(mark,0,0,feet);
    assert.equal(field,mark);
    const at=(x:number,z:number)=>field[Math.floor(x*bedPixels/bedSpan+bedPixels/2)+bedPixels*Math.floor(z*bedPixels/bedSpan+bedPixels/2)];
    assert.equal(at(0,0),0);
    for(const p of feet)assert.equal(at(p.x,p.z),232);
    const before=mark.slice();shadeFeet(mark,0,0,feet);assert.deepEqual(mark,before);
    assert.ok(!shadeFeet(new Uint8Array(mark.length),300,-200,feet).some(Boolean));
  }
  const floor=footprints({ground:()=>arch.y},arch,shape(-1,0).concat(shape(1,0)));
  assert.equal(masonry(floor).piers,0);
  assert.equal(footprints(shelf,{...arch,k:'SnowLook'},shape(0,0)).length,0);
});

test('釉面环、金边、叶片与宝石共享网格且中央留空，逐三角形检查面积',()=>{
  const {positions:p,finish,indices}=bellwork();
  assert.equal(finish.length,p.length);
  assert.ok(p.every(Number.isFinite)&&finish.every(Number.isFinite));
  assert.ok(indices.every(n=>n>=0&&n<p.length/3&&Number.isInteger(n)));
  assert.equal(indices.length,7200*3);
  for(let i=0;i<p.length;i+=3){
    const r=Math.hypot(p[i],p[i+1]);
    assert.ok(r>.91&&r<1.21);
  }
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=indices.slice(i,i+3).map(n=>n*3);
    const u=p[a]-p[c],v=p[a+1]-p[c+1],w=p[a+2]-p[c+2];
    const x=p[b]-p[c],y=p[b+1]-p[c+1],z=p[b+2]-p[c+2];
    assert.ok(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-8);
  }
});
