import {requests} from './familyVoice.ts';
import {subject,checkShot,type PhotoWorld,type AlbumCard,type FrameBox} from './albumCards.ts';
import {characters,type LanternId} from './characters.ts';
import {sailAt} from './inletShore.ts';
import {clamp,distance,facing} from './world.ts';
import {followCamera} from './followCamera.ts';

export type Wish=AlbumCard&{
  owner:LanternId;
  site?:string;
  sky?:'dusk'|'stars';
  remote?:'chart'|'whale';
};
function wish(owner:LanternId,title:string,place:string,hint:string,line:string){
  return {id:'wish-'+owner,owner,title,place,hint,line:characters[owner].name+'｜'+line};
}
function workshop(site:string,roof:string,height:number){
  return ({sim}:PhotoWorld)=>{
    const door=sim.world.places.get(site)!,house=sim.world.data.village.find(p=>p.tag===site)!;
    return {anchor:door,reach:25,landmark:site,subjects:[
      subject('正门',house.x-3.18*Math.sin(house.a),house.y+1.61,house.z-3.18*Math.cos(house.a),2.46),
      subject(roof,house.x,house.y+height,house.z,4)
    ]};
  };
}
const airborne=({sim}:PhotoWorld)=>({anchor:sim.hero,reach:0,subjects:[]});
export const wishes:Wish[]=[
  {
    ...wish('ember','最后一个热面包','花火面包房',
      requests.ember,
      '我把最后一个烤成了月牙，照着你拍的屋檐掰开，正好一人一半。'),
    site:'bakery',sky:'dusk',shot:workshop('bakery','面包房的屋顶',8.1)
  },{
    ...wish('brook','帆还在水上','南湾望帆处',
      requests.brook,
      '信送到的时候，船早过了弯。可我还是能从你拍的波纹里，认出爸爸掌舵的手势。'),
    site:'inlet',shot:({sim,view})=>{
      const p=sailAt(view.clock);
      return {anchor:sim.world.places.get('inlet')!,reach:13,subjects:[
        subject('邮船的红帆',p.x,p.y+5.48,-p.z,5.2),subject('船舷',p.x,p.y+.91,-p.z,5.3)]};
    }
  },{
    ...wish('gale','鲸背上的小路','云鲸上方',
      requests.gale,
      '数到第七颗，老邮差说他头一回送信也走过这里。他还往图上画了一块能歇脚的云。'),
    remote:'whale',shot:airborne
  },{
    ...wish('moss','花开到哪儿了','奶花母树',
      requests.moss,
      '原来我埋的那颗种子长这么大了！给大家留的八个挂钩，差一点藏在花底下。'),
    site:'mother',shot:({sim})=>{
      const p=sim.world.data.village.find(q=>q.k==='MilkTree')!;
      return {anchor:p,reach:37,landmark:'mother',subjects:[
        subject('奶花树冠',p.x,p.y+16.81,p.z,11),
        subject('挂铃的枝杈',p.x+2.87,p.y+4.04,p.z-.8,4)]};
    }
  },{
    ...wish('volt','停在半拍','风琴驿',
      requests.volt,
      '四个音，第四个要拖长。纸鸢在屋顶上绊了一下，我的琴弦正好跟着颤了颤。'),
    site:'windmill',shot:workshop('windmill','驿站风轮',11.95)
  },{
    ...wish('frost','夜里不关的门','月相台',
      requests.frost,
      '我在台阶上放了两双干鞋。你来收照片时，记得换一双。'),
    site:'stargazer',sky:'stars',shot:workshop('stargazer','月相仪',11.82)
  },{
    ...wish('dune','烧出一片天','蓝瓷窑',
      requests.dune,
      '烧出八只深浅不同的碗。叠起来，正是从屋檐到天边的那一截蓝。'),
    site:'kiln',shot:workshop('kiln','蓝瓷瓦',8.82)
  },{
    ...wish('luna','把晚安挂上去','奶滴座',
      requests.luna,
      '看见我留的那一小点亮了吗？原来从这么远的地方望回去，家也只有一颗星那么大。'),
    remote:'chart',shot:airborne
  }
];
export const wishEnd='栗芽｜信绳满啦。绯灯把屋檐的晚霞缝在翼边，泠汐添了一道浪。下次展开滑翔翼，八个人都在风里陪你。';
export const wishFor=(id?:string|null)=>wishes.find(w=>w.id===id);
export function checkWish(w:Wish,game:PhotoWorld,box:FrameBox,starChart:boolean,chosen?:LanternId){
  const {view,sim}=game,orbit=view.whale.orbit;
  const result=(ready:boolean,text:string)=>({ready,text});
  if(w.remote==='chart'){
    if(!starChart)return result(false,'点「观星」寻找月眠。');
    return chosen==='luna'?result(true,'月眠的星星 · 可以按快门了。'):
      result(false,(chosen?characters[chosen].name+' · ':'')+'选中月眠的星星再拍照。');
  }
  if(w.remote==='whale'){
    if(!orbit.active)return result(false,'点「追鲸」飞上云端。');
    return orbit.height>.58&&orbit.distance>=30?
      result(true,'鲸背星图 · 可以按快门了。'):result(false,'点「鲸背星图」，或升高镜头并稍稍拉远。');
  }
  if(starChart||orbit.active)return result(false,'回到地面镜头，去'+w.place+'取景。');
  const shot=w.shot(game);
  if(distance(sim.hero,shot.anchor)<=shot.reach&&shot.anchor!==sim.hero){
    const house=sim.world.data.village.find(p=>p.tag===w.site);
    if(house){
      const x=house.x-view.camera.position.x,z=house.z+view.camera.position.z;
      const forward=x*Math.sin(house.a)+z*Math.cos(house.a);
      if(forward<Math.max(4,Math.hypot(x,z)*.29))return result(false,'绕到'+w.place+(w.site==='mother'?'南侧':'正门外')+'，朝里取景。');
    }
  }
  const check=checkShot(w,game,box);
  if(!check.ready)return check;
  const sky=view.skyClock;
  if(w.sky==='stars'&&sky.stars<.95)return result(false,'已经入镜，请把天色切到「星夜」。');
  if(w.sky==='dusk'&&(sky.dusk<.95||sky.stars>.05))return result(false,'已经入镜，请把天色切到「晚霞」。');
  return result(true,characters[w.owner].name+'的心愿 · 可以按快门了。');
}

// A short assisted turn at the marked location only. The camera stays
// attached to the player, with the same collision sweep as normal play.
export function frameWish(w:Wish,game:PhotoWorld,box:FrameBox){
  const {sim,view}=game,shot=w.shot(game),hero=sim.hero;
  if(!w.site||distance(hero,shot.anchor)>shot.reach||sim.cart.active)return;
  const target=shot.subjects[0].center.add(shot.subjects[1].center).scale(.5);
  let yaw=facing(target.x-hero.x,-target.z-hero.z);
  const p=sim.world.data.village.find(p=>p.tag===w.site);
  if(p&&distance(p,hero)<6){
    // Sidestep the washing line, the chime arch and the nearest oak.
    yaw=p.a+(w.site==='bakery'?-.162:w.site==='mother'?-.489:w.site==='stargazer'?-.28:w.site==='kiln'?-.34:0);
  }
  const pivot={x:hero.x,z:hero.z,y:hero.y+1.05};
  const boat=w.site==='inlet';
  let arm=followCamera(sim.world,pivot,yaw,boat?.33:.085,boat?6.4:12,sim.save.groveBridge);
  if(!boat&&arm.length<11.9){
    for(const pitch of [.18,.28,.38,.5]){
      const next=followCamera(sim.world,pivot,yaw,pitch,12,sim.save.groveBridge);
      if(next.length*Math.cos(next.pitch)>arm.length*Math.cos(arm.pitch))arm=next;
    }
  }
  const r=arm.length*Math.cos(arm.pitch);
  const eye={x:pivot.x-Math.sin(yaw)*r,y:pivot.y+arm.length*Math.sin(arm.pitch),z:pivot.z-Math.cos(yaw)*r};
  const near=Math.atan2(shot.subjects[0].center.y-eye.y,Math.hypot(shot.subjects[0].center.x-eye.x,-shot.subjects[0].center.z-eye.z));
  const far=Math.atan2(shot.subjects[1].center.y-eye.y,Math.hypot(shot.subjects[1].center.x-eye.x,-shot.subjects[1].center.z-eye.z));
  if(!p)return {eye,yaw:facing(target.x-eye.x,-target.z-eye.z),tilt:(near+far)*.5,lens:.49};
  const extent=({bakery:11.52,kiln:12.16,windmill:15.25,stargazer:15.6,mother:20.59} as Record<string,number>)[w.site];
  // Compose the full sill and the finial in the saved crop, even if the
  // viewfinder occupies less of the canvas on a short touch screen.
  const span=Math.hypot(p.x-eye.x,p.z-eye.z);
  const lo=Math.atan2(p.y-.27-eye.y,Math.max(1,span-3.3));
  const hi=Math.atan2(extent+p.y-eye.y,Math.max(1,span-(w.site==='mother'?3.7:1.13)));
  const half=(hi-lo)/2+(w.site==='mother'?.124:.067);
  const lens=clamp(2*Math.atan(Math.tan(half)*box.canvasHeight/box.height),.51,1.59);
  return {eye,yaw:facing(p.x-eye.x,p.z-eye.z),tilt:(hi+lo)*.5+(w.site==='mother'?.066:0),lens};
}

