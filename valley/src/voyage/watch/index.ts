import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {SpellMesh} from '../../spellMesh.ts';
import {limit,tau,type Art,type Canvas,type Mode,type Stage} from '../base.ts';
import {bowl,enemy,feather,lamp,passenger,spark} from './procession.ts';
import {finishGate,length,shore} from './banks.ts';
import {footway} from './footway.ts';
import {pigment,type Glaze} from './lacquer.ts';
import {gold,names} from './threats.ts';
import {attacks,circle,path,shadow,signal} from './shine.ts';
import {pace,weather,type Kind,type Spot} from './route.ts';
import {dangerNames} from './pursuit.ts';
import {pursuer,pursuitLight,watchCard} from './pursuitArt.ts';
import {create,type Watch} from './rules.ts';

export const mode={dimension:3,create,paint} satisfies Mode<Watch>;

function put(m:Mesh,p:Spot,y:number,scale=1){
  m.setEnabled(true);m.position.set(p.x,y,-p.z);m.scaling.setAll(scale);
}

function badges(w:Watch,stage:Stage,canvas:Canvas){
  const {ctx,w:width,h,top}=canvas;
  const transform=stage.camera.getTransformationMatrix();
  const viewport=new Viewport(0,0,width,h),identity=Matrix.Identity(),v=new Vector3();
  const at=(p:Spot,y:number)=>Vector3.Project(v.set(p.x,y,-p.z),identity,transform,viewport);
  const small=h<480;
  const font=limit(stage.field?Math.min(h*.022,width*.034):h*.022,11,18);
  ctx.save();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.font='bold '+font+'px "Microsoft YaHei",sans-serif';
  const label=(x:number,y:number,text:string,c:string)=>{
    ctx.lineWidth=3.7;ctx.strokeStyle='#1b1733';ctx.strokeText(text,x,y);
    ctx.fillStyle=c;ctx.fillText(text,x,y);
  };
  const line=(x:number,y:number,breadth:number,ratio:number,c:string)=>{
    ctx.lineCap='round';ctx.strokeStyle='#231c39';ctx.lineWidth=font*.5;
    ctx.beginPath();ctx.moveTo(x-breadth/2,y);ctx.lineTo(x+breadth/2,y);ctx.stroke();
    if(ratio>0){
      ctx.lineWidth=font*.27;ctx.strokeStyle=c;
      ctx.beginPath();ctx.moveTo(x-breadth/2,y);ctx.lineTo(x-breadth/2+ratio*breadth,y);ctx.stroke();
    }
  };
  const lamp=at(w.light,0),offset=font*1.17;
  const card=watchCard(w,canvas,font);
  // Ease markers past the score and acorns when a passenger or attacker
  // on the far bank enters from the top corner of a short viewport.
  const safeX=(x:number,y:number,half:number)=>{
    const gap=half+font*.39;
    x+=Math.max(0,card+gap-x)*limit(4.8-(y-top)/font);
    if(w.rider.id==='milu'&&w.hp)x-=Math.max(0,x+gap+9.4*font-width*.978)*limit(3.8-(y-top)/font);
    return x;
  };
  if(w.rider.id==='milu'&&w.hp){
    const fear=w.fear,ready=w.readyLamp,lit=ready&&fear===3;
    const cx=width*.978-font*4.7,cy=top+font*1.68;
    ctx.save();
    ctx.translate(cx,cy);ctx.scale(font,font);
    ctx.fillStyle=lit?'#723914ed':'#151c36dd';
    ctx.lineWidth=.089;ctx.strokeStyle=lit?'#fff8a8':'#f6ce9088';
    ctx.beginPath();ctx.roundRect(-4.7,-1,9.4,2,1);ctx.fill();ctx.stroke();
    for(let i=0;i<3;i++){
      const on=ready&&i<fear;
      ctx.save();ctx.translate(.58+i*1.43,0);
      ctx.rotate(on?.12*Math.sin(w.ticks*.28+i):0);
      ctx.fillStyle=on?lit?'#fff58b':'#ffd57d':'#493f54';
      ctx.strokeStyle=on?'#fff8d1':'#b6abc1';ctx.lineWidth=.085;
      ctx.beginPath();ctx.moveTo(-.43,-.13);
      ctx.quadraticCurveTo(-.42,.4,0,.63);
      ctx.quadraticCurveTo(.42,.4,.43,-.13);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(0,-.18,.46,Math.PI,2*Math.PI);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,-.59);ctx.lineTo(.12,-.79);ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    const mood=['平静','紧张','害怕','金网'];
    label(cx-font*2.16,cy,ready?mood[fear]:'回技 '+Math.ceil(w.cool[w.slot]/60),lit?'#fff5a0':'#fff3d8');
  }
  if(!w.hp)label(lamp.x,lamp.y+offset,'靠近重新点灯','#ffedc1');
  else if(w.coat>0||w.hp<w.capacity){
    line(lamp.x,lamp.y+offset,4.23*font,w.hp/w.capacity,w.hp<35?'#ff6577':'#ffd67d');
    if(w.coat>0)line(lamp.x,lamp.y+offset+font*.51,4.23*font,w.coat/80,'#83ffe8');
  }
  for(const g of w.guests){
    const v=at(g,2.36),y=Math.max(top+font,v.y);
    label(safeX(v.x,y-.57*font,g.name.length*font*.5),y,g.name,'#caffed');
  }
  if(w.pursuit){
    const p=w.pursuit,gold=p.gold(w.light),v=at(p,p.y+1.22);
    const y=Math.max(v.y,top+font*1.6),x=safeX(v.x,y-1.27*font,font*1.64);
    const response=w.readyLamp?'战技':w.canPass?'换人':w.dodge?'冷却':w.canCounter?'闪身':'回圈';
    label(x,y-.69*font,gold?response:p.name,gold?'#ffed91':'#ffd5d2');
    line(x,y,3.24*font,gold?p.left/p.window:(p.left-p.window)/(p.total-p.window),gold?'#ffdf50':'#ff645f');
    const spark=w.fetchable;
    if(spark){
      const b=at(spark,1.51),sy=Math.max(top+font,b.y),sx=safeX(b.x,sy-font*.57,font);
      if(Math.hypot(sx-x,sy-y)>font*4)label(sx,sy,'拾火','#ffeb91');
    }
  }
  for(const f of w.foes){
    const v=at(f,(f.elite?2.44:f.kind==='mortar'?2.28:1.92));
    const y=Math.max(v.y,top+font+4);
    if(y>=h-18)continue;
    const ready=w.counterable(f)&&!w.dodge;
    const guard=w.readyLamp&&w.threatens(f)&&gold(f.tell!);
    const name=guard?'战技':ready?'闪身':f.ice?'定身':f.seal>=0?'拆信':f.armor?(w.weather===10?'霜甲':'破甲'):
      f.tell&&gold(f.tell)?'避让':f.wet?'潮湿':f.mark?'弱点':'';
    const text=name||(!small&&f.tell?names[f.kind]:'');
    const size=(f.elite?4.6:3.09)*font;
    const x=safeX(v.x,y-font*1.42,size*.5);
    if(text)label(x,y-font*.86,text,guard||ready?'#ffda64':f.ice||f.wet?'#92f8ff':'#fff0d8');
    line(x,y,size,f.life/f.max,ready?'#ffd43e':'#ff737e');
  }
  ctx.restore();
}

function paint(w:Watch,stage:Stage):Art{
  const {camera,scene,low,theme}=stage;
  const mat=pigment(stage),floor=new SpellMesh(scene),fx=new SpellMesh(scene);
  floor.mesh.alphaIndex=72;
  const build=(p:Glaze,name:string)=>p.build(name,mat);
  const road=stage.field?footway(stage,w):undefined;
  const banks=Array.from({length:4},(_,i)=>build(shore(stage,w.leg,i),w.leg.place+(stage.field?' · 路灯':' · 亲水台')));
  const gate=build(finishGate(stage),'归灯门');
  gate.position.z=-w.leg.span*pace-3.75;gate.scaling.y=.8;gate.setEnabled(false);
  const vessel=build(bowl(),'青花碗'),flame=build(lamp(),'第一盏站灯');
  const family=Array.from({length:w.count},()=>build(passenger(),'搭车的小回声'));
  const pieces=Array.from({length:4},()=>build(spark(),'暖灯芯'));
  const omens=new Map<number,Mesh>();
  for(let i=0;i<w.stations.length;i++){
    const kind=weather(w.leg,i,w.stations.length);
    if(!omens.has(kind))omens.set(kind,build(pursuer(kind),dangerNames[kind]));
  }
  const kinds:Kind[]=['claw','wing','shell','snare','mortar'];
  const enemies=kinds.map(kind=>{
    const count=Math.max(...w.stations.map(s=>s.attack.filter(f=>f.kind===kind).length));
    return Array.from({length:count},()=>{
      const body=build(enemy(kind),names[kind]);
      const wings=kind==='wing'?[-1,1].map(side=>{
        const m=build(feather(side),'剪纸翼');m.parent=body;
        m.position.set(side*.42,.13,0);return m;
      }):[];
      return {body,wings};
    });
  });
  const target=new Vector3(),actor=new Vector3(),escort=new Vector3();
  return {draw(_delta,canvas){
    const t=w.ticks/60,p=w.light,z=p.z;
    const aspect=canvas.w/canvas.h;
    const wide=Math.max(1,(stage.field?1.49:1.68)/aspect);
    camera.fov=stage.field?.827:.733;
    const shake=w.events.some(e=>e.kind==='spark'&&w.ticks-e.at<5&&e.size>.89);
    const x=.068*w.lead.x+.11*p.x+(shake?.041*Math.sin(t*81):0);
    camera.position.set(x,(stage.field?11.36:10.19)*wide,-z+(stage.field?10.37:9.24)*wide);
    camera.setTarget(target.set(x,.32,-z-(stage.field?1.56:1.26)));
    camera.getViewMatrix();camera.getProjectionMatrix();
    road?.(t);
    mat.setFloat('route',z);
    mat.setFloat('clock',t);
    mat.setVector3('actor',actor.set(w.lead.x,.92,w.lead.z));
    mat.setVector3('escort',escort.set(p.x,w.hp>0?1:0,p.z));
    const first=Math.floor((z-(stage.field?13:7.5))/length);
    for(let i=0;i<banks.length;i++){
      const segment=first+i;
      const mesh=banks[(segment+4)%4];
      mesh.position.z=-segment*length;
      mesh.setEnabled(segment*length<z+(stage.field?23:19.5));
    }
    gate.setEnabled(w.leg.span*pace-z<15);
    floor.begin(camera.position);fx.begin(camera.position);
    path(floor,w,t,theme.petal,low);
    const danger=w.pursuit;
    for(const [kind,mesh] of omens){
      if(!danger||kind!==danger.kind){mesh.setEnabled(false);continue;}
      const age=danger.total-danger.left;
      put(mesh,danger,danger.y,limit(.5+age/22,.5,1));
      const turn=kind===3||kind===9?age*.062:kind===5?-.94:.18*Math.sin(t*5);
      mesh.rotation.set(-.52,.18*Math.cos(t*3.6),danger.side*turn);
    }
    pursuitLight(floor,fx,w,t);
    const hover=.075+.033*Math.sin(t*3.9);
    put(vessel,p,hover,.89);
    vessel.rotation.z=.045*Math.sin(t*2.1);
    flame.setEnabled(w.hp>0);
    if(w.hp)put(flame,{x:p.x-.034*Math.sin(t*2.1),z:z+.11},hover+.96,.78+.19*w.hp/w.capacity);
    const guests=w.guests;
    for(let i=0;i<family.length;i++){
      const m=family[i],g=guests[i-w.rescued];
      if(i<w.rescued){
        const a=(i-(w.rescued-1)*.5)*.52;
        put(m,{x:p.x+Math.sin(a)*.745,z:p.z-Math.cos(a)*.68},hover+.53+.042*Math.cos(4*t+i),.33);
        m.rotation.y=-.5*a;
      }else if(g){
        put(m,g,.141+.09*Math.cos(t*4.6+i),.95);
        m.rotation.y=Math.sin(2.3*t)*.21;
      }else m.setEnabled(false);
    }
    for(let i=0;i<pieces.length;i++){
      const e=w.embers[i],m=pieces[i];
      if(e&&e.z-z<12){
        put(m,e,.59+.108*Math.cos(t*4+i),.881);m.rotation.y=.52*Math.sin(t*3.21+i);
        circle(floor,e,.35,.028,.042,0xffda63,.91,0,tau,12);
      }else m.setEnabled(false);
    }
    const used=kinds.map(()=>0);
    for(const f of w.foes){
      const k=kinds.indexOf(f.kind);
      const {body,wings}=enemies[k][used[k]++];
      const charge=f.tell?1-f.tell.time/f.tell.total:0;
      const force=f.shiver/8;
      const height=f.kind==='mortar'?1.02:f.kind==='wing'?.94:.72;
      const scale=limit(f.age/12,.12,1)*(f.elite?1.22:.94);
      put(body,f,height+.165*force-.17*charge+.07*Math.sin(f.age*.131),scale);
      body.rotation.set(.27*force+.17*charge,Math.PI-f.yaw,.104*Math.sin(f.age*.077)+.2*force);
      body.scaling.y*=1-force*.28;
      wings.forEach((m,i)=>m.rotation.z=(i?1:-1)*(.27+Math.sin(f.age*.41)*.59));
      shadow(floor,f,.79*scale);
      if(f.tell)signal(floor,f.tell,t);
      if(f.ice||f.mark||f.wet||f.seal>=0||f.armor){
        const c=f.ice||f.wet||f.armor&&w.weather===10?0x7defff:f.mark?0xd0a6ff:0xff9952;
        circle(fx,f,.82,.27,.056,c,.89,0,tau,20);
        for(let i=0;i<4;i++){
          const a=i*tau/4+t;
          fx.glint(f.x+.79*Math.cos(a),.5,f.z+.79*Math.sin(a),f.armor?.2:.087,f.ice||f.armor?.48:.212,c,.92);
        }
        if(f.seal>=0){
          const x=f.x+.43,y=height+.44+.071*Math.cos(t*4),z=f.z-.64;
          fx.facet(x-.32,y-.17,z,x+.32,y-.17,z,x-.32,y+.17,z,0xffb264,1);
          fx.facet(x+.32,y+.17,z,x-.32,y+.17,z,x+.32,y-.17,z,0xffe5ab,1);
          fx.facet(x,y-.07,z-.02,x-.32,y+.17,z-.02,x+.32,y+.17,z-.02,0xffffe0,1);
          fx.glint(x,y-.04,z-.05,.07,.087,0xde4748,1);
        }
      }
    }
    enemies.forEach((options,i)=>{
      for(let j=used[i];j<options.length;j++)options[j].body.setEnabled(false);
    });
    const echo=w.echo();
    if(echo)shadow(floor,echo,.52,0x66ffe0,.36);
    if(w.dodge)circle(floor,w.lead,.64,.057,.052,0xffffff,.79,Math.PI,tau*(1-w.dodge/56),22);
    else if(w.canCounter)circle(floor,w.guarding??w.lead,.64,.074,.103,0xffdb58,.96);
    else if(stage.field)circle(floor,w.lead,.58,.045,.051,0xfff3ce,.69,Math.PI*.61,Math.PI*.78,16);
    attacks(fx,w);floor.finish();fx.finish();
    badges(w,stage,canvas);
  }};
}
