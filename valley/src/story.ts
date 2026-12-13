import {characters,type CharacterId} from './characters.ts';
import type {Progress} from './save.ts';
import type {Place,Valley} from './world.ts';

export const recruitQuests={
  mouse:{title:'没有收件人的信',site:'chest0',x:-3.4,z:1,clue:'打开路边木匣，取出阿鼠没写收件人的信。',line:'阿鼠｜收件人我想不起来了。那天涨水，我只记得一双托着咱们的大手。'},
  egg:{title:'水车转起来了',site:'crag',x:3.3,z:1.7,clue:'引水到磨坊，再震开裂岩。让守护兽让路，叫醒溪谷石。接招后分它一颗蜜果也行！',line:'奶蛋｜那天我们四个挤在一只碗里。我吓得缩回了壳。今天换我来挡吧。'},
  aban:{title:'异色观测员',site:'grove',x:3.6,z:-1.5,clue:'在谱架听曲，敲碗和双铃，再唤醒回响石。',line:'阿斑｜看碗底的倒影！是山顶的石鼓。把信拿来，我知道收件人怎么写了。'}
} as const;
export type RecruitId=keyof typeof recruitQuests;
export const recruits=Object.keys(recruitQuests) as RecruitId[];
export const nextRecruit=(ids:CharacterId[])=>recruits.find(id=>!ids.includes(id));
export function recruitReady(id:RecruitId,s:Progress){
  return id==='mouse'?s.opened.includes('chest0'):s.stones.includes(id==='egg'?'crag':'grove');
}
export function chapterPlaces(world:Valley):Place[]{
  const place=(id:string,kind:string,title:string,anchor:string,dx:number,dz:number)=>{
    const p=world.places.get(anchor)!,x=p.x+dx,z=p.z+dz;
    return {id,kind,title,x,z,y:world.floor(x,z,Infinity,false)};
  };
  const launch={id:'launchMail',kind:'mailing',title:'放纸船的小溪',x:-21.6,z:13.1,y:.68};
  return [launch,...recruits.map(id=>{const q=recruitQuests[id];return place(id,'recruit',characters[id].name,q.site,q.x,q.z);}),
    place('moomoo','guide','哞哞','camp',2.8,.3),place('huhu','guide','呼呼','fruit5',3,-1),place('guoguo','guide','果果','fruit0',3.4,1.2)];
}
export const guideLines:Record<string,string[]>={
  moomoo:['哞哞：先去路边木匣找阿鼠留下的信。','哞哞：按数字键或轻点头像就能换人。先用奶蛙的水泡打湿敌人，再让阿鼠疾冲，风会把水带给旁边的敌人。','哞哞：奶蛋的壳光能护住下一位伙伴。趁壳光还在，切回奶蛙释放雷霆狂笑。','哞哞：阿斑的手镜遇水会折光。先标记或先打湿都可以。'],
  huhu:['呼呼：沿岩壁的抓点攀上去，跳起后再按跳跃，借风滑向孤台。'],
  guoguo:['果果：路边的蜜果可以采。受伤时按 V，或点生命条旁的蜜果，给当前伙伴恢复生命。']
};
