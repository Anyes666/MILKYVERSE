import type {Adventure} from './simulation.ts';
import {distance,facing,solidAt,type Place,type Point} from './world.ts';
import {findTrail} from './trail.ts';
import {otters} from './picnic.ts';

interface Otter extends Point {
  y:number;yaw:number;id:number;step:number;pace:number;
  route:Point[];next:number;want:Point;atHome:boolean;happy:boolean;
}
/** Whistle to call a lost kit, wait at turns and lead it back along traversable ground. */
export class Wildlife {
  g:Adventure;
  kits:Otter[]=[];origin:Place[]=[];
  guiding=-1;frightened=false;lastCall=-100;lastTreasure=-100;
  lastPet=-1;lastWhisper=-200;
  constructor(g:Adventure){
    this.g=g;
    for(let id=0;id<3;id++){
      const p=g.world.places.get('kit'+id)!;
      this.origin.push({...p});this.kits.push({x:p.x,z:p.z,y:p.y,id,yaw:Math.PI-.6,step:0,pace:0,route:[],next:0,want:{x:p.x,z:p.z},atHome:false,happy:false});
    }
  }
  get rescues(){return this.g.save.picnic.rescued;}
  get follower(){return this.guiding>=0?this.guiding:this.g.save.picnic.pet;}
  get den(){return this.g.world.places.get('nest'+this.guiding)!;}
  get status(){
    const i=this.guiding;
    if(i<0)return '';
    const d=distance(this.kits[i],this.g.hero);
    return otters[i]+(this.frightened?'躲起来了 · 走近再敲碗':d>6?'落在后面了 · 回头等一等':d>3?'在追你':'在身边')+'　'+Math.round(d)+' 米';
  }
  private hello(i:number){
    const p=this.kits[i],g=this.g;
    p.happy=true;p.yaw=facing(g.hero.x-p.x,g.hero.z-p.z);
    g.sound('otter',p,'',i);this.lastCall=g.now;p.next=0;p.route=[];
  }
  call(){
    const g=this.g;
    if(g.inBattle||g.hero.mode!=='ground'||g.festival.race)return false;
    if(this.guiding>=0){
      if(!this.frightened)return false;
      if(distance(this.kits[this.guiding],g.hero)>7.5){g.sound('note',g.hero,'它听不清，靠近一点敲碗');return false;}
      this.frightened=false;this.hello(this.guiding);g.sound('note',g.hero,'小脚步又跟上来了');return true;
    }
    const p=this.kits.find(p=>!this.rescues.includes(p.id)&&distance(p,g.hero)<4.66&&Math.abs(p.y-g.hero.y)<2);
    if(!p)return false;
    this.guiding=p.id;this.frightened=false;this.hello(p.id);g.target=null;
    g.festival.say(otters[p.id],'啾！啾啾！　它听得懂碗声，慢一点把它带回小窝吧。');
    return true;
  }
  release(){
    if(this.guiding<0)return;
    const i=this.guiding,k=this.kits[i],p=this.origin[i];
    Object.assign(this.g.world.places.get(p.id)!,p);
    this.guiding=-1;this.frightened=false;
    Object.assign(k,{x:p.x,y:p.y,z:p.z,pace:0,happy:false,next:0,route:[]});
  }
  context(p:Place){
    const id=Number(p.id.slice(-1));
    if(p.kind==='lost'){
      if(this.rescues.includes(id))return '';
      if(this.guiding===id)return this.frightened?'敲碗安抚'+p.title:'摸摸'+p.title;
      if(this.guiding<0)return '呼唤走丢的'+p.title;
    }
    if(p.kind==='nest'){
      if(this.guiding===id)return '带'+otters[id]+'进窝';
      if(this.rescues.includes(id))return this.g.save.picnic.pet===id?'让'+otters[id]+'回窝':'带'+otters[id]+'散步';
      return '看看窝里的线索';
    }
    return '';
  }
  interact(p:Place){
    const i=Number(p.id.slice(-1)),g=this.g;
    if(p.kind==='lost'){
      if(this.guiding===i&&!this.frightened)this.hello(i);
      else this.call();
      return true;
    }
    if(p.kind!=='nest')return false;
    if(this.rescues.includes(i)){
      g.commit('pet',{type:'pet',id:g.save.picnic.pet===i?-1:i});return true;
    }
    if(this.guiding!==i){
      g.festival.say('小窝旁的牌子',otters[i]+'还没回家。循着小脚印找找它，再敲一下碗。');
      if(this.guiding<0)g.target='kit'+i;
      return true;
    }
    if(this.frightened||distance(this.kits[i],p)>4.5){
      g.sound('note',p,this.frightened?'回头接它，走近敲碗':'等它走到小窝旁，再送它进去');return true;
    }
    g.commit(p.id,{type:'rescue',id:i},o=>{
      if(!o.ok)return;
      this.guiding=-1;g.target=null;this.hello(i);
      g.festival.say(otters[i],'它把两颗蜜果推给你，又爬到你脚边。它愿意一起去找藏起来的东西了。');
      g.sound('routeWin',p);
    });return true;
  }
  // Try the near shoulder first. Sample the short walk from the player so
  // a recalled pet never appears in a wall, over a cliff or across a creek.
  private shoulder(k:Otter){
    const g=this.g,h=g.hero,w=g.world;
    for(const radius of [1.48,1.02,.78])for(const offset of [1.9,-1.9,.91,-.91,2.63,-2.63,0,Math.PI]){
      const a=h.yaw+offset,dx=Math.sin(a)*radius,dz=Math.cos(a)*radius;
      let x=h.x,z=h.z,y=h.y,clear=true;
      for(let i=1;i<=4;i++){
        x=h.x+dx*i/4;z=h.z+dz*i/4;
        const floor=w.floor(x,z,y,g.save.groveBridge);
        if(!g.festival.safeFloor({x,z})||Math.abs(floor-y)>.46||
           w.nearby(x,z).some(p=>solidAt(p,floor)&&Math.hypot(x-p.x,z-p.z)<p.c+.22)){
          clear=false;break;
        }
        y=floor;
      }
      if(clear&&!g.festival.inhabitants.some(p=>distance(p.p,{x,z})<.89)&&
         !g.visitors.some(p=>Math.abs(p.y-y)<1.32&&distance(p,{x,z})<1.07)){
        Object.assign(k,{x,z,y,route:[],next:0,yaw:a+Math.PI});
        return true;
      }
    }
    return false;
  }
  private follow(k:Otter,dt:number,escort:boolean){
    const g=this.g,h=g.hero,d=distance(k,h);
    if(!escort&&(d>18||this.lastPet!==k.id)&&h.mode==='ground'){
      if(this.shoulder(k))this.lastPet=k.id;
      return;
    }
    if(escort&&(d>13||g.inBattle&&g.now-this.lastCall>2)&&!this.frightened){
      this.frightened=true;k.happy=false;g.sound('otter',k,'',k.id);g.sound('note',k,otters[k.id]+'停下来了。靠近敲碗，它就会安心');
    }
    if(h.mode!=='ground'||this.frightened&&escort)return;
    if(d<.58&&h.speed<.06){this.shoulder(k);return;}
    if(!escort&&g.visitors.some(p=>Math.abs(p.y-k.y)<1.32&&distance(k,p)<.934)){
      // The player may have changed their answer while the kit waited.
      // Pick a safe shoulder using the same ground tests as a recall.
      if(this.shoulder(k))return;
    }
    if(d<1.42)return;
    if(g.now>=k.next){
      k.next=g.now+.47;
      const dx=h.x-k.x,dz=h.z-k.z;
      const beside={x:h.x-dx/d*1.04,z:h.z-dz/d*1.04};
      k.want=beside;
      k.route=findTrail(g.world,k,beside,{bridge:g.save.groveBridge,rift:g.save.rift,visitors:escort?undefined:g.visitors}).slice(1);
    }
    const goal=k.route[0];
    if(!goal)return;
    const r=distance(goal,k);
    if(r<.085){k.route.shift();return;}
    const pace=escort?Math.min(4.45,1.15+d*.66):Math.min(6.75,1.45+d*.89);
    const amount=Math.min(pace*dt,r);
    k.yaw=facing(goal.x-k.x,goal.z-k.z);
    const x=k.x+Math.sin(k.yaw)*amount,z=k.z+Math.cos(k.yaw)*amount;
    // If furniture appeared partway through a stride, replan immediately.
    if(!escort&&g.visitors.some(p=>Math.abs(p.y-k.y)<1.32&&distance(p,{x,z})<.93)){
      k.next=0;k.route=[];return;
    }
    k.x=x;k.z=z;
    k.y=g.world.floor(k.x,k.z,k.y,g.save.groveBridge);
    k.pace=pace;k.step+=amount*3.72;
  }
  tick(dt:number){
    const g=this.g,h=g.hero;
    for(const k of this.kits){
      const p=g.world.places.get('kit'+k.id)!,nest=g.world.places.get('nest'+k.id)!;
      k.pace=0;
      const done=this.rescues.includes(k.id);
      if(done&&k.id!==this.follower){
        k.x=nest.x;k.z=nest.z;k.y=nest.y+.109;k.atHome=true;k.happy=true;
      }else if(k.id===this.follower){
        k.atHome=false;k.happy=!this.frightened;
        this.follow(k,dt,this.guiding>=0);
      }else if(!done){k.x=p.x;k.z=p.z;k.y=p.y;}
      if(!k.pace&&distance(k,h)<6)k.yaw=facing(h.x-k.x,h.z-k.z);
      if(this.guiding===k.id){p.x=k.x;p.y=k.y;p.z=k.z;}
      if(!done&&this.guiding<0&&distance(k,h)<16&&g.now-this.lastWhisper>22&&!g.inBattle&&!g.festival.race&&!g.activity){
        g.sound('otter',k,'',k.id);g.sound('note',k,'草里有一只小汤团獭。走近敲碗试试');
        this.lastWhisper=g.now;
      }
    }
    if(this.follower>=0&&this.guiding<0&&!g.inBattle&&!g.activity&&!g.festival.race&&g.now-this.lastTreasure>23&&!g.heard){
      const hint=g.places.find(p=>['memory','cache','chest'].includes(p.kind)&&distance(p,h)<29&&g.context(p)&&(p.id!=='chest5'||g.save.won));
      if(hint){
        g.heard=hint;g.heardUntil=g.now+8;this.lastTreasure=g.now;this.hello(this.follower);
        g.sound('note',h,otters[this.follower]+'闻到了'+hint.title+'的气味');
      }
    }
  }
}
