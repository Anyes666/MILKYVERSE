import {flow,score,voices} from './supper.ts';
import {recruitReady,type RecruitId} from './story.ts';
import type {Adventure} from './simulation.ts';
import {distance,riverX,type Point,type Place} from './world.ts';
import {Z} from './space.ts';
import {postalGap} from './postal.ts';

export const skyRings=[
  {x:179.65,z:233.78,y:19.3},{x:183.92,z:240.12,y:18.95}
];

export function closest(g:Adventure,points:Place[]){
  return points.reduce((a,b)=>distance(g.hero,a)<distance(g.hero,b)?a:b);
}
export function position(id:string,title:string,p:Point&{y:number}):Place{
  return {...p,id,title,kind:'waypoint'};
}
function bridgeTasks(g:Adventure){
  const h=g.hero,b=g.world.data.bridge;
  const west=h.x<riverX(h.z),side=west?'bridge-w':'bridge-e';
  if(g.save.fiber<3&&g.save.supper.parcel!=='carrying'){
    const vines=g.places.filter(p=>p.kind==='vine'&&!g.save.vines.includes(p.id)&&(p.x<b.x)===west);
    if(vines.length)return closest(g,vines);
  }
  return g.world.places.get(side)!;
}
/** Select an action before routing. A pinned chapter may have unfinished steps. */
export function destination(g:Adventure,original=false):Place{
  const s=g.save,a=s.supper,h=g.hero,f=g.festival;
  const get=(id:string)=>g.world.places.get(id)!;
  if(g.sail.active)return get('dock'+(1-g.sail.port));
  if(g.duo.active)return g.duo.goal;
  if(g.wildlife.guiding>=0)return g.wildlife.frightened?get('kit'+g.wildlife.guiding):g.wildlife.den;
  if(f.race)return position('gate'+f.race.index,'飞信门 '+(1+f.race.index)+'/'+g.world.data.course.length,g.world.data.course[f.race.index]);
  const drum=g.drum;
  if(drum.shielded)return drum.nearest!;
  if(drum.encore)return position('spar','石鼓守卫',drum.boss);
  const recruits=g.party.state.unlocked;
  let pick=original?null:g.target;
  if(!original&&!pick&&g.field){const p=g.field.goal();if(p)return p;}
  if(!pick){
    if(s.won&&!a.dinner)pick=a.invited?'table':'bell';
    else if(a.parcel==='carrying')pick='bridge';
    // Going exploring before the first meal must not silently skip its clue.
    // Keep the old nearby prompt for saves with valley progress of their own.
    else if(!a.intro&&!s.opened.includes('chest0')&&(
      (original||g.field)&&!s.voyage.pages[1]&&!s.stones.length||distance(h,get('camp'))<10))pick='table';
    else if(s.won){
      const unvisited=g.places.filter(p=>['cache','chest','memory','errand','post'].includes(p.kind)&&g.context(p)&&!(p.kind==='post'&&a.best));
      if(unvisited.length)return closest(g,unvisited);
      return get('table');
    }else{
      const routes=[
        !recruits.includes('mouse')?'mouse':null,
        !recruits.includes('egg')||!s.stones.includes('crag')?'egg':null,
        !recruits.includes('aban')||!s.stones.includes('grove')?'aban':null,
        !s.stones.includes('wind')?'wind':null
      ].filter(Boolean) as string[];
      // Stay with a chapter approached on foot, even if an earlier chapter is incomplete.
      // The crossing and the ferry should both open a new branch. Keep
      // the current side when two chapters are otherwise equally close.
      const cost=(id:string)=>{
        const to=get(id==='egg'?'spout0':id==='aban'?'score':id==='wind'?'launch':id);
        const crossing=(h.x-riverX(h.z))*(to.x-riverX(to.z))<0;
        return distance(h,to)+(crossing&&h.z>40?37:0);
      };
      const close=routes.find(id=>distance(h,get(id))<45);
      pick=close||routes.sort((a,b)=>cost(a)-cost(b))[0]||'bell';
    }
  }
  if(pick==='mouse')return get(recruitReady('mouse',s)?'mouse':'chest0');
  if(pick==='crag'||pick==='egg'||pick==='mill'){
    if(pick==='mill'&&flow(a)===3)return get('mill');
    if(flow(a)<3)return get('spout'+flow(a));
    if(!s.rift)return get('rift');
    if(!s.fallen.includes('warden')){
      const e=g.foes.find(e=>e.id==='warden')!;
      return position('warden','溪谷守护兽',e);
    }
    return get(s.stones.includes('crag')&&!recruits.includes('egg')?'egg':'crag');
  }
  if(pick==='grove'||pick==='aban'){
    if(!a.heard)return get('score');
    if(a.song<score.length)return get('voice'+score[a.song]);
    const bells=g.places.filter(p=>p.kind==='chime'&&!s.chimes.includes(p.id));
    if(bells.length)return closest(g,bells);
    return get(s.stones.includes('grove')&&!recruits.includes('aban')?'aban':'grove');
  }
  if(pick==='wind'&&!s.stones.includes('wind')){
    if(h.mode==='climb'||h.y>=12&&distance(h,get('launch'))<26){
      if(a.wind||f.ringIndex>=2)return get('wind');
      const i=f.ringIndex;
      return position('sky'+i,i===0?'第一道风环':'第二道风环',skyRings[i]);
    }
    return get('launch');
  }
  if(pick==='beasts'){
    if(g.cart.visitor)return g.cart.parked;
    const candidates=g.foes.filter(e=>e.kind==='beast'&&g.targetable(e)).map(e=>position('beast','山路守护兽',e));
    return candidates.length?closest(g,candidates):get('camp');
  }
  if(pick==='bridge')return bridgeTasks(g);
  if(pick==='secrets'){
    const left=g.places.filter(p=>p.kind==='cache'&&!a.memories.includes(Number(p.id.slice(-1))));
    if(left.length)return closest(g,left);
    return get('table');
  }
  return get(pick)||get('camp');
}

export function viaRiver(g:Adventure,to:Place):Place{
  if(to.kind==='bridge'||to.kind==='vine'||g.festival.race||distance(g.hero,to)<6)return to;
  const {hero:h,world:w}=g,from=h.x-riverX(h.z),going=to.x-riverX(to.z);
  if(h.z>260||Math.abs(going)<2)return to;
  const deck=w.data.bridge;
  if(!g.target&&g.save.groveBridge&&Math.abs(h.x-deck.x)<7.76&&Math.abs(h.z-deck.z)<1.69&&
      h.mode==='ground'&&Math.abs(Math.sin(h.yaw))>.46){
    const x=deck.x+Math.sign(Math.sin(h.yaw))*8.08;
    return position('crossing','走过吊桥',{x,z:deck.z,y:w.floor(x,deck.z,Infinity,true)});
  }
  // A player still over the river must reach the far bank before the story pointer turns.
  if(Math.abs(from)<8.02){
    const b=w.data.bridge;
    for(const z of [Z(-32),Z(32),...(g.save.groveBridge?[b.z]:[])]){
      const bridge=z===b.z;
      if(Math.abs(h.z-z)>(bridge?1.76:1.41)||Math.abs(from)>=(bridge?7.85:5.58))continue;
      const x=riverX(z)+Math.sign(going)*(bridge?8.08:6.35);
      return position('crossing',bridge?'走过吊桥':'走过踏石',{x,z,y:w.floor(x,z,Infinity,bridge)});
    }
  }
  if(from*going>=0)return to;
  const b=w.data.bridge;
  const which=h.z+to.z>196?'north':'south';
  if(which==='north'&&!g.save.groveBridge&&Math.abs(h.z-b.z)<58&&!g.target){
    return bridgeTasks(g);
  }
  const bridge=which==='north'&&g.save.groveBridge;
  const z=bridge?b.z:Z(which==='north'?32:-32);
  if(Math.abs(h.z-z)<1.01&&Math.abs(from)<7){
    const x=riverX(z)+Math.sign(going)*(bridge?8.08:6.35);
    return position('crossing',bridge?'走过吊桥':'走过踏石',{x,z,y:w.floor(x,z,Infinity,bridge)});
  }
  const x=riverX(z)+Math.sign(from)*(bridge?7.55:5.84);
  return position('ford',bridge?'吊桥入口':which==='north'?'北岸踏石':'溪边踏石',{x,z,y:w.floor(x,z,Infinity,bridge)});
}
export function goalTitle(g:Adventure,p:Place){
  const a=g.save.supper,f=g.festival;
  if(g.duo.active)return g.duo.part==='record'?'录下你的脚步':'与回声合拍';
  if(p.kind==='dock')return '碗舟竞渡 · 溪上花灯';
  if(p.kind==='office')return '给石鼓写封回信';
  if(p.id==='homePost'&&g.save.mail.sent)return '从山顶寄回的信';
  if(p.kind==='mailing')return '纸船要下水啦';
  if(p.kind==='replay')return '留声台 · 双影舞';
  if(g.wildlife.guiding>=0)return '送小獭回家';
  if(f.race)return f.race.gap===null?'飞信接力 · 追上阿鼠':'上一门 · '+postalGap(f.race.gap);
  if(p.kind==='drum')return '破开鼓印 · 剩 '+g.drum.pads.length+' 道';
  if(p.id==='spar')return '饭后切磋 · '+g.drum.elapsed.toFixed(1)+' 秒';
  if(p.kind==='mushroom')return '琴菇飞越';
  if(p.kind==='fishing')return '听漂钓鱼';
  if(p.kind==='stove')return '野炊掌勺';
  if(p.kind==='lost')return '汤团獭的脚印';
  if(p.kind==='cache')return '留声石环 · '+a.memories.length+'/8';
  if(p.id==='table')return a.invited?a.dinner?'再吃一顿吧':'给大家开饭':'多出来的碗';
  if(p.kind==='bridge'||p.kind==='vine'){
    if(a.parcel==='carrying')return '把热汤送到桥头';
    if(!g.save.groveBridge)return '修好吊桥 · 山藤 '+g.save.fiber+'/3';
  }
  if(p.id==='ford'||p.id==='crossing')return g.target?'从这里过溪 · 去'+f.quest.title:a.dinner?'饭后散步 · '+f.quest.title:'从这里过溪';
  if(p.id==='chest0'||p.id==='mouse')return '没有收件人的信';
  if(p.kind==='spout')return '让水车转起来 · '+flow(a)+'/3';
  if(p.id==='rift')return '用战技震开裂岩';
  if(p.id==='warden'||p.id==='beast')return '给它蜜果，或击退它';
  if(p.kind==='stable')return '栗壳车 · 营地后坡';
  if(p.kind==='orchard')return '守护兽种下的果核';
  if(p.kind==='score'&&a.song===score.length)return '与阿斑合奏';
  if(p.kind==='score'||p.kind==='voice')return '回家歌 · '+a.song+'/4';
  if(p.kind==='chime')return '用战技敲铃 · '+g.save.chimes.length+'/2';
  if(p.id==='launch'||p.id.startsWith('sky'))return '风口的回信';
  if(p.id==='startRun')return '飞信接力';
  if(p.id==='snow')return '望雪台 · 全家福';
  if(p.kind==='wish')return '家人心愿 · '+p.title;
  if(p.kind==='workshop')return '奶家手作 · '+p.title;
  if(p.kind==='instrument')return p.title;
  if(p.id==='bell')return a.dinner?'饭后切磋':a.invited?'他在桌边等你':g.save.won?'敲钟请他下山':g.bossReady?'接住石鼓的问候':'山顶的钟声';
  if(p.kind==='stone')return g.inBattle?'让守护者退去，再唤醒回响石':'唤醒回响石';
  if(p.kind==='recruit')return '邀请'+p.title+'同行';
  return g.target?'沿途寻访':'谷里的旧故事';
}
export function actionClue(g:Adventure,p:Place,touch=false):string{
  const a=g.save.supper,skill=touch?'点战技':'按 E',bowl=touch?'点碗':'按 G',jump=touch?'跳':'空格';
  if(g.festival.race)return g.festival.race.stamp?'接住青色飞信可恢复体力':'穿过金门 · '+(touch?'点疾跑':'长按 T 疾跑');
  if(g.cart.active)return g.cart.bumpedUntil>g.now?'路窄了 · 转个弯或下车':g.cart.boost?'栗壳车加速中 · 靠近蜜果自动采摘':(touch?'点碗加速 · 点闪避刹车':'G 加速 · Shift 刹车 · F 下车');
  if(g.cart.offer)return g.save.fruit?(touch?'点分果子，和它做朋友':'按 F 分果子，和它做朋友'):'没有蜜果，先击退它再回营探望';
  if((p.kind==='chime'||p.kind==='seal')&&distance(p,g.hero)<3.5){
    if(g.ability>.02)return '还要 '+Math.ceil(g.ability)+' 秒 · 可换人放战技';
    return (touch?'点战技':p===g.near?'按 E 或 F':'按 E')+(p.kind==='chime'?'敲响风铃':'震开裂岩');
  }
  if(g.inBattle&&p.kind==='stone'&&distance(p,g.hero)<6)return (touch?'敲碗':'按 G')+'接金圈，安静后再唤醒';
  if(g.inBattle&&!g.drum.shielded&&g.foes.some(e=>e.kind==='beast'&&e.mode!=='idle'&&e.mode!=='down'&&distance(e,g.hero)<9))return '金圈时'+bowl+'，再分给它蜜果';
  if(p.id==='beast'||p.id==='warden')return '守护兽扑来，金圈时'+bowl+'接招';
  if(p.kind==='stable')return '来看看在营地歇脚的守护兽';
  if(p.kind==='orchard')return g.cart.tree(p)===1?'走近，用奶蛙的战技浇水':'来收下守护兽的礼物';
  if(g.duo.active)return g.duo.prompt;
  if(p.kind==='replay')return '留下脚步，再和刚才的自己合拍';
  if(p.id==='snow')return (touch?'点交互':'按 F')+'邀请已相识的家人，在雪湖前合照';
  if(p.kind==='wish')return (touch?'点交互':'按 F')+(p.id==='mother'?'翻看奶家人的心愿':'取景，帮泠汐拍下邮船');
  if(p.kind==='workshop')return touch?'正门点交互染纸鸢 · 点相机，再点找景拍照':'正门按 F 染纸鸢 · 按 P 取景，按 H 找景';
  if(p.kind==='instrument')return '到琴台旁，'+(touch?'点「弹六色碗琴」':'按 F 弹琴')+'。敲彩碗，等伙伴接唱';
  if(g.wildlife.guiding>=0)return g.wildlife.status;
  if(p.kind==='dock')return '到水边找果果，八盏花灯换两颗蜜果';
  if(p.kind==='office')return '从瀑布旁的两盏灯之间穿过去';
  if(p.id==='homePost'&&g.save.mail.sent)return '去村口邮筒拆封，可从地图回访营地';
  if(p.kind==='mailing')return '穿过石洞，在邮差灯下放船';
  if(p.kind==='fishing')return '看漂没入水中再提竿';
  if(p.kind==='stove')return '调好火候，尝一碗拿手菜';
  if(p.kind==='lost')return '走近敲碗，慢慢带它回家';
  if(p.kind==='mushroom')return '乘琴菇飞跃，最高点敲碗';
  if(p.id==='startRun')return '去邮筒旁找阿鼠，跑过八扇金门';
  if(p.kind==='drum')return touch?'进光圈点敲响，或金色时敲碗':'进圈按 F，或变金时按 G';
  if(g.inBattle)return '红圈将落，变金时'+bowl+'接招';
  if(p.id==='ford'||p.id==='crossing'){
    const destination=g.festival.quest;
    if(Math.abs(p.z-g.world.data.bridge.z)<.5){
      if(p.id==='ford')return '走到两根绳柱之间';
      return g.target?'沿桥板走到对岸 · 再去'+destination.title:'沿桥板走到对岸 · '+(p.x<g.world.data.bridge.x?'西岸通往苔林':'东岸通往风口');
    }
    return p.id==='ford'?'踩着石头，沿横排过溪':'踩到对岸 · 再去'+destination.title;
  }
  if(p.id==='table')return a.invited?'走到蓝碗边，敲碗开饭':'桌上有四只小碗，还有一只大碗';
  if(g.hero.mode==='climb')return '向前爬，跳跃松手';
  if(p.id==='launch')return (touch?'贴墙点跳跃':'贴墙按空格')+'，向前爬到顶';
  if(p.id.startsWith('sky'))return g.hero.mode==='ground'?'转镜头对齐双环，跳起再按'+jump:g.hero.mode==='glide'?'穿过两环，飞向孤台':'再按'+jump+'，向光环滑翔';
  if(p.id==='wind')return g.festival.overIsle?'松开方向，按'+jump+'收翼':g.hero.mode==='glide'?'对准孤台上的圆环':g.hero.mode==='ground'&&distance(g.hero,p)<4.1?'走近风口石，'+(touch?'点唤醒':'按 F 唤醒'):'滑翔到对面孤台';
  if(p.id==='score')return a.song===score.length?'靠近谱架合奏，敲碗能重听':'到谱架旁听曲，按碗纹记住声音';
  if(p.kind==='voice')return score.map((n,i)=>(i===a.song?'〔'+voices[n]+'〕':voices[n])).join(' · ');
  if(p.kind==='spout'){
    const side=touch?'铜槽一侧点扳碗':'站在铜槽侧按 F 扳碗';
    if(distance(g.hero,p)>3.5)return '走到碗旁 · '+(touch?'看金箭头点扳碗':'看金箭头按 F 扳碗');
    return g.character==='frog'?(touch?'点扳碗，或用战技引水':'F 扳碗，或用 E 引水'):side;
  }
  if(p.kind==='seal'||p.kind==='chime')return '走到三米内，'+skill;
  if(p.kind==='memory')return '靠近岩壁抓点，跳起再向前爬';
  if(p.kind==='vine')return '两岸各三束。也能帮桥工送汤';
  if(p.kind==='recruit')return recruitReady(p.id as RecruitId,g.save)?'走近交谈，一起去山顶':'听听他的心事';
  if(p.id==='bell'&&a.dinner)return '到钟下，和石鼓再来一场';
  if(p.id==='bell'&&a.invited)return '回访营地，去桌边开饭';
  if(p.id==='bell'&&g.save.won)return '在钟下敲响饭铃，带石鼓回营';
  if(p.id==='bell'&&g.bossReady)return '让警钟停下 · 金圈时'+bowl;
  if(p.kind==='cache')return '每件旧物让体力上限增加 2';
  return bowl+'看引路回声';
}
