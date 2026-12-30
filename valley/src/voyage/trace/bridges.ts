import {limit,random,type Leg} from '../base.ts';

// Every row describes one crossing. Uppercase turns the whole bridge around
// for the second trip: the last gesture that was written is answered first.
// A beat is an action on a pair of physical plates. The leading sign governs
// the approach to that pair. Neither a jump nor a hand-off advances a beat.
export type Seal='pair'|'take'|'send'|'match'|'other';
export type Crossing='open'|'hurdle'|'fork'|'rain'|'lift';
const phrases:Record<string,string>={
  a:'= = =',                 // two feet on two banks
  b:'< > < >',               // the bowl goes back and forth
  c:'s s s',                 // remember the inlaid shape
  d:'x x x x',               // find its partner instead
  e:'= ^= /= ^=',            // sprung thresholds and counterweights
  f:'< ~> ~< ~>',            // swap the fire before the rain
  g:'s x x s x',             // follow the weave
  h:'s |s |x |s',            // the chosen shape opens a single channel
  i:'< ^s ~> /<',            // pass a passenger over the breach
  j:'x |s ~< ^> /x',         // tie the threads on the homeward journey
  k:'s /x /= /s',            // alternating high and low landings
  l:'> ~x |s ~< ^>'          // turn a lantern round in a storm
};
const seals:Record<string,Seal>={'=':'pair','<':'take','>':'send',s:'match',x:'other'};
const paths:Record<string,Crossing>={'^':'hurdle','|':'fork','~':'rain','/':'lift'};

// Keep the object of each handover in the scene. Stations in the same town
// deliberately use different phrases, approaches, and directions of reading.
const scenes:[string,string][]=[
  ['ab','门槛 两只碗'],
  ['aCeb','湿石 反脚印 塌石 邮包'],
  ['ceBd','刻度 街角 水下包裹 两把尺子'],
  ['abEdH','后厨 两只手 断路 平安牌 门外脚印'],
  ['aBfc','雨篷 水珠 小块晴天 干脚印'],
  ['bCfh','纸船 盖印 回单 两岸人家'],
  ['KdeF','雨墙 灯窗 燕巢 黄靴子'],
  ['aFkiB','土坑 末滴雨 倒檐 送伞 空勺'],
  ['cGKd','花盆 重影 花径 招领牌'],
  ['bEkH','慢车 断针 花茎 留路'],
  ['Ckdh','反光 心窗 影子 分针'],
  ['gHBeK','钟面 逆光 水壶 钟壳 凭条'],
  ['ahed','门缝 两扇门 石坎 靴底'],
  ['ekbi','暗闸 低廊 赤脚 糖罐'],
  ['dkHf','斜灯 桥梁 石影 灯铺'],
  ['hDfiJ','左门 右门 灯芯 哨亭 钥匙'],
  ['cgeB','湿袖口 两双手 断剪 岸边'],
  ['egkI','针脚 布边 顶楼 助手'],
  ['bhdG','借衣 窗台 衣主 姓名'],
  ['gHEjd','屋脊 隔间 风口 蝴蝶结 两只耳朵'],
  ['ehfk','红印 岸线 星光 入口'],
  ['biFd','救生衣 副官 短哨 真声'],
  ['KghC','星图 旧路 新路 影名'],
  ['ekfIL','暗区 深水 椅背 队尾 名字'],
  ['hcbD','门牌 印泥 退信 错门'],
  ['fGkd','墨迹 夹层 纸背 第二行'],
  ['cdHb','落款 代笔 真信 水杯'],
  ['gbhIJ','抽屉 姓名 巷灯 掌心 门把'],
  ['dHkf','窗灯 道岔 高架 回报'],
  ['gDei','电视 沙发 玩偶 呼气'],
  ['BfhK','空伞 人声 列车 换线'],
  ['heLbi','控制台 月台 末班车 钥匙 乘客席'],
  ['ekHb','床沿 星灯 小鞋 爪印'],
  ['iekG','牙缝 飞石 风孔 鼻尖'],
  ['bkfi','壳光 山壁 余火 睡鼠'],
  ['GhEfj','鸟影 岔道 远山 灯心 落脚地'],
  ['fkbi','披风 雪线 幼兽 掌心'],
  ['Klfh','梯田 麦穗 火种 药包'],
  ['hgIe','落羽 权杖 椅背 翼尖'],
  ['FkeIL','逆行 风口 白羽 掌心 知更鸟'],
  ['Hbei','车窗 行李 车门 奔跑的影'],
  ['cKgd','照片 水印 掌纹 空白'],
  ['lfBh','签名 退潮 回答 值班簿'],
  ['hDikJ','亮窗 旧令 座位 归路 姓名'],
  ['gkLe','针线 木梁 晴天 影子'],
  ['hIeK','歪砖 矮墙 碗沿 汇流'],
  ['DGfl','旧令 门灯 接班 小晚'],
  ['kLhiB','长桌 一盏灯 两只碗 每个人的回答 口袋']
];

export type Bank=1|-1;
export type Mark={seal:Seal;path:Crossing;ink:number;gold:number;wet:Bank;flip:boolean};
export type Bridge={
  name:string;reverse:boolean;bank:Bank;marks:Mark[];pitch:number;
  heights:number[][];end:number;
};
export const speed=3.9/60,reach=1.08;
export const inner=.72,outer=7.1,mid=(inner+outer)/2;
export const other=(side:Bank):Bank=>side===1?-1:1;
export const forks=(seal:Seal)=>seal==='match'||seal==='other';
export const glyph=(x:number)=>Math.abs(x)<mid?'月':'星';

export function bridges(leg:Leg):Bridge[]{
  const [pattern,labels]=scenes[leg.station-1];
  const plan=Array.from(pattern,ch=>phrases[ch.toLowerCase()].split(' '));
  // On EVERY leg of either trip we start at z=0 and must physically reach
  // z >= n*pitch - reach. The two instantaneous perspective changes reset
  // this coordinate to zero. Summing 2*(n*pitch-reach) over all bridges
  // gives span*speed exactly. Use only the longitudinal bound, even though
  // choosing a channel and landing on offset plates costs extra footsteps.
  const pitch=(leg.span*speed/2+plan.length*reach)/plan.flat().length;
  const rnd=random(leg.seed+leg.station*8101);
  return plan.map((phrase,i)=>{
    const marks=phrase.map((note,j):Mark=>{
      const seal=seals[note.at(-1)!];
      const path=paths[note[0]]??'open';
      const x=1.82+3.98*rnd();
      return {seal,path,ink:seal==='take'?1.78:x,gold:seal==='take'?1.78:seal==='send'?5.66:7.72-x,
        wet:(j+i+leg.choice)%2?-1:1,flip:rnd()<.5};
    });
    const heights=[-1,1].map((s)=>[
      0,...marks.map(({path},j)=>path==='lift'?s*((j%2)*2-1)*1.88:
        (.56+rnd()*.91)*Math.sin((j+i+leg.station)*1.67+s*.84)),0]);
    const reverse=pattern[i]===pattern[i].toUpperCase();
    const bank=(leg.station+i)%2?-1:1;
    return {name:labels.split(' ')[i],bank,marks,pitch,heights,reverse,end:(marks.length+1)*pitch};
  });
}

// The view turns by pi for a reverse reading. Both the rendered vertices
// and the character's feet use the very same interpolation in local space.
export function floorAt(b:Bridge,x:number,z:number,turned:boolean){
  const a=b.heights[(x>0)!==turned?1:0];
  const u=limit((turned?b.end-z:z)/b.pitch,0,b.marks.length+1);
  const j=Math.min(Math.floor(u),a.length-2),t=limit((u-j-.14)/.72);
  return a[j]+(a[j+1]-a[j])*t*t*(3-2*t);
}
