import type {Adventure} from './simulation.ts';
import {festivalOrder} from './characters.ts';
import type {Place,Point} from './world.ts';
import {distance,facing,waterY,clamp} from './world.ts';
import {walkingTrail} from './pedestrians.ts';
import {maxStamina} from './save.ts';
import {directions,flow,keepsakes,score,voices,tableSetting} from './supper.ts';
import {rollCall,tableTime} from './homecoming.ts';
import {millSide} from './mill.ts';
import {destination,skyRings,viaRiver} from './guidance.ts';
import {PostalPace,postalGateHeight,postalGateRadius,postalStamp,postalStampRadius,postalStampStamina,type PostalRace} from './postal.ts';

const trails:Record<string,[number,number][]>={
  moomoo:[[5.8,-43.7],[4.51,-41.25],[3.55,-39.5],[2.45,-41.4],[4.6,-42.9]],
  guoguo:[[12.4,-40.8],[11.1,-38.13],[8.3,-37.1],[8.01,-40.4],[10.3,-41.1]],
  huhu:[[173,219.03],[170.15,221.18],[167.3,219.4],[170,218.5]]
};
const locations:Record<string,[number,number]>={
  camp:[3,-44],crag:[-181,102],grove:[-193,240],wind:[176,224.5],bell:[5,414]
};
const names:Record<string,string>={camp:'溪边营地',crag:'水车磨坊',grove:'苔林双铃',wind:'风口山脚',bell:'山顶钟庭'};
// One voice per place setting, then the cook gives away the last spoonful.
const dinnerSpeech=[
  ['阿鼠','这封信走得可真远。收件人，石鼓。麻烦您在这儿按个手印！'],
  ['石鼓','我的碗……谁把缺的那一块补上了？'],
  ['奶蛋','我扶着碗，奶蛙抹的金漆。阿鼠……你尾巴上还有一点。'],
  ['阿斑','我数过了，碗上四个小手印。还差一个大的。'],
  ['奶蛙','把手给我。好啦！明年换你来敲第一声。'],
  ['哞哞','手先别收回去呀。来，锅底最后一勺，归你了。']
] as const;
// Heard only when replaying supper after all eight relatives have returned.
const reunionSpeech=[
  ['栗芽','我数了两遍，大家都有碗。石鼓，你怎么还往旁边挪呀？'],
  ['石鼓','我坐的这儿……从前是个空位。每年都有人摆一只蓝碗。'],
  ['砂砾','嗯，桌子接长了两回，那只碗一寸也没挪过。'],
  ['石鼓','那我挪一挪，咱们就又有一个空位了。'],
  ['绯灯','小蛙，你看！大家的灯都往河边去了。'],
  ['奶蛙','我给它们指的路。万一今晚，还有人找不到家呢？']
] as const;
interface Resident {p:Place;leg:number;wait:number}
export class Festival {
  g:Adventure;
  inhabitants:Resident[]=[];
  race:PostalRace|null=null;
  private postalPace?:PostalPace;
  private postalFinishUntil=0;
  private postalStarted=0;
  get postalRunner(){
    if(this.race)return this.race.rival;
    return this.g.now<this.postalFinishUntil?this.postalPace?.sample(this.g.now-this.postalStarted):undefined;
  }
  ringIndex=0;lift=0;usedLift=false;
  signalTime=-100;trail:Point[]=[];
  private trailFor='';private nextTurn=1;private recheck=0;
  private stuck=0;private reminder=-100;
  // Walkable waypoints take priority over a straight line while the bowl is
  // singing. A landmark behind a waterfall should not send the player into it.
  via(p:Place):Point{
    if(this.g.now-this.signalTime>=10||this.g.inBattle||this.g.activity||this.trailFor!==p.id)return p;
    return this.nextTurn<this.trail.length-1?this.trail[this.nextTurn]:p;
  }
  moving(dt:number,x:number,z:number,effort:number){
    const g=this.g,h=g.hero;
    if(effort<.4||h.mode!=='ground'||g.busy||g.inBattle||g.activity||this.race||distance(h,{x,z})>dt*.59){
      this.stuck=0;return;
    }
    this.stuck+=dt;
    if(this.stuck<.58||g.now-this.reminder<9)return;
    this.stuck=0;this.reminder=g.now;
    if(g.world.data.platforms.some(p=>p.climb&&Math.abs(distance(p,h)-p.r)<1.5&&h.y<p.top-.45)){
      g.sound('note',h,'靠近岩壁跳一下，再向上爬');return;
    }
    this.signalTime=g.now;this.trace();
    if(this.trail.length>1){
      g.sound('listenTone',h,'',1);g.sound('note',h,'跟着地上的光点绕过去');
    }
  }
  melodyStart=-100;melodyBeat=0;flash=-1;flashEnd=0;
  hintUntil=0;hint='';banter=new Set<string>();
  feastStart=-100;feastBeat=0;feast=false;reunion=false;lastReunion=false;
  ringing=false;ringStart=-100;private answered=0;
  get scene(){return this.ringing||this.feast;}
  get ringAge(){return this.g.now-this.ringStart;}
  get stillAtBell(){return this.g.save.won&&!this.a.invited;}
  lastNpc='';line=0;
  constructor(g:Adventure){
    this.g=g;
    for(const p of g.places)if(p.kind==='guide')this.inhabitants.push({p,leg:0,wait:1+this.inhabitants.length*1.3});
  }
  get quest(){return destination(this.g);}
  objective(){return this.g.sail.active?this.quest:viaRiver(this.g,this.quest);}
  get a(){return this.g.save.supper;}
  knownWorkshops=():readonly string[]=>[];
  get locations(){
    const s=this.g.save;
    const unlocked=['camp',...s.stones,...(s.won?['bell']:[]),...this.a.rest];
    const visits=this.knownWorkshops().map(id=>this.g.world.places.get(id)).filter(p=>p?.kind==='workshop');
    return unlocked.map(id=>({id,title:names[id]||(['西桥','东桥','枫坡','西邮路','上游','暖坡','飞岩','岩洞外'][Number(id.slice(-1))]+'汤摊')})).concat(visits.map(p=>({id:p!.id,title:p!.title})));
  }
  stopRace(){
    if(!this.race)return;
    this.race=null;this.postalFinishUntil=0;
    this.g.sound('note',this.g.hero,'飞信接力已结束。回邮筒旁再出发');
  }
  walkNeighbors(dt:number){
    const {hero:h,world:w}=this.g;
    for(const n of this.inhabitants){
      const {p}=n;
      if(distance(h,p)<(this.g.cart.active?4.55:3.25)||this.feast)continue;
      if(n.wait>0){n.wait-=dt;continue;}
      const route=trails[p.id],goal=route[(n.leg+1)%route.length];
      const x=goal[0]-p.x,z=goal[1]-p.z,r=Math.hypot(x,z);
      if(r<.02){n.wait=2.4+n.leg%3;n.leg=(n.leg+1)%route.length;continue;}
      const stride=Math.min(1,dt*(p.id==='huhu'?1.22:.72)/r);
      p.x+=x*stride;p.z+=z*stride;p.y=w.ground(p.x,p.z);
    }
  }
  safeTravel(id:string){
    const g=this.g;
    if(g.inBattle||g.hero.mode!=='ground'||this.race||g.busy||g.activity||g.wildlife.guiding>=0||this.a.parcel==='carrying')return false;
    if(!this.locations.some(d=>d.id===id))return false;
    let dest:Point;
    const arrival=g.world.places.get(id);
    if(arrival?.kind==='workshop'){
      const entry=g.world.data.village.find(p=>p.tag===id);
      if(!entry)return false;
      this.travel(arrival,true,entry);
      g.checkpoint(true);return true;
    }
    if(locations[id]){const [x,z]=locations[id];dest={x,z};}
    else{
      const p=g.world.places.get(id)!;
      const points=Array.from({length:16},(_,i)=>({x:p.x+Math.sin(i*.3927)*2.22,z:p.z-Math.cos(i*.3927)*2.22}));
      const safe=points.find(q=>!g.world.deep(q.x,q.z)&&!g.world.nearby(q.x,q.z).some(o=>distance(o,q)<o.c+.43));
      if(!safe)return false;
      dest=safe;
    }
    this.travel(dest);g.checkpoint(true);
    return true;
  }
  private travel(p:Point,ring=true,entry?:Point){
    const g=this.g;
    g.wildlife.release();this.signalTime=-100;g.heard=null;g.target=null;g.combat.clear();
    g.teleport(p);g.hero.speed=0;g.hero.clip='Idle';g.invincible=1;
    g.hero.yaw=entry?facing(entry.x-p.x,entry.z-p.z):0;
    g.pulses=[];g.seeds=[];g.near=undefined;
    g.sound('travel',g.hero,entry?'workshop':'',g.hero.yaw);
    if(ring)g.sound('bell',g.hero);
  }
  say(who:string,line:string,p:Point=this.g.hero){
    this.g.sound('dialogue',p,who+'｜'+line);
  }
  guide(p:Place){
    const g=this.g,s=g.save,a=this.a;
    if(p.id!==this.lastNpc){this.line=0;this.lastNpc=p.id;}
    let lines:string[];
    if(p.id==='moomoo'){
      lines=a.dinner?['今早他来帮我洗碗。洗了五只，打碎了六块肥皂。','他把凳子往里挪了挪。现在，谁都不用挤啦。']:
        a.invited?['听见碗里哗啦啦了？他先替大家盛了汤。快去桌边！']:
        g.save.won?['去山顶敲一下饭铃。他听见了，就认得回家的路。']:
        g.save.opened.includes('chest0')?['饭铃节，一人敲一下碗报平安。那晚我只听见了四声。','水车、苔林和风口，三处回响石还记得那天的事。']:
        ['回家一个，就敲一下碗报平安。那晚只响了四声。你去对岸找找阿鼠的饭帖吧。','蓝碗的主人呀？涨水那天，他把你们四个小不点儿全装进了碗里。','在外头迷路了就敲碗，家里的声音能给你带一段路。'];
      if(!a.intro)g.commit('intro',{type:'intro'});
    }else if(p.id==='huhu'){
      lines=s.stones.includes('wind')?['翅膀也能敲碗。滑翔时试试，每次离地有一回上升气流。']:
        ['抓住岩壁往上爬。爬到顶，跳起再跳，穿过两道风环。','我在南边放了起跳台，撞着石头了就回那儿，能重新搭风。'];
    }else{
      lines=a.parcel==='served'?['桥工说，你送的汤没洒出一滴。真是的，他才不会用勺子呢。']:
        ['北边暖汤埠的饭好了。把热汤捎给断桥的桥工，就能拿三束藤修桥。','蜜果吃一个就够了。给奶蛋留两颗，他说自己不饿，那就是饿得要命。'];
    }
    this.say(p.title,lines[this.line++%lines.length],p);
  }
  context(p:Place):string{
    const a=this.a,g=this.g;
    if(p.kind==='table')return a.invited?(a.dinner?'再开一席':'敲碗开饭'):'看看第五只碗';
    if(p.kind==='notice')return '读'+p.title;
    if(p.kind==='launch')return '抓住岩壁';
    if(p.kind==='score')return a.song===score.length?'和阿斑合奏':a.heard?'再听回家歌':'听林间的回家歌';
    if(p.kind==='voice')return '敲'+p.title;
    if(p.kind==='spout'){
      const i=Number(p.id.slice(-1)),side=millSide(p,g.hero);
      if(i<flow(a))return '听流水';
      if(side===undefined)return '走到碗边一块箭头踏板';
      return side===a.spouts[i]?'试水 · 朝'+directions[side]:'把碗口朝'+directions[side]+'扳过来';
    }
    if(p.kind==='bridge'&&a.parcel==='carrying')return '把热汤交给桥工';
    if(p.kind==='rest')return g.inBattle?'脱战后喝汤':a.rest.includes(p.id)?'喝一碗热汤':'点灯喝汤';
    if(p.kind==='cache')return a.memories.includes(Number(p.id.slice(-1)))?'':'听石环里的旧事';
    if(p.kind==='errand')return a.parcel==='none'?'帮忙送一份热汤':'';
    if(p.kind==='post')return this.race?'重新发信':a.best?'再和阿鼠赛一趟':'和阿鼠赛跑';
    if(p.kind==='memory')return a.lookout?'':'拾起半张收据';
    if(p.kind==='bell'&&g.save.won&&!a.invited)return '敲响饭铃，一起回家';
    return '';
  }
  private strike(p:Place){
    const g=this.g,id=Number(p.id.slice(-1));
    this.flash=id;this.flashEnd=g.now+.52;
    g.sound('listenTone',p,p.title,id);
    if(!this.a.heard){this.say('阿斑','先来谱架旁听一遍。记不住音高，就看看哪个碗在亮。',p);return;}
    if(this.a.song<score.length)g.commit('voice',{type:'note',voice:id},o=>{
      if(o.ok&&o.state.supper.song===score.length)g.sound('routeWin',p);
    });
  }
  private listen(){
    const g=this.g;
    if(!this.a.heard)g.commit('music',{type:'readMusic'});
    this.melodyStart=g.now+.15;this.melodyBeat=0;
    this.say('阿斑','水、风、叶，最后又是水。听！一首从家门口出发，又回到家的歌。');
  }
  private tune(p:Place,water=false){
    const index=Number(p.id.slice(-1)),g=this.g;
    if(g.hero.mode!=='ground')return;
    const wet=flow(this.a);
    if(index<wet){
      if(!water)this.say('奶蛋','这儿通了。听见咕噜咕噜没有？是水，绝对不是我的肚子。',p);
      return;
    }
    const side=water?undefined:millSide(p,g.hero);
    if(!water&&side===undefined){
      g.sound('note',p,'站上碗边的箭头，再把碗口朝你扳过来');
      return;
    }
    if(side===this.a.spouts[index]){
      g.sound('note',p,index>wet?'这只碗还没接到上游的水':'水从这一侧漏了。看看铜槽通往哪儿');
      return;
    }
    g.commit(p.id,{type:'orient',index,water,side},o=>{
      if(o.ok)g.sound(flow(o.state.supper)===3?'routeWin':flow(o.state.supper)>wet?'listenTone':'bowl',p,'',0);
    });
  }
  hose(){
    const p=this.g.world.places.get('spout'+flow(this.a));
    if(p&&distance(p,this.g.hero)<=3.6&&Math.abs(p.y-this.g.hero.y)<2)this.tune(p,true);
  }
  ping(){
    const g=this.g,h=g.hero;
    if(h.mode==='glide'&&g.save.stones.includes('wind')&&!this.usedLift){
      this.usedLift=true;this.lift=1.28;g.sound('glide');g.sound('note',h,'风石回响 · 再飞一程');return;
    }
    if(g.wildlife.call()){g.sound('bowl');this.trace();this.signalTime=g.now;return;}
    if(g.near?.kind==='voice'){this.strike(g.near);return;}
    if(g.near?.kind==='score'){this.listen();return;}
    if(g.near&&(g.near.kind==='table'&&this.a.invited||g.near.kind==='bell'&&this.stillAtBell)){this.interact(g.near);return;}
    g.sound('bowl');this.signalTime=g.now;
    if(g.fireflies.ping()){this.trace();return;}
    const hidden=g.places.filter(p=>['cache','memory','chest'].includes(p.kind)&&distance(h,p)<(g.save.picnic.charm===0?52:36)&&g.context(p)&&!(p.id==='chest5'&&!g.save.won)).sort((a,b)=>distance(h,a)-distance(h,b))[0];
    if(hidden){g.heard=hidden;g.heardUntil=g.now+9;g.sound('listen',h,hidden.title);}
    this.trace();
  }
  trace(){
    const g=this.g,h=g.hero,to=this.objective();
    const goal=to.id==='lookout'?{x:to.x,z:to.z-4.64}:to;
    const path=walkingTrail(g,goal);
    this.trail=path.length?path:h.mode==='glide'?[{x:h.x,z:h.z},{x:goal.x,z:goal.z}]:[];
    this.trailFor=to.id;this.nextTurn=1;this.recheck=g.now+.36;
  }
  private followSignal(){
    const g=this.g,h=g.hero;
    if(g.now-this.signalTime>=10||g.inBattle||g.activity)return;
    while(this.nextTurn<this.trail.length-1){
      const turn=this.trail[this.nextTurn],start=this.trail[this.nextTurn-1];
      if(distance(h,turn)>=Math.min(.53,.46*distance(start,turn)))break;
      this.nextTurn++;
    }
    // A bank can be narrower than half a second of walking. Change the
    // guide as we clear it, before the next footstep turns back onto the deck.
    if(g.now<this.recheck){
      if((this.trailFor==='crossing'||this.trailFor==='ford')&&this.trailFor!==this.objective().id)this.trace();
      return;
    }
    this.recheck=g.now+.53;
    if(this.trailFor!==this.objective().id){this.trace();return;}
    const a=this.trail[this.nextTurn-1],b=this.trail[this.nextTurn];
    if(!a||!b)return;
    const dx=b.x-a.x,dz=b.z-a.z,n=dx*dx+dz*dz;
    const t=((h.x-a.x)*dx+(h.z-a.z)*dz)/Math.max(.01,n);
    if(t>1.01||t<-.35||Math.hypot(h.x-a.x-t*dx,h.z-a.z-t*dz)>1.55)this.trace();
  }
  interact(p:Place):boolean{
    const g=this.g,h=g.hero,a=this.a;
    switch(p.kind){
      case 'guide':this.guide(p);return true;
      case 'table':
        if(!a.invited){
          const door=g.field&&!g.save.voyage.pages[1]?.reply&&!g.save.won&&!g.save.opened.includes('chest0')&&!g.save.stones.length;
          if(!a.intro)g.commit('intro',{type:'intro'});
          this.say('奶蛙',door?'四只小碗，一只大碗。咦？我还没进屋呢，谁在里面喊我回来啦？':
            g.save.won?'得去山上敲一声饭铃，他才肯下来。':
            g.save.opened.includes('chest0')?'饭帖说的那双大手，正好握得住这只碗。':'四只小的，一只大的。碗底有阿鼠的字！“饭帖藏在对岸木匣里。”');
          if(g.target==='table')g.target=null;
        }else if(g.inBattle||h.mode!=='ground'||g.busy){
          g.sound('note',h,'先回到安全的地面吧');
        }else this.startFeast();
        return true;
      case 'bell':
        if(!g.save.won||a.invited)return false;
        if(g.inBattle||h.mode!=='ground'||g.busy){g.sound('note',p,'在钟下站稳，再敲饭铃');return true;}
        this.ringing=true;this.ringStart=g.now;this.answered=0;
        g.combat.clear();g.dancing=false;g.seeds=[];g.pulses=[];g.heard=null;
        h.speed=0;h.clip='Idle';g.near=undefined;
        this.say(g.profile.name,'一、二、三、四。我们都到家了。石鼓，轮到你啦！');
        return true;
      case 'notice':
        if(p.id==='homePost'&&g.save.mail.sent){
          if(!g.save.mail.read)g.commit('readMail',{type:'readMail'});
          this.say('石鼓的手印',g.save.mail.word===0?'“我走得慢，能不能替我把汤吹凉一点？” 信纸一直垂到了地上。':'“没晚。我坐在钟下，一直能闻见你们煮的米。” 末尾印着一颗好大的米粒。');
          if(g.target===p.id)g.target=null;
          return true;
        }
        if(p.id==='mill')this.say('磨坊木牌',flow(a)===3?'有水了！看水轮把一槽水接过去。':'顺着铜槽找到下一只碗。站在槽头的箭头上，朝自己扳动碗口。奶蛙也能在来水的碗边用战技引水。');
        else if(g.save.opened.includes('chest0'))this.say('阿鼠的歪字','要寄回信的话，顺着木匣往北走。瀑布旁有两盏红灯，钻过石洞就是邮局。');
        else this.say('阿鼠的歪字','急！过溪踏石往北，有封信在木匣里。请找出收件人。署名，绝对不是阿鼠。');
        return true;
      case 'post':
        if(g.inBattle||h.mode!=='ground')return true;
        this.startRace(p);return true;
      case 'errand':
        g.commit('parcel',{type:'parcel'},o=>{if(o.ok)g.target='bridge';});return true;
      case 'bridge':
        if(a.parcel!=='carrying')return false;
        g.commit('serve',{type:'serve'},o=>{if(o.ok&&g.save.groveBridge)g.target=null;});return true;
      case 'rest':
        if(g.inBattle){g.sound('note',p,'先等风平浪静，再来喝一碗');return true;}
        if(!a.rest.includes(p.id))g.commit(p.id,{type:'rest',id:p.id});
        else g.sound('note',p,'喝完一碗汤，全队恢复了');
        g.party.restore();g.saveParty();h.stamina=maxStamina(g.save);g.sound('meal',p);g.checkpoint(true);return true;
      case 'memory':
        g.commit(p.id,{type:'lookout'},o=>{
          if(!o.ok)return;
          this.say('收据','蓝釉海碗，补口一处。修理费，五个人一起吃顿饭。体力上限 +6');g.sound('collect',p);
        });
        return true;
      case 'cache': {
        const i=Number(p.id.slice(-1));
        g.commit(p.id,{type:'memory',index:i},o=>{
          if(!o.ok)return;
          const [name,speaker,line]=keepsakes[i];this.say(speaker,'「'+name+'」'+line);g.sound('resonate',p,'',1);h.stamina=maxStamina(o.state);
        });
        return true;
      }
      case 'spout': this.tune(p);return true;
      case 'voice':this.strike(p);return true;
      case 'score':
        if(a.song===score.length){g.duet.start(p);if(g.duet.active&&g.target===p.id)g.target=null;}
        else this.listen();
        return true;
      case 'launch':
        if(h.mode!=='ground'||g.busy)return true;
        if(h.stamina<38){h.stamina=maxStamina(g.save);g.sound('note',h,'借一口山风，体力充足');}
        if(distance(g.world.data.platforms[1],h)>6.6){g.sound('note',h,'再贴近一点岩壁，跳跃就能攀爬');return true;}
        g.locomotion(0,{x:0,z:0,sprint:false,press:new Set(['jump'])});return true;
    }
    return false;
  }
  ringTick(skip:boolean){
    const g=this.g,t=this.ringAge;
    if(g.pending.has('invite'))return;
    if(this.answered<4&&t>=rollCall.start+this.answered*rollCall.step){
      // The four notes learned in the grove come back, in the same order.
      const tone=score[this.answered++];
      g.sound('listenTone',g.hero,voices[tone],tone);
      g.sound('safeHome',g.hero,'',this.answered);
    }
    if(this.answered===4&&t>=rollCall.answer){
      // The four notes are free to ring beneath the leader's voice. Wait for
      // the last syllable before the fifth note answers, unless the player skips.
      if(!skip&&g.dialogueActive()){this.ringStart+=1/60;return;}
      this.answered++;
      g.sound('bell',g.world.places.get('bell')!);
      this.say('石鼓','第五声……石鼓，平安。');
    }
    if(!(skip&&t>.72)){
      if(t<rollCall.end)return;
      if(g.dialogueActive()){this.ringStart+=1/60;return;}
    }
    const position={x:4.29,z:-40.83};
    g.commit('invite',{type:'invite',position},o=>{
      this.ringing=false;
      if(!o.ok&&!o.state.supper.invited)return;
      this.travel(position,false);g.hero.yaw=.72;g.sound('facePath',g.hero,'',.72);g.checkpoint(true);
      this.say('石鼓','蓝碗还在。咦，里头盛的是……汤？');
    });
  }
  startFeast(){
    const g=this.g;
    this.feast=true;this.feastStart=g.now;this.feastBeat=0;
    this.reunion=this.a.dinner&&festivalOrder.every(id=>g.party.state.unlocked.includes(id));
    g.checkpoint(true);this.travel({x:4.35,z:-40.37},false);g.hero.yaw=facing(1.75,1.42);
    g.party.restore();g.saveParty();g.sound('meal');g.dancing=true;
  }
  private endFeast(){
    const g=this.g;
    if(g.pending.has('dinner'))return;
    const finish=(ok:boolean)=>{
      this.lastReunion=this.reunion;
      this.feast=false;this.reunion=false;g.dancing=false;g.hero.clip='Idle';g.near=undefined;
      g.checkpoint(true);
      if(ok)g.sound('credits',g.hero,'',tableSetting(this.a));
    };
    // A phone can leave the foreground in the middle of the scene. Mark
    // completion on the final line or an explicit skip, never on entry.
    if(this.a.dinner)finish(true);
    else g.commit('dinner',{type:'dinner'},o=>finish(o.ok||o.state.supper.dinner));
  }
  feastTick(skip:boolean){
    const g=this.g,t=g.now-this.feastStart;
    if(skip&&t>.62){this.endFeast();return;}
    const cue=this.feastBeat<dinnerSpeech.length?this.feastBeat*tableTime.step:tableTime.end;
    if(this.feastBeat&&t>=cue&&g.dialogueActive()){this.feastStart+=1/60;return;}
    if(t>=tableTime.end){this.endFeast();return;}
    if(t>=this.feastBeat*tableTime.step&&this.feastBeat<dinnerSpeech.length){
      if(this.reunion){
        const [who,line]=reunionSpeech[this.feastBeat++];
        this.say(who,line);g.hero.clip='Groove';return;
      }
      let [who,line]:readonly [string,string]=dinnerSpeech[this.feastBeat++];
      if(this.feastBeat===2&&g.save.mail.sent){
        line=g.save.mail.word===0?'汤凉得刚好。你们真的……等我吃饭了。':'我照着纸船上的地址走，果然一粒米都没走错。';
      }
      if(this.feastBeat===3&&this.a.memories.length===8){
        line='八样旧物，连你垫桌脚的石片都在。这次，桌脚我来补。';
      }
      if(this.feastBeat===4&&this.a.lookout)line='我找到那张收据了。修碗费，五个人吃顿饭。今天正好付清。';
      if(this.feastBeat===5&&this.a.parcel==='served')line='桥工托我也给你捎碗汤。慢点儿，今年谁都不赶路。';
      if(this.feastBeat===5&&this.a.lookout&&this.a.parcel!=='served')line='一、二、三、四、五。正好！明年换你来敲第一声。';
      this.say(who,line);
    }
    g.hero.clip='Groove';
  }
  get approach(){
    const h=this.g.hero;
    if(h.mode!=='glide'&&h.mode!=='air'||!this.a.wind&&!this.ringIndex)return 0;
    const isle=this.g.world.places.get('wind')!;
    if(h.y<isle.y-.06)return 0;
    const t=clamp((12.8-distance(h,isle))/6.6,0,1);
    return t*t*(3-2*t);
  }
  get overIsle(){
    if(this.g.hero.mode!=='glide'||!this.approach||!this.a.wind&&this.ringIndex<2)return false;
    const landing=this.g.world.data.platforms.find(p=>p.id==='isle')!;
    // Leave space between the projected feet and the edge for small corrections.
    return distance(this.g.hero,landing)<=landing.r-.69;
  }
  private fly(dt:number){
    const g=this.g,h=g.hero;
    this.lift=Math.max(0,this.lift-dt);
    if(h.mode==='ground'||h.mode==='climb'){this.usedLift=false;this.lift=0;if(!this.a.wind)this.ringIndex=0;return;}
    if(h.mode!=='glide'||this.a.wind||this.ringIndex>=2)return;
    const gate=skyRings[this.ringIndex];
    if(distance(gate,h)<3.18&&Math.abs(gate.y-h.y)<4.18){
      this.ringIndex++;g.sound('raceGate',gate,'',this.ringIndex);
      h.stamina=Math.min(maxStamina(g.save),h.stamina+15);this.lift=.44;
      if(this.ringIndex===2)g.commit('flight',{type:'flight'},o=>{if(o.ok)g.sound('routeWin',h);});
      else g.sound('note',h,'风环 1 / 2 · 借风向前');
    }
  }
  private startRace(post:Place){
    const g=this.g,h=g.hero,course=g.world.data.course,first=course[0];
    this.postalPace??=new PostalPace(post,course);
    this.postalStarted=g.now;this.postalFinishUntil=0;
    this.race={index:0,start:g.now,gap:null,rival:this.postalPace.sample(0),stamp:null,stamps:0,pickedGate:-1,pickup:null,pickedAt:-100};
    g.target=null;this.signalTime=-100;
    h.yaw=facing(first.x-h.x,first.z-h.z);
    g.sound('facePath',h,'',h.yaw);g.sound('raceGate',post);
    g.sound('note',h,'跟住青旗阿鼠，跑过八扇飞信门！');
  }
  private run(){
    const race=this.race;if(!race)return;
    const g=this.g,h=g.hero,course=g.world.data.course,next=course[race.index];
    const elapsed=g.now-race.start,pace=this.postalPace!;
    if(distance(next,h)>46||elapsed>100){this.stopRace();return;}
    race.rival=pace.sample(elapsed);
    const stamp=race.pickedGate!==race.index?postalStamp(course,race.index,elapsed):null;
    race.stamp=stamp&&{...stamp,y:g.world.ground(stamp.x,stamp.z)};
    if(race.stamp&&distance(race.stamp,h)<=postalStampRadius&&Math.abs(race.stamp.y-h.y)<1.65){
      race.stamps++;race.pickedGate=race.index;race.pickup=race.stamp;race.pickedAt=g.now;race.stamp=null;
      h.stamina=Math.min(maxStamina(g.save),h.stamina+postalStampStamina);
      g.sound('collect',race.pickup);g.sound('note',h,'接到飞信 · 恢复体力');
    }
    if(distance(next,h)>postalGateRadius||Math.abs(next.y-h.y)>postalGateHeight)return;
    const gap=race.gap=elapsed-pace.splits[race.index];
    g.sound('raceGate',next,'',race.index);race.index++;race.stamp=null;
    if(race.index<course.length)return;
    this.race=null;this.postalFinishUntil=g.now+3;
    const summary='飞信送到 '+elapsed.toFixed(2)+' 秒 · '+(Math.abs(gap)<.005?'与阿鼠并肩':
      '比阿鼠'+(gap<0?'快 ':'慢 ')+Math.abs(gap).toFixed(2)+' 秒');
    g.sound('routeWin',h);
    const note=(record:boolean)=>g.sound('note',h,summary+(record?' · 新纪录':'')+(gap>0?' · 下次试试切内侧':''));
    if(!this.a.best||elapsed<this.a.best)g.commit('race',{type:'record',seconds:elapsed},outcome=>note(outcome.ok));
    else note(false);
  }
  private landmark(){
    const g=this.g,h=g.hero;
    if(g.inBattle||this.race||this.hintUntil>g.now)return;
    const cues=[
      ['startRun','阿鼠','这几道门是邮差跑出来的。想跟我的影子赛跑吗？',12],
      ['spout0','奶蛋','嘘……是我坐歪了碗口。走到铜槽那边，把碗口朝自己扳过来，好吗？',14],
      ['score','阿斑','你敲一下，我记一个音。林子在唱一首很小很小的歌。',15],
      ['launch','呼呼','信要飞上去！先贴着岩壁跳一下，往上爬。',12],
      ['bell','石鼓','别过桥！水还在涨……四个小家伙，你们到家了吗？',28],
      ['chest1','奶蛙','有人把小灯留在石头下面。进去看看。',13]
    ] as const;
    for(const [id,who,line,r] of cues){
      if(this.banter.has(id)||g.save.opened.includes(id)||id==='bell'&&!g.bossReady||id==='spout0'&&flow(this.a)===3||id==='score'&&this.a.heard||id==='launch'&&(this.a.wind||h.mode!=='ground'||h.y>12))continue;
      const p=g.world.places.get(id)!;
      if(distance(h,p)<r&&distance(h,p)>3.35){this.banter.add(id);this.hintUntil=g.now+9;this.say(who,line,p);break;}
    }
  }
  tick(dt:number){
    const g=this.g;
    this.walkNeighbors(dt);this.fly(dt);this.run();this.followSignal();
    if(this.melodyStart>=0&&this.melodyBeat<score.length&&g.now>=this.melodyStart+this.melodyBeat*.86){
      const tone=score[this.melodyBeat++],p=g.world.places.get('voice'+tone)!;
      this.flash=tone;this.flashEnd=g.now+.73;g.sound('listenTone',p,voices[tone],tone);
    }
    if(g.now>this.flashEnd)this.flash=-1;
    if(Math.floor(g.now*4)!==Math.floor((g.now-dt)*4))this.landmark();
    if(g.target){
      const id=g.target,p=g.world.places.get(id),s=g.save;
      if(id==='bridge'&&s.groveBridge&&this.a.parcel!=='carrying'||id==='secrets'&&this.a.memories.length===8||
        p&&distance(g.hero,p)<2.5&&!g.context(p)&&['fruit','orchard','chest','memory','cache','vine','recruit','stone','errand','chime','seal'].includes(p.kind)||
        id==='beasts'&&(g.cart.visitor||g.cart.unlocked)||
        p&&distance(g.hero,p)<1.95&&['guide','rest','camp','stable'].includes(p.kind))g.target=null;
    }
  }
  safeFloor(p:Point){
    const g=this.g,y=g.world.floor(p.x,p.z,Infinity,g.save.groveBridge);
    return !g.world.deep(p.x,p.z)||y>=waterY(p.z)-.38;
  }
}
