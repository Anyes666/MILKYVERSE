import {limit,random,type Leg} from '../base.ts';

// Each row follows the evidence in this station, in order of appearance.
// The four approach formations are turned around on the return journey.
const itinerary=[
  ['门前的脚印 汤珠 井边的小手','从门槛护到井沿','aaab'],
  ['投递红绳 泥地脚印 石头下的小爪','替阿鼠接上回程','baac'],
  ['折角 信袋 倒影里的小手','沿街角护送信袋','caba'],
  ['锅边的影子 湿鞋 门外的脚印','接起门里门外','cbad'],
  ['棚下的雨珠 借来的晴天 干地','给晴铃留一块干地','bcbe'],
  ['翻面的纸船 包裹 岸边的手','把包裹送回岸上','ceba'],
  ['燕巢 碎瓦 窗灯','沿屋脊守住燕巢','ecce'],
  ['屋檐 干地 空勺','把晴天还给晴铃','ebde'],
  ['重影 花盆 离开的脚步','追回没领走的花盆','fabc'],
  ['蜗牛 叶桥 最后一张票','给小小列车开道','afcf'],
  ['背光的花 窗户 分针','沿花房递回分针','cfbe'],
  ['空盆 逆光 钟壳后的夜班单','让花钟走过四点十七','edff'],
  ['城门口 孩子的脚步 逆行的靴子','把夜路送进城门','dbbd'],
  ['糖罐 矮墙 光着的脚','护送孩子过暗门','adcd'],
  ['灯铺招牌 歪灯 第一根梁','别让夜影吞了光','ecdc'],
  ['城内的灯 城外的灯 门钥匙','替两扇门换哨','ddbf'],
  ['袖口 线头 另一双手','守住两头的袖口','agbg'],
  ['针脚 成堆的布 助手','接出裁缝间的助手','gcga'],
  ['礼服 借衣的手 窗灯','接回缺口里的回答','fbgc'],
  ['漏风的屋顶 点头的影子 空白姓名布','把影子分送到门口','gbdg'],
  ['地图 星光 禁区的路标','给副官守住外圈','cfeh'],
  ['救生衣 小满的爪印 真正的哨音','护着小满过水面','hbec'],
  ['小灯 颠倒的星图 第二枚路标','护送反向的星图','gech'],
  ['椅背 队尾的乘客 窗边的座位','回头把队尾也接上','hdfh'],
  ['退信条 邮戳 错投的门牌','守住退件仓的巷口','gedh'],
  ['熨斗 试写纸 夹层里的字迹','护住纸背的第二行','efhg'],
  ['落款 第三枚印 热水杯','把真信送回杯子旁','hcgb'],
  ['信封 收件人的手 门把','护送最后一封亲启','hgeh'],
  ['站台灯 报站稿 末班车','护送末班车出站','hcfc'],
  ['电视机 沙发 猫玩偶','把叹气接回家里','ghfe'],
  ['控制席 空伞 对面的应答','守住交接的空拍','chch'],
  ['交班钥匙 热可可 靠窗的座位','陪澪走到乘客门','hchd'],
  ['床底的小灯 爪印 躲进鞋里的住客','沿着爪印接人','aheg'],
  ['小动物 白牙缝 红胸羽','护住喷嚏里的红羽','fhdb'],
  ['星灯 蛋壳 倒在风里的光','给奶蛋腾出地方','dged'],
  ['鸟影 毯子 灯下的枕头','给歇脚的人留盏灯','hhfd'],
  ['幼兽 披风 掌心的暖光','顶风护住一点暖色','hedd'],
  ['麦穗 药包 另一份药','沿梯田送两份药','gfhd'],
  ['冰下的长椅 羽灯 知更鸟','守住长椅下的声音','dfch'],
  ['火种 白羽 逆行的脚步','回头接守在风口的人','hdhg'],
  ['车门 行李牌 窗外的影子','沿车窗追上旧影','hfdg'],
  ['围巾 水印 最后一枚手印','给最后一句留地方','fgeh'],
  ['值班签名 一声问候 对面的回答','护送彼此的回答','dheh'],
  ['亮起的车窗 车轮上的字 座签','给每位乘客留住名字','hghd'],
  ['线头 木梁 垂落水面的手','接住两座城之间的影子','ghec'],
  ['歪砖 矮墙 碗沿','把三道门槛接在一起','dghf'],
  ['报站牌 门灯 交接的手','把回答送到终点站','hgfh'],
  ['新回答 门灯 桌边的蓝碗','护着每一声回答回家','fcah']
];

export type Spot={x:number;z:number};
export type Kind='claw'|'wing'|'mortar'|'shell'|'snare';
export type Guest=Spot&{name:string;aboard:boolean};
export type Crossing={at:number;stop:number;attack:{kind:Kind;side:number}[];guests:Guest[];last:boolean};
export const pace=.039; // The axle travels at most 2.34 m/s north. Bends add lateral travel.
export const distance=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.z-b.z);
export const lane=6;
export const handReach=1.65;
export const caption=(leg:Leg)=>itinerary[leg.station-1][1];
export const rulesOfRoad=[
  '', '拾三点金火，补盾回技', '倒雨打湿敌人，风雷冰可借力', '金火能拨慢敌人，拨快战技',
  '带甲前锋守门，三击破甲', '剪断牵灯的线才能走', '留意车尾的伏兵',
  '退信贴在敌人身上，换人击破', '两翼来袭时换人，打断冲线', '守在灯旁击退敌人能补灯',
  '顶风的冰甲可用金火融掉', '换人重演牵手，回声也能接人', '依次穿过倒雨、退信和冰阵'
];
export function weather(leg:Leg,step:number,count:number){
  if(leg.chapter!==12)return leg.chapter;
  return [2,7,10,11][Math.min(3,Math.floor(4*step/count))];
}
const cards:Record<string,Kind[]>={
  a:['claw','claw','wing'],b:['claw','wing','claw'],c:['wing','wing','claw'],
  d:['shell','claw','wing'],e:['mortar','wing','claw'],f:['mortar','claw','mortar'],
  g:['snare','wing','claw'],h:['wing','mortar','shell']
};

export function road(leg:Leg,z:number){
  const amplitude=1.42+leg.level*.19;
  const angle=z*(.092+.006*(leg.station%4))+(leg.station+leg.choice)*1.7;
  return amplitude*Math.sin(angle)+.4*Math.cos(1.83*angle);
}

export function crossings(leg:Leg){
  const [items,,path]=itinerary[leg.station-1],names=items.split(' ');
  const end=leg.station%4===0,randomSide=random(leg.seed+leg.choice*37);
  const count=leg.station===1?8:leg.station===2?12:17+leg.level+(end?1:0);
  const result:Crossing[]=[];
  let rescued=0;
  for(let i=0;i<count;i++){
    const last=i===count-1,phase=i%4;
    const at=pace*leg.span*(i+.23+randomSide()*.24)/count;
    const stop=pace*leg.span*(i+.88)/count;
    const side=(randomSide()>.5?1:-1)*(leg.choice===2?-1:1);
    const card=cards[path[Math.floor(i/4)%2===1?3-phase:phase]];
    const size=leg.chapter===1&&!end?(i<5||i%3!==0?1:2)
      :last&&end?3:1+(i%3!==0||leg.level>=3?1:0)+(leg.level>=3&&i%4===2?1:0);
    const attack=Array.from({length:size},(_,j)=>({
      kind:last&&end&&j===0?'shell' as const:card[j],
      side:j===1?-side:side
    }));
    const guests:Guest[]=[];
    if(rescued<3&&i===Math.floor(count*[.19,.49,.82][rescued])){
      const bank=rescued===1?-1:1,sign=bank*(leg.station%2?1:-1);
      guests.push({x:sign*(4.15+randomSide()*.75),z:stop+1.25,name:names[rescued],aboard:false});
      if(end&&(rescued===1||leg.level>=4)){
        guests.push({x:-sign*4.55,z:stop+.3,name:rescued===2?'回程的灯':'彼岸的手',aboard:false});
      }
      rescued++;
    }
    result.push({at,stop,attack,guests,last});
  }
  return result;
}

// After every fight, two drifting sparks lead out of the previous bend and
// into the next. The crew can take a tighter line and let the echo catch up.
export function sparks(leg:Leg,stops:Crossing[]){
  const result:Spot[]=[];
  for(const [i,s] of stops.entries()){
    const origin=i===0?0:stops[i-1].at;
    const direction=(leg.choice===1?-1:1)*(i%2?1:-1);
    for(const u of i===0?[.82]:[.62,.88]){
      const z=origin+(s.at-origin)*u;
      result.push({x:limit(road(leg,z)+direction*(u<.7?1.4:2.2),-4.5,4.5),z});
    }
  }
  return result;
}

export function approach(a:Spot,b:Spot,speed:number){
  const scale=limit(speed/(distance(a,b)||1));
  a.x+=(b.x-a.x)*scale;a.z+=(b.z-a.z)*scale;
}
