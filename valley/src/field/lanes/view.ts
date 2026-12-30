import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ValleyView} from '../../render.ts';
import type {Adventure} from '../../simulation.ts';
import {solidAt,type Valley} from '../../world.ts';
import {streetLight} from '../../street/paint.ts';
import {Form,leaf,stone,mix,type V} from '../../street/block.ts';
import {soil} from './soil.ts';
import type {lanes} from './plan.ts';

type Clump={x:number;z:number;flowers:boolean;seed:number};
type Patch={x:number;z:number;clumps:Clump[];mesh?:Mesh};
const {sin,cos,hypot}=Math;
const edge=36;
const dice=(seed:number)=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);

// Small pale shale chips, each with a dark sunken edge. Sample each corner
// against the same surface as the player's feet, including on hairpin turns.
function flake(m:Form,w:Valley,x:number,z:number,r:number,rnd:()=>number){
  const color=mix(0x9e7558,0xffdfa1,rnd());
  const y=w.ground(x,z),top:V=[x,y+.28*r,-z];
  const a=rnd()*6.28;
  const corner=(i:number):V=>{
    const t=(i%6)*Math.PI/3,u=r*(1+.15*sin(8*t+a))*cos(t),v=r*.65*sin(t);
    const X=x+u*cos(a)+v*sin(a),Z=z-u*sin(a)+v*cos(a);
    return [X,w.ground(X,Z)+.013,-Z];
  };
  let p=corner(0);
  for(let j=1;j<=6;j++){
    const q=corner(j);
    m.tri(p,q,top,color,mix(color,0xffefc9,.41),stone);
    m.face([p[0],p[1]-.09,p[2]],[q[0],q[1]-.09,q[2]],q,p,0x694841,stone,color);
    p=q;
  }
}

// Cup-shaped flowers with a small, tilted crown. Petal tips and blades
// share the street's leaf finish, so wind remains subtle at this scale.
function blossom(m:Form,w:Valley,x:number,z:number,h:number,c:number,rnd:()=>number){
  const y=w.ground(x,z);
  const base:V=[x,y-.035,-z],tip:V=[x+h*(rnd()-.5)*.54,y+h,-z+h*(rnd()-.5)*.54];
  m.rod(base,tip,.012,0x49803c,.007,4,leaf);
  const a=rnd()*6.28,r=.19*h;
  for(let j=0;j<5;j++){
    const t=a+j*1.256637,u=cos(t),v=sin(t),l=h*(.32+.39*rnd());
    const lip:V=[x+.5*l*u,y+.43*l,-z+.5*l*v];
    const end:V=[x+l*u,y+.61*l,-z+l*v];
    for(const side of [-1,1]){
      const e:V=[lip[0]-.18*l*v*side,lip[1]-.05*l,lip[2]+.18*l*u*side];
      m.tri(base,e,lip,0x296341,0x79aa37,leaf);
      m.tri(lip,e,end,0x79aa37,0xcbd756,leaf);
    }
    const point=(d:number,s:number,b:number):V=>[tip[0]+r*(d*u-s*v),tip[1]+r*(b+.28*d*u),tip[2]+r*(d*v+s*u)];
    m.face(point(.14,-.14,0),point(.19,.16,0),point(1,.51,.46),point(1.14,-.43,.55),c,leaf,mix(c,0xfff9df,.53));
  }
  m.ball([tip[0],tip[1]+.19*r,tip[2]],[.39*r,.34*r,.39*r],0xeb8e27,5,leaf,0xffef8b);
}

export class LaneView{
  private readonly view:ValleyView;
  private readonly ground:ReturnType<typeof soil>;
  private readonly light:ReturnType<typeof streetLight>;
  private readonly batches:Patch[];
  private age=0;
  private gone=false;
  private readonly still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;

  constructor(view:ValleyView,paths:ReturnType<typeof lanes>){
    this.view=view;
    this.ground=soil(view,paths);
    this.light=streetLight(view.scene,true);
    const bins=new Map<number,Patch>();
    const rnd=dice(42017);
    for(const path of paths){
      let next=1;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz);
        next-=d;
        if(next>0||!d)continue;
        next+=.8+1.62*rnd();
        const flowers=rnd()<.37;
        const side=(rnd()<.5?-1:1)*b.width*(flowers?.63+.37*rnd():.09+.46*rnd());
        const x=b.x+side*dz/d,z=b.z-side*dx/d;
        if(z< -86.5&&x>14&&x<123)continue;
        const u=Math.floor(x/edge),v=Math.floor(z/edge),key=u+v*128;
        let patch=bins.get(key);
        if(!patch)bins.set(key,patch={x:(u+.5)*edge,z:(v+.5)*edge,clumps:[]});
        patch.clumps.push({x,z,flowers,seed:Math.floor(rnd()*4294967296)});
      }
    }
    this.batches=[...bins.values()];
  }
  private grow(p:Patch){
    const low=this.view.quality==='low',w=this.view.world,m=new Form(low);
    const dye=p.z>450?0xaeacff:p.x< -180?0xfc849f:p.x>180?0xff9450:0xffbf3f;
    for(const clump of p.clumps){
      const {flowers,seed}=clump,rnd=dice(seed);
      const n=low?2:flowers?4:3;
      for(let j=0;j<n;j++){
        const x=clump.x+(rnd()-.5)*1.28,z=clump.z+(rnd()-.5)*1.28;
        if(!w.canTraverse(x,z)||w.deep(x,z))continue;
        if(flowers){
          if(this.ground.at(x,z)>80||w.nearby(x,z).some(q=>solidAt(q,w.ground(x,z))&&hypot(x-q.x,z-q.z)<q.c+.18))continue;
          blossom(m,w,x,z,.24+.29*rnd(),rnd()<.34?0xfff3bf:dye,rnd);
        }else flake(m,w,x,z,.042+.095*rnd(),rnd);
      }
    }
    const mesh=m.finish('碎石与坡花',this.light.mat);
    mesh.freezeWorldMatrix();
    return mesh;
  }
  update(_sim:Adventure,dt:number){
    if(this.gone)return;
    const v=this.view,eye=v.camera.position,range=v.quality==='low'?44:60;
    if(!this.still)this.age+=dt;
    this.light.update(this.age,eye,v.dusk);
    this.light.mat.setFloat('night',v.skyClock.stars);
    let closest:Patch|undefined,limit=range;
    for(const p of this.batches){
      const d=hypot(p.x-eye.x,p.z+eye.z);
      if(p.mesh){
        if(d>range+32){p.mesh.dispose();p.mesh=undefined;}
        else if(p.mesh.isEnabled()!==(d<range))p.mesh.setEnabled(d<range);
      }else if(d<limit){closest=p;limit=d;}
    }
    if(closest)closest.mesh=this.grow(closest);
  }
  dispose(){
    if(this.gone)return;
    this.gone=true;
    for(const p of this.batches)p.mesh?.dispose();
    this.light.dispose();
    this.ground.dispose();
  }
}
