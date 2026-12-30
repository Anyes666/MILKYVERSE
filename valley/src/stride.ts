import {clamp,deltaAngle} from './world.ts';
import {isStar,type CharacterId} from './characters.ts';
import {choosePace,strideLength,type Pace} from './tide/movement.ts';

// A long stride can leave a boot over half a metre from its resting point.
// Allow the foot to return without moving the actor or delaying a new action.
export function stopDuration(id:CharacterId){
  return isStar(id)&&strideLength(id,'Run')>=2?.28:.146;
}

// Support centres are at .25 (left) and .75 (right).
export class GroundStride{
  // Cutscene actors without a multi-clip controller still request just
  // characters[id].walk. The player opts in in WalkTransition.select.
  multi=false;
  baked=false;
  pace:Pace='Run';
  turn=0;
  swapped=false;
  discontinuity=false;
  phase=0;
  authored=0;
  length=0;
  active=false;
  speed=0;
  // After releasing a direction the actor stops immediately. Give the
  // swinging leg time to finish its step before the full idle pose takes over.
  settling=0;
  // A resumed clip has one frame before the distance clock starts.
  resuming=0;
  private stopping?:CharacterId;
  private age=0;
  private previous?:CharacterId;
  private hold=0;
  private x=0;
  private z=0;
  private y=0;
  private still=0;
  private rate=0;
  private size=1;
  private offset=0;
  private heading=0;
  private facingId?:CharacterId;
  // Limit just the visual pivot on a sudden reversal. Combat, climbing and
  // character changes always take the simulation direction immediately.
  facing(id:CharacterId,target:number,locomotion:boolean,dt:number){
    const turn=deltaAngle(this.heading,target),limit=17*Math.max(0,dt);
    this.turn=locomotion&&!this.discontinuity&&this.facingId===id&&dt>0&&dt<.18?
      clamp(turn/dt,-17,17):0;
    if(locomotion&&!this.discontinuity&&this.facingId===id&&dt<.18&&Math.abs(turn)>limit){
      this.heading+=Math.sign(turn)*limit;
    }else this.heading=target;
    this.facingId=id;
    return this.heading;
  }
  private settle(id:CharacterId,was:boolean,dt:number){
    if(was){this.stopping=id;this.age=0;}
    if(this.stopping!==id)return;
    this.age+=dt;
    const t=Math.min(1,this.age/stopDuration(id));
    this.settling=1-t*t*(3-2*t);
    if(t>=1)this.stopping=undefined;
  }
  update(id:CharacterId,x:number,z:number,run:boolean,dt:number,y=0,allowSettle=false){
    const planar=Math.hypot(x-this.x,z-this.z),dy=Math.abs(y-this.y);
    // Ignore vertical snaps on ledges. On a smooth slope the animation
    // clock and the planted ankle must cover the same surface distance.
    const distance=dy<=planar?Math.hypot(planar,dy):planar;
    this.x=x;this.z=z;this.y=y;
    const nearby=dt>=0&&dt<.18&&distance<1.4&&dy<1.4;
    this.discontinuity=!nearby;
    this.swapped=this.multi&&nearby&&run&&this.previous!==undefined&&this.previous!==id;
    this.baked=this.multi&&!id.startsWith('tide_');
    const continuing=run&&(this.previous===id||this.swapped)&&nearby;
    const was=this.active&&this.previous===id;
    this.previous=run?id:undefined;
    if(!allowSettle||!nearby||this.stopping!==id)this.stopping=undefined;
    this.resuming=run&&this.stopping&&!this.active?this.settling||this.resuming:0;
    this.settling=0;
    this.active=false;
    if(!run&&allowSettle&&nearby)this.settle(id,was,dt);
    if(!continuing){
      this.authored=isStar(id)?strideLength(id,'Run'):0;
      // At mid-stance the left boot is under the hip, matching the idle
      // footprint as the star travellers blend into their first stride.
      // A quick re-press continues the foot that was in the air. Resetting
      // to left support here could transfer weight across the whole stance.
      if(this.multi){
        if(!nearby)this.hold=0;
        if(this.hold<=0)this.phase=this.phase<.5?.25:.75;
        if(!run)this.hold=Math.max(0,this.hold-dt);
        else{
          if(!this.resuming)this.pace=choosePace(id,nearby&&dt>0?planar/dt:0);
          this.authored=strideLength(id,this.pace);
        }
      }else if(!this.authored)this.phase=.17;
      else if(!this.stopping)this.phase=.25;
      this.length=0;this.rate=0;this.still=0;this.speed=0;
      this.size=id==='mouse'?.77:id==='aban'?1.17:1;
      this.offset=id==='mouse'||id==='aban'?-.014:-.008;
      return;
    }
    const speed=dt>0?Math.min(6.6,distance/dt):0;
    if(speed<.04){
      this.still+=dt;
      this.speed*=Math.exp(-dt*18);
      // Preserve the last planted pose on duplicated render frames.
      if(!this.blocked)this.active=was;
      else if(allowSettle)this.settle(id,was,dt);
      return;
    }
    this.stopping=undefined;
    this.resuming=0;
    this.speed=speed;
    this.still=0;
    const rate=1.24+.46*Math.sqrt(speed);
    if(this.multi){
      this.hold=.67;
      this.pace=choosePace(id,planar/dt,this.length?this.pace:undefined);
      this.length=this.authored=strideLength(id,this.pace);
    }else{
      const length=this.authored?Math.max(this.authored,speed/2.64):
        clamp(speed/(rate*(id==='mouse'?1.10:1)),.44,2.7);
      this.length=this.length?this.length+(length-this.length)*(1-Math.exp(-dt*24)):length;
    }
    this.rate=clamp(speed/5.25,0,1);
    this.phase=(this.phase+distance/this.length)%1;
    this.active=id!=='egg';
  }
  get blocked(){return this.still>.115;}
  // Keep the load-bearing distance within each rig's leg reach.
  private contact(){
    return Math.min(.25,.155*this.size/this.length);
  }
  // Displacement relative to mid-stance. The foot moves at exactly the
  // opposite of travel speed until toe-off, then decelerates and swings.
  position(leg:number){
    const t=this.phase+.25+leg*.5;
    const d=t-Math.floor(t)-.5;
    const u=Math.abs(d),h=this.contact(),length=this.length;
    if(u<=h)return this.offset-d*length;
    const stop=Math.min(.088*this.size/length,(.5-h)*.37);
    const limit=length*(h+stop*.5);
    const back=u<h+stop ? length*(u-(u-h)**2/(2*stop))
      :limit*Math.cos(Math.PI*.5*(u-h-stop)/(.5-h-stop));
    return this.offset-Math.sign(d)*back;
  }
  lift(leg:number){
    const t=this.phase+.25+leg*.5;
    const u=Math.abs(t-Math.floor(t)-.5),h=this.contact();
    const alpha=Math.max(0,(u-h)/(.5-h));
    return .5*(1-Math.cos(Math.PI*alpha))*(.018+.062*this.rate)*this.size;
  }
}

