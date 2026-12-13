import type {Adventure,Controls} from './simulation.ts';
import {distance,deltaAngle,facing} from './world.ts';

export const hideouts=[
  {name:'米粒',place:'蜜果坡',x:12.7,z:-43.4,beat:1.8,line:'我藏得可好啦。是肚子太亮了。'},
  {name:'卷叶',place:'晒架边',x:16.6,z:-30.6,beat:1.5,line:'别抖被子！我才刚把梦晒暖。'},
  {name:'眨眨',place:'花门西',x:-3.6,z:-25.1,beat:2.1,line:'你眨眼的时候，我偷偷眨了两下。'}
] as const;
const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
const reach=3;

export class Fireflies {
  private g:Adventure;
  private expires=0;
  private calm=0;
  private shyUntil=0;
  private cooldown=0;
  target=-1;
  trust=0;
  last=-1;
  joined=-100;
  constructor(g:Adventure){this.g=g;}
  private get available(){
    const g=this.g;
    return g.save.picnic.dusk&&g.save.picnic.flies.length<3&&!g.inBattle&&!g.activity&&!g.festival.race&&
      g.hero.mode==='ground'&&distance(g.hero,{x:5,z:-35})<22;
  }
  get range(){return this.target<0?Infinity:distance(this.g.hero,hideouts[this.target]);}
  get shy(){return this.shyUntil>this.g.now;}
  get flash(){
    return this.target>=0&&this.range<=reach&&!this.shy&&this.calm%hideouts[this.target].beat>=.64&&
      this.calm%hideouts[this.target].beat<1.31;
  }
  get status(){return {target:this.target,trust:this.trust,flash:this.flash,shy:this.shy,distance:this.range};}
  private select(id:number){
    if(this.target===id)return;
    this.target=id;this.trust=this.calm=this.shyUntil=0;
  }
  private closest(){
    let best=-1,min=Infinity;
    for(const [i,p] of hideouts.entries()){
      if(this.g.save.picnic.flies.includes(i))continue;
      const d=distance(this.g.hero,p);
      if(d<min){min=d;best=i;}
    }
    return best;
  }
  ping(){
    const g=this.g;
    if(!this.available||g.pending.has('firefly'))return false;
    this.select(this.closest());
    g.heard=null;
    this.expires=g.now+16;
    const p=hideouts[this.target];
    if(this.flash&&!g.busy)this.welcome();
    else if(this.range<=reach&&this.calm>0)this.startle();
    else g.sound('listenTone',p,'',this.target);
    return true;
  }
  private startle(){
    this.shyUntil=this.g.now+.84;this.calm=0;
    this.trust=Math.max(0,this.trust-.18);
  }
  private welcome(){
    const g=this.g,id=this.target,p=hideouts[id];
    this.trust=1;
    if(g.pending.has('firefly')||g.now<this.cooldown)return;
    this.cooldown=g.now+1;
    g.commit('firefly',{type:'firefly',id},o=>{
      if(!o.ok)return;
      this.last=id;this.joined=g.now;this.select(-1);
      const n=o.state.picnic.flies.length;
      g.sound('dialogue',p,p.name+'｜'+p.line);
      g.sound(n===3?'routeWin':'listenTone',p,'',id);
      g.sound('note',p,(n===3?'三盏花灯靠岸了 · 回营地看灯吧':'晚萤 '+n+' / 3 · 敲碗找下一只')+'　蜜果 +1');
    });
  }
  tick(dt:number,input:Controls){
    const g=this.g;
    if(!this.available){this.select(-1);this.expires=0;return;}
    if(g.pending.has('firefly'))return;
    const id=this.closest();
    if(distance(g.hero,hideouts[id])<=reach){
      this.select(id);this.expires=g.now+4;
      if(g.busy||Math.hypot(input.x,input.z)>.12){
        if(g.busy||input.sprint)this.startle();
        this.calm=0;this.trust=Math.max(0,this.trust-dt*.52);return;
      }
      if(this.shy)return;
      const was=this.flash;
      this.calm+=dt;
      if(!was&&this.flash)g.sound('listenTone',hideouts[id],'',id);
      this.trust+=dt/(hideouts[id].beat*2);
      if(this.trust>=1-1e-6)this.welcome();
    }else{
      this.trust=this.calm=0;
      if(g.now>=this.expires||g.save.picnic.flies.includes(this.target))this.select(-1);
    }
  }
  hint(touch:boolean){
    const g=this.g,p=hideouts[this.target],bowl=touch?'点碗':'按 G';
    if(!this.available)return '';
    if(!p)return g.near?.id==='camp'?bowl+'寻找晚萤 · '+g.save.picnic.flies.length+'/3':'';
    if(this.range>reach){
      const angle=deltaAngle(g.cameraYaw,facing(p.x-g.hero.x,p.z-g.hero.z));
      return '晚萤 · '+p.place+'　'+arrows[(Math.round(angle/(Math.PI/4))+8)%8]+' '+Math.round(this.range)+' 米';
    }
    if(this.shy)return p.name+'吓了一跳 · 先别动';
    const pct=Math.min(100,Math.floor(this.trust*100));
    return p.name+' '+pct+'% · '+(this.flash?'亮啦！'+bowl:this.calm?'等它或趁亮敲碗':'停步等它靠近');
  }
}
