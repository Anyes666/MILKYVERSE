import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import type {Scene} from '@babylonjs/core/scene';
import type {Theme} from '../base.ts';
import {Ink,tint,mix,type V} from '../trail/ink.ts';
import {amber,aqua} from './stock.ts';
import {flip,islandY,type Bit} from './chart.ts';
import {along,carriage,fork,height,node,point,quay,station,stop} from './fieldTrack.ts';
import {inner,type Dispatch} from './rules.ts';

const navy=0x0a2035,steel=0x31546a,brass=0xe8ae66,cream=0xffefba;
const bits=[0,1] as const;
const guest=tint(amber),drop=tint(aqua);
const personLight=Color3.FromHexString(amber),memoryLight=Color3.FromHexString(aqua);

// One uniform update per bank, no geometry rebuild while the points turn.
// UV carries the route id and running distance along the illuminated glass.
const vertex=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform vec4 routes;
uniform vec3 outside,inside;
uniform float berth;
varying vec3 paint;
varying float glass;
void main(){
  float id=uv.x;
  paint=color.rgb;
  glass=-1.;
  if(id>.5 && id<12.5){
    bool lit=id==1.?routes.x>.5:id<4.?id==routes.y+2.:id<6.?id==routes.z+4.:
      id<10.?id==routes.w+6.:id==10.+floor(routes.w*.5)+mod(routes.w,2.);
    if(lit){
      if(uv.y>=0.){paint=id<4.?outside:inside;glass=uv.y;}
      else paint=uv.y< -1.5?vec3(.72,.46,.28):vec3(1.,.86,.59);
    }
  }
  if(id>19.5 && id<22.5 && id==20.+berth)paint=vec3(1.,.82,.38);
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragment=`
precision highp float;
varying vec3 paint;
varying float glass;
uniform float time;
void main(){
  vec3 c=paint;
  if(glass>=0.){
    float d=abs(fract(glass*2.-time*.92)-.5);
    c=mix(c,vec3(1.,1.,.89),.89*(1.-smoothstep(.04,.16,d)));
  }
  gl_FragColor=vec4(c,1.);
}`;

function rail(g:Ink,a:V,b:V,id:number,over=false){
  const n=over?32:20;
  const sections=Array.from({length:n+1},(_,i)=>along(a,b,i/n,over));
  let distance=0;
  function at(i:number,offset:number,y:number):V{
    const {p:[x,h,z],angle}=sections[i];
    return [x-Math.sin(angle)*offset,h+y,z+Math.cos(angle)*offset];
  }
  for(let i=1;i<=n;i++){
    const [x,y,z]=sections[i].p,[u,v,w]=sections[i-1].p;
    const next=distance+Math.hypot(x-u,y-v,z-w);
    g.kind=0;
    g.quad(at(i-1,-.109,-.054),at(i,-.109,-.054),at(i,.109,-.054),at(i-1,.109,-.054),navy);
    for(const side of [-1,1]){
      const edge=.109*side;
      g.quad(at(i-1,edge,-.15),at(i,edge,-.15),at(i,edge,-.054),at(i-1,edge,-.054),navy,steel);
      if(over)g.quad(at(i-1,edge,-.12),at(i,edge,-.12),at(i,edge,-.097),at(i-1,edge,-.097),brass);
      g.kind=id;g.weight=-1;
      g.quad(at(i-1,.05*side,0),at(i,.05*side,0),at(i,.078*side,0),at(i-1,.078*side,0),0x7798a4);
      g.kind=0;
    }
    if(Math.floor(distance*10)!==Math.floor(next*10)){
      g.kind=id;g.weight=-2;
      g.box(x,y-.042,z,.037,.031,.223,0x476883,sections[i].angle);
    }
    const j=g.vertex(at(i-1,-.036,-.009),navy,id,distance);
    g.vertex(at(i-1,.036,-.009),navy,id,distance);
    g.vertex(at(i,.036,-.009),navy,id,next);
    g.vertex(at(i,-.036,-.009),navy,id,next);
    g.indices.push(j,j+1,j+2,j,j+2,j+3);
    distance=next;
  }
  g.kind=0;g.weight=0;
}

function pier(g:Ink,bases:Ink,[x,,z]:V,r:number){
  bases.lathe(x,0,z,[[-height-5,r*.67,navy],[-1.15,r*.61,steel],[-1.07,r*.64,brass],
    [-1,r*.49,navy],[-.58,r*.54,steel]],16);
  g.lathe(x,0,z,[[-.58,r*.54,steel],[-.49,r*.86,brass],[-.42,r*.92,steel],
    [-.31,r,navy],[-.24,r,brass],[-.19,r*.98,navy],[-.115,r,steel],[-.115,0,steel]],16);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    g.oval(x+r*.82*Math.sin(a),-.31,z+r*.82*Math.cos(a),.021,.024,.021,cream,5);
  }
}
function signal(g:Ink,bases:Ink,p:V,r:number){
  pier(g,bases,p,r);
  const [x,,z]=p;
  g.lathe(x,0,z,[[-.16,r,navy],[-.075,r*1.03,navy],[-.04,r*.95,brass],
    [.012,r*.93,steel],[.012,0,navy]],24);
  g.ring(x,.018,z,r*.89,.015,brass);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    g.box(x+Math.cos(a)*r*.78,.023,z+Math.sin(a)*r*.78,.043,.018,.022,brass,a);
  }
}
function pavilion(g:Ink,bases:Ink,i:number,t:Theme){
  const p=station(i),[,,z]=p;
  pier(g,bases,p,.47);
  g.box(0,-.13,z,1.19,.17,.66,navy);
  g.box(0,-.025,z,1.12,.05,.65,brass);
  g.box(0,.115,z,.78,.22,.4,steel);
  for(const s of [-1,1]){
    g.box(.363*s,.136,z,.064,.267,.47,brass);
    g.beam([.45*s,.3,z-.18],[.45*s,.067,z-.18],.014,brass);
    g.kind=20+i;
    g.oval(.45*s,.116,z-.18,.052,.078,.052,0x578591);
    g.box(.29*s,.14,z-.207,.045,.16,.025,0x4f7883);
    g.kind=0;
  }
  const roof=mix(tint(t.water),navy,.47),ridge=mix(roof,tint(t.accent),.32);
  // Flared eaves, raised brass corner caps and glazed tiles.
  for(const s of [-1,1]){
    function tile(j:number,k:number):V{
      const q=j/7;
      return [q*(.33+.27*k),.54-.45*k+.21*k*k+.114*k*q*q,z+s*.34*k];
    }
    for(let j=-7;j<7;j++){
      for(let l=0;l<4;l++){
        const a=l/4,b=(l+1)/4;
        g.quad(tile(j,b),tile(j+1,b),tile(j+1,a),tile(j,a),roof,ridge);
        g.beam(tile(j,a),tile(j,b),.009,j===-7?brass:ridge,.009,4);
      }
      g.beam(tile(j,1),tile(j+1,1),.021,brass);
    }
    for(const e of [-7,7]){
      g.oval(...tile(e,1),.043,.046,.043,brass);
      g.tri(tile(e,0),tile(e,1),[Math.sign(e)*.358,.263,z],navy,roof);
    }
  }
  g.beam([-.38,.55,z],[.38,.55,z],.035,brass);
  g.kind=20+i;
  g.ring(0,.05,z,.5,.038,0x38637b);
  g.kind=0;
}
function bank(g:Ink,bases:Ink,side:Bit){
  const depot=node(side,0,islandY[1]);
  signal(g,bases,fork(side),.365);
  pier(g,bases,node(side,.034,islandY[1]),.263);
  rail(g,depot,fork(side),1);
  for(const i of bits){
    const a=stop(side,i),b=point(side,i);
    signal(g,bases,b,.293);pier(g,bases,a,.23);
    rail(g,fork(side),a,2+i);
    for(const j of bits)rail(g,b,quay(side,i+j),6+i*2+j);
    bases.beam([a[0],-.95,a[2]],[b[0],-.26,b[2]],.047,steel);
    bases.beam([a[0],-.35,a[2]],[b[0],-.91,b[2]],.035,brass);
  }
  for(let i=0;i<3;i++)rail(g,quay(side,i),station(i),10+i);
}
function fly(g:Ink,side:Bit,top:Bit|null){
  for(const i of bits)rail(g,stop(side,i),point(side,top===null?i:flip(i)),4+i,top===i);
}

// A brass-edged observation car. The arched windshield faces the positive X
// end. Flip the entire car (including headlight and fins) on the return trip.
function locomotive(g:Ink,human:boolean){
  const paint=human?guest:drop,body=human?0xb84e31:0x22699c;
  g.box(0,.061,0,.685,.069,.295,navy);
  g.box(0,.103,0,.706,.022,.311,brass);
  for(const s of [-1,1]){
    for(const x of [-.205,.168]){
      g.beam([x,.062,s*.134],[x,.062,s*.177],.068,navy,.068,12);
      g.beam([x,.062,s*.178],[x,.062,s*.182],.044,brass,.044,12);
    }
    g.beam([-.269,.168,s*.096],[-.39,.247,s*.196],.059,body,.02);
    g.oval(-.328,.177,s*.104,.046,.046,.046,0xff735a);
    g.oval(.308,.184,s*.076,.063,.05,.043,cream);
  }
  g.lathe(0,0,0,[[.112,.31,body],[.156,.354,body],[.18,.354,cream],[.204,.34,paint],
    [.273,.298,paint],[.288,.296,navy],[.369,.248,0x245679],[.381,.249,cream],
    [.404,.258,paint],[.436,.145,paint],[.442,0,cream]],20,.503);
  for(let i=0;i<10;i++){
    const u=Math.cos(i*Math.PI/5),v=Math.sin(i*Math.PI/5);
    g.beam([u*.298,.286,v*.151],[u*.252,.377,v*.128],.012,cream);
  }
  g.box(-.068,.446,0,.213,.036,.154,navy);
  g.box(-.068,.471,0,.198,.021,.147,paint);
  for(let i=0;i<3;i++)g.box(-.124+i*.056,.484,0,.023,.011,.112,brass);
}

export function railway(scene:Scene,origin:Vector3,a:Dispatch,t:Theme){
  const root=new TransformNode('水下调度 · 双岸高架',scene);
  root.position.copyFrom(origin);
  const materials=bits.map(side=>{
    const m=new ShaderMaterial('调度信号 '+side,scene,{vertexSource:vertex,fragmentSource:fragment},{
      attributes:['position','color','uv'],uniforms:['worldViewProjection','routes','inside','outside','berth','time']
    });
    m.backFaceCulling=false;
    return m;
  });
  function bake(side:Bit,name:string,make:(g:Ink)=>void){
    const g=new Ink();g.kind=0;make(g);
    const mesh=g.flush(name,materials[side]);mesh.parent=root;
    // Keep the playable span clear of overhanging branches. The rails,
    // signals, cars and stations still occlude one another in this pass.
    mesh.renderingGroupId=1;
    return mesh;
  }
  const bases=new Ink();bases.kind=0;
  bake(0,'三座泊台',g=>islandY.forEach((_,i)=>pavilion(g,bases,i,t)));
  const banks=bits.map(side=>{
    bake(side,'道岔与信号座',g=>bank(g,bases,side));
    const bridges=[null,...bits].map(i=>bake(side,'跨线桥 '+i,g=>fly(g,side,i)));
    const trains=bits.map(i=>bake(side,i?'拾忆车':'客车',g=>locomotive(g,!i)));
    return {bridges,trains};
  });
  // Only the feet and braces belong in the terrain depth pass. Hillsides,
  // rocks and foliage can hide them down to their actual point of contact.
  bases.flush('落地桥墩',materials[0]).parent=root;
  function update(spread:number,depth:number){
    root.scaling.set(spread,1,depth);
    for(const car of a.cars){
      const side=car.side,{bridges,trains}=banks[side];
      const outer=a.switches[side],run=a.next?.run??a.run;
      const lane=outer.back&&!outer.aboard?outer.first:outer.branch??outer.first;
      const upper=a.run.bridge[side]?lane+1:0;
      bridges.forEach((m,i)=>m.setEnabled(i===upper));
      const material=materials[side];
      material.setVector4('routes',new Vector4(+!inner(outer),lane,a.next?-1:lane,2*car.exit+car.second));
      material.setFloat('time',a.ticks/60);
      material.setFloat('berth',a.run.berth);
      material.setColor3('inside',a.run.human===side?personLight:memoryLight);
      material.setColor3('outside',run.human===side?personLight:memoryLight);
      const train=trains[+(a.run.human!==side)];
      trains.forEach(m=>m.setEnabled(m===train));
      const {p:[x,y,z],angle}=carriage(car);
      train.position.set(x,y,-z);train.rotation.y=angle+(car.back?Math.PI:0);
    }
  }
  return {update,dispose(){root.dispose();for(const m of materials)m.dispose()}};
}
