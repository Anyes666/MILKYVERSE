import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Color3} from '@babylonjs/core/Maths/math.color';
import type {Dye} from './dyeHouse.ts';
import type {Prop} from './world.ts';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {ValleyView} from './render.ts';
import {preparePaintColors} from './scenery.ts';
import {localAsset} from './assets.ts';
import {airLens,gateSize,windSpan,type MailFlight} from './mailFlight.ts';
import {clamp} from './world.ts';

const percale=`
precision highp float;
uniform mat4 worldViewProjection;
uniform float clock,vx,vy,gust,dyed;
uniform vec3 warm,cool;
attribute vec3 position;
attribute vec4 color;
varying vec3 ink;
#ifndef TAIL
attribute vec3 normal;
#endif
void main(){
  vec3 p=position;
  // Preserve the warm gilding, painted pupils, outline and letter. Dye only
  // the vermilion and turquoise fabrics, retaining the baked shadow ramps.
  vec3 silk=color.rgb;
  float crimson=smoothstep(.21,.44,silk.r-silk.g)*(1.-smoothstep(.44,.63,silk.g))*smoothstep(.45,.57,silk.r);
  float cyan=smoothstep(.12,.22,min(silk.g,silk.b)-silk.r)*smoothstep(.27,.46,silk.g);
  silk=mix(silk,warm*(.07+.95*silk.r),dyed*crimson);
  silk=mix(silk,cool*(.16+1.15*silk.g),dyed*cyan);
#ifdef TAIL
  float side=sign(p.x),u=p.z,stem=.62*side;
  float x=p.x-stem;
  float phase=clock*9.47+side*1.1-9.8*u;
  float twist=.69*cos(phase*.78);
  float reach=3.12+.61*gust;
  float ripple=u*(.11+.085*u);
  p.x=stem+x*cos(twist)+side*u*.24+ripple*sin(phase*.84)-vx*u*u*.075;
  p.y=-.60-u*.69+.27*u*u+ripple*cos(phase)+x*sin(twist)-vy*u*u*.106;
  p.z=1.24+u*reach;
  ink=silk*(.91+.12*sin(phase+.37));
#else
  // The silk flexes slightly at its leading edges. Keep the two knots fixed.
  float tip=smoothstep(.86,1.85,abs(p.x));
  p.y+=tip*(.046*sin(6.14*clock+2.8*abs(p.x))+.018*cos(clock*12.1)+.03*gust);
  vec3 n=normalize(normal);
  float ao=.5+.5*dot(n,normalize(vec3(-.41,.83,.52)));
  float shade=.772+.22*smoothstep(.08,.65,ao)+.052*ao;
  ink=silk*shade;
  ink+=vec3(1.,.84,.52)*(.082+.074*gust)*pow(max(0.,dot(n,normalize(vec3(-.6,.51,.88)))),14.);
#endif
  gl_Position=worldViewProjection*vec4(p,1.);
}
`;
const silk=`
precision highp float;
varying vec3 ink;
uniform float night,dusk,gust;
void main(){
  vec3 shade=mix(vec3(1.),vec3(1.05,.92,.87),dusk);
  shade=mix(shade,vec3(.85,.89,.99),night);
  vec3 c=ink*shade+vec3(.034,.025,.041)*night;
  c+=vec3(1.,.73,.27)*gust*.128*ink;
  gl_FragColor=vec4(c,1.);
}
`;

// In-plane metric coordinates. The narrow gold line is the actual pass radius.
// A second mark shows exactly where a centre stamp will count.
const stroke=`
precision highp float;
uniform mat4 worldViewProjection;
attribute vec3 position;
varying vec2 page;
void main(){
  page=position.xy;
  gl_Position=worldViewProjection*vec4(position,1.);
}
`;
const mark=`
#ifdef DETAILED_INK
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
varying vec2 page;
uniform float clock,radius,opacity,flash,hot;
uniform vec3 tint;
float line(float d,float w,float aa){
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
void main(){
  vec2 q=page;float r=length(q);
#ifdef DETAILED_INK
  float aa=clamp(.56*fwidth(r),.003,.071);
#else
  float aa=.032;
#endif
  float a=atan(q.y,q.x+.000001);
  vec3 dark=vec3(.055,.22,.25),gold=vec3(1.,.784,.268),paper=vec3(1.,.998,.832);
  float d=r-radius;
  float border=line(d,.109,aa);
  float bead=smoothstep(.20,.55,cos(8.*a+clock*.85))*line(d-.136,.014,aa);
  float band=line(d,.083,aa);
  float core=line(d,.026,aa);
  float crest=line(d-.004,.045+.060*pow(abs(cos(a*2.)),22.),aa);
  float rays=pow(.5+.5*cos(a*24.-clock*1.2),20.);
  float ticks=line(d-.20,.044,aa)*rays;
  float sheen=pow(.5+.5*cos(3.*a-clock*2.3),9.);
  float shine=line(d,.29,aa)*(.20+.80*sheen);
  float haze=exp(-6.8*abs(d))*(.61+.29*hot);
  vec3 c=mix(tint,dark,border);
  c=mix(c,mix(gold,tint,hot*.92),band);
  c=mix(c,paper,max(core,crest*.57));
  c=mix(c,paper,max(max(ticks,bead),shine));
  float cover=max(max(max(border,haze),ticks),max(shine,bead));
  float disc=line(r,.42,aa);
  float seal=line(r-.81,.016,aa)*smoothstep(-.2,.42,cos(4.*a-.7*clock));
  float back=line(r,.461,aa);
  float letter=max(abs(q.x)-.28,abs(q.y)-.177);
  float env=1.-smoothstep(-aa,aa,letter);
  float flap=line(q.y-.72*abs(q.x)+.070,.023,aa)*env;
  c=mix(c,gold,max(back,seal));
  c=mix(c,vec3(.73,.22,.124),disc);
  c=mix(c,paper,env);
  c=mix(c,vec3(.71,.22,.10),flap);
  cover=max(cover,max(seal*.82,back));
  if(flash>0.){
    float gl=pow(.5+.5*cos(28.*a+clock*1.6),8.);
    float arc=line(d,.027+gl*.13,aa);
    cover=(.43*shine+arc+.15*haze)*(1.-flash);
    c=mix(tint,paper,.54+gl*.46);
  }
  if(cover<.006)discard;
  gl_FragColor=vec4(c,clamp(cover*opacity,0.,1.));
}`;

export type AirView={eye:Vector3;aim:Vector3;focus:Vector3;ground:Vector3;fov:number};
type Ring={mesh:Mesh;mat:ShaderMaterial};
type Point={x:number;y:number;z:number};
const set=(v:Vector3,p:Point)=>v.set(p.x,p.y,-p.z);

export class MailKite{
  private bird:Mesh;
  private paper:ShaderMaterial;
  private ribbons:ShaderMaterial;
  private rings:Ring[]=[];
  private lens:AirView={eye:Vector3.Zero(),aim:Vector3.Zero(),focus:Vector3.Zero(),ground:Vector3.Zero(),fov:1};
  private bank=0;
  private gust=0;
  private clock=0;
  static async load(view:ValleyView){
    const lib=await LoadAssetContainerAsync(localAsset('valley-kite.glb'),view.scene);
    const bird=lib.meshes.find(m=>m instanceof Mesh&&m.name==='MailKite') as Mesh|undefined;
    if(!bird){lib.dispose();throw new Error('纸鸢骨架缺失');}
    lib.addAllToScene();
    bird.parent=null;bird.rotationQuaternion=null;bird.setEnabled(false);
    preparePaintColors(bird);
    return new MailKite(view,bird);
  }
  private constructor(private view:ValleyView,bird:Mesh){
    const scene=view.scene;
    this.bird=bird;
    const paper=(tail:boolean)=>{
      const m=new ShaderMaterial(tail?'风信 · 绸带':'风信 · 彩纸',scene,
        {vertexSource:percale,fragmentSource:silk},{
          attributes:tail?['position','color']:['position','normal','color'],
          defines:tail?['#define TAIL']:[],
          uniforms:['worldViewProjection','clock','dusk','night','vx','vy','gust','warm','cool','dyed']});
      m.backFaceCulling=false;return m;
    };
    this.paper=bird.material=paper(false);this.ribbons=paper(true);
    this.dye();
    bird.isPickable=false;
    const tail=new Mesh('燕尾 · 双绶',scene);
    const positions:number[]=[],colors:number[]=[],indices:number[]=[];
    const rows=34,split=[-1,-.9,-.61,-.56,.56,.61,.9,1];
    for(const side of [-1,1]){
      for(let j=0;j<=rows;j++){
        const u=j/rows;
        for(let i=0;i<split.length;i++){
          const index=positions.length/3;
          const x=split[i],w=.053*(1-.18*u);
          const tip=j===rows?.033*(1-Math.abs(x)):0;
          positions.push(side*.62+x*w,0,u-tip);
          const paint=j===rows-3||j===rows-6||Math.abs(x)>.8?[1,.804,.306]:
             j===rows-2||Math.abs(x)>.6?[1,.94,.71]:[.97,.195,.104];
          colors.push(...paint,1);
          if(i&&j)indices.push(index-1,index-split.length-1,index,index,index-split.length-1,index-split.length);
        }
      }
    }
    tail.setVerticesData('position',positions);tail.setVerticesData('color',colors);tail.setIndices(indices);
    tail.material=this.ribbons;tail.isPickable=false;tail.parent=bird;tail.alwaysSelectAsActiveMesh=true;
    for(let i=0;i<4;i++){
      const mesh=new Mesh('邮环 '+i,scene),s=4.94;
      mesh.setVerticesData('position',[-s,-s,0,s,-s,0,s,s,0,-s,s,0]);
      mesh.setIndices([0,1,2,0,2,3]);
      const mat=new ShaderMaterial('洒金信纸 '+i,scene,{vertexSource:stroke,fragmentSource:mark},{
        attributes:['position'],uniforms:['worldViewProjection','clock','radius','opacity','flash','hot','tint'],
        defines:scene.getEngine().getCaps().standardDerivatives?['#define DETAILED_INK']:[],needAlphaBlending:true});
      mat.backFaceCulling=false;mesh.material=mat;mesh.isPickable=false;
      mesh.setEnabled(false);this.rings.push({mesh,mat});
    }
  }
  dye(colour?:Dye){
    for(const m of [this.paper,this.ribbons]){
      m.setFloat('dyed',colour?1:0);m.setColor3('warm',Color3.FromHexString(colour?.warm??'#ff3a28'));
      m.setColor3('cool',Color3.FromHexString(colour?.cool??'#16acac'));
    }
  }
  atDoor(site:Prop,shift:number){
    const b=this.bird,l=this.lens;
    const dx=Math.sin(site.a),dz=Math.cos(site.a);
    const x=site.x-5.4*dx,y=site.y+2.29+.08*Math.sin(this.clock*2.5),z=site.z-5.4*dz;
    b.position.set(x,y,-z);l.focus.copyFrom(b.position);
    b.rotation.set(.08,-site.a+.21*Math.sin(this.clock),.042*Math.sin(this.clock*1.7));
    const d=6.5;
    l.eye.set(x-d*dx,y+1.15,-z+d*dz);
    l.aim.set(x-dz*shift*d,y+.70,-z-dx*shift*d);
    l.fov=.91;l.ground.set(site.x,site.y,-site.z);
  }
  hide(){
    this.bird.setEnabled(false);
    for(const r of this.rings)r.mesh.setEnabled(false);
    this.bank=this.gust=this.clock=0;
  }
  update(f:MailFlight,dt:number,showRings=true){
    this.clock+=dt;
    const {kite,heading,eye,aim}=airLens(f),lens=this.lens;
    const b=this.bird;
    if(!b.isEnabled())b.setEnabled(true);
    const bank=-.046*f.vx-.13*Math.sin(f.path.frame(f.station+9).heading-heading);
    this.bank+=(bank-this.bank)*(1-Math.exp(-dt*8.6));
    const wind=clamp(Math.min(windSpan-f.gust,f.gust)*5.2,0,1);
    this.gust+=(wind-this.gust)*(1-Math.exp(-dt*9.4));
    set(b.position,kite);set(lens.focus,kite);set(lens.eye,eye);set(lens.aim,aim);
    const floor=f.path.at(f.station+13);
    lens.ground.set(floor.x,this.view.world.ground(floor.x,floor.z),-floor.z);
    lens.fov=.98+this.gust*.092;
    b.rotation.set(kite.grade*.74+f.vy*.026+.016*Math.cos(this.clock*3.4),-heading-.018*f.vx,this.bank+.019*Math.sin(this.clock*3.04));
    for(const m of [this.paper,this.ribbons]){
      m.setFloat('clock',this.clock);m.setFloat('dusk',this.view.dusk);m.setFloat('night',this.view.skyClock.stars);
      m.setFloat('vx',f.vx);m.setFloat('vy',f.vy);m.setFloat('gust',this.gust);
    }
    const prev=f.events.at(-1);
    for(let j=0;j<this.rings.length;j++){
      const ring=this.rings[j],burst=j===3;
      const gate=f.path.gates[burst?(prev?.id??-1):f.events.length+j];
      const left=gate?.dist-f.station,flash=burst&&prev?(f.time-prev.time)/.32:0;
      const on=showRings&&!!gate&&(burst?prev?.kind!=='miss'&&flash<1:left<106);
      if(ring.mesh.isEnabled()!==on)ring.mesh.setEnabled(on);
      if(!on)continue;
      set(ring.mesh.position,gate);ring.mesh.rotation.y=-gate.heading;
      const m=ring.mat;
      m.setFloat('clock',this.clock);
      m.setFloat('flash',burst?Math.max(.001,flash):0);
      m.setFloat('hot',!j&&f.gust>0?1:0);
      m.setFloat('radius',burst?f.radius+1.5*flash:j?gateSize:f.radius);
      m.setFloat('opacity',burst?1:j?clamp((106-left)/48,0,.65):clamp(left*1.2+.30,0,1));
      m.setVector3('tint',tints[f.course]);
    }
    return lens;
  }
}
const tints=[new Vector3(.42,1,.89),new Vector3(1,.78,.37),new Vector3(.70,.76,1)];
