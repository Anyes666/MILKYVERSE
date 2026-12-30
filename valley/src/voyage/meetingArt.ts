import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {ValleyView} from '../render.ts';
import {meetingSites} from './meetingSites.ts';
import {togetherRadius,withinBeat,type MeetingGame,type Dot} from './meeting.ts';

type Site=typeof meetingSites[number];
type Tint=readonly [number,number,number];
const bright:Tint=[1,.99,.85],deep:Tint=[.13,.21,.29];
const gold:Tint=[1,.68,.13],mint:Tint=[.23,1,.92];
const tau=2*Math.PI;
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));

// A small, batched relief laid onto the actual terrain. It uses the same local
// plane and world height function as both actors, including the back of hills.
class Inlay{
  private positions:number[]=[];
  private colors:number[]=[];
  private indices:number[]=[];
  private art:MeetingArt;
  constructor(art:MeetingArt){this.art=art;}
  private point(x:number,z:number,y:number,c:Tint){
    const p=this.art.at({x,z});
    this.positions.push(p.x,p.y+y,-p.z);
    this.colors.push(...c,1);
  }
  arc(p:Dot,r:number,size:number,h:number,c:Tint,start=0,end=tau){
    const n=Math.ceil((end-start)*7);
    for(let i=0;i<=n;i++){
      const a=start+(end-start)*i/n,x=Math.cos(a),z=Math.sin(a);
      const k=this.positions.length/3;
      this.point(p.x+x*(r-size),p.z+z*(r-size),h,c);
      this.point(p.x+x*(r+size),p.z+z*(r+size),h,c);
      if(i)this.indices.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  // Front and heel are offset, so even a very tight curve records its direction.
  print(p:Dot,angle:number,side:number,size:number,h:number,c:Tint){
    const dx=Math.sin(angle),dz=Math.cos(angle),off=size*.115*side;
    for(const [x,z,w,d] of [[0,-.106,.068,.064],[side*.013,.088,.084,.111]]){
      const base=this.positions.length/3;
      for(let j=0;j<10;j++){
        const w0=off+(x+w*Math.cos(j*tau/10))*size,d0=(z+d*Math.sin(j*tau/10))*size;
        this.point(p.x+w0*dz+d0*dx,p.z-w0*dx+d0*dz,h,c);
        if(j>=2)this.indices.push(base,base+j-1,base+j);
      }
    }
  }
  mesh(name:string){
    const data=new VertexData(),v=this.art.v;
    data.positions=this.positions;data.colors=this.colors;data.indices=this.indices;
    const m=new Mesh(name,v.scene);
    data.applyToMesh(m);m.isPickable=false;m.material=v.flat('#ffffff');
    m.freezeWorldMatrix();
    return m;
  }
}

export class MeetingArt{
  readonly v:ValleyView;
  private site:Site;
  private sin:number;
  private cos:number;
  private ctx:CanvasRenderingContext2D;
  private seals:Mesh[][]=[];
  private routes:Mesh[]=[];
  private trace?:Mesh;
  private drawn=-1;
  private w=0;
  private h=0;
  private detach:()=>void;
  private aim?:{x:number;y:number};
  constructor(v:ValleyView,a:MeetingGame,canvas:HTMLCanvasElement){
    this.v=v;
    this.ctx=canvas.getContext('2d')!;
    const site=this.site=meetingSites[Math.max(0,a.chapter-1)];
    this.sin=Math.sin(site.yaw);this.cos=Math.cos(site.yaw);
    for(let i=0;i<2;i++){
      const tint=i?mint:gold,path=a.paths[i];
      let prev:Dot={x:i?3.2:-3.2,z:-11.5};
      const prints=new Inlay(this);
      this.seals.push(path.map((p,j)=>{
        const ring=new Inlay(this),r=togetherRadius;
        ring.arc(p,r,.077,.055,deep);
        ring.arc(p,r,.053,.068,tint);
        ring.arc(p,r-.079,.013,.078,bright);
        for(let k=0;k<4;k++)ring.arc(p,r*.735,.023,.082,bright,k*Math.PI/2+.09,k*Math.PI/2+1.16);
        ring.print(p,.26,1,1.86,.085,tint);ring.print(p,-.23,-1,1.86,.085,tint);
        const dx=p.x-prev.x,dz=p.z-prev.z,len=Math.hypot(dx,dz);
        let side=j%2?1:-1;
        for(let d=1.14;d<len-r-.15;d+=.57){
          const q={x:prev.x+dx*d/len,z:prev.z+dz*d/len},yaw=Math.atan2(dx,dz);
          prints.print(q,yaw,side,.88,.065,tint);
          side=-side;
        }
        prev=p;
        return ring.mesh('赴约 · '+(i?'合拍':'领路')+(j+1));
      }));
      this.routes.push(prints.mesh('同行足迹 · '+i));
    }
    // The field lens is applied after the rule step. Project the touch targets
    // using this exact rendered camera (including camera interpolation).
    const stamp=v.scene.onAfterRenderObservable.add(()=>this.overlay(a));
    this.detach=()=>v.scene.onAfterRenderObservable.remove(stamp);
  }
  at(p:Dot){
    const x=this.site.x+this.cos*p.x+this.sin*p.z,z=this.site.z+this.cos*p.z-this.sin*p.x;
    return {x,z,y:this.v.world.ground(x,z)};
  }
  get yaw(){return this.site.yaw;}
  prepare(a:MeetingGame,second:boolean){
    for(let side=0;side<2;side++){
      this.routes[side].setEnabled((!side&&!second)||(!!side&&second));
      for(const [i,m] of this.seals[side].entries())m.setEnabled((side===0||second)&&i>=a.index);
    }
    // At hand-over, reveal what was actually walked, including all deviations.
    if(second&&!this.trace){
      let p=a.tape[0][0],side=1;
      const track=new Inlay(this);
      for(const segment of a.tape)for(const q of segment){
        if(Math.hypot(q.x-p.x,q.z-p.z)<.42)continue;
        track.print(q,q.yaw,side,1,.093,gold);
        p=q;side=-side;
      }
      this.trace=track.mesh('金线 · 亲手留下的脚印');
    }
  }
  private pixel(p:Dot,height:number){
    const v=this.v,d=this.at(p);
    return Vector3.Project(new Vector3(d.x,d.y+height,-d.z),Matrix.IdentityReadOnly,
      v.scene.getTransformMatrix(),v.camera.viewport.toGlobal(this.w,this.h));
  }
  get target(){return this.aim?{...this.aim}:undefined;}
  selected(u:number,v:number){
    return this.aim&&Math.hypot(this.aim.x-u*this.w,this.aim.y-v*this.h)<Math.max(44,this.h*.129);
  }
  private tag(p:Dot,n:number,t:number,second:boolean,primary:boolean){
    const ctx=this.ctx,spot=this.pixel(p,.12),s=clamp(this.h/600,.69,1.42);
    if(spot.z<=0||spot.z>=1)return;
    const x=clamp(spot.x,s*25,this.w-s*25);
    const y=clamp(spot.y,s*88,this.h-s*24),outside=Math.abs(spot.x-x)+Math.abs(spot.y-y)>5;
    const tint=second?'#62fff1':'#ffe68a',ink=second?'#064b60':'#79491b';
    if(primary)this.aim={x,y};
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    if(outside){
      ctx.rotate(Math.atan2(spot.y-y,spot.x-x)+Math.PI/2);
      ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(12,12);ctx.lineTo(0,7);ctx.lineTo(-12,12);ctx.closePath();
      ctx.fillStyle=tint;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke();ctx.restore();return;
    }
    ctx.shadowBlur=9*s;ctx.shadowColor=ink;
    const hop=Math.sin(t*4.5)*2.5;
    ctx.translate(0,-30+hop);
    const halo=ctx.createRadialGradient(0,3,2,0,3,42);
    halo.addColorStop(0,tint+'94');halo.addColorStop(1,tint+'00');
    ctx.fillStyle=halo;ctx.fillRect(-45,-42,90,90);ctx.shadowBlur=0;
    ctx.beginPath();ctx.moveTo(-5,17);ctx.lineTo(0,24);ctx.lineTo(5,17);
    ctx.strokeStyle=ink;ctx.lineWidth=4.5;ctx.stroke();ctx.strokeStyle='#fffbdf';ctx.lineWidth=2.6;ctx.stroke();
    ctx.rotate(Math.PI*.25);ctx.fillStyle=ink;ctx.fillRect(-12,-12,24,24);ctx.strokeStyle=tint;
    ctx.lineWidth=2;ctx.strokeRect(-11,-11,22,22);ctx.rotate(-Math.PI*.25);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff9e7';
    ctx.font='bold 15px system-ui';ctx.fillText(String(n),0,0);
    ctx.restore();
  }

  private pulse?:{age:number;from:Dot;to:Dot;perfect:boolean};
  private previous=0;
  private stitch(a:MeetingGame){
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(this.previous!==a.results.length){
      this.previous=a.results.length;
      if(this.previous>0)this.pulse={age:a.ticks,from:{...a.partner},to:{...a.feet},
        perfect:Math.abs(a.results[this.previous-1])<=withinBeat(a.chapter)};
    }
    if(reduced||!this.pulse)return;
    const {from,to,age,perfect}=this.pulse,t=(a.ticks-age)/47;
    if(t>=1){this.pulse=undefined;return;}
    const ctx=this.ctx,s=clamp(this.h/600,.64,1.6),u=clamp(t*3,0,1);
    const fade=Math.min(1,(1-t)*2.2),rise=t*(2-t);
    const l=this.pixel(from,.54+rise*.39),r=this.pixel(to,.54+rise*.39);
    if(l.z<=0||l.z>=1||r.z<=0||r.z>=1)return;
    const vx=(l.x+r.x)*.5,vy=Math.min(l.y,r.y)-s*(perfect?67:30)-s*rise*20;
    ctx.save();
    ctx.globalAlpha=fade;
    ctx.lineCap='round';
    for(const [i,src] of [l,r].entries()){
      const color=i?'#89fff6':'#ffe989';
      ctx.shadowBlur=7;ctx.shadowColor=perfect?color:'#38618f';ctx.strokeStyle=color;
      ctx.lineWidth=s*(perfect?2.5:1.6);
      const px=(1-u)*src.x+u*vx,py=vy+(src.y-vy)*(1-u)*(1-u);
      ctx.beginPath();ctx.moveTo(src.x,src.y);ctx.quadraticCurveTo(src.x+(vx-src.x)*u*.5,src.y+(vy-src.y)*u,px,py);
      ctx.stroke();
      ctx.fillStyle='#fff9e5';
      ctx.beginPath();ctx.arc(px,py,3.5*s,0,tau);ctx.fill();
      if(u===1&&perfect)for(let k=0;k<7;k++){
        const angle=(k*2+i)*tau/14+age;
        const q=(t-1/3)*1.5,radius=s*(10+(k%3+1)*19*q);
        const dx=vx+Math.cos(angle)*radius,dy=vy+Math.sin(angle)*radius+s*q*q*28;
        const b=s*(.7+1.6*(1-q));ctx.fillStyle=k%2?color:'#fff';
        ctx.beginPath();ctx.moveTo(dx-b,dy);ctx.lineTo(dx,dy-b*2);
        ctx.lineTo(dx+b,dy);ctx.lineTo(dx,dy+b*2);ctx.fill();
      }
    }
    if(perfect&&u===1){
      ctx.translate(vx,vy);ctx.scale(s,s);ctx.shadowColor='#ffe296';
      const r=8+Math.sin(Math.PI*(t-.333)*1.5)*5;
      ctx.fillStyle='#fff9db';ctx.beginPath();
      for(let i=0;i<8;i++){
        const d=i%2?r*.35:r;
        ctx.lineTo(Math.cos(i*tau/8)*d,Math.sin(i*tau/8)*d);
      }
      ctx.fill();
    }
    ctx.restore();
  }
  overlay(a:MeetingGame){
    const {ctx}=this,c=ctx.canvas,w=c.clientWidth,h=c.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(this.v.quality==='low'?1.2:1.8,window.devicePixelRatio||1);
    if(this.w!==w||this.h!==h||this.drawn!==scale){
      this.drawn=scale;this.w=w;this.h=h;
      c.width=Math.round(w*scale);c.height=Math.round(h*scale);ctx.setTransform(c.width/w,0,0,c.height/h,0,0);
    }
    this.aim=undefined;ctx.clearRect(0,0,w,h);
    if(a.phase==='draw'||a.phase==='answer'){
      if(a.side&&!a.otherReady)this.tag(a.paths[0][a.index],a.index+1,a.ticks/60,false,false);
      if(!a.atGoal)this.tag(a.goal!,a.index+1,a.ticks/60,!!a.side,true);
      const p=this.pixel(a.feet,2.13),r=clamp(h/74,4,10);
      ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle=a.side?'#8bfff4':'#ffde89';
      ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(0,0);ctx.lineTo(r,-r);
      ctx.lineWidth=3;ctx.strokeStyle='#1f395e';ctx.stroke();ctx.fill();ctx.restore();
    }
    if(a.side)this.stitch(a);
    if(a.phase==='change'){
      ctx.save();ctx.fillStyle='#fff5cb';
      ctx.globalAlpha=1-Math.pow(Math.abs(27-a.veil)/27,.74);
      ctx.fillRect(0,0,w,h);ctx.restore();
    }
  }
  dispose(){
    this.detach();
    for(const list of [...this.seals,this.routes])for(const m of list)m.dispose();
    this.trace?.dispose();this.ctx.canvas.width=this.ctx.canvas.height=1;
  }
}
