import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector2} from '@babylonjs/core/Maths/math.vector.js';
import {SpellMesh} from './spellMesh.ts';
import type {Adventure} from './simulation.ts';
import type {ValleyView} from './render.ts';
import {distance,facing} from './world.ts';
import {meadow,nightRadius,catchRadius,goldTime,lampNames,type NightRun} from './nightRun.ts';
import {makeLantern,mothBody,mothWing,paperMaterial} from './nightRunArt.ts';

const tau=Math.PI*2;
// Surface follows the actual terrain. The lit circle and the pickup test
// share a radius, even where the meadow rolls away from the camera.
function makeCarpet(v:ValleyView,parent:TransformNode){
  const {scene,world}=v;
  const mat=new ShaderMaterial('巡灯 · 流萤花阵',scene,{
    vertexSource:`precision highp float;
    attribute vec3 position; uniform mat4 worldViewProjection;
    varying vec2 p;
    void main(){p=vec2(position.x,-position.z);gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:`precision highp float;
    varying vec2 p;uniform vec2 lamp;uniform float t,alarm,clear,reach,edge;
    float line(float x,float w){return 1.-smoothstep(w*.35,w,abs(x));}
    void main(){
      vec2 q=p-lamp;
      float r=length(q),d=length(p);
      float a=atan(q.y,q.x+.0001),b=atan(p.y,p.x+.0001);
      float petals=.64+.36*cos(8.*a+t*.73);
      float rim=line(r-reach,.054)+.44*line(r-reach+.15,.025);
      float veins=line(r-1.15-.62*petals,.047)*.65;
      float dots=step(.88,cos(24.*a-t*.9))*line(r-1.9,.042);
      float ripple=(1.-smoothstep(.03,.08,abs(fract(r*.42-t*.32)-.5)))*.23;
      float halo=(1.-smoothstep(.0,3.45,r))*(.49+.19*sin(2.8*t)+ripple);
      float fence=line(d-edge,.052)+.64*line(d-edge+.21,.035)*step(-.5,cos(62.*b+2.*t));
      float petals2=line(d-edge+.7+.18*cos(24.*b),.033);
      float border=clamp(fence+.37*petals2,0.,1.);
      vec3 warm=mix(vec3(1.,.73,.31),vec3(.47,1.,.89),clear);
      warm=mix(warm,vec3(1.,.3,.38),alarm);
      vec3 paper=mix(vec3(.07,.095,.24),warm,clamp(halo*2.+rim+veins+dots,0.,1.));
      float intensity=max(.31*(1.-smoothstep(edge-.28,edge+.7,d)),min(1.,rim+veins+halo+dots));
      gl_FragColor=vec4(mix(paper,vec3(.52,.91,.91),border),max(intensity,border*.84));
    }`
  },{attributes:['position'],uniforms:['worldViewProjection','lamp','t','alarm','clear','reach','edge'],needAlphaBlending:true});
  mat.disableDepthWrite=true;mat.backFaceCulling=false;mat.setFloat('reach',catchRadius);mat.setFloat('edge',nightRadius);
  const mesh=MeshBuilder.CreateGround('护灯台',{width:24,height:24,subdivisions:48},scene);
  const pos=mesh.getVerticesData('position')!;
  for(let i=0;i<pos.length;i+=3)pos[i+1]=world.ground(meadow.x+pos[i],meadow.z-pos[i+2])+.046;
  mesh.setVerticesData('position',pos);mesh.position.set(meadow.x,0,-meadow.z);
  mesh.parent=parent;mesh.material=mat;mesh.isPickable=false;mesh.alphaIndex=10;return mat;
}

function procession(v:ValleyView){
  const scene=v.scene,root=new TransformNode('巡灯夜航',scene);
  const mat=paperMaterial(scene),carpet=makeCarpet(v,root),ribbons=new SpellMesh(scene);
  const lamp=makeLantern(mat),lampXZ=new Vector2();lamp.parent=root;
  const sky=Array.from({length:15},(_,i)=>{
    const m=lamp.clone('风中的小灯 '+i,root,true);
    m.scaling.setAll(.26+.16*(i%3));return m;
  });
  const raiders=Array.from({length:5},()=>{
    const body=mothBody(mat);body.parent=root;
    const right=mothWing(mat);right.parent=body;
    const left=right.clone('眼纹翼 · 左',body,true);left.scaling.x=-1;
    const bar=MeshBuilder.CreateBox('灯蛾生命',{width:1,height:.072,depth:.046},scene);
    bar.parent=root;bar.material=v.flat('#ffabc9');bar.billboardMode=Mesh.BILLBOARDMODE_ALL;
    bar.isPickable=false;
    return {body,left,right,bar};
  });
  function update(run:NightRun,t:number){
    const p=run.lamp,eye=v.camera.position,low=v.quality==='low';
    root.setEnabled(true);
    carpet.setVector2('lamp',lampXZ.set(p.x-meadow.x,p.z-meadow.z));
    carpet.setFloat('t',t);carpet.setFloat('alarm',run.flash/.45);carpet.setFloat('clear',run.left?0:1);
    const y=p.y+1.55+.12*Math.sin(t*2.9);
    lamp.position.set(p.x,y,-p.z);lamp.rotation.y=t*.52;lamp.rotation.z=.08*Math.sin(t*2.2);
    lamp.scaling.setAll(1+.18*run.flash+.05*Math.sin(t*4));
    ribbons.begin(eye);
    sky.forEach((m,i)=>{
      const a=tau*i/sky.length+.025*t,r=12.8+2.9*Math.sin(i*4);
      const x=meadow.x+Math.sin(a)*r,z=meadow.z+Math.cos(a)*r;
      const hide=(low&&i%2===1)||Math.hypot(eye.x-x,-eye.z-z)<3;
      m.setEnabled(!hide);if(hide)return;
      const altitude=2.9+(i%4)*.79+.54*Math.sin(t*.81+i*2.35);
      m.position.set(x,v.world.ground(x,z)+altitude,-z);m.rotation.y=-a+t*.27;m.rotation.z=.11*Math.cos(t+i);
    });
    for(let i=0;i<3;i++){
      for(let j=0;j<=18;j++){
        const u=j/18,a=t*(i===1?-1.35:1.6)+i*2.1+u*4.15;
        const r=.88+.37*u;
        ribbons.point(p.x+r*Math.sin(a),y-.89+.95*u+.27*Math.sin(a+i),p.z+r*Math.cos(a));
      }
      ribbons.stroke(i===1?.067:.038,i===1?0x94fbea:0xffbf5c,.94,0,.04,0xfff5aa);
    }
    const motes=low?27:65;
    for(let i=0;i<motes;i++){
      const a=2.4*i+.6*t,r=i%3?(.86+.56*Math.sin(4*i+t*.66)):4+i%7;
      const h=(i*.617+t*.34)%1;
      ribbons.glint(p.x+Math.cos(a)*r,p.y+.12+2.95*h,p.z+Math.sin(a)*r,
        .025+.028*h,.064+.071*h,i%3?0xfff5bf:0x91fff1,Math.sin(Math.PI*h));
    }
    raiders.forEach(({body,left,right,bar},i)=>{
      const e=run.foes[i],show=!!e&&e.mode!=='down';body.setEnabled(show);bar.setEnabled(show);
      if(!show)return;
      const tell=e.mode==='tell',gold=tell&&e.clock<=goldTime;
      const height=e.y+.95+.12*Math.sin(t*4+i)+(tell?.21:0);
      body.position.set(e.x,height,-e.z);
      body.rotation.y=Math.atan2(eye.x-e.x,eye.z+e.z);
      body.rotation.z=e.mode==='exposed'?.9:.12*Math.sin(t*2+i)+e.flash*1.37;
      const captain=run.isCaptain(e),archer=run.isArcher(e);
      if(archer||captain){
        const color=archer?0x61ebff:0xffb654;
        const bands=captain?run.armor:1;
        for(let k=0;k<bands;k++){
          for(let j=0;j<=32;j++){
            const a=j*tau/32+t,r=archer?.76:1.07;
            ribbons.point(e.x+Math.cos(a)*r,height+(k?1:-1)*.38*Math.sin(a+t),e.z+Math.sin(a)*r);
          }
          ribbons.stroke(archer?.065:.11,color,.9);
        }
        if(archer)for(let j=-1;j<=1;j+=2)ribbons.glint(e.x+j*.53,height+.4,e.z,.12,.28,color,1);
      }
      body.scaling.setAll((captain?1.6:e.max>=85?1.24:1)*(1+e.flash*.98));
      left.rotation.y=-(right.rotation.y=.19+.64*Math.sin(t*(tell?19:11)+i));
      bar.position.set(e.x,height+.89,-e.z);bar.scaling.x=e.health/e.max;
      bar.material=v.flat(e.markUntil>t?'#f1b1ff':e.wetUntil>t?'#96fff5':'#ffabc9');
      if(!tell) return;
      const color=gold?0xffec79:0xff6689,reach=.61+.37*e.clock;
      for(let j=0;j<=24;j++){
        const a=j*tau/24;ribbons.point(e.x+Math.cos(a)*reach,e.y+.17,e.z+Math.sin(a)*reach);
      }
      ribbons.stroke(gold?.18:.1,color,1,1,1);
      for(let j=0;j<=8;j++){
        const u=j/8;
        ribbons.point(e.x+(p.x-e.x)*u,height+(y-height)*u+.36*Math.sin(u*Math.PI),e.z+(p.z-e.z)*u);
      }
      ribbons.stroke(.09,color,.89);
      ribbons.glint(e.x,height+1.17,e.z,.09,.21,color,1);
    });
    ribbons.finish();
  }
  return {update,hide(){root.setEnabled(false);ribbons.mesh.setEnabled(false);}};
}

function set(el:Element,value:string){if(el.textContent!==value)el.textContent=value;}
export class NightRunView {
  private v:ValleyView;
  private art?:ReturnType<typeof procession>;
  private hud=document.createElement('aside');
  private wasActive=false;
  private run?:NightRun;
  private exitUntil=0;
  private title:HTMLElement;private time:HTMLElement;private points:HTMLElement;private fill:HTMLElement;
  private counter:HTMLElement;private arrow:HTMLElement;private hint:HTMLElement;private exit:HTMLButtonElement;
  constructor(v:ValleyView){
    this.v=v;
    const box=this.hud;box.id='nightRun';box.hidden=true;box.setAttribute('aria-label','巡灯夜航');
    box.innerHTML=`<div class="nr-score"><header><b></b><time></time></header>
      <div class="nr-meter"><i></i></div><div class="nr-line"><span></span><strong></strong></div></div>
      <div class="nr-guide"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2 24 24 14 19 4 24Z"/></svg>
      <span role="status"></span></div><button type="button">返程</button>`;
    document.getElementById('stage')!.append(box);
    this.title=box.querySelector('b')!;this.time=box.querySelector('time')!;this.points=box.querySelector('strong')!;
    this.fill=box.querySelector('i')!;this.counter=box.querySelector('.nr-line span')!;
    this.arrow=box.querySelector('.nr-guide svg')!;this.hint=box.querySelector('.nr-guide span')!;
    this.exit=box.querySelector('button')!;
    this.exit.onclick=()=>{
      if(!this.run?.active)return;
      if(this.exitUntil>this.v.clock)this.run.cancel();else this.exitUntil=this.v.clock+3;
    };
  }
  update(sim:Adventure,_dt:number){
    const n=sim.night;this.run=n;
    if(this.wasActive!==n.active){
      this.wasActive=n.active;this.exitUntil=0;
      document.body.classList.toggle('night-running',n.active);
      if(!n.active){document.getElementById('impact')?.replaceChildren();this.art?.hide();document.body.classList.remove('night-ready');}
    }
    if(!n.active&&!n.resultVisible){if(!this.hud.hidden)this.hud.hidden=true;return;}
    this.hud.hidden=false;this.hud.classList.toggle('nr-result',!n.active);
    if(!n.active){
      set(this.title,n.result!);set(this.time,n.score+' 分');
      set(this.counter,'护送 '+n.cleared+'/3 · 最高 '+n.bestChain+' 连击');
      set(this.points,n.resultLabel);
      return;
    }
    (this.art??=procession(this.v)).update(n,sim.now);
    document.body.classList.toggle('night-ready',n.canRing);
    this.hud.classList.toggle('nr-hurt',n.flash>0);
    set(this.exit,this.exitUntil>this.v.clock?'确认返程':'返程');
    set(this.title,n.round+'/3　'+(n.storm?'逆风夜航':lampNames[n.round-1]));
    set(this.time,n.flight?'飞行中':Math.ceil(n.seconds)+' 秒');
    this.fill.style.transform='scaleX('+n.light/100+')';
    set(this.counter,'灯火 '+n.light+'　灯蛾 '+n.left);
    set(this.points,(n.chain>1?n.chain+' 连击 · ':'')+n.score+' 分');
    const h=sim.hero,target=n.target??n.lamp;
    const angle=facing(target.x-h.x,target.z-h.z)-this.v.yaw;
    this.arrow.style.transform='rotate('+angle+'rad)';
    const d=Math.ceil(distance(target,h));
    const touch=document.body.classList.contains('touch');
    const cue=n.canRing?touch?'金圈亮了，敲碗反击！':'金圈亮了，按 G 反击！':
      n.flight?n.cue:!n.left?'走进花灯光圈 · '+d+' 米':n.cue||
      (n.armor&&n.foes[0]?.mode!=='down'?'金甲 ×'+n.armor+' · 换人连击或金圈敲碗':distance(target,h)>sim.profile.light.reach?'靠近紫色灯蛾 · '+d+' 米':
        sim.party.state.order.length>1?'攻击灯蛾 · 换人连击可补灯火':touch?'连续攻击 · 金圈时敲碗':'J 攻击 · E 战技 · 金圈按 G');
    set(this.hint,cue);
  }
}
