import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {limit,tau,type Canvas,type Mode,type Point,type Stage} from '../base.ts';
import {create,type Trace} from './rules.ts';
import {glyph} from './bridges.ts';
import {enamel,Paper} from './paper.ts';
import {barrier,decks,flame,flowerClock,paperFox,ripple,seals,wreath} from './craft.ts';
import {finishGate,shore} from './shore.ts';

export const mode={dimension:3,create,paint} satisfies Mode<Trace>;
const identity=Matrix.IdentityReadOnly;

function paint(a:Trace,s:Stage){
  const {camera}=s,mat=enamel(s);
  const bank=s.field?undefined:shore(a,s).build('潮岸人家',mat);
  const wood=s.field?enamel(s,true):mat;
  const lamp=flame().build('掌心的灯',mat);
  const fox=paperFox().build('绯灯的纸狐狸',mat);
  const clock=flowerClock();
  const dial=clock.dial.build('伊芙琳的花钟',mat),hand=clock.hand.build('留住一拍的分针',mat);
  const tide=ripple().build('倒影脚下的小水纹',mat);
  const rings=Array.from({length:2},()=>[false,true].map(v=>wreath(v).build('印上的花瓣',mat)));
  const viewport=new Viewport(0,0,1,1),target=new Vector3(),q=new Vector3();
  const sections:Mesh[]=[],lifts:{beat:number;mesh:Mesh}[]=[],arches:{z:number;mesh:Mesh}[]=[];
  let room=-1,replay=false;
  const remove=()=>{for(const mesh of sections)mesh.dispose();sections.length=0;lifts.length=0;arches.length=0;};
  function build(){
    remove();room=a.room;replay=a.replay;
    if(bank){
      bank.rotation.y=a.turned?Math.PI:0;bank.position.z=a.turned?-a.bridge.end:0;
    }else sections.push(shore(a,s).build('双桥 · 两岸花结',mat));
    const {floor,lifts:slabs}=decks(a,s);
    for(let i=0;i<a.bridge.marks.length;i++){
      const r=a.arch(i),gate=new Paper();
      barrier(gate,a,r);
      if(gate.ids.length){
        const mesh=gate.build('雨幕与门槛',mat);
        sections.push(mesh);arches.push({mesh,z:r.z+(r.kind==='fork' ? .44 : -.1)});
      }
    }
    const bridge=floor.build('两座桥',wood);
    if(s.field)bridge.alphaIndex=-24;
    sections.push(bridge,seals(a).build('铜印与旧脚步',mat),finishGate(a,s).build('双扇窗',mat));
    for(const {p,beat} of slabs){
      const mesh=p.build('借重桥',wood);lifts.push({beat,mesh});sections.push(mesh);
      if(s.field)mesh.alphaIndex=-23;
    }
  }
  function draw(_delta:number,{ctx,w,h,top,bottom}:Canvas){
    if(a.room!==room||a.replay!==replay)build();
    const t=a.ticks/60,p=a.pose(),ghost=a.echo(),base=p.ground??0;
    const dx=p.x*(ghost ? .055 : .37),dy=base*.74;
    const back=8.5+Math.max(0,1.85-w/h)*7;
    camera.fov=s.field?.974:.85;
    camera.position.set(dx,dy+6.65,-p.z+back);
    camera.setTarget(target.set(dx,dy+.29,-p.z-3.72));
    mat.setFloat('t',t);mat.setVector3('eye',camera.position);
    if(s.field)wood.setFloat('t',t).setVector3('eye',camera.position);
    for(const gate of arches)gate.mesh.setEnabled(a.z<gate.z);
    for(const {beat,mesh} of lifts){
      const held=beat<a.beat||a.carrier==='echo'||beat===a.beat&&a.z>a.arch().z-.44;
      mesh.position.y=held?0:-2.53;
    }
    tide.setEnabled(!!ghost);
    if(ghost){
      tide.position.set(ghost.x,ghost.y+.103,-ghost.z);
      tide.rotation.y=t*.97;tide.scaling.setAll(1+.083*Math.sin(t*4.47));
    }
    lamp.setEnabled(a.fire);
    fox.setEnabled(a.fox);
    if(a.fire&&ghost){
      const r=a.flight,fold=a.foxScale;
      const arc=(1.9-fold)*Math.sin(Math.PI*r)+.76*fold;
      lamp.position.set(ghost.x+(p.x-ghost.x)*r,ghost.y+(p.y-ghost.y)*r+
        2+.12*Math.sin(4*t)+arc,-(ghost.z+(p.z-ghost.z)*r));
      lamp.rotation.y=t*2;
      if(a.fox){
        fox.position.copyFrom(lamp.position);
        fox.scaling.set(a.litBank*fold,fold,fold);
        fox.rotation.x=.45;
        fox.rotation.z=.14*Math.sin(9*t);
      }
    }
    const plates=a.plates(),close=a.near();
    viewport.width=w;viewport.height=h;
    camera.getViewMatrix();camera.getProjectionMatrix();
    const transform=camera.getTransformationMatrix();
    const project=(v:Point,off:number)=>Vector3.Project(q.set(v.x,v.y+off,-v.z),identity,transform,viewport);
    const size=limit(h/39,12,20);
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';
    const sign=(v:Point,text:string,color:string,offset:number,tail=true)=>{
      const d=project(v,offset),width=ctx.measureText(text).width+1.28*size;
      const x=limit(d.x,width/2+4,w-width/2-4);
      const lower=s.field?h-bottom-size*1.3:h-size*2;
      const y=limit(d.y-size*.56+.16*size*Math.sin(t*3),top+size,lower);
      ctx.fillStyle='#142343ef';ctx.strokeStyle=color;ctx.lineWidth=1.6;
      ctx.beginPath();ctx.roundRect(x-width/2,y-size*.87,width,size*1.74,size*.63);ctx.fill();ctx.stroke();
      ctx.fillStyle=color;ctx.fillText(text,x,y);
      if(!tail)return;
      ctx.beginPath();ctx.moveTo(x-size*.36,y+size*.85);ctx.lineTo(x+size*.36,y+size*.85);
      ctx.lineTo(x,y+size*1.29);ctx.fill();
    };
    const gold='#ffdc81',jade='#94fff0';
    dial.setEnabled(!!a.clock);hand.setEnabled(!!a.clock);
    for(let i=0;i<rings.length;i++){
      const v=plates[i];
      const ring=rings[i][Number(replay)];
      rings[i][Number(!replay)].setEnabled(false);
      const show=Boolean(v)&&(!a.helping||v.valid);
      const saved=a.clock&&v?.valid;
      ring.setEnabled(show&&!saved);
      if(!show)continue;
      if(saved){
        dial.position.set(v.x,v.y,-v.z);hand.position.copyFrom(dial.position);
        hand.rotation.y=tau*a.clock;
        sign(v,a.leader!=='eve'?'换伊芙琳':a.needPass?'先递灯':'补敲','#ffc2e0',1.74);
        continue;
      }
      ring.position.set(v.x,v.y,-v.z);ring.rotation.y=t*.67;
      const here=close?.x===v.x;
      const text=here&&v.valid?(a.needPass?'递灯':'敲碗'):v.shape??(a.replay?'回应':'留步');
      sign(v,text,a.replay?gold:jade,here?2.12:1.03);
    }
    if(ghost&&plates.length===2){
      const stamp=a.stamps[a.index];
      const x=-a.bank*Math.abs(stamp.plate);
      sign({x,y:a.height(x,a.targetZ),z:a.targetZ},'影 · '+glyph(x),jade,
        Math.abs(ghost.z-a.targetZ)<3.1?2.37:1.03);
    }
    ctx.restore();
  }
  return {draw,dispose(){
    remove();bank?.dispose();lamp.dispose();fox.dispose();dial.dispose();hand.dispose();tide.dispose();
    for(const pair of rings)for(const r of pair)r.dispose();
    if(wood!==mat)wood.dispose();
    mat.dispose();
  }};
}
