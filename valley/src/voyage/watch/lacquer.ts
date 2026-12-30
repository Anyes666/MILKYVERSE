import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {limit,tau,type Stage} from '../base.ts';

export type V=[number,number,number];
export const hex=(v:string)=>parseInt(v.slice(1),16);
export const gold=0xf6ba55,light=0xfff6c9,brass=0xa05942,ink=0x282341,wood=0x713e48;
export function mix(a:number,b:number,t:number){
  const m=(shift:number)=>Math.round((a>>shift&255)*(1-t)+(b>>shift&255)*t);
  return m(16)<<16|m(8)<<8|m(0);
}
export function pigment(stage:Stage){
  const mat=new ShaderMaterial('碗底倒影 · 金漆与水彩',stage.scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;attribute vec4 color;
      uniform mat4 worldViewProjection,world;
      uniform float route;uniform vec3 mist;
      varying vec3 shade;
      varying vec3 point;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 here=(world*p).xyz;
        point=vec3(here.xy,-here.z);
        float fade=smoothstep(6.,28.,-here.z-route);
        shade=mix(color.rgb,mist,fade*.92);
        gl_Position=worldViewProjection*p;
      }`,
    fragmentSource:`precision highp float;
      varying vec3 shade;
      varying vec3 point;
      uniform float route,clock;
      uniform vec3 escort,actor,accent;
      void main(){
        vec3 col=shade;
        vec2 rel=point.xz-actor.xz;
        // Keep the rider visible through a large mask or the lantern.
        if(point.y>.03 && rel.y<.14 && abs(rel.x)<1.05){
          float dh=point.y+rel.y*.93-actor.y;
          float d=length(vec2(rel.x*1.21,dh*.78));
          float threshold=(1.-smoothstep(.63,1.,d))*.86;
          if(fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984)))<threshold)discard;
        }
        if(point.y<.02){
          vec2 p=point.xz;
          float x=abs(p.x);
          float near=1.-smoothstep(8.,23.,p.y-route);
          float a=sin(p.y*2.3+p.x*.71+clock*.8)+.4*cos(p.x*3.2+p.y-clock*.43);
          float b=sin(p.y*3.-p.x*.69+a*.78-clock*.49);
          float wave=.5+.5*sin(1.85*a+1.1*b);
          float edge=smoothstep(2.8,6.36,x);
          if(point.y>-.09 && x<6.54){
            float line=1.-smoothstep(.04,.18,abs(x-6.04));
            float glow=1.-smoothstep(.07,2.1,length(vec2(6.64-x,mod(p.y+2.47,6.)-3.)));
            col=col*(1.-.29*edge)+accent*(.032+.034*wave+.087*line);
            col+=vec3(.49,.244,.065)*glow*glow;
            col+=accent*smoothstep(.83,1.,wave)*(.041+.063*edge);
            float warm=1.-smoothstep(.18,3.16,length(p-escort.xz));
            col+=vec3(.59,.367,.15)*warm*warm*escort.y;
            col*=.95+.05*sin(p.y*.827+p.x*.31);
          }else if(point.y<-.4){
            col+=accent*(wave*.139+.22*smoothstep(.87,1.,wave));
          }
          col=mix(shade,col,near);
        }
        gl_FragColor=vec4(col,1.);
      }`
  },{attributes:['position','color'],uniforms:['world','worldViewProjection','route','mist','actor','escort','clock','accent']});
  mat.setColor3('mist',Color3.FromHexString(stage.theme.mist));mat.setFloat('route',0);
  mat.setColor3('accent',Color3.FromHexString(stage.theme.accent));
  mat.backFaceCulling=false;return mat;
}

// Each rigid part has a single indexed mesh. Coordinates stay north-positive
// until the vertex is written. Low-poly forms carry painted highlights.
export class Glaze {
  private xyz:number[]=[];
  private rgb:number[]=[];
  private index:number[]=[];
  private vertex([x,y,z]:V,c:number){
    this.xyz.push(x,y,-z);this.rgb.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,1);
    return this.xyz.length/3-1;
  }
  tri(a:V,b:V,c:V,col:number,tail=col){
    this.index.push(this.vertex(a,col),this.vertex(b,tail),this.vertex(c,tail));
  }
  quad(a:V,b:V,c:V,d:V,col:number,tail=col){
    const i=this.vertex(a,col);this.vertex(b,col);this.vertex(c,tail);this.vertex(d,tail);
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,top=mix(c,light,.23)){
    w/=2;h/=2;d/=2;
    const rim=(y:number):V[]=>[[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d]];
    const r=rim(y-h),s=rim(y+h);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.quad(r[i],r[j],s[j],s[i],mix(c,ink,.23),i===1?mix(c,ink,.17):c);
    }
    this.quad(s[0],s[1],s[2],s[3],top);
  }
  turn(x:number,y:number,z:number,curve:[number,number,number][],n=10,flat=1,angle=0){
    let before=-1;
    for(const [height,radius,col] of curve){
      const first=this.xyz.length/3;
      for(let i=0;i<n;i++){
        const a=i*tau/n+angle;
        const tint=Math.sin(a-.45)*.17;
        this.vertex([x+radius*Math.cos(a),y+height,z+flat*radius*Math.sin(a)],
          mix(col,tint>0?ink:light,Math.abs(tint)));
        if(before>=0){
          const j=(i+1)%n;
          this.index.push(before+i,first+i,first+j,before+i,first+j,before+j);
        }
      }
      before=first;
    }
  }
  drop(x:number,y:number,z:number,w:number,h:number,d:number,col:number,top=mix(col,light,.31),n=9){
    this.turn(x,y,z,[[-h,0,mix(col,ink,.57)],[-h*.52,w*.82,mix(col,ink,.26)],[h*.12,w,col],
      [h*.72,w*.74,top],[h,0,mix(top,light,.27)]],n,d/w);
  }
  rod(a:V,b:V,r:number,c:number,end=r,tip=c,n=6){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const len=Math.hypot(x,y,z)||1,side=Math.hypot(x,z);
    const u=side?z/side:1,v=side?-x/side:0;
    const first=this.xyz.length/3;
    for(let i=0;i<n;i++){
      const t=i*tau/n,m=Math.cos(t),s=Math.sin(t)/len;
      const dx=u*m-y*v*s,dy=(x*v-z*u)*s,dz=v*m+y*u*s;
      const dot=limit(.12+.17*dx-.1*dy);
      this.vertex([a[0]+r*dx,a[1]+r*dy,a[2]+r*dz],mix(c,ink,dot));
      this.vertex([b[0]+end*dx,b[1]+end*dy,b[2]+end*dz],mix(tip,ink,dot));
      const j=first+2*i,k=first+2*((i+1)%n);
      this.index.push(j,k,j+1,k,k+1,j+1);
    }
  }
  star(x:number,y:number,z:number,r:number,col:number){
    for(let i=0;i<8;i++){
      const point=(i:number):V=>[x+r*Math.cos(i*tau/8)*(i%2?.35:1),y+r*Math.sin(i*tau/8)*(i%2?.35:1.25),z];
      this.tri([x,y,z-.19*r],point(i),point(i+1),light,mix(col,light,i%2?.4:0));
    }
  }
  ring(x:number,y:number,z:number,r:number,thick:number,col:number,n=20,flat=1){
    this.turn(x,y,z,[[0,r,col],[0,r-thick,col]],n,flat);
  }
  build(label:string,mat:ShaderMaterial){
    const m=new Mesh(label,mat.getScene());
    m.material=mat;m.isPickable=false;
    m.setVerticesData('position',this.xyz,false,3);
    m.setVerticesData('color',this.rgb,false,4);m.setIndices(this.index);
    return m;
  }
}
