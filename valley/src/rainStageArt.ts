import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector2} from '@babylonjs/core/Maths/math.vector.js';
import {meadow} from './nightRun.ts';
import {stageRadius,mirrorRadius,squallRadius,squallWarning,type RainStage} from './rainStage.ts';
import type {ValleyView} from './render.ts';
import type {Point} from './world.ts';

const tau=Math.PI*2;
type V=[number,number,number];
const frost=0xdfffff,gold=0xffce61,lemon=0xfff9ad;

// Coloured lathe profiles, with a scalloped hem for the umbrella ribs.
// All components of each moving object stay in the same draw.
class Glass {
  xyz:number[]=[];rgba:number[]=[];tri:number[]=[];
  vertex(p:V,k:number){
    this.xyz.push(...p);this.rgba.push((k>>16)/255,(k>>8&255)/255,(k&255)/255,1);
    return this.xyz.length/3-1;
  }
  turn(x:number,z:number,layers:[number,number,number,number?][],n=16){
    const start=this.xyz.length/3;
    layers.forEach(([y,r,color,flute=0],j)=>{
      for(let i=0;i<n;i++){
        const a=i*tau/n,reflex=Math.max(0,Math.sin(a-.2))**6;
        const light=reflex*.34;
        const ink=((color>>16)+(255-(color>>16))*light<<16)|
          ((color>>8&255)+(255-(color>>8&255))*light<<8)|((color&255)+(255-(color&255))*light);
        this.vertex([x+r*Math.cos(a),y+flute*(i%2),z+r*Math.sin(a)],ink);
        if(!j)continue;
        const k=start+n*(j-1),u=k+i,v=k+(i+1)%n;
        this.tri.push(u,v,v+n,u,v+n,u+n);
      }
    });
  }
  jewel(x:number,y:number,z:number,r:number,h:number,ink:number){
    this.turn(x,z,[[y-h,0,ink],[y,r,ink],[y+h,0,frost]],8);
  }
  make(name:string,mat:ShaderMaterial){
    const m=new Mesh(name,mat.getScene());m.setVerticesData('position',this.xyz);
    m.setVerticesData('color',this.rgba,false,4);m.setIndices(this.tri);
    m.material=mat;m.isPickable=false;return m;
  }
}
export function waterNote(mat:ShaderMaterial){
  const p=new Glass();
  p.turn(0,0,[[-.49,0,frost],[-.45,.19,0x78ffff],[-.32,.36,0x00d4f7],[-.11,.43,0x087ddb],
    [.11,.37,0x23b7ff],[.43,.16,0x73faff],[.79,0,frost]],20);
  p.jewel(-.17,.1,.35,.083,.127,frost);p.jewel(-.059,.24,.306,.046,.063,frost);
  p.jewel(.21,-.225,.35,.06,.12,lemon);
  p.turn(0,0,[[-.68,0,gold],[-.55,.15,gold],[-.5,.19,lemon],[-.48,.1,0xab6341]],12);
  return p.make('檐下雨声 · 水滴',mat);
}
export function rainShadow(mat:ShaderMaterial){
  const p=new Glass();
  p.turn(0,0,[[-.62,0,0xeb69dc],[-.41,.23,0x63279f],[-.25,.37,0x311656],[.09,.39,0x1e153f],[.26,0,0x241543]]);
  p.turn(0,0,[[.12,.05,0x251148],[.16,.77,0x573096,-.14],[.22,.77,0xf59fff,-.14],
    [.24,.73,0x733acd,-.14],[.46,.55,0x5125b2,-.052],[.63,.23,0xac71ff],[.68,0,0xffb8ff]]);
  p.jewel(0,.72,0,.092,.21,gold);
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8;
    p.jewel(.76*Math.cos(a),-.054,.76*Math.sin(a),.049,.135,0xfe85e7);
  }
  for(const s of [-1,1]){
    p.jewel(.146*s,-.133,.353,.057,.115,0xff789e);
    p.jewel(.46*s,-.29,.081,.085,.21,0xb464f9);
  }
  return p.make('雨影 · 小伞妖',mat);
}
export function eaves(mat:ShaderMaterial){
  const p=new Glass();
  for(const s of [-1,1]){
    p.turn(s*1.64,0,[[-.4,.14,0x672938],[.14,.135,0xff963c],[.26,.19,lemon],[.33,.1,0xb94038],
      [2.83,.1,0xdf713e],[2.94,.19,lemon],[3,.1,gold]],10);
    p.jewel(s*1.17,2.55,0,.12,.23,lemon);
    p.jewel(s*1.17,2.16,0,.042,.18,gold);
  }
  // Two sloping halves fold upwards at their tips.
  for(const s of [-1,1])for(const face of [-1,1]){
    for(let i=0;i<10;i++){
      const tile=(j:number,depth:number,k:number)=>{
        const u=j/10;
        return p.vertex([s*u*2.1,3.95-1.27*u+.46*u**5-.3*depth,face*.66*depth],k);
      };
      const a=tile(i,0,0xcc583e),b=tile(i+1,0,0xe48136),c=tile(i,1,gold),d=tile(i+1,1,lemon);
      p.tri.push(a,b,c,b,c,d);
    }
  }
  p.jewel(0,3.96,0,.22,.46,gold);p.jewel(0,2.42,0,.35,.5,lemon);
  return p.make('雨声到家 · 晴檐',mat);
}

// Blue shallows, moving chevrons and the red storm footprint all sample
// the same world-space centres and radii used by the simulation.
export function waterPlane(v:ValleyView){
  const {scene,world}=v;
  const mat=new ShaderMaterial('借一场晴 · 水镜',scene,{
    vertexSource:`precision highp float;
    attribute vec3 position; uniform mat4 worldViewProjection; varying vec2 p;
    void main(){p=vec2(position.x,-position.z);gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:`precision highp float;
    varying vec2 p; uniform vec2 goal,foot,storm;
    uniform float t,edge,radius,danger,dangerRadius,mode,sun;
    float line(float x,float w){return 1.-smoothstep(.38*w,w,abs(x));}
    void main(){
      float d=length(p),r=length(p-goal);
      vec2 dir=goal-foot;
      float len=length(dir); dir/=max(.01,len);
      vec2 local=p-foot;
      float x=abs(dot(local,vec2(-dir.y,dir.x))),y=dot(local,dir);
      float arrow=line(fract((y+x*.72-t*1.63)*.85)-.5,.125)*(1.-smoothstep(.28,.49,x))*
        smoothstep(.4,1.,y)*(1.-smoothstep(len-1.1,len-.2,y));
      float lane=(1.-smoothstep(.1,.88,x))*smoothstep(.1,.8,y)*(1.-smoothstep(len-1.,len,y));
      float outer=line(d-edge,.056)+.42*line(d-edge+.2,.038);
      float water=sin(p.x*2.+t)*sin(p.y*3.-t*.84);
      float pool=1.-smoothstep(radius-.16,radius,r);
      float ripple=line(fract(r*.85-t*.61)-.5,.074)*pool;
      float rim=line(r-radius,.082)+.52*line(r-radius+.18,.034);
      vec3 ink=vec3(.09,.31,.53)+water*.043;
      vec3 cyan=vec3(.13,.94,1.);
      vec3 shade=mode>1.5?vec3(1.,.69,.19):mode>.5?vec3(.89,.49,1.):cyan;
      float ring=mode>.5&&mode<1.5?.19:.73;
      vec3 base=mix(ink,shade,clamp(.59*pool+.26*lane+rim+outer,0.,1.));
      base=mix(base,vec3(1.,1.,.95),clamp(arrow+rim*.8+ripple*.43+sun*.65,0.,1.));
      float alpha=max(.29*(1.-smoothstep(edge-.32,edge+.17,d)),min(1.,ring*pool+rim+lane*.47+arrow+outer));
      if(mode<-.5){
        base=mix(ink,vec3(.3,.91,1.),outer);
        alpha=.28*(1.-smoothstep(edge-.32,edge+.17,d)) + outer*.75;
      }
      if(danger>0.){
        float q=length(p-storm);
        float border=line(q-dangerRadius,.09);
        float inner=line(q-danger*dangerRadius,.089);
        float red=(1.-smoothstep(dangerRadius-.12,dangerRadius+.02,q))*(.49+.22*danger);
        base=mix(base,vec3(1.,.13,.28),clamp(red+border+inner,0.,1.));
        base+=vec3(.15,.47,.15)*min(1.,border+inner);
        alpha=max(alpha,min(1.,red+inner+border));
      }
      gl_FragColor=vec4(base,alpha);
    }`
  },{attributes:['position'],uniforms:['worldViewProjection','goal','foot','storm','t','edge','radius','danger','dangerRadius','mode','sun'],needAlphaBlending:true});
  mat.disableDepthWrite=true;mat.backFaceCulling=false;
  mat.setFloat('edge',stageRadius);mat.setFloat('dangerRadius',squallRadius);
  const m=MeshBuilder.CreateGround('水镜 · 航迹',{width:23,height:23,subdivisions:46},scene);
  const pos=m.getVerticesData('position')!;
  for(let i=0;i<pos.length;i+=3)pos[i+1]=world.ground(meadow.x+pos[i],meadow.z-pos[i+2])+.054;
  m.setVerticesData('position',pos);m.position.set(meadow.x,0,-meadow.z);
  m.material=mat;m.isPickable=false;m.alphaIndex=9;
  const goal=new Vector2(),foot=new Vector2(),storm=new Vector2();
  function update(n:RainStage,h:Point,t:number){
    const e=n.target,p=e??n.mirror,q=n.squall;
    mat.setVector2('goal',goal.set(p.x-meadow.x,p.z-meadow.z));
    mat.setVector2('foot',foot.set(h.x-meadow.x,h.z-meadow.z));
    if(q)mat.setVector2('storm',storm.set(q.x-meadow.x,q.z-meadow.z));
    mat.setFloat('danger',q&&!n.lesson?Math.max(.001,1-q.left/squallWarning):0);
    mat.setFloat('mode',n.lesson?-1:n.home?2:e?1:0);mat.setFloat('t',t);
    mat.setFloat('radius',e?.72:mirrorRadius);mat.setFloat('sun',n.dawn?1-n.dawn:0);
  }
  return {mesh:m,update};
}
