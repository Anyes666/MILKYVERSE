import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {Stage} from '../base.ts';
import {sunAhead,sunBehind,sunStroke,sunWidth,type Ferry} from './rules.ts';
import {bank as limitX,center,maxStep} from './course.ts';
import {fadeToValley} from './ink.ts';

// Reflections are analytic, including the six-metre cadence of quay lights.
// No secondary camera or screen texture. All positions use rule-space X/Z.
const fragmentSource=`precision highp float;
varying vec2 p;
varying float depth;
#ifdef SKY_RIVER
varying float shore;
#endif
uniform vec3 water,horizon,mist,sky,ink,foliage;
uniform vec3 leftBlade,rightBlade;
uniform vec4 eye;
uniform vec4 boat,helm,beacons,shoal,reach,swirl;
uniform float t,phase;
float mid(float z){return 3.2*sin(.025*z+phase)+1.5*sin(.046*z-phase);}
float line(float x,float w){return 1.-smoothstep(.0,w,abs(x));}
float stroke(float x,float w){return 1.-smoothstep(.0,w,abs(fract(x)-.5));}
// Intersect a water ray with the mirrored embankment. A second, more
// distant plane holds the windows, shaded by the orchard and cliff blocks.
vec3 quay(vec3 col,float x,float bank,float ripple,float b){
  vec2 ray=p-eye.xy;
  float inv=1./max(2.,abs(ray.x));
  float amt=max(0.,bank+.48*ripple)*inv;
  float y=amt*eye.z;
  if(y>10.)return col;
  float z=p.y+ray.y*amt+ripple*.68;
  float side=step(0.,x);
  float lamp=line(mod(z+3.,6.)-3.,.87+.4*amt)*line(y-1.77,1.58);
  float h=y+4.*eye.z*inv;
  float v=z+ray.y*inv*4.+b*.21;
  float lot=floor(v/12.);
  float block=mod(floor(lot/3.)+9.+side+eye.w,5.);
  float town=step(.5,abs(block-1.))*step(.5,abs(block-3.))*step(.5,mod(lot+sign(x)+eye.w,4.));
  float pane=fract(v/12.);
  town*=1.-smoothstep(.32,.5,abs(pane-.5));
  float trim=line(pane-.5,.39)*mix(stroke(pane*8.,.48),.46,smoothstep(13.,34.,depth));
  float lit=stroke((h-1.46)/3.11,.34)*smoothstep(1.,2.,h)*(1.-smoothstep(6.,10.,h));
  float shade=1.-smoothstep(2.7,8.8,y+1.1*ripple);
  vec3 base=mix(foliage,sky,.43)*(.58+.11*b+.16*ripple);
  vec3 shadow=mix(base,mix(ink,sky,.33),town);
  shadow=mix(ink*.87,shadow,smoothstep(.3,1.8,y));
  col=mix(col,shadow,.75*shade);
  col+=vec3(1.,.58,.29)*(.08+trim*lit*.79)*town*shade*(.72+.31*b);
  col+=vec3(1.,.71,.31)*lamp*(.75+.35*b)*(1.-.86*smoothstep(17.,51.,depth));
  return col;
}
float paddle(vec3 blade,float rattle){
  vec2 v=p-blade.xy;
  float r=length(v)+.044*rattle;
  float hit=1.-smoothstep(-.13,.19,blade.z);
  float age=fract(t*1.114085-.22);
  float splash=line(r-.22,.14)+.68*line(r,.31);
  float waves=line(r-.28-1.08*age,.081)*(1.-age);
  return hit*splash+waves*boat.w;
}
vec3 beacon(vec3 col,float x,vec2 jitter){
  vec2 q=p-vec2(x,beacons.z);
  float d=length(q);
  float m=1.-smoothstep(0.,3.5,d);
  float stripe=line(q.x+jitter.x*.36,.83)*line(q.y+1.6,2.6);
  float circle=line(d-beacons.w,.105+min(.18,.004*depth));
  float bright=line(d-beacons.w-.23,.052)*smoothstep(.33,.55,sin(atan(q.y,q.x)*8.+t*1.7));
  col=mix(col,vec3(1.,.65,.13),m*.79+stripe*.19);
  col+=vec3(1.,.66,.21)*stripe*(.6+jitter.y*.54);
  return mix(col,vec3(1.,.964,.62),clamp(circle*1.77+bright*1.34,0.,1.));
}
void main(){
  vec2 q=p-boat.xy;
  float x=p.x-mid(p.y);
#ifdef SKY_RIVER
  float bank=shore;
  ${fadeToValley}
#else
  float bank=11.65-abs(x);
#endif
  float a=sin(p.y*4.3+t*2.6+sin(p.x*1.68+t*.4)*.84);
  float b=cos(p.y*8.1+p.x*.74+t*2.88+a*1.38);
  float c=cos(p.y*15.74-p.x*1.96+t*4.66+sin(.64*p.x+p.y*2.89+t)*1.42);
  float h=.49*a+.29*b+.22*c;
  float fresnel=smoothstep(8.,66.,depth+4.*h);
  vec3 col=mix(mix(water*.79,sky,.11),horizon,fresnel*.59);
#ifdef SKY_RIVER
  // Light through the rolled lip, a cool, deeper centre and broken veins
  // of sun on the two banks. Leave the warm range to the pickup circles.
  float u=p.y*.39-t*1.3+sin(x*1.11+p.y*.22);
  float facet=sin(1.9*x+.88*sin(u))+sin(.76*x-u*.61)+.62*cos(3.1*x+u);
  vec3 core=mix(water,vec3(.018,.22,.48),.69);
  vec3 shallow=mix(water,vec3(.025,.81,.76),.82);
  float rim=1.-smoothstep(-.3,6.8,bank+.33*facet);
  col=mix(core,shallow,.17+.68*rim+.07*facet);
  col=mix(col,mix(horizon,vec3(.51,.91,1.),.5),.35*fresnel);
  col+=vec3(.063,.17,.19)*smoothstep(1.5,2.15,facet+h);
  col+=vec3(.35,.57,.51)*line(bank-1.4+.22*facet,.075)*smoothstep(.03,.62,cos(u));
  col+=vec3(.47,.74,.69)*line(bank,.34);
  if(bank<0.){
    float vein=sin(3.6*p.y+bank*.86+t*2.)+.42*cos(7.8*p.y+bank*2.);
    col=mix(col,vec3(.054,.24,.56),.78*smoothstep(0.,1.4,-bank));
    col+=vec3(.34,.8,.77)*smoothstep(.84,1.36,vein);
  }
#else
  col=quay(col,x,bank,h,b);
#endif
  col+=vec3(.16,.24,.26)*(h+.1)*.37;
  col+=vec3(.33,.57,.57)*smoothstep(.83,.983,h);
  col+=vec3(.24,.56,.53)*line(bank-.53+.17*h,.31);
  col+=vec3(.13,.27,.24)*line(bank-.96+.12*b,.085)*smoothstep(-.3,.5,a);
  vec2 ij=p-shoal.xy;
  float coast=length(ij*vec2(1.,.43));
  col+=vec3(.41,.74,.66)*line(coast-2.61-.12*b,.19);
  col*=1.-.31*line(coast,4.);
  // The same reverse-current half and z interval as the simulation.
  float flow=clamp(min(p.y-reach.x,reach.y-p.y)/6.,0.,1.);
  float rev=flow*clamp((x*reach.z+1.)*.45,0.,1.)*abs(reach.z);
  vec2 v=p-swirl.xy;
  float road=swirl.z*step(abs(v.x),${sunWidth.toFixed(2)})*step(-${sunAhead.toFixed(2)},v.y)*step(v.y,${sunBehind.toFixed(2)});
  float chevron=abs(mod(x+1.6,3.2)-1.6);
  float arrow=stroke((p.y-.64*chevron+t*3.6)/3.25,.073)*line(chevron,1.45);
  col=mix(col,vec3(.19,.82,.89),rev*(.22+.66*arrow)*(1.-road));
  float r=length(v);
  if(swirl.z>.5&&road>.5){
    float border=line(abs(v.x)-${(sunWidth-.075).toFixed(3)},.085);
    float dust=stroke((v.y-t*2.+h*.3)*.31,.08)*line(abs(v.x)-1.98,.19);
    float ray=step(.31,cos(12.*atan(v.y,v.x)+t))*line(r-1.62,.52);
    float disk=line(r-1.04,.1)+.8*line(r,1.15);
    col=mix(col,vec3(1.,.65,.12),.38+.18*h);
    col+=vec3(1.,.87,.45)*(border+dust+disk+ray+.13*(1.+b));
  }else if(r<3.22&&swirl.z<.5){
    float k=atan(v.y,v.x);
    float spiral=sin(k*3.-5.5*t+r*6.+sin(k*3.)*.25);
    float edge=line(r-1.98,.145)+.61*line(r-2.29,.1)*step(.33,sin(8.*k+t));
    col=mix(col,mix(vec3(.14,.035,.19),vec3(.94,.12,.26),clamp(r*.31+spiral*.41,0.,1.)),1.-smoothstep(1.91,2.83,r));
    col+=vec3(1.,.59,.31)*edge;
    if(swirl.w>0.)col+=vec3(1.,.93,.44)*line(r-2.61,.13)*step(fract(k/6.283185+.25),swirl.w);
  }
  if(depth<24.){
    float cs=cos(boat.z),sn=sin(boat.z);
    vec2 local=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y);
    float aft=-local.y;
    float body=length(local*vec2(.89,.46));
    // The red, brass and painted strakes continue below the waterline.
    vec2 under=local+vec2(-sn,cs)*(.64+.25*b)+vec2(.086*c,0.);
    float hull=length(under*vec2(.89,.43))+.077*h;
    vec3 lacquer=mix(vec3(.03,.21,.25),vec3(.64,.27,.18),smoothstep(.72,.94,hull));
    lacquer=mix(lacquer,vec3(.96,.61,.23),.78*line(hull-.87,.079));
    col=mix(col,lacquer,(.54+.24*c-.17*boat.w)*(1.-smoothstep(.94,1.16,hull))*smoothstep(2.,3.21,r));
    col*=1.-.57*(1.-smoothstep(.61,1.27,body));
    float bow=line(body-1.025+.042*b,.128);
    float d=abs(local.x)-1.01-.39*aft+.12*b;
    float trail=line(d,.174+.041*max(0.,aft))+.54*line(d-.48-.097*aft+.08*c,.106);
    float wake=trail*smoothstep(-.56,.76,aft)*(1.-smoothstep(1.,7.,aft));
    float wisp=line(local.x+.15*a,1.8)*smoothstep(1.86,2.55,aft)*(1.-smoothstep(2.,7.,aft));
    float foam=(.19+boat.w*.74)*bow+wake*boat.w*(.68+.33*b+.26*c);
    foam+=wisp*boat.w*(.24+.19*b+.17*c)+.83*(paddle(leftBlade,b)+paddle(rightBlade,c));
    col=mix(col,vec3(.82,1.,.98),clamp(foam,0.,1.)*smoothstep(2.,3.21,r));
  }
  if(abs(p.y-beacons.z)<max(4.2,beacons.w+.52)){
    col=beacon(col,beacons.x,vec2(h,b));
    if(beacons.y> -100.)col=beacon(col,beacons.y,vec2(h,b));
  }
  col+=helm.x*vec3(.4,1.,1.)*(.21+line(length(q)-4.1,.12))*line(length(q),5.65);
  col+=helm.y*vec3(.51,.67,.24)*line(length(q)-2.67,.47);
  gl_FragColor=vec4(mix(col,mist,smoothstep(41.,111.,depth)),1.);
}`;

// The ferry can turn anywhere up to the simulation's ±10 m. Only the
// extra margin outside its hull curls down, with a different profile on
// each bank. The last few metres close behind the dock.
function channel(mesh:Mesh,a:Ferry){
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[];
  const {finish,phase}=a.chart;
  const row=7;
  for(let z=-18;z<finish+18;z++){
    const cx=center(z,phase),end=Math.max(0,z-finish-8)/10;
    const point=(x:number,y:number,shore:number)=>{
      const i=xyz.length/3;
      xyz.push(cx+x*(1-end*end),y-end*end*3.4,-z);
      uv.push(shore,0);
      if(i>=row&&i%row)indices.push(i-row-1,i-row,i,i-row-1,i,i-1);
    };
    for(const s of [-1,1]){
      const wave=Math.sin(.19*z+s+phase)+.44*Math.sin(.54*z-s)+.29*Math.cos(.83*z+s);
      const edge=limitX+1.94+.29*wave;
      const drop=.96+.31*wave+.28*Math.sin(z*1.37+s);
      const lip=()=>point(s*edge,0,0);
      const roll=()=>point(s*(edge+.43),-.24,-.55);
      const tip=()=>point(s*(edge+.63),-drop,-1.55);
      if(s<0){tip();roll();lip();point(0,0,limitX+1.94);}
      else{lip();roll();tip();}
    }
  }
  mesh.setVerticesData('position',xyz,false,3);
  mesh.setVerticesData('uv',uv,false,2);
  mesh.setIndices(indices);
}

export function water(a:Ferry,{scene,theme,camera,field}:Stage){
  const m=new ShaderMaterial('夜潮 · 灯影',scene,{
    vertexSource:`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;
      varying vec2 p;varying float depth;
      #ifdef SKY_RIVER
      attribute vec2 uv;
      varying float shore;
      #endif
      void main(){
        #ifdef SKY_RIVER
        shore=uv.x;
        #endif
        gl_Position=worldViewProjection*vec4(position,1.);
        p=position.xz*vec2(1.,-1.);depth=gl_Position.w;
      }`,fragmentSource
  },{defines:field?['#define SKY_RIVER']:[],attributes:field?['position','uv']:['position'],uniforms:['worldViewProjection','t','phase','boat','helm','beacons','shoal','reach','swirl','water','mist','sky','ink','horizon','eye','foliage','leftBlade','rightBlade']});
  m.backFaceCulling=false;
  for(const key of ['water','mist','ink','horizon'] as const)m.setColor3(key,Color3.FromHexString(theme[key]));
  m.setColor3('sky',Color3.FromHexString(theme.top));m.setFloat('phase',a.chart.phase);
  m.setColor3('foliage',Color3.FromHexString(theme.grass));
  const mesh=new Mesh('长河',scene),end=-a.chart.finish-90;
  if(field)channel(mesh,a);
  else{
    mesh.setVerticesData('position',[-65,0,36,65,0,36,65,0,end,-65,0,end],false,3);
    mesh.setIndices([0,1,2,0,2,3]);
  }
  mesh.material=m;mesh.isPickable=false;
  const tip=new Vector3(1.71,-.8,0),projected=new Vector3(),eye=new Vector4();
  const contact=[new Vector3(),new Vector3()];
  function update(blades:Mesh[]){
    m.setVector4('eye',eye.set(camera.position.x,-camera.position.z,camera.position.y,a.leg.station));
    for(let i=0;i<2;i++){
      Vector3.TransformCoordinatesToRef(tip,blades[i].computeWorldMatrix(true),projected);
      m.setVector3(i?'rightBlade':'leftBlade',contact[i].set(projected.x,-projected.z,projected.y));
    }
    const r=a.reach,targets=a.targets;
    const island=r.shoal??a.chart.reaches[a.index-1]?.shoal;
    m.setFloat('t',a.ticks/60);
    m.setVector4('boat',new Vector4(a.x,a.z,a.heading,a.vz/maxStep));
    m.setVector4('helm',new Vector4(Number(!!a.shield),a.dash/50,0,0));
    m.setVector4('beacons',new Vector4(targets[0],targets[1]??-150,r.z,a.range));
    m.setVector4('shoal',new Vector4(island?.x??-150,island?.z??0,0,0));
    m.setVector4('swirl',new Vector4(r.eddy?.x??-150,r.eddy?.z??0,Number(a.sunrise!==undefined),a.warming/sunStroke));
    m.setVector4('reach',new Vector4(r.start,r.z,r.backwash,r.wind));
  }
  return {update,dispose(){mesh.dispose();m.dispose();}};
}

