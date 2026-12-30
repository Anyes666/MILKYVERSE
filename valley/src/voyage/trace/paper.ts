import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {tau,type Stage} from '../base.ts';

export type V=[number,number,number];
export const dye=(s:string)=>Number.parseInt(s.slice(1),16);
export const mix=(a:number,b:number,f:number)=>{
  let c=0;
  for(const shift of [0,8,16])c+=Math.round((a>>shift&255)*(1-f)+(b>>shift&255)*f)<<shift;
  return c;
};
export const ivory=0xfff6d3,sun=0xffbd52,sea=0x48eadc,moon=0xaafff8,
  deep=0x1c2448,sable=0x442443,rust=0xb75540,red=0xff6260;

// Triangles are kept in rule coordinates until upload. A batch is a rigid
// part, not an individual plank, petal or stone. Vertex colours include the
// penumbra and edge lighting, letting the fine ink lines survive low quality.
export class Paper{
  pos:number[]=[];
  ink:number[]=[];
  ids:number[]=[];
  kind=0;
  dot([x,y,z]:V,c:number){
    this.pos.push(x,y,-z);
    this.ink.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,this.kind);
    return this.pos.length/3-1;
  }
  tri(a:V,b:V,c:V,tone:number,edge=tone){
    this.ids.push(this.dot(a,tone),this.dot(b,edge),this.dot(c,edge));
  }
  quad(a:V,b:V,c:V,d:V,tone:number,edge=tone){
    const n=this.dot(a,tone);
    this.dot(b,tone);this.dot(c,edge);this.dot(d,edge);
    this.ids.push(n,n+1,n+2,n,n+2,n+3);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,top=c){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,s=z-d/2,n=z+d/2;
    this.quad([l,b,s],[r,b,s],[r,t,s],[l,t,s],mix(c,deep,.46),c);
    this.quad([l,b,n],[r,b,n],[r,t,n],[l,t,n],mix(c,deep,.52),c);
    this.quad([l,b,n],[l,b,s],[l,t,s],[l,t,n],mix(c,deep,.28),top);
    this.quad([r,b,n],[r,b,s],[r,t,s],[r,t,n],mix(c,deep,.52),mix(c,deep,.12));
    this.quad([l,t,n],[r,t,n],[r,t,s],[l,t,s],top,mix(top,ivory,.09));
  }
  turn(x:number,z:number,rings:[number,number,number][],sides=10,stretch=1,slope=0){
    const start=this.pos.length/3;
    let prev=start;
    for(const [y,r,c] of rings){
      const row=this.pos.length/3;
      for(let i=0;i<sides;i++){
        const a=tau*(i+.5)/sides;
        this.dot([x+Math.sin(a)*r+slope*(y-rings[0][0]),y,z+Math.cos(a)*r*stretch],mix(c,deep,.07+.07*Math.sin(a+.45)));
      }
      if(row!==start){
        for(let i=0;i<sides;i++){
          const a=prev+i,b=prev+(i+1)%sides;
          this.ids.push(a,b,b+sides,a,b+sides,a+sides);
        }
      }
      prev=row;
    }
  }
  gem(x:number,y:number,z:number,w:number,h:number,c:number,tip=ivory,sides=6,stretch=1){
    this.turn(x,z,[[y-h,0,mix(c,deep,.5)],[y,w,c],[y+h,0,tip]],sides,stretch);
  }
  ring(x:number,y:number,z:number,r:number,w:number,c:number,edge=c,n=40){
    this.turn(x,z,[[y,r,c],[y,r-w,edge]],n);
  }
  build(label:string,mat:ShaderMaterial){
    const m=new Mesh(label,mat.getScene());
    m.isPickable=false;m.material=mat;
    m.setVerticesData('position',this.pos,false,3);m.setVerticesData('color',this.ink,false,4);
    m.setIndices(this.ids);return m;
  }
}

export function enamel(stage:Stage,boards=false){
  const mat=new ShaderMaterial('借影 · 金漆与倒影',stage.scene,{
    vertexSource:`precision highp float;
    attribute vec3 position;
    attribute vec4 color;
    uniform mat4 world,viewProjection;
    uniform float t;
    varying vec4 ink;
    varying vec3 p;
    void main(){
      p=(world*vec4(position,1.)).xyz;
      ink=color;
      if(color.a>1.5&&color.a<2.5){
        p.x+=.27*sin(t*.6+p.z);
        p.y+=.58*sin(t*1.1+p.x+p.z);
        ink.rgb+=.24*sin(t*2.+p.x);
      }
      gl_Position=viewProjection*vec4(p,1.);
    }`,
    fragmentSource:`precision highp float;
    varying vec4 ink;
    varying vec3 p;
    uniform vec3 mist,eye;
    uniform float t;
    void main(){
      vec3 c=ink.rgb;
      float d=length(eye-p);
      float alpha=1.;
      if(ink.a>.5&&ink.a<1.5){
        vec2 q=p.xz;
        float a=sin(q.y*2.8+sin(q.x*1.3+t)+t*.82)+.49*sin(q.y*7.-t*1.6+.85*cos(q.x*1.9+t*.2));
        float v=.5+.5*cos(q.x*.8-q.y*.43+t*.32);
        c=mix(c*.61,c*1.09,v*.45+.39+.15*a);
        c=mix(c,mist,.22*smoothstep(.23,1.1,a));
        c+=vec3(.47,.43,.32)*smoothstep(1.29,1.48,a)*v;
        c*=.73+.27*smoothstep(6.,9.,abs(q.x));
      }else if(ink.a>2.5&&ink.a<3.5){
        c=mix(c,vec3(1.),.86*pow(.5+.5*sin(5.*p.y+8.*t+p.x*4.),8.));
      }else if(ink.a>6.5){
        float wave=.5+.5*cos(1.24*p.z+t*2.6);
        c=mix(c,vec3(1.,.98,.81),wave*wave*.84);
      }else if(ink.a>4.5){
        float grain=sin(p.z*37.+sin(p.x*2.9)+.7*cos(p.z*11.7-p.x));
        float edge=abs(abs(p.x)-3.91);
        float shine=1.-smoothstep(2.86,3.4,edge);
        c*=1.+.044*grain+.04*sin(p.z*17.3+p.x*.45);
        c+=vec3(.06,.071,.075)*shine;
        float vine=abs(edge-2.75+.12*sin(p.z*2.4));
        c+=vec3(.21,.16,.05)*(1.-smoothstep(.01,.035,vine))*(1.-smoothstep(14.,22.,d));
        alpha=ink.a>5.5?.68:.88;
      }else if(ink.a>3.5){
        c+=.12*sin(4.2*t+2.*p.x+2.*p.z);
      }
      float fog=smoothstep(14.,66.,d);
      gl_FragColor=vec4(mix(c,mist,fog*.96),alpha);
    }`
  },{attributes:['position','color'],uniforms:['world','viewProjection','mist','eye','t'],needAlphaBlending:boards});
  if(boards)mat.forceDepthWrite=true;
  mat.setColor3('mist',Color3.FromHexString(stage.theme.mist));
  mat.backFaceCulling=false;return mat;
}
