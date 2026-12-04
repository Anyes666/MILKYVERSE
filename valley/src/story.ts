import {characters,type CharacterId} from './characters.ts';
import type {Progress} from './save.ts';
import type {Place,Valley} from './world.ts';

export const recruitQuests={
  mouse:{title:'鼠家人的挑战书',site:'chest0',x:-3.4,z:1,clue:'打开路边木匣，取出阿鼠留下的挑战书。',line:'阿鼠收起挑战书，甩甩尾巴。「你找到了！下一趟快递，我们一起跑。」'},
  egg:{title:'失踪的奶蛋',site:'crag',x:3.3,z:1.7,clue:'震开裂岩，击退守护兽，唤醒溪谷回响石。',line:'裂石旁的蛋壳轻轻摇了两下。「终于找到你们了！下次换我给大家挡一下。」'},
  aban:{title:'异色观测员',site:'grove',x:3.6,z:-1.5,clue:'敲响苔林的两处风铃，唤醒回响石。',line:'阿斑对着双铃转动手镜。「两种回声有同一道光斑。带上我，去钟庭看看！」'}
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
  return [...recruits.map(id=>{const q=recruitQuests[id];return place(id,'recruit',characters[id].name,q.site,q.x,q.z);}),
    place('moomoo','guide','哞哞','camp',2.8,.3),place('huhu','guide','呼呼','fruit5',3,-1),place('guoguo','guide','果果','fruit0',3.4,1.2)];
}
export const guideLines:Record<string,string[]>={
  moomoo:['哞哞：先去路边木匣找阿鼠的挑战书。','哞哞：按数字键或轻点头像就能换人。先用奶蛙的水泡打湿敌人，再让阿鼠疾冲，风会把水带给旁边的敌人。','哞哞：奶蛋的壳光能护住下一位伙伴。趁壳光还在，切回奶蛙释放雷霆狂笑。','哞哞：阿斑的手镜遇水会折光。先标记或先打湿都可以。'],
  huhu:['呼呼：沿岩壁的抓点攀上去，跳起后再按跳跃，借风滑向孤台。'],
  guoguo:['果果：路边的蜜果可以采。受伤时按 V，或点生命条旁的蜜果，给当前伙伴恢复生命。']
};
