import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import {limit,tau,type Canvas,type Mode,type Stage} from '../base.ts';
import {create,drift,seals,type Trail} from './rules.ts';
import {boardAt,dist,type Site} from './map.ts';
import {inks} from './ink.ts';
import {scenery} from './scenery.ts';
import {signs} from './lights.ts';
import {MissedPetals,stem} from './petals.ts';
import {hearth} from './hearth.ts';

const gold='#ffda75',ice='#77fff2',pink='#ff91c2',ink='#16243b';
const compassRadius=(w:number,h:number)=>limit(Math.min(h*.095,w*.078),31,64);
function diamond(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,edge=ink){
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.74,y);c.lineTo(x,y+r);c.lineTo(x-r*.74,y);
  c.closePath();c.lineWidth=1.4;c.strokeStyle=edge;c.fillStyle=fill;c.fill();c.stroke();
}
function compass(t:Trail,{ctx:c,w,h,top,bottom}:Canvas,missed:MissedPetals,specific:boolean){
  const r=compassRadius(w,h),x=r+14,y=top+r+10;
  if(y+r>h-bottom+8)return;
  const k=r/46,read=t.reading;
  c.save();c.translate(x,y);
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle='#152a42b5';c.fill();
  c.strokeStyle='#ffe5ae';c.lineWidth=1.35;c.stroke();c.clip();
  c.beginPath();c.arc(0,0,r-3,0,tau);c.strokeStyle='#ffe5ae6b';c.lineWidth=.7;c.stroke();
  const xy=(q:Site)=>[(q.x-t.x)*k,(t.z-q.z)*k] as const;
  c.beginPath();
  for(let i=-48;i<=48;i+=2)c.lineTo((t.map.bank(t.z+i)-t.x)*k,-i*k);
  c.strokeStyle='#83d5ed96';c.lineWidth=6*k;c.stroke();
  for(const road of t.map.roads){
    c.beginPath();c.moveTo(...xy(road.from));c.lineTo(...xy(road.to));c.strokeStyle=road.stroll?'#ff9bbeaf':'#f8eecc68';c.lineWidth=1.52;c.stroke();
  }
  for(const [i,h] of t.map.hazards.entries()){
    const z=drift(h,i,t.ticks,t.leg.chapter);
    if(dist(t,z)<46)diamond(c,...xy(z),2.74,'#ff766f');
  }
  for(const [i,q] of t.map.leaves.entries())if(!t.leaves.has(i)&&dist(t,q)<46)diamond(c,...xy(q),4.8,pink);
  const marks=[...t.open(),...t.map.falseSigns.filter(s=>read&&s.row===t.row)];
  for(const q of marks){
    const [u,v]=xy(q),f=Math.max(1,Math.hypot(u,v)/(r-8));
    diamond(c,u/f,v/f,5.7,t.delivery?.side||t.wantsEcho(q)?ice:gold);
  }
  if(t.delivery&&t.relay)diamond(c,...xy(t.relay.theirs),3.7,ink,t.relay.theirs.side?ice:gold);
  c.rotate(t.yaw);
  c.beginPath();c.moveTo(0,-7);c.lineTo(-4.8,5);c.lineTo(0,3);c.lineTo(4.8,5);c.closePath();
  c.fillStyle='#fff';c.fill();c.lineWidth=1.3;c.strokeStyle=ink;c.stroke();c.restore();
  stem(c,t,missed,missed.update(t,specific),x,y+r+3,r,h-bottom-(y+r+3));
}
function overlay(t:Trail,stage:Stage,canvas:Canvas,missed:MissedPetals){
  const {w,h,ctx:c,top,bottom}=canvas,view=new Viewport(0,0,w,h);
  const matrix=stage.camera.getTransformationMatrix();
  const project=(p:Site,height:number)=>Vector3.Project(new Vector3(p.x,t.map.floor(p.x,p.z)+height,-p.z),Matrix.IdentityReadOnly,matrix,view);
  const p=t.target(),read=t.reading,f=t.fork,job=t.delivery;
  const marks=[...t.open(),...t.map.falseSigns.filter(q=>read&&q.row===t.row)];
  const size=limit(h/655,.65,1.25);
  c.save();c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
  // Pin these pennants to the actual signposts. The colour and the verb
  // on the selected side follow the last real footfall, including overshoot.
  const tag=(pos:Vector3,label:string,color:string,lit=false)=>{
    const k=Math.max(.78,size);
    c.save();c.font='bold '+15*k+'px "Microsoft YaHei",sans-serif';
    const r=c.measureText(label).width/2+11*k;
    if(pos.z<0||pos.z>1||pos.x<r+4||pos.x>w-r-4||pos.y>h-bottom+8){c.restore();return false;}
    const y=limit(pos.y-16*k,top+17*k,h-bottom-17*k);
    const edge=2*compassRadius(w,h)+19;
    const x=y<top+edge+13*k?Math.max(pos.x,edge+r):pos.x;
    const tip=limit(pos.x-x,8*k-r,r-8*k);
    c.translate(x,y);
    c.lineWidth=1.5*k;c.strokeStyle=lit?ink:color;c.fillStyle=lit?color:'#19243ef2';
    c.beginPath();c.roundRect(-r,-12*k,2*r,24*k,7*k);c.fill();c.stroke();
    c.beginPath();c.moveTo(tip-6*k,11*k);c.lineTo(tip+6*k,11*k);c.lineTo(tip,17*k);c.fillStyle=color;c.fill();
    c.fillStyle=lit?ink:'#fff5d7';c.fillText(label,0,k);c.restore();
    return true;
  };
  let shown=false;
  if(f&&dist(t,p)<15){
    for(const q of f.lanes){
      const active=t.hand===q.side;
      shown=tag(project(boardAt(f,q),2.36),(active?'唤影 · ':'')+q.name,q.side?ice:gold,active)||shown;
    }
  }
  if(job&&t.relay){
    const other=t.relay.theirs;
    if(dist(t,other)<19)tag(project(other,other.side?1.89:3.58),'影子 · '+other.name,other.side?ice:gold);
  }
  for(const q of marks){
    if(shown)continue;
    const d=dist(t,q),echo=t.wantsEcho(q),color=echo||job?.side?ice:gold;
    const pos=project(q,q.action==='j'?3.31:q.action==='r'?(t.knowsSign ? .69 : 2.96):2.42);
    const print=echo&&t.imprint&&p===q;
    const post=t.leg.station===24&&q.action==='b',guarded=post&&q===t.guardedSeat;
    const label=job?(job.side?'滑步':'跳起')+job.name+(d>2?' '+Math.ceil(d)+'m':''):
      post?(guarded?'小满 · ':'')+q.name+(print?' · 唤影':d>2?' '+Math.ceil(d)+'m':''):
      read?seals[q.sigil]:print?'唤影':d<=2?q.action==='k'?'滑步':q.action==='j'?'跳起':'':Math.ceil(d)+' m';
    const lower=Math.min(h-bottom-5,h*.81);
    const visible=pos.z>0&&pos.z<1&&pos.x>39&&pos.x<w-39&&pos.y>(job?0:top+40*size)&&pos.y<lower;
    if(!visible&&read&&q!==p)continue;
    const angle=Math.atan2(q.x-t.x,q.z-t.z);
    const scale=post||job?Math.max(.78,size):size;
    const pad=job?74*scale:post?Math.max(44,(guarded?81:56)*scale):44;
    let x=visible?pos.x:limit(w*.5+Math.sin(angle)*w*.412,pad,w-pad);
    let y=visible?pos.y:limit(h*.44-Math.cos(angle)*h*.27,top+40*scale,Math.max(top+41*scale,lower-4));
    if(post||job){
      const radius=compassRadius(w,h);
      const left=y<top+2*radius+22+38*scale?2*radius+19:0;
      x=limit(x,left+pad,w-pad);
      // On a steep descent the projection can land on the player's head.
      if(Math.abs(x-w*.5)<pad+16)y=Math.min(y,h*.41);
      y=Math.max(y,top+40*scale);
    }
    c.save();c.translate(x,y);c.scale(scale,scale);
    if(visible){
      const glow=c.createRadialGradient(0,0,0,0,0,33);
      glow.addColorStop(0,color+'9e');glow.addColorStop(1,color+'00');c.fillStyle=glow;c.fillRect(-34,-34,68,68);
      const fy=Math.sin(t.ticks*.058)*2.1;
      diamond(c,0,fy,12,ink,'#ffefc9');diamond(c,0,fy,7,color,color);
    }else{
      c.save();c.rotate(angle);
      c.beginPath();c.moveTo(0,-13);c.lineTo(9,7);c.lineTo(0,4);c.lineTo(-9,7);c.closePath();
      c.fillStyle=color;c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();c.restore();
    }
    if(label){
      c.font='600 15px "Microsoft YaHei", sans-serif';
      const width=c.measureText(label).width+17;
      c.fillStyle=guarded?'#962d49f5':'#19243ede';c.beginPath();c.roundRect(-width/2,-38,width,22,11);c.fill();
      c.fillStyle='#fff4d9';c.fillText(label,0,-26.6);
    }
    c.restore();
  }
  if(t.scan>0||p.action==='r'&&t.knowsSign||t.leg.station===1&&t.row===0){
    const d=dist(p,t);
    for(let i=1.2;i<Math.min(18,d-1.7);i+=1.49){
      const pt=project({x:t.x+(p.x-t.x)*i/d,z:t.z+(p.z-t.z)*i/d},.25);
      if(pt.z<0||pt.z>1)continue;
      const r=size*limit(15-i*.46,5,15);
      const glow=c.createRadialGradient(pt.x,pt.y,0,pt.x,pt.y,r*1.65);
      glow.addColorStop(0,t.scan||p.action==='r'?'#83fff7a6':'#ffce6984');glow.addColorStop(1,'#ffffcc00');
      c.fillStyle=glow;c.fillRect(pt.x-r*2,pt.y-r*2,r*4,r*4);
      if(t.scan||p.action==='r')diamond(c,pt.x,pt.y,3.2,ice,'#337ca1');
    }
  }
  const letter=t.letter;
  if(letter){
    const d=dist(t,letter.goal),a=Math.atan2(letter.via.x-t.x,letter.via.z-t.z);
    const pos=project(letter.via,letter.via===letter.goal?1.95:1);
    if(pos.z<0||pos.z>1||pos.x<52||pos.x>w-52||pos.y<top+30||pos.y>h-bottom-18){
      pos.set(w*.5+Math.sin(a)*(w*.5-54),limit(h*.5-Math.cos(a)*h*.24,top+35,h-bottom-12),.5);
    }
    tag(pos,'花笺 '+Math.ceil(d)+'m',pink);
    for(let i=1.2;i<Math.min(11,dist(t,letter.via)-1);i+=1.48){
      const p=project({x:t.x+Math.sin(a)*i,z:t.z+Math.cos(a)*i},.31);
      if(p.z>0&&p.z<1)diamond(c,p.x,p.y,4.4,pink,'#832f63');
    }
  }
  c.restore();
  compass(t,canvas,missed,!!letter);
}

function paint(t:Trail,stage:Stage){
  const mat=inks(stage),land=stage.field?inks(stage,true):mat;
  const strips=scenery(t,stage,land),update=signs(t,mat),steam=hearth(stage,t.map);
  const {camera}=stage,missed=new MissedPetals();
  const target=new Vector3(),feet=new Vector3();
  let lift=0,pan=0,clock=0,wide=0,shift=0,clearance=0;
  return {
    draw(delta:number,canvas:Canvas){
      const p=t.target(),dx=p.x-t.x,dz=p.z-t.z,d=Math.max(5,dist(t,p));
      const ground=t.map.floor(t.x,t.z),alpha=limit(delta*5.7);
      lift+=((1-limit(dz/d,0,1))*2.17-lift)*alpha;
      pan+=(dx/d*1.18-pan)*alpha;
      clock+=delta;
      steam?.setFloat('time',clock);
      const opening=t.leg.station===1?limit((12-t.z)/10):0;
      const fork=t.fork??t.relay?.fork;
      const split=t.fork?limit((17-d)/12):t.delivery?1:t.relay?.caught?limit(1-(t.ticks-t.relay.caught-20)/48):0;
      wide+=(split-wide)*alpha;
      // Frame both jobs together. At the last step the opposite hand
      // should still be visible, clear of the compass and touch keys.
      const middle=fork?limit((fork.print.x-t.x)*(t.delivery ? .96 : .64),-4.8,4.8):0;
      shift+=(middle*split-shift)*alpha;
      camera.fov=stage.field?.965:.858;
      const back=5.92+wide*((canvas.h<=480?2.88:2.13)+limit((1.62-canvas.w/canvas.h)*6,0,2.3));
      const behind=Math.max(t.map.floor(t.x+shift,t.z-back)-ground-1.67,0);
      const height=3.07+wide*2.1-.54*opening+lift+behind+t.air*.31;
      // The shared view can look over a ridge. Raise the eye just enough
      // for the ray to the player's feet to clear the sampled terrain.
      let rise=0;
      if(wide>.08)for(let j=1;j<=12;j++){
        const u=j/12;
        rise=Math.max(rise,(t.map.floor(t.x+shift*u,t.z-back*u)-ground+.034)/u-height);
      }
      clearance=Math.max(Math.min(6,rise),clearance*(1-alpha*.55));
      const ahead=limit((t.map.floor(t.x,t.z+7)-ground)*.13,-.19,.37);
      camera.position.set(t.x+shift+.94*opening,ground+height+clearance,-t.z+back);
      camera.setTarget(target.set(t.x+shift+pan*(1-.66*wide)-.29*opening,ground+1.02+.22*opening+t.air*.24+ahead,-t.z-2.04+lift*.55));
      camera.getViewMatrix();camera.getProjectionMatrix();
      mat.setVector3('eye',camera.position).setVector3('feet',feet.set(t.x,ground+t.air,-t.z)).setFloat('time',clock);
      if(stage.field)land.setVector3('eye',camera.position).setVector3('feet',feet).setFloat('time',clock);
      for(const {mesh,from,to} of strips){
        let on=to>t.z-13&&from<t.z+(stage.field?33:86);
        if(on&&stage.field){
          const bounds=mesh.getBoundingInfo().boundingBox;
          on=t.x>=bounds.minimum.x-33&&t.x<=bounds.maximum.x+33;
        }
        mesh.setEnabled(on);
      }
      update();overlay(t,stage,canvas,missed);
    },
    dispose(){
      for(const material of new Set([land,mat,steam]))if(material){
        for(const mesh of material.getBindedMeshes())mesh.dispose();
        material.dispose();
      }
    }
  };
}
export const mode={dimension:3,create,paint} satisfies Mode<Trail>;
