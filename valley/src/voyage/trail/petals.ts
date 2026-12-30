import {dist} from './map.ts';
import {drift,type Trail} from './rules.ts';

// Compass hints only. The camera looks north. The player's facing changes
// the white pointer, never the position of a pin relative to the compass.
// Shiori alone traces a walkable line to a letter, including its entrance.
export const glance=4*60;
export class MissedPetals{
  private seen=new Set<number>();
  private directions?:{x:number;z:number}[];
  past(t:Trail,i:number){
    // The long roads can bend west, east or briefly south. Compare to
    // the local fork, not world Z or the camera's facing direction.
    const q=t.map.leaves[i];
    this.directions??=t.map.leaves.map(p=>{
      const a=t.map.roads.find(r=>r.stroll&&r.to===p)!.from;
      const b=t.map.roads.find(r=>r.stroll&&r.from===p)!.to;
      const len=dist(a,b);
      return {x:(b.x-a.x)/len,z:(b.z-a.z)/len};
    });
    const axis=this.directions[i];
    return (t.x-q.x)*axis.x+(t.z-q.z)*axis.z;
  }
  private due=-1;
  private until=-1;
  update(t:Trail,specific=false){
    if(t.status!=='playing')return;
    const busy=specific||t.delivery||t.stumble||dist(t,t.target())<=7||
      t.map.hazards.some((h,i)=>Math.abs(t.z-h.z)<11&&dist(t,drift(h,i,t.ticks,t.leg.chapter))<7.6);
    if(busy)return;
    let closest=46,next=-1;
    for(const [i,q] of t.map.leaves.entries()){
      if(t.leaves.has(i)||this.seen.has(i)||this.past(t,i)<2.4)continue;
      const d=dist(t,q);
      if(d<closest){closest=d;next=i;}
    }
    if(next!==-1){
      this.seen.add(next);this.due=next;this.until=t.ticks+glance;
    }
    if(t.ticks>=this.until||t.leaves.has(this.due))return;
    const q=t.map.leaves[this.due];
    if(this.past(t,this.due)<0||dist(t,q)<1.9)return;
    const direction=Math.atan2(q.x-t.x,q.z-t.z);
    const sector=Math.round(direction*4/Math.PI);
    return {i:this.due,angle:sector*Math.PI/4,meters:Math.ceil(dist(t,q))};
  }
}
type Peek=ReturnType<MissedPetals['update']>;
export function stem(c:CanvasRenderingContext2D,t:Trail,mem:MissedPetals,peek:Peek,cx:number,y:number,r:number,room:number){
  if(room<18)return;
  const unit=Math.min(1.3,Math.max(1,r/47));
  c.save();c.translate(cx,y);c.scale(unit,unit);
  c.lineJoin='round';c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#0d203cce';c.beginPath();c.roundRect(-32,1,64,17,8);c.fill();
  c.lineWidth=.9;c.strokeStyle='#ffd6d891';c.beginPath();c.moveTo(-19,9);c.lineTo(19,9);c.stroke();
  for(const i of t.map.leaves.keys()){
    const got=t.leaves.has(i),past=mem.past(t,i)>=2.4&&!got;
    c.save();c.translate(17*(i-1),9);
    const lit=peek?.i===i;
    if(lit)c.scale(1+Math.sin(t.ticks*.085)*.095,1+Math.sin(t.ticks*.085)*.095);
    c.beginPath();c.moveTo(0,-6.2);c.lineTo(4.4,0);c.lineTo(0,6.2);c.lineTo(-4.4,0);c.closePath();
    c.fillStyle=got?'#ff91c2':'#172940';c.strokeStyle=past?'#ff95be':got?'#fff6dc':'#c4d2d9';c.lineWidth=past?1.6:1;
    c.fill();c.stroke();
    if(past){
      c.beginPath();c.moveTo(-1.35,-.95);c.lineTo(0,1.25);c.lineTo(1.35,-.95);c.stroke();
    }else if(got){c.fillStyle='#fff9d2';c.fillRect(-.91,-2,1.82,4);}
    c.restore();
  }
  if(peek&&room>=42*unit){
    c.globalAlpha=.97;
    c.translate(0,30);c.fillStyle='#18223bf5';c.strokeStyle='#ff9cc2';
    c.beginPath();c.roundRect(-40,-10,80,20,10);c.fill();c.stroke();
    c.save();c.translate(-30,0);c.rotate(peek.angle);
    c.fillStyle='#ffa8cc';c.beginPath();c.moveTo(0,-6);c.lineTo(4.8,4.3);c.lineTo(0,2.65);c.lineTo(-4.8,4.3);c.closePath();c.fill();c.restore();
    c.font='600 12px "Microsoft YaHei",sans-serif';c.fillStyle='#fff3da';
    c.fillText('花笺 '+peek.meters+'m',6,.6,58);
  }
  c.restore();
}
