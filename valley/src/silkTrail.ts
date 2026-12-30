import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {nightOrder,type CharacterId,type StarId} from './characters.ts';
import {lensFloor} from './riverside.ts';
import type {Adventure} from './simulation.ts';
import {GroundStride} from './stride.ts';
import {PrintClock} from './trailPrints.ts';
import type {Valley} from './world.ts';

const slots=10, subdivisions=4, side=subdivisions+1, vertices=side*side;
const halfStance:Partial<Record<CharacterId,number>>={
  egg:.07,mouse:.17,aban:.27,eve:.078,verna:.225,sunny:.132,peach:.087,aster:.108,
  shiori:.077,mio:.122,milu:.077,serenna:.068
};
const motifById={sunny:0,eve:1,verna:2,peach:3,aster:4,shiori:5,mio:6,milu:7,serenna:8} satisfies Record<StarId,number>;
const modes={step:0,dash:1,land:2,air:3} as const;
type Mark=typeof modes[keyof typeof modes];

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 view,projection;
uniform float clock,shortLife;
varying vec2 mark;
varying float age,kind;

void main(){
  mark=color.xy;
  kind=color.w;
  float air=step(2.5,kind);
  float life=mix(1.14,.52,air)*shortLife;
  age=(clock-color.z)/life;
  if(color.z<0.||age<0.||age>=1.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec4 p=view*vec4(position,1.);
  if(air>.5){
    // Keep the jump ornament small and clear of the landing surface.
    p.xy+=mark*mix(.185,.237,age)+vec2(.036*age,.095*age);
  }
  gl_Position=projection*p;
}`;

const fragmentSource=`
precision highp float;
varying vec2 mark;
varying float age,kind;
uniform float motif,opacity;

vec2 turn(vec2 p,float a){
  float s=sin(a),c=cos(a);
  return vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
}
float fill(float d){return 1.-smoothstep(-.022,.02,d);}
float rim(float d,float w){return 1.-smoothstep(w*.5,w+.018,abs(d));}
float oval(vec2 p,vec2 axes){return (length(p/axes)-1.)*min(axes.x,axes.y);}
float thread(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
float drop(vec2 p){
  return length(vec2(p.x*(1.+2.25*max(0.,p.y)),(p.y-.065)*.7))-.205;
}
float star(vec2 p){
  // Fold the angle into the edge between a tip and the next indentation.
  float a=abs(mod(atan(p.x,p.y)+.628319,1.256637)-.628319);
  return length(p)*cos(a-1.105)-.134;
}
float heart(vec2 p){
  p.x=abs(p.x);
  return min(length(p-vec2(.071,.071))-.083,
    max(max(p.x-p.y-.136,p.x+p.y-.202)*.707,-p.y-.136));
}
float snowflake(vec2 p){
  // Fold into one of six branches and draw both forks of that branch.
  float a=mod(atan(p.y+.00001,p.x+.00001)+.523599,1.047198)-.523599;
  vec2 arm=length(p)*vec2(cos(a),abs(sin(a)));
  float spoke=thread(arm,vec2(0.),vec2(.235,0.));
  float fork=thread(arm,vec2(.118,0.),vec2(.188,.066));
  return min(spoke,fork)-.018;
}

void main(){
  if(age<0.||age>=1.)discard;
  bool air=kind>2.5;
  float flutter=sin(age*4.8);
  vec2 p=mark/(.81+.19*smoothstep(0.,.3,age));
  float body=0.,shine=0.,edge=0.;
  vec3 ink,light,deep;

  if(motif<.5){
    // A moving colour fringe on the outside of a clear little rain bead.
    vec2 q=p-vec2(0.,-.16+.09*flutter);
    float d=drop(q);
    float r=length((p-vec2(0.,-.20))*vec2(1.,1.15));
    float wave=r-mix(.33,.74,age);
    float band=rim(wave,.067)*(1.-smoothstep(.64,.99,age));
    float inner=rim(wave+.16,.022)*smoothstep(.14,.44,age);
    float stray=fill(drop(turn((p-vec2(.48,.31+.12*flutter))*2.3,.28))*.54);
    vec3 rainbow=.66+.31*cos(5.7*p.x+2.9*p.y+3.8*wave+vec3(0.,-2.094,2.094));
    ink=mix(vec3(.31,.82,.90),rainbow,band);light=vec3(.89,1.,.97);deep=vec3(.095,.31,.37);
    body=max(.79*fill(d),max(band*.91,max(stray*.8,inner*.62)));
    edge=max(rim(d-.018,.032),band*.65);
    shine=max(.72*rim(d+.025,.032)*smoothstep(-.09,.15,q.y-q.x),
      fill(oval(q-vec2(-.086,.086),vec2(.025,.072))));
  }else if(motif<1.5){
    // Two folds in the pale bell, a clapper and two petals that open away from it.
    vec2 q=turn(p-vec2(-.014,.045),.13*flutter);
    float skirt=-(q.y+.23)+.031*cos(18.*q.x);
    float flare=1.+.78*max(0.,-q.y);
    float d=max(oval(vec2(q.x/flare,q.y),vec2(.275,.36)),skirt);
    float stem=thread(q,vec2(0.,.30),vec2(.085,.55))-.024;
    float clapper=oval(q-vec2(.005,-.29),vec2(.064,.084));
    float a=oval(turn(q-vec2(-.43-.12*age,.24+.06*flutter),-.63-age),vec2(.081,.176));
    float b=oval(turn(q-vec2(.49+.085*age,.11+.14*flutter),.87+age),vec2(.073,.147));
    ink=vec3(1.,.77,.38);light=vec3(1.,.974,.79);deep=vec3(.43,.24,.13);
    body=max(fill(d),max(.83*fill(min(a,b)),max(fill(clapper),fill(stem))));
    edge=rim(min(d,min(a,b))-.021,.036);
    shine=max(rim(d+.027,.037)*smoothstep(-.26,.17,q.y-q.x),
      .66*fill(d)*rim(abs(q.x)-.07+.17*q.y,.018));
    shine=max(shine,.86*fill(min(a,b)+.042));
  }else if(motif<2.5){
    // Cut out the open side so the moon holds its silhouette on every bank.
    vec2 q=turn(p-vec2(.06,-.055),-.55+age*.57);
    float moon=max(length(q)-.55,.535-length(q-vec2(.268,.098)));
    vec2 h=turn(q-vec2(.02,-.012),.23);
    float sliver=rim(length(h)-(.65+age*.13),.023)*smoothstep(.09,.5,-h.x)*smoothstep(-.57,-.22,h.y);
    float tip=oval(turn(q-vec2(.33,.51+.07*flutter),.61),vec2(.045,.089));
    ink=vec3(.69,.49,1.);light=vec3(.98,.88,1.);deep=vec3(.29,.16,.51);
    body=max(fill(moon)*.9,max(sliver,fill(tip)*.81));
    edge=max(rim(moon-.024,.033),.47*sliver);
    shine=max(rim(length(q)-.524,.042)*fill(moon-.026),fill(tip+.026));
  }else if(motif<3.5){
    // Folded satin loops, a round knot, and two loose ends that curl as they fade.
    vec2 q=turn(p-vec2(0.,.092),.19*flutter);
    vec2 wing=vec2(abs(q.x),q.y);
    float loop=max(oval(turn(wing-vec2(.31,.105),.28),vec2(.32,.164)),.092-wing.x);
    float hole=oval(turn(wing-vec2(.321,.12),.28),vec2(.21,.073));
    float bow=max(loop,-hole);
    float knot=oval(turn(q,.28),vec2(.13,.11));
    float y=-q.y;
    float x=q.x<0.?-q.x:q.x*.79;
    float curl=.035+.54*y+.11*sin(7.7*y+age*4.)*y;
    float end=max(max(abs(x-curl)-(.041+.065*y),y-(q.x<0.?.55:.67)),.033-y);
    ink=vec3(1.,.57,.75);light=vec3(1.,.91,.92);deep=vec3(.53,.18,.36);
    body=max(fill(min(knot,bow)),fill(end)*.88);
    edge=max(rim(min(knot,bow)-.022,.032),rim(end-.017,.024));
    shine=max(.8*rim(loop+.034,.025)*smoothstep(-.08,.25,q.y+q.x*.3),
      .88*fill(oval(turn(q,.28)-vec2(-.019,.033),vec2(.083,.024))));
    shine=max(shine,.55*fill(end+.019)*smoothstep(.10,.34,y));
  }else if(motif<4.5){
    vec2 q=turn(p+vec2(.12,.102),-.17+.14*flutter);
    float pad=min(oval(q+vec2(0.,.12),vec2(.215,.163)),
      min(oval(turn(q-vec2(-.108,-.033),-.34),vec2(.114,.123)),
          oval(turn(q-vec2(.108,-.033),.34),vec2(.114,.123))));
    float toe=min(oval(turn(q-vec2(-.25,.17),-.56),vec2(.083,.112)),
      min(oval(q-vec2(-.076,.264),vec2(.084,.107)),
        min(oval(q-vec2(.108,.25),vec2(.084,.109)),oval(turn(q-vec2(.26,.146),.53),vec2(.081,.109)))));
    float spark=star(turn(p-vec2(.48,.423+.08*flutter),.28-age*.73));
    float speck=star(turn(p-vec2(.55,-.38-.08*age),-.24)*2.5)*.4;
    float d=air?min(star(turn(p,age*.8)*.63),speck):min(min(pad,toe),min(spark,speck));
    ink=vec3(.42,.74,1.);light=vec3(.89,.97,1.);deep=vec3(.129,.287,.53);
    body=.91*fill(d);
    edge=rim(d-.024,.034);
    shine=max(.86*fill(air?d+.065:spark+.05),.49*rim(d+.016,.027)*smoothstep(-.34,.38,q.y-q.x));
  }else if(motif<5.5){
    // Travelling stationery and a wax seal. The loose corner tips and lifts first.
    vec2 q=turn(p-vec2(-.105,-.088),-.42+.16*flutter);
    q.x+=.11*q.y;
    float letter=max(abs(q.x)-.395,abs(q.y)-.233);
    letter=max(letter,(abs(q.x)+abs(q.y)-.589)*.707);
    float crease=thread(vec2(abs(q.x),q.y),vec2(.015,-.059),vec2(.379,.2));
    float lower=thread(vec2(abs(q.x),q.y),vec2(.115,-.03),vec2(.367,-.207));
    vec2 paper=turn(p-vec2(.39+.08*age,.42+.12*flutter),.32+age*.66);
    float scrap=max(abs(paper.x+.32*paper.y)-.114,abs(paper.y)-.071);
    float seal=heart(turn(q-vec2(.004,-.071),.09)*1.45)*.69;
    float love=heart(turn(p-vec2(-.49-.09*age,.429+.089*flutter),-.24+age*.34));
    float d=min(min(letter,scrap),love);
    ink=mix(vec3(1.,.659,.393),vec3(.974,.375,.42),max(fill(seal),fill(love)));
    light=vec3(1.,.921,.74);deep=vec3(.416,.176,.103);
    body=.91*fill(d);
    edge=rim(d-.022,.034);
    shine=max(.73*fill(letter+.027)*rim(crease-.012,.027)*(1.-fill(seal-.016)),
      max(.32*fill(letter+.021)*rim(lower-.009,.022),.69*rim(scrap+.021,.027)));
    shine=max(shine,.58*rim(love+.022,.027)*smoothstep(-.49,.44,p.y-p.x));
  }else if(motif<6.5){
    // Two rails, lit sleepers, and a scalloped canopy with spreading rain.
    vec2 q=turn(p-vec2(-.25,.117),-.23+.085*flutter);
    float canopy=max(oval(q-vec2(0.,.018),vec2(.325,.296)),.019-q.y+.044*cos(q.x*25.));
    float handle=thread(q,vec2(0.,.017),vec2(0.,-.219))-.025;
    float hook=rim(length(q-vec2(.064,-.229))-.064,.027)*(1.-smoothstep(-.249,-.215,q.y));
    float water=rim(oval(q+vec2(0.,.264),vec2(.174+.24*age,.054+.059*age)),.021);
    water*=smoothstep(.12,.34,age)*(1.-smoothstep(.58,1.,age));
    vec2 t=turn(p-vec2(.33,-.08),-.19);
    t.x-=.25*t.y*t.y;
    float rail=max(abs(abs(t.x)-.084)-.031,abs(t.y)-.64);
    float tie=max(abs(t.x)-.131,abs(mod(t.y+.06,.224)-.112)-.024);
    tie=max(tie,abs(t.y+.036)-.571);
    float route=max(.85*fill(rail),.58*fill(tie));
    float lamp=fill(length(t-vec2(0.,mix(-.52,.50,age)))-.064);
    ink=mix(vec3(.215,.855,.69),vec3(.95,.748,.302),max(.91*route,lamp));
    light=mix(vec3(.754,1.,.896),vec3(1.,.939,.63),max(route,lamp));
    deep=vec3(.076,.291,.231);
    body=max(max(.73*fill(canopy),fill(handle)),max(.81*hook,max(.76*water,max(route,lamp))));
    edge=max(rim(canopy-.02,.033),.59*rim(rail-.019,.026));
    shine=max(max(.74*rim(canopy+.027,.037)*smoothstep(-.08,.29,q.y-q.x*.33),.59*water),lamp);
  }else if(motif<7.5){
    // A green acorn cap shelters a warm lantern. Firefly stars ride its wake.
    vec2 q=turn(p-vec2(-.117,-.057),.28+.12*flutter);
    float shell=max(oval(q+vec2(0.,.101),vec2(.264,.345)),q.y-.125);
    float cap=max(oval(q-vec2(.007,.159),vec2(.31,.185)),.073-q.y+.019*cos(q.x*41.));
    float stalk=min(thread(q,vec2(-.004,.316),vec2(.017,.414)),
      thread(q,vec2(.017,.414),vec2(.097,.464)))-.03;
    float glimmer=star(turn(p-vec2(.39+.102*age,.327+.078*flutter),age*.78)*1.28)*.78;
    float speck=star(turn(p-vec2(.49,-.36-.076*age),.16)*2.7)*.37;
    float candle=star(turn(q+vec2(0.,.137),.12)*1.65)*.61;
    float d=min(min(shell,cap),min(stalk,min(glimmer,speck)));
    float green=max(fill(cap),fill(stalk));
    ink=mix(vec3(.991,.747,.285),vec3(.609,.768,.471),green);
    light=mix(vec3(1.,.954,.665),vec3(.832,.939,.704),green);
    deep=vec3(.33,.263,.13);
    body=.89*fill(d);
    edge=rim(d-.025,.035);
    shine=max(.77*fill(candle)*fill(shell),.9*fill(glimmer+.043));
    shine=max(shine,.62*rim(shell+.031,.034)*smoothstep(-.34,.1,-q.x+q.y*.14));
    shine=max(shine,.48*fill(cap+.011)*rim(abs(q.x)-.066+.26*(q.y-.16),.018));
  }else{
    // A long white quill sheds a frost crystal and a little fork-tailed swallow.
    vec2 q=turn(p-vec2(-.179,-.101),.59+.19*flutter);
    q.x-=.31*q.y*q.y;
    float notches=max(q.x+.048,abs(q.y+.175+.62*q.x)-.017);
    notches=min(notches,max(.043-q.x,abs(q.y-.071-.97*q.x)-.014));
    float plume=max(oval(q-vec2(-.013,.025),vec2(.178,.484)),-notches);
    float quill=thread(q,vec2(.012,-.583),vec2(-.019,.388))-.021;
    vec2 flake=turn(p-vec2(.398+.082*age,.206+.143*flutter),.16+age*.76);
    float snow=snowflake(flake);
    vec2 s=turn(p-vec2(-.453-.065*age,.51+.054*flutter),.36+.22*age);
    float wing=thread(vec2(abs(s.x),s.y),vec2(0.,.014),vec2(.135,.078))-.025;
    float tail=thread(vec2(abs(s.x),s.y),vec2(0.,.024),vec2(.041,-.075))-.02;
    float d=min(min(plume,quill),min(snow,min(wing,tail)));
    ink=vec3(.75,.886,.982);light=vec3(.976,.993,1.);deep=vec3(.216,.383,.567);
    body=max(.88*fill(min(plume,quill)),max(.9*fill(snow),fill(min(wing,tail))*.7));
    edge=rim(d-.018,.03);
    shine=max(.79*rim(plume+.026,.038)*smoothstep(-.15,.14,-q.x+q.y*.33),fill(quill+.019)*.81);
    float barbs=rim(abs(mod(q.y+.56-abs(q.x)*.88,.134)-.067),.012);
    shine=max(shine,.44*barbs*fill(plume+.037));
    shine=max(shine,.59*fill(snow+.011));
  }

  float fade=smoothstep(-.052,.1,age)*(1.-smoothstep(.29,1.,age));
  float border=1.-smoothstep(.92,1.,max(abs(mark.x),abs(mark.y)));
  float strength=air?.66:(kind>.5&&kind<1.5?.82:1.);
  float alpha=max(max(body*.7,edge*.58),shine*.85)*fade*border*opacity*strength;
  if(alpha<.009)discard;
  gl_FragColor=vec4(mix(mix(deep,ink,body),light,shine),alpha);
}`;

type Sample=Pick<Adventure['hero'],'x'|'y'|'z'|'mode'>;

/** One transparent batch holds a few ground stamps and brief jump ornaments. */
export class SilkTrail {
  private scene:Scene;
  private world:Valley;
  private mesh?:Mesh;
  private material?:ShaderMaterial;
  private positions=new Float32Array(slots*vertices*3);
  private paint=new Float32Array(slots*vertices*4);
  private expiry=new Float64Array(slots);
  private surface=new Float64Array(vertices);
  private cursor=0;
  private dirty=false;
  private time=0;
  private lastStep=-Infinity;
  private lastAir=-Infinity;
  private lastDash=-Infinity;
  private equipped:StarId|null=null;
  private actor?:CharacterId;
  private bridge=false;
  private suspended=false;
  private previewing=false;
  private last:Sample={x:0,y:0,z:0,mode:'ground'};
  private stride=new GroundStride();
  private feet=new PrintClock();

  constructor(scene:Scene,world:Valley){
    this.scene=scene;
    this.world=world;
    this.clear();
  }

  private build(){
    const indices=new Uint16Array(slots*subdivisions*subdivisions*6);
    let index=0;
    for(let k=0;k<slots;k++)for(let row=0;row<subdivisions;row++)for(let col=0;col<subdivisions;col++){
      const a=k*vertices+row*side+col,b=a+side;
      indices.set([a,b,a+1,a+1,b,b+1],index);
      index+=6;
    }
    const mesh=this.mesh=new Mesh('晴丝步迹',this.scene);
    const material=this.material=new ShaderMaterial('晴丝 · 细纹',this.scene,{vertexSource,fragmentSource},{
      attributes:['position','color'],uniforms:['view','projection','clock','shortLife','motif','opacity'],
      needAlphaBlending:true
    });
    mesh.setVerticesData('position',this.positions,true,3);
    mesh.setVerticesData('color',this.paint,true,4);
    mesh.setIndices(indices);
    mesh.material=material;
    mesh.isPickable=false;
    mesh.alwaysSelectAsActiveMesh=true;
    mesh.alphaIndex=-10;
    mesh.freezeWorldMatrix();
    material.backFaceCulling=false;
    material.disableDepthWrite=true;
    material.zOffset=-1;
  }

  private clear(){
    for(let i=2;i<this.paint.length;i+=4)this.paint[i]=-1;
    this.expiry.fill(0);
    this.cursor=0;
    this.dirty=true;
    this.mesh?.setEnabled(false);
  }

  private saveSample(sim:Adventure){
    const {x,y,z,mode}=sim.hero;
    this.last.x=x;this.last.y=y;this.last.z=z;this.last.mode=mode;
    this.lastStep=sim.now;
  }

  private restart(sim:Adventure){
    const {x,y,z}=sim.hero;
    this.actor=sim.character;
    this.bridge=sim.save.groveBridge;
    this.stride.update(sim.character,x,z,false,0,y);
    this.feet.mark(sim.character,0,x,z,false);
    this.lastAir=this.lastDash=-Infinity;
    this.saveSample(sim);
  }

  private receiver(x:number,y:number,z:number){
    return lensFloor(this.world,x,z,this.world.floor(x,z,y,this.bridge));
  }

  private trialPreview(sim:Adventure):StarId|null{
    const rain=sim.rainStage;
    if(!rain.active||rain.id!==sim.character||!nightOrder.some(id=>id===rain.id)||rain.foes.length||rain.squall||rain.dawn)return null;
    const mirror=rain.mirror;
    // Keep the approach marker and all combat tells clear of the preview.
    return mirror&&Math.hypot(sim.hero.x-mirror.x,sim.hero.z-mirror.z)>2.75?rain.id:null;
  }

  private emit(x:number,y:number,z:number,fx:number,fz:number,width:number,length:number,kind:Mark){
    const air=kind===modes.air;
    if(air&&y-this.receiver(x,y,z)<.32)return;
    const k=this.cursor;
    const sx=fz*width,sz=-fx*width,tx=fx*length,tz=fz*length;
    if(!air){
      const maxAcross=width/subdivisions*4.4+.035,maxAlong=length/subdivisions*4.4+.035;
      for(let row=0;row<side;row++)for(let col=0;col<side;col++){
        const u=2*col/subdivisions-1,v=2*row/subdivisions-1,i=row*side+col;
        const height=this.receiver(x+u*sx+v*tx,y,z+u*sz+v*tz);
        // A continuous bank can be steep. Reject a deck edge or abrupt ledge.
        if(Math.abs(height-y)>1.08||col>0&&Math.abs(height-this.surface[i-1])>maxAcross||
          row>0&&Math.abs(height-this.surface[i-side])>maxAlong)return;
        this.surface[i]=height;
      }
    }
    for(let row=0;row<side;row++)for(let col=0;col<side;col++){
      const i=row*side+col,j=vertices*k+i;
      const u=2*col/subdivisions-1,v=2*row/subdivisions-1;
      this.positions[3*j]=air?x:x+u*sx+v*tx;
      this.positions[3*j+1]=air?y:this.surface[i]+.028;
      this.positions[3*j+2]=air?-z:-(z+u*sz+v*tz);
      this.paint[4*j]=u;
      this.paint[4*j+1]=v;
      this.paint[4*j+2]=this.time;
      this.paint[4*j+3]=kind;
    }
    this.expiry[k]=this.time+(air?.52:1.14);
    this.cursor=(k+1)%slots;
    this.dirty=true;
    return true;
  }

  private move(sim:Adventure,low:boolean){
    const h=sim.hero,old=this.last,id=sim.character;
    const elapsed=sim.now-this.lastStep;
    if(elapsed===0)return;
    const dx=h.x-old.x,dz=h.z-old.z,travel=Math.hypot(dx,dz);
    if(elapsed<0||elapsed>.17||travel>Math.max(1.2,elapsed*10)||Math.abs(h.y-old.y)>Math.max(1.25,elapsed*22)){
      this.clear();this.restart(sim);
      return;
    }
    const fx=travel>.025?dx/travel:Math.sin(h.yaw),fz=travel>.025?dz/travel:Math.cos(h.yaw);
    const run=h.mode==='ground'&&h.clip==='Run'&&!sim.busy;
    const air=h.mode==='air'||h.mode==='glide',wasAir=old.mode==='air'||old.mode==='glide';
    this.stride.update(id,h.x,h.z,run,elapsed,h.y);
    const phase=this.stride.phase;
    const leg=this.feet.mark(id,phase,h.x,h.z,run&&!this.stride.blocked&&this.stride.length>0);
    if(!this.previewing&&wasAir&&h.mode==='ground'&&!sim.busy){
      this.emit(h.x,h.y,h.z,fx,fz,.49,.52,modes.land);
    }else if(!this.previewing&&h.mode==='ground'&&sim.busy==='Evade'&&travel>.025&&this.time-this.lastDash>.205){
      if(this.emit(h.x-fx*.24,h.y,h.z-fz*.24,fx,fz,.38,.66,modes.dash))this.lastDash=this.time;
    }else if(leg>=0){
      const lateral=(leg===0?1:-1)*(halfStance[id]??.235);
      const overshoot=Math.min(travel,((phase+.25)%.5)*this.stride.length);
      const back=overshoot+.065;
      const fast=travel/elapsed>4.4;
      this.emit(h.x+fz*lateral-fx*back,h.y,h.z-fx*lateral-fz*back,fx,fz,
        .46,fast?.59:.48,fast?modes.dash:modes.step);
    }else if(!this.previewing&&air&&!sim.inBattle){
      if(old.mode==='ground'&&h.vy>0){
        this.emit(old.x,old.y,old.z,fx,fz,.47,.49,modes.land);
      }else if((!low||this.lastAir===-Infinity||h.mode!==old.mode)&&this.time-this.lastAir>.25&&
        (travel>.024||Math.abs(h.y-old.y)>.035)){
        if(this.emit(h.x-fx*.24,h.y+.056,h.z-fz*.24,fx,fz,0,0,modes.air))this.lastAir=this.time;
      }
    }
    if(h.mode==='ground')this.lastAir=-Infinity;
    this.saveSample(sim);
  }

  update(sim:Adventure,dt:number,low:boolean){
    this.time+=Math.max(0,dt);
    const preview=this.trialPreview(sim),previewing=preview!==null;
    const id=preview??sim.save.stars.trail;
    const blocked=Boolean(sim.activity||sim.cart.active||sim.night.active||sim.rainStage.active&&!previewing);
    if(this.equipped!==id||this.actor!==sim.character||this.bridge!==sim.save.groveBridge||
      this.suspended!==blocked||this.previewing!==previewing){
      this.clear();
      this.equipped=id;
      this.suspended=blocked;
      this.previewing=previewing;
      this.restart(sim);
    }
    if(!id||blocked)return;
    this.move(sim,low||previewing);
    const shortLife=previewing?.60:low?.74:1;
    const visible=this.expiry.some((expiry,k)=>{
      const life=this.paint[k*vertices*4+3]===modes.air?.52:1.14;
      return expiry>0&&this.time<expiry-(1-shortLife)*life;
    });
    if(!visible){this.mesh?.setEnabled(false);return;}
    if(!this.mesh)this.build();
    else if(this.dirty){
      this.mesh.updateVerticesData('position',this.positions,false);
      this.mesh.updateVerticesData('color',this.paint,false);
    }
    this.dirty=false;
    if(!this.mesh!.isEnabled())this.mesh!.setEnabled(true);
    this.material!.setFloat('clock',this.time).setFloat('shortLife',shortLife)
      .setFloat('motif',motifById[id]).setFloat('opacity',previewing?.39:sim.inBattle?.43:1);
  }
}
