import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {atmosphere} from './light.ts';
import {petalRain} from './petalRain.ts';
import {driftLights} from './driftLights.ts';
import {characters,lanternOrder} from './characters.ts';
import type {AlbumPhoto} from './albumStore.ts';
import type {Prop} from './world.ts';

const vertexSource=`
precision highp float;
attribute vec3 position,color;
attribute vec4 card;
uniform mat4 world,worldViewProjection;
uniform float time;
varying vec3 pigment,point;
varying vec2 page;
void main(){
  vec3 p=position;
  if(card.w>0.){
    float a=.07*sin(card.w*2.7+time*2.14)+.05*cos(p.x*.14+time*1.35);
    vec2 d=p.yz-vec2(card.z,1.42);
    p.yz=vec2(card.z,1.42)+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  }
  pigment=color;page=card.xy;
  point=(world*vec4(p,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec3 pigment,point;
varying vec2 page;
uniform vec3 eye;
uniform sampler2D prints;
${atmosphere}
void main(){
  vec3 ink=twilight(pigment,.82);
  if(page.x>=0.)ink=texture2D(prints,page).rgb*mix(vec3(1.),vec3(.987,.85,.76),dusk);
  vec3 d=point-eye;
  if(dot(d,d)<.31)discard;
  gl_FragColor=vec4(air(ink,d),1.);
}`;

// The cord and all eight bevelled wood frames share a single draw call.
// Align the two end knots with the large brass bells in MilkTree.blend.
export function photoString(){
  const vertices:number[]=[],colors:number[]=[],cards:number[]=[],indices:number[]=[];
  let pin=0,root=0;
  const v=(x:number,y:number,z:number,hex:number,u=-1,t=-1)=>{
    colors.push((hex>>16)/255,(hex>>8&255)/255,(hex&255)/255);cards.push(u,t,root,pin);
    return vertices.push(x,y,z)/3-1;
  };
  const quad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d);
  const thread=(a:number,b:number,c:number,d:number,z:number,w:number,ink:number)=>{
    const r=w/Math.hypot(c-a,d-b),x=(d-b)*r,y=(a-c)*r;
    quad(v(a-x,b-y,z,ink),v(c-x,d-y,z,ink),v(c+x,d+y,z,ink),v(a+x,b+y,z,ink));
  };
  const height=(x:number)=>3.375+.0227*x*x+.002*x;
  for(let i=0;i<69;i++){
    const a=-4.35+i*8.88/69,b=a+8.88/69;
    thread(a,height(a),b,height(b),1.42,.028,0x693522);
    thread(a,height(a)+.006,b,height(b)+.006,1.428,.013,i%2?0xd4924b:0xffca73);
  }
  for(const x of [-4.35,4.53]){
    const y=height(x);
    quad(v(x-.024,y,1.41,0xf1a850),v(x+.024,y,1.41,0xf1a850),v(x+.034,y,1.1,0xf1a850),v(x-.034,y,1.1,0xf1a850));
  }
  for(let i=0;i<8;i++){
    const x=(i-3.5)*1.036,y=height(x)-.837-.081*Math.sin(i*1.36),z=1.42;
    pin=i+1;root=height(x);
    const tier=(half:number,h:number,d:number,ink:number)=>[
      v(x-half,y-h,z+d,ink),v(x+half,y-h,z+d,ink),v(x+half,y+h,z+d,ink),v(x-half,y+h,z+d,ink)
    ] as const;
    const stitch=(a:readonly number[],b:readonly number[])=>{
      for(let k=0;k<4;k++){const n=(k+1)%4;quad(a[k],a[n],b[n],b[k]);}
    };
    for(const side of [-1,1]){
      thread(x,root,x+side*.32,y+.28,z,.012,0x783922);
      thread(x,root,x+side*.32,y+.28,z+.008,.006,0xffce76);
    }
    const back=tier(.431,.272,-.041,0x693328),wood=tier(.46,.302,-.018,0x823925);
    const rim=tier(.46,.302,.029,0xac6336),edge=tier(.441,.283,.053,0xffcc7a),sheet=tier(.422,.264,.047,0xe5994b);
    quad(...back);stitch(back,wood);stitch(wood,rim);stitch(rim,edge);stitch(edge,sheet);
    quad(...tier(.432,.274,.041,0xffe0a1));
    const u=(i%4)*.25,t=Math.floor(i/4)*.5;
    quad(v(x-.418,y+.26,z+.049,0xffffff,u+.004,t+.009),v(x+.418,y+.26,z+.049,0xffffff,u+.246,t+.009),
         v(x+.418,y-.26,z+.049,0xffffff,u+.246,t+.309),v(x-.418,y-.26,z+.049,0xffffff,u+.004,t+.309));
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,b=(k+1)*Math.PI/4;
      indices.push(v(x,root,z+.087,0xffecaf),v(x+.05*Math.cos(a),root+.06*Math.sin(a),z+.013,0x903e1d),
        v(x+.05*Math.cos(b),root+.06*Math.sin(b),z+.013,0xffcb5f));
    }
  }
  return {vertices,colors,indices,cards};
}

// Each slot keeps the camera's original photograph in IndexedDB. The branch
// needs only one 1024 × 512 texture, never eight full-resolution textures.
export class PhotoLine {
  readonly mesh:Mesh;
  readonly paint:ShaderMaterial;
  private glow:ShaderMaterial;
  private rain:ShaderMaterial;
  private atlas:DynamicTexture;
  private current:(AlbumPhoto|undefined)[]=[];
  private dirty=false;
  private ready=0;
  private queue=Promise.resolve();
  private count=0;
  get full(){return this.count===8;}
  wear=true;
  get blossom(){return this.full&&this.wear;}
  get status(){return {hung:this.count,printed:this.ready,visible:this.mesh.isEnabled(),blossom:this.blossom};}
  constructor(scene:Scene,tree:Prop){
    const b=photoString(),m=this.mesh=new Mesh('八张家愿 · 花下回信',scene);
    m.position.set(tree.x,tree.y,-tree.z);
    m.setVerticesData('position',new Float32Array(b.vertices));
    m.setVerticesData('color',new Float32Array(b.colors),false,3);
    m.setVerticesData('card',new Float32Array(b.cards),false,4);
    m.setIndices(new Uint16Array(b.indices));m.isPickable=false;m.freezeWorldMatrix();
    this.rain=petalRain(m);
    this.glow=driftLights(m,[[-4.35,3.83,1.15,1.32],[-3.69,4.65,3.81,1.1],[2.93,3.62,.68,1.22],
      [4.53,3.89,1.18,1.08],[-.48,3.69,-4.17,1.21]]);
    const atlas=this.atlas=new DynamicTexture('树下的相片页',{width:1024,height:512},scene,true,Texture.TRILINEAR_SAMPLINGMODE);
    atlas.wrapU=atlas.wrapV=Texture.CLAMP_ADDRESSMODE;
    this.paint=new ShaderMaterial(m.name,scene,{vertexSource,fragmentSource},{
      attributes:['position','color','card'],uniforms:['world','worldViewProjection','time','eye','dusk','starlit'],samplers:['prints']
    });
    m.material=this.paint;this.paint.backFaceCulling=false;
    this.paint.setTexture('prints',atlas);
    for(let i=0;i<8;i++)this.draw(i);
    atlas.update(false);
  }
  private draw(i:number,image?:CanvasImageSource,w=1,h=1){
    const ctx=this.atlas.getContext() as CanvasRenderingContext2D;
    const c=characters[lanternOrder[i]];
    ctx.save();ctx.translate((i%4)*256,Math.floor(i/4)*256);
    ctx.fillStyle='#ffebc2';ctx.fillRect(0,0,256,256);
    if(image){
      const k=Math.max(238/w,128/h),a=238/k,b=128/k;
      ctx.drawImage(image,(w-a)/2,(h-b)/2,a,b,9,9,238,128);
      ctx.fillStyle='#60342d';ctx.font='bold 17px serif';ctx.textAlign='center';ctx.fillText(c.name,128,154);
    }else{
      ctx.strokeStyle='#c48544';ctx.lineWidth=3;ctx.strokeRect(12,12,232,138);
      ctx.fillStyle=c.color;ctx.beginPath();ctx.moveTo(128,23);
      ctx.bezierCurveTo(119,45,98,53,100,70);ctx.bezierCurveTo(105,109,151,105,156,70);
      ctx.quadraticCurveTo(157,54,128,23);ctx.fill();
      ctx.fillStyle='#79472f';ctx.font='bold 30px serif';ctx.textAlign='center';ctx.fillText(c.name,128,135);
      ctx.fillStyle='#fffbdd';ctx.beginPath();ctx.arc(117,61,6,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  fill(items:(AlbumPhoto|undefined)[]){
    this.count=items.filter(Boolean).length;
    items.forEach((photo,i)=>{
      const old=this.current[i];
      if(old===photo)return;
      this.current[i]=photo;
      this.ready&=~(1<<i);
      if(!photo){this.draw(i);this.dirty=true;return;}
      // Decode one original at a time. Keep only the small atlas on the GPU.
      this.queue=this.queue.then(()=>this.print(photo,i));
    });
  }
  private async print(photo:AlbumPhoto,i:number){
    if(this.current[i]!==photo||this.mesh.isDisposed())return;
    let url='';
    try{
      url=URL.createObjectURL(photo.image);
      const image=new Image();image.src=url;await image.decode();
      if(this.current[i]!==photo||this.mesh.isDisposed())return;
      this.draw(i,image,image.naturalWidth,image.naturalHeight);
      this.dirty=true;this.ready|=1<<i;
    }catch{
      if(this.current[i]===photo&&!this.mesh.isDisposed()){this.draw(i);this.dirty=true;}
    }finally{if(url)URL.revokeObjectURL(url);}
  }
  update(eye:Vector3,t:number){
    const p=this.mesh.position,near=(eye.x-p.x)**2+(eye.z-p.z)**2+(eye.y-p.y)**2<91**2;
    if(near!==this.mesh.isEnabled())this.mesh.setEnabled(near);
    if(!near)return;
    if(this.dirty){this.atlas.update(false);this.dirty=false;}
    this.paint.setVector3('eye',eye).setFloat('time',t);
    this.glow.setFloat('time',t);
    this.rain.setVector3('eye',eye).setFloat('time',t).setFloat('returns',this.count);
  }
}

