import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';

export type P=[number,number,number];
export const tau=2*Math.PI;
export const {sin,cos}=Math;
export const ink=0x211c3a, gold=0xf2b363, silk=0xffebbe;
export const rgb=(c:number):P=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
export function mix(a:number,b:number,t:number){
  const at=(i:number)=>Math.round(((a>>i)&255)*(1-t)+((b>>i)&255)*t);
  return at(16)*65536+at(8)*256+at(0);
}
export const dim=(c:number,t=.24)=>mix(c,ink,t);
export const sun=(c:number,t=.25)=>mix(c,silk,t);
export function random(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

const colors=[
  // Corners of the sky, horizon, mist, rocks, water, wood, leaves, flowers, tiles, walls.
  '399dd5 ffe7c2 ffdcbb 486283 26889d c58059 59a584 ff89a1 387398 ffb272',
  '4386d4 fff2ca c4e2f0 415383 30789d c58157 68a689 ff966d bd5354 f9d999',
  '208fba dbffdc bbeace 256480 178d98 b3826c 8db64e ff8373 327f84 f8c285',
  '50558b ffe5d6 c8cced 404077 426394 9c7181 418a9e a188fd 344c83 f2a481',
  '437de8 f8cce6 eec9d5 67538c 9b93d8 c68963 7bba73 ff8d9d 4386a1 f7d8ac',
  '9959a0 ffc382 f99b91 604075 853e70 b66151 9a5970 f86281 654283 e47e72',
  '241749 c787cd 9e79c9 332d67 534786 805674 595a96 cbb2ff 5f408a 966fa4',
  '0f2854 6fd5de 609abc 163458 154971 735678 245d77 96e7e9 316581 9d7799',
  '202164 f39695 7f69a6 292452 302e72 985873 2a637c f0709e 49387a b05868',
];
export function palette(n:number){
  const [sky,rim,mist,rock,water,wood,leaf,bloom,tile,wall]=colors[n-1].split(' ').map(s=>parseInt(s,16));
  const snow=n===7||n===8;
  return {sky,rim,mist,rock,water,wood,leaf,bloom,tile,wall,snow,night:n>=7};
}

export const Surface={Plain:0,Deck:1,River:2,Falls:3,Leaf:4,Cloth:5,Train:6,Sails:7,Cloud:8,Crown:9,Inlay:10,Brass:11} as const;
export const Air={Glow:0,Snow:1,Rain:2,Petal:3,SkyLamp:4,Steam:5,Shadow:6,Reflection:7,Mist:8} as const;

// Babylon right-handed coordinates. The scene is seen from +Z.
// Pigment is per vertex. Its fourth channel selects a surface and UV holds
// local animation data, so cloth, wheels, leaves and falls batch with stone.
export class Brush {
  private xyz:number[]=[];
  private color:number[]=[];
  private uv:number[]=[];
  private indices:number[]=[];
  private meshes:Mesh[]=[];
  mode:number=Surface.Plain;
  u=0;
  private mat:ShaderMaterial;
  private low:boolean;
  constructor(mat:ShaderMaterial,low=false){this.mat=mat;this.low=low;}

  private point(p:P,c:number,u=this.u,v=0){
    this.xyz.push(...p);
    this.color.push(...rgb(c),this.mode);
    this.uv.push(u,v);
  }
  private start(){
    // Keep each element buffer addressable with WebGL 1 unsigned shorts.
    if(this.xyz.length>=64000*3)this.flush();
    return this.xyz.length/3;
  }
  tri(a:P,b:P,c:P,base:number,tip=base,weight=this.u){
    const i=this.start();
    this.point(a,base);this.point(b,base);this.point(c,tip,weight);
    this.indices.push(i,i+1,i+2);
  }
  q(a:P,b:P,c:P,d:P,base:number,tip=base,from=this.u,to=this.u){
    const i=this.start();
    this.point(a,base,from,0);this.point(b,base,from,1);
    this.point(c,tip,to,1);this.point(d,tip,to,0);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  rect(x:number,y:number,z:number,w:number,h:number,c:number,top=c){
    const a=w/2,b=h/2;
    this.q([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],c,top);
  }
  line(a:P,b:P,w:number,c:number,top=c,end=w){
    const dx=b[0]-a[0],dy=b[1]-a[1],f=.5/(Math.hypot(dx,dy)||1);
    const p=([x,y,z]:P,k:number):P=>[x-dy*f*k,y+dx*f*k,z];
    this.q(p(a,w),p(a,-w),p(b,-end),p(b,end),c,top);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2,f=z+d/2,k=z-d/2;
    this.rect(x,y,f,w,h,dim(c,.33),c);
    this.q([l,a,k],[l,a,f],[l,b,f],[l,b,k],dim(c,.31),sun(c,.12));
    this.q([r,a,k],[r,a,f],[r,b,f],[r,b,k],dim(c,.53),dim(c));
    this.q([l,b,f],[r,b,f],[r,b,k],[l,b,k],sun(c),c);
    this.q([l,a,f],[r,a,f],[r,a,k],[l,a,k],dim(c,.65));
  }
  // Rings from foot to crown. Shared points give smooth shading around
  // lanterns and leaves, with abrupt changes at the edge of a roof or ledge.
  turn(x:number,y:number,z:number,r:number,h:number,profile:[number,number,number][],n=8,d=r){
    if(this.low&&r<.8)n=Math.min(n,6);
    const first=this.start();
    for(const [k,[radius,height,c]] of profile.entries()){
      for(let j=0;j<n;j++){
        const a=tau*j/n,b=.26*cos(a-.18);
        this.point([x+cos(a)*r*radius,y+h*height,z+sin(a)*d*radius],b<0?sun(c,-b*.66):dim(c,b));
        if(k){
          const l=first+(k-1)*n+j,m=first+(k-1)*n+(j+1)%n;
          // A tapered ring has no second triangle at its tip.
          if(profile[k-1][0])this.indices.push(l,m,l+n);
          if(radius)this.indices.push(m,m+n,l+n);
        }
      }
    }
  }
  orb(x:number,y:number,z:number,r:number,h:number,c:number,n=8,d=r){
    if(this.low&&r<.95){
      this.turn(x,y,z,r,h,[[0,-1,dim(c,.52)],[1,.024,c],[0,1,sun(c,.47)]],5,d);
    }else{
      this.turn(x,y,z,r,h,[[0,-1,dim(c,.52)],[.9,-.54,dim(c)],[1,.19,c],[.69,.73,sun(c,.14)],[0,1,sun(c,.48)]],n,d);
    }
  }
  jewel(x:number,y:number,z:number,w:number,h:number,c:number,tip=silk){
    this.q([x,y-h,z],[x+w,y,z],[x,y+h,z],[x-w,y,z],c,tip);
  }
  private flush(){
    if(!this.indices.length)return;
    const m=new Mesh(this.mat.name,this.mat.getScene());
    m.setVerticesData('position',new Float32Array(this.xyz),false,3);
    m.setVerticesData('color',new Float32Array(this.color),false,4);
    m.setVerticesData('uv',new Float32Array(this.uv),false,2);
    m.setIndices(new Uint16Array(this.indices));
    m.material=this.mat;m.isPickable=false;m.applyFog=false;
    m.alwaysSelectAsActiveMesh=true;
    m.freezeWorldMatrix();
    this.meshes.push(m);
    this.xyz=[];this.color=[];this.uv=[];this.indices=[];
  }
  finish(){
    this.flush();
    return this.meshes;
  }
}

export type Studio={
  n:number;low:boolean;hue:ReturnType<typeof palette>;b:Brush;air:Brush;roll:()=>number;
};
export function glow({air}:Studio,x:number,y:number,z:number,r:number,c:number,h=r){
  air.mode=Air.Glow;air.q([x-r,y-h,z],[x+r,y-h,z],[x+r,y+h,z],[x-r,y+h,z],c,c,0,1);
}
export function shade({air}:Studio,x:number,y:number,z:number,r:number,d:number,c=ink,water=false){
  air.mode=water?Air.Reflection:Air.Shadow;
  air.q([x-r,y,z-d],[x+r,y,z-d],[x+r,y,z+d],[x-r,y,z+d],c,c,0,1);
}
