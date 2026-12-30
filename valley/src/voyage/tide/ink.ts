import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {tau,type Stage} from '../base.ts';

export type V=[number,number,number];
export const hex=(c:string)=>parseInt(c.slice(1),16);
export const mix=(a:number,b:number,k:number)=>{
  const t=1-k;
  return ((a>>16)*t+(b>>16)*k)<<16|((a>>8&255)*t+(b>>8&255)*k)<<8|((a&255)*t+(b&255)*k);
};
export const radial=(x:number,y:number,z:number,r:number,a:number,stretch=1):V=>
  [x+Math.cos(a)*r,y,z+Math.sin(a)*r*stretch];

// The stream and the little outposts share the exact same fade. Otherwise
// the end of a streamed section leaves a solid, mist-coloured silhouette.
export const fadeToValley=`
  if(depth>72.){
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
    if(grain<smoothstep(72.,104.,depth))discard;
  }`;

export function paintInk({scene,theme,field}:Stage){
  // Distance haze is computed once per vertex. Each strip has its own
  // painted shadow and rim, so even windows share a draw with the hills.
  const mat=new ShaderMaterial('水乡 · 套色',scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;attribute vec4 color;
      uniform mat4 worldViewProjection;uniform vec3 mist;uniform float time;
      varying vec3 painted;
      #ifdef SKY_RIVER
      varying float depth;
      #endif
      void main(){
        vec3 pos=position;
        // Opaque paint leaves its fourth channel free for branch flexibility.
        if(color.a<1.){
          float gust=1.4*time+.51*position.z+.27*position.x;
          pos.xz+=(1.-color.a)*vec2(.16*sin(gust),.09*cos(1.38*gust));
        }
        gl_Position=worldViewProjection*vec4(pos,1.);
        float k=smoothstep(24.,111.,gl_Position.w);
        #ifdef SKY_RIVER
        depth=gl_Position.w;
        k*=.68;
        #endif
        painted=mix(color.rgb,mist,k);
      }`,
    fragmentSource:`precision ${field?'highp':'mediump'} float;varying vec3 painted;
      #ifdef SKY_RIVER
      varying float depth;
      #endif
      void main(){
        #ifdef SKY_RIVER
        ${fadeToValley}
        #endif
        gl_FragColor=vec4(painted,1.);
      }`
  },{defines:field?['#define SKY_RIVER']:[],attributes:['position','color'],uniforms:['worldViewProjection','mist','time']});
  mat.setColor3('mist',Color3.FromHexString(theme.mist));
  mat.backFaceCulling=false;
  return mat;
}
export type Paint=ReturnType<typeof paintInk>;
export class Lacquer{
  xyz:number[]=[];rgba:number[]=[];tri:number[]=[];
  vertex([x,y,z]:V,c:number,flex=0){
    this.xyz.push(x,y,-z);
    this.rgba.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,1-flex);
    return this.xyz.length/3-1;
  }
  face(a:V,b:V,c:V,ink:number,edge=ink){
    this.tri.push(this.vertex(a,ink),this.vertex(b,edge),this.vertex(c,edge));
  }
  quad(a:V,b:V,c:V,d:V,ink:number,top=ink){
    const n=this.vertex(a,ink);
    this.vertex(b,ink);this.vertex(c,top);this.vertex(d,top);
    this.tri.push(n,n+1,n+2,n,n+2,n+3);
  }
  // Stacked rings, height relative to the profile origin. A little ambient
  // shading is baked around each ring. Bright paper may opt out.
  turn(x:number,y:number,z:number,profile:[number,number,number][],sides=8,stretch=1,shade=.22){
    const first=this.xyz.length/3;
    for(let j=0;j<profile.length;j++){
      const [h,r,c]=profile[j];
      for(let i=0;i<sides;i++){
        const a=i*tau/sides;
        this.vertex(radial(x,y+h,z,r,a,stretch),mix(c,0x171633,shade*(.5+.5*Math.cos(a+.55))));
        if(j){
          const k=first+(j-1)*sides+i,b=first+(j-1)*sides+(i+1)%sides;
          // A closed pole needs just one fan, never a collapsed second face.
          if(profile[j-1][1])this.tri.push(k,b,b+sides);
          if(r)this.tri.push(k,b+sides,k+sides);
        }
      }
    }
  }
  bud(x:number,y:number,z:number,w:number,h:number,d:number,c:number,top=c,sides=7){
    this.turn(x,y,z,[[-h,0,mix(c,0x1c1539,.42)],[-.36*h,w*.94,c],[.29*h,w,mix(c,top,.56)],[.8*h,w*.68,top],[h,0,top]],sides,d/w);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,top=c){
    const l=x-w*.5,r=x+w*.5,t=y+h*.5,b=y-h*.5,f=z-d*.5,k=z+d*.5;
    const dark=mix(c,0x201832,.29);
    this.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],c,top);
    this.quad([l,b,k],[r,b,k],[r,t,k],[l,t,k],dark,c);
    this.quad([l,b,f],[l,b,k],[l,t,k],[l,t,f],c,top);
    this.quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],dark,c);
    this.quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],top);
    this.quad([l,b,f],[r,b,f],[r,b,k],[l,b,k],dark);
  }
  rod(a:V,b:V,r:number,c:number,tip=c,sides=5,r2=r){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const length=Math.hypot(dx,dy,dz),l=Math.hypot(dx,dz);
    if(!length)return;
    const u=l?dz/l:1,v=l?-dx/l:0;
    const first=this.xyz.length/3;
    for(let i=0;i<sides;i++){
      const t=i*tau/sides;
      const p=u*Math.cos(t)+dy*v/length*Math.sin(t),q=l/length*Math.sin(t),s=v*Math.cos(t)-dy*u/length*Math.sin(t);
      this.vertex([a[0]+r*p,a[1]+r*q,a[2]+r*s],c);
      this.vertex([b[0]+r2*p,b[1]+r2*q,b[2]+r2*s],tip);
      const j=first+i*2,k=first+(i+1)%sides*2;
      this.tri.push(j,k,k+1,j,k+1,j+1);
    }
  }
  ring(x:number,y:number,z:number,r:number,w:number,c:number,sides=32,stretch=1){
    for(let i=0;i<sides;i++){
      const a=tau*i/sides,b=tau*(i+1)/sides;
      this.quad(radial(x,y,z,r,a,stretch),radial(x,y,z,r,b,stretch),
        radial(x,y,z,r+w,b,stretch),radial(x,y,z,r+w,a,stretch),c);
    }
  }
  mesh(name:string,mat:Paint){
    const mesh=new Mesh(name,mat.getScene());
    mesh.setVerticesData('position',this.xyz,false,3);
    mesh.setVerticesData('color',this.rgba,false,4);
    mesh.setIndices(this.tri);mesh.isPickable=false;mesh.material=mat;
    return mesh;
  }
}
