import {deskYaw} from '../../field/vantage.ts';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {FieldContext} from '../../field/live.ts';
import type {FieldMachine} from '../../field/machine.ts';
import {limit,tau,type Canvas} from '../base.ts';
import {themeFor} from '../themes.ts';
import {Sculpture} from '../pocket/geometry.ts';
import type {Clay,Vec} from '../pocket/recipe.ts';
import {fire,glaze} from '../pocket/porcelain.ts';
import {banks,basin,bowl,carving,dock,moonAt,seat,shade,silk,strand,threads,tilt} from './basin.ts';
import {lanternInk} from './inside.ts';
import {marks,type Loom,type Mark} from './rules.ts';
import {facet,glow,oval,thread} from './river.ts';
import {ring,words} from './seals.ts';

const gold='#ffe5a3',milk='#ffffeb',night='#101630';
const d=7.3,cos=Math.cos(tilt),sin=Math.sin(tilt);
// The stand leans forwards like a music desk. Leave the long view up the
// valley open above it, even at the first little clearing by the river.
const lean=.319,pitch=tilt-lean;

function frame({w,h,top,bottom}:Canvas){
  const H=Math.max(1,Math.min(w/1.57,h-top-bottom)),focal=H*1.75;
  const shift=(top-bottom)*.45*d/focal;
  // Project from this frame's requested lens. The shared camera is still
  // following the hero (or the old viewport) until the shell renders it.
  function project([x,y,z]:Vec){
    const scale=focal/(d-sin*y-cos*z);
    return {x:w*.5+x*scale,y:h*.5-(cos*y-sin*z-shift)*scale,scale};
  }
  return {H,focal,shift,project};
}

function caption(c:CanvasRenderingContext2D,x:number,y:number,text:string,n:number,fill:string,ink=gold){
  c.font='bold '+n+'px "Microsoft YaHei",sans-serif';
  const a=c.measureText(text).width*.5+n*.93,b=.82*n;
  c.beginPath();c.moveTo(x-a,y);
  for(const [u,v] of [[-a+b*.7,-b],[a-b*.7,-b],[a,0],[a-b*.7,b],[-a+b*.7,b]])c.lineTo(x+u,y+v);
  c.closePath();c.fillStyle=fill;c.fill();c.lineWidth=1.3;c.strokeStyle=ink;c.stroke();
  words(c,x,y,text,n,milk);
}

function inkLine(c:CanvasRenderingContext2D,g:Loom,w:number,y:number,H:number){
  const {current:f,top,last}=lanternInk(g),{words:text,name,order}=f;
  const n=Math.min(26,Math.max(13,H*.042),w*.942/(text.length+name.length+5));
  const x=(w-n*(text.length+name.length+4))*.5;
  const accent=[gold,'#9df2ef','#ffb4d3'][f.step],start=x+n*(name.length+3.9);
  c.beginPath();c.roundRect(x-n*.34,y-.89*n,w-2*x+.68*n,1.78*n,n*.86);
  c.fillStyle='#101630e8';c.fill();
  for(let j=0;j<3;j++)facet(c,x+(.37+.46*j)*n,y,n*(j===f.step?.21:.124),j<=f.step?accent:'#728297');
  words(c,x+(2.12+name.length*.5)*n,y,name,n*.86,accent);
  thread(c,start-.91*n,y-.4*n,start-.91*n,y+.4*n,accent,n*.06);
  for(let j=0;j<text.length;j++){
    const rank=order[j],u=start+j*n;
    if(rank<=top){
      const fresh=rank>last&&g.burst&&g.ticks-g.burst.time<31;
      if(fresh)glow(c,u,y,n,accent+'70');
      words(c,u,y,text[j],n*.96,fresh?accent:milk,true);
    }else if(rank!==order[j-1]){
      thread(c,u-.32*n,y+.24*n,u+.32*n,y+.24*n,rank===top+1?accent:'#bbd9f0aa',n*.08);
      if(rank===top+1)facet(c,u,y-.1*n,n*.17,accent);
    }
  }
}

const waterVertex=`
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 p;
void main(){p=position.xz*vec2(1.,2.44/3.12);gl_Position=worldViewProjection*vec4(position,1.);}`;
const waterFragment=`
precision highp float;
varying vec2 p;
uniform float t;
uniform vec3 pink,blue,pond;
float wake(vec3 lamp){
  float r=length(p-lamp.xz);
  return exp(-r*2.6)*(.8+.8*smoothstep(.56,.99,sin(27.*r-5.*t)));
}
void main(){
  float r=length(p/vec2(3.12,2.44));
  float a=sin(p.y*10.+sin(4.*p.x-t)+t);
  float b=cos(p.y*16.-sin(3.*p.x+t)-t*.7);
  float glint=smoothstep(1.64,2.,a+b);
  vec3 dye=mix(vec3(.03,.06,.19)+pond*.12,vec3(.0,.16,.20)+pond*.46,r*r);
  dye+=vec3(.15,.66,.64)*(.057*a+.045*b+glint*.28+.26*smoothstep(.93,.99,sin(64.*r-t*2.))*r*r);
  dye+=vec3(.45,.12,.27)*wake(pink)+vec3(.05,.36,.44)*wake(blue);
  gl_FragColor=vec4(dye,1.);
}`;

export function loomMachine(ctx:FieldContext,g:Loom):FieldMachine{
  const {scene}=ctx.ui.view,{site}=ctx;
  const theme=themeFor(g.leg.chapter);
  const root=new TransformNode('拾音 · 双结水盘',scene);
  root.position.set(site.x,site.y+2.55,-site.z);
  root.rotation.x=lean;
  const yaw=root.rotation.y=deskYaw(ctx.ui.view.world,site,d*Math.cos(pitch),d*Math.sin(pitch));
  const lensOffset=(up:number,back:number)=>new Vector3(Math.sin(yaw)*back,up,Math.cos(yaw)*back);
  const glazeMat=glaze(scene);
  const water=new ShaderMaterial('拾音 · 流光',scene,{vertexSource:waterVertex,fragmentSource:waterFragment},
    {attributes:['position'],uniforms:['worldViewProjection','t','pink','blue','pond']});
  water.setColor3('pond',Color3.FromHexString(theme.water));
  water.backFaceCulling=false;
  function model(name:string,carve:(c:Clay)=>void,parent=root,material=glazeMat){
    const clay=new Sculpture(true);carve(clay);
    const m=fire(clay,material,name);
    m.parent=parent;
    // Preserve mutual depth on the instrument, including when a villager
    // or tall grass comes between the lens and this station.
    m.renderingGroupId=1;
    return m;
  }
  model('翘枝 · 流苏',basin);
  model('漆盘',bowl).scaling.set(3.12,1,2.44);
  model('清水',c=>c.post('#ffffff',[0,-.82,0],[0,-.79,0],3.1),root,water).scaling.z=2.44/3.12;
  function light(colour:string,moon=false){
    const m=model(moon?'月心':'河灯',c=>shade(c,colour,moon));
    // The coloured filament threads each lantern from behind. Its approach
    // to the next crossing must never cut through the paper face.
    if(!moon)m.renderingGroupId=2;
    m.rotation.x=-tilt;
    const faces=[...marks,undefined].map(mark=>{
      const face=model('灯纹',c=>carving(c,mark),m);
      face.renderingGroupId=m.renderingGroupId;
      face.position.z=.28;
      return {mark,face};
    });
    return (p:Vec,r:number,mark?:Mark)=>{
      m.position.set(...p);m.scaling.setAll(r);
      for(const f of faces)f.face.setEnabled(f.mark===mark);
      return m.position;
    };
  }
  const moon=light(theme.gold,true);
  const lights=banks.map(side=>{
    const lamp=light(silk[side]);
    const sockets=[.5,1].map(u=>{
      const m=model('结环',dock);
      m.position.set(...seat(side,u));
      m.rotation.x=-tilt;
      const fireRing=model('金圈',c=>{
        c.hoop('#ffc02d',[0,0,.125],1.04,.094);
        c.hoop('#fffaaf',[0,0,.192],1.04,.047);
        for(let i=0;i<8;i++)c.star('#fff6bf',[1.22*Math.sin(tau*i/8),1.22*Math.cos(tau*i/8),.13],.108,.035);
      },m);
      return {m,fireRing};
    });
    return {lamp,sockets};
  });
  // There are only a few distinct weaves. Reuse each while this performance
  // is open, so a landing never rebuilds the whole apparatus.
  const paths=new Map<string,Mesh>();
  let lastPath:Mesh|undefined;
  function weave(){
    const key=g.knot+'/'+g.ripple.gates.map(q=>Number(q.cross)).join('');
    let path=paths.get(key);
    if(!path){
      path=model('水线',c=>g.ripple.gates.forEach((_,i)=>threads(c,g.ripple,i,i===g.knot)));
      paths.set(key,path);
    }
    if(path!==lastPath){
      lastPath?.setEnabled(false);path.setEnabled(true);lastPath=path;
    }
  }
  return {
    read:input=>input,
    draw(_dt,canvas){
      const {ctx:c,w,h,touch}=canvas,{H,shift,focal,project}=frame(canvas);
      const t=g.ticks/60,grow=limit((430-H)/236),size=.262+.075*grow;
      const n=limit(H*.037,13,23),p=project(moonAt);
      const target=root.position.add(lensOffset(shift*Math.cos(pitch),-shift*Math.sin(pitch)));
      const eye=target.add(lensOffset(d*Math.sin(pitch),d*Math.cos(pitch)));
      const u=g.mid?.5:1;
      water.setFloat('t',t);
      weave();
      moon(moonAt,.366+grow*.071,g.covered==='moon'?undefined:g.ripple.moon);
      c.save();c.lineJoin='round';c.lineCap='round';
      // Confine the chapter's weather to the rim of the basin. No particles
      // over the seals, including during the cross and its brief fog.
      const rain=theme.land==='rain',rising=g.leg.station===7;
      for(let i=0;i<30;i++){
        const a=i*2.4+g.leg.station,q=(i*.43+t*(rain?.68:.16))%1;
        const {x,y,scale}=project([(i%2?1:-1)*(2.12+.59*Math.abs(Math.sin(a))+.08*Math.sin(t+a)),
          -.75+(rising?q:1-q)*1.04,1.18*Math.cos(a)]);
        const r=scale*.038*Math.sin(q*Math.PI);
        if(rain)thread(c,x,y,x-r*.5,y+r*(rising?-3:3),rising?'#fff8a8de':'#cdf5ffde',Math.max(1,r*.42));
        else if(theme.land==='snow')oval(c,x,y,r*.68,r*.68,'#f5fbffdc');
        else facet(c,x,y,r,i%3?theme.gold:theme.petal);
      }
      inkLine(c,g,w,Math.max(canvas.top+14,h*.5+shift*focal/d-H*.443),H);
      const command=g.target.different?'接异纹':'接同纹';
      const offset=p.scale*.61+n*3.27;
      const kind=g.mid?'河心一结':g.knot?'岸边二结':'岸边接灯';
      const state=g.committed?'已锁定':g.golden?'合拍！':g.covered?'雾中记纹':kind;
      caption(c,p.x-offset,p.y,command,n,g.target.different?'#872942':'#13374a');
      caption(c,p.x+offset,p.y,state,n,g.golden?'#94481b':night);
      for(const side of banks){
        const {lamp,sockets}=lights[side];
        const at=strand(g.ripple,g.knot,side,g.phase);
        water.setVector3(side?'blue':'pink',lamp(at,size,g.covered==='lamps'?undefined:g.ripple.lamps[side]));
        const chosen=g.armed===side||(g.rescue&&g.status==='playing'&&g.destination===side);
        for(const [i,{m,fireRing}] of sockets.entries()){
          const active=g.mid===(i===0);
          m.setEnabled(active||g.mid);
          m.scaling.setAll(size*(active?1.35:1));
          fireRing.setEnabled(active&&g.golden);
          fireRing.scaling.setAll(1+.048*Math.sin(t*14));
        }
        const {x,y,scale}=project(seat(side,u)),r=scale*size*1.35;
        const key=x+(side?1:-1)*(r*1.47+n*1.23);
        if(g.golden||chosen)glow(c,x,y,r*1.8,g.golden?'#ffb33528':'#8df2ff2c');
        oval(c,key,y,n*1.11,n*1.11,chosen?'#bc5620':night);
        ring(c,key,y,n,chosen?gold:'#758ba7',1.5);
        ring(c,key,y,n,g.golden?gold:milk,n*.14,g.phase);
        words(c,key,y,touch?(side?'右':'左'):(side?'D':'A'),n,milk);
        if(chosen){
          facet(c,key,y-n*1.57,n*.38,gold);
          ring(c,key,y,n*1.25,gold,2);
        }
      }
      const y=project(seat(0,u)).y;
      if(g.status==='playing'&&g.phase===1){
        const rescue=g.needsRelease?'松开再选':g.rescue?(g.destination?'补接右灯 →':'← 补接左灯'):'停灯可补接';
        caption(c,w*.5,y,rescue,n,night);
      }
      const b=g.burst;
      if(b&&g.ticks-b.time<44){
        const q=(g.ticks-b.time)/44,{x,y,scale}=project(seat(b.side,b.mid?.5:1)),r=scale*size;
        c.globalAlpha=1-q*q;
        ring(c,x,y,r*(1.3+q*1.6),'#fff0aba8',2);
        for(let i=0;i<14;i++){
          const a=tau*i/14,k=r*(1+q*(1.17+i%4*.43));
          facet(c,x+k*Math.cos(a),y+k*Math.sin(a),r*.13,i%2?gold:milk);
        }
        const letter=lanternInk(g).letter;
        caption(c,x,y-r*(1.76+q*.75),(b.perfect?'合拍':'接住了')+(letter?' · '+letter:''),n,night,b.perfect?gold:milk);
      }
      c.restore();
      return {eye,target,fov:2*Math.atan(h/(2*focal)),hideHero:true};
    },
    dispose(){
      root.dispose();glazeMat.dispose();water.dispose();
    }
  };
}
