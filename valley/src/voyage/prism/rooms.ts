import {limit,type Leg,type Point} from '../base.ts';

// The four galleries turn around the same courtyard. Local coordinates
// (out from the inner bank, along the bank) are in spans of masonry.
// Every sheet ends on the next corner. The last corner IS the first lens.
const plan:Record<string,[number,number]>={
  a:[1,1],b:[2,1],c:[.67,2],d:[2.18,2],e:[1,3],f:[2,3],g:[1.46,2]
};
export type Trial='plain'|'jump'|'filter'|'fork'|'lift'|'shadow'|'ice'|'hail';
const crossing:Record<string,Trial>={
  '.':'plain','^':'jump','+':'filter','Y':'fork','!':'lift','?':'shadow','*':'ice','~':'hail'
};
// Capitals are above the waterline. A number pair on a sheet means that
// one image needs the other to develop (e.g. the flower before its owner).
// The final name and crossing in every row belong to the corner.
type Sheet=[layout:string,names:string,road:string,requires?:string];
type House={pitch:number;rise:number;entry:string;subject:string;rooms:Sheet[]};
const houses:Record<number,House>={
  3:{pitch:24.6,rise:1.62,entry:'旧站台',subject:'两半票隔着水，照一照另一头的自己',rooms:[
    ['A','左半票 检票口','..'],
    ['aDe','矮尺 高尺 围巾 水下街','.^..'],
    ['ABfE','邮筒 歪砖 面粉印 红绳 街角','.^.^.'],
    ['aGe','右半票 票背 小晚 旧站台','.^?.','01']
  ]},
  9:{pitch:22.1,rise:2.14,entry:'失物台',subject:'先照花，再让小影子找到主人',rooms:[
    ['AbFe','白花 花童 红花 园丁 风琴廊','.?^?.','01 23'],
    ['BDc','铃兰 铃匠 小影 花摊','Y?.^','01'],
    ['aBfE','晚菊 老人 春蕾 孩子 失物盆','^?.?Y','01 23'],
    ['ADf','空花盆 瓜子票 慢客 失物台','^Y?.','02 12']
  ]},
  11:{pitch:21.8,rise:2.63,entry:'日光镜',subject:'给背阴的窗折一道日光，在光门前换面',rooms:[
    ['aDe','叶窗 花窗 午睡牌 天窗','.+^.'],
    ['AbFe','西窗 长针 东窗 短针 背阳窗','^+Y.+','01 23'],
    ['BgE','午睡窗 晨光窗 花架 钟面','+Y^+'],
    ['aBfE','窗帘 花钟 白花 枕边 日光镜','Y+^+.','03 23']
  ]},
  13:{pitch:18.6,rise:2.32,entry:'外关',subject:'鞋尖朝外，逆着脚印把光送回城门',rooms:[
    ['BgE','门缝 鞋印 灯花 关内','.^Y.'],
    ['AbFe','银线 靴跟 靴尖 矮墙 关外','Y+^.Y','12'],
    ['bDc','右门 左门 影卫 城楼','^?Y+'],
    ['eFA','反鞋印 守门靴 巡夜人 外关','Y^?+','01 12']
  ]},
  21:{pitch:19.8,rise:2.92,entry:'桌沿',subject:'擦掉外围红线，让禁区退回纸上的圈',rooms:[
    ['aBfe','红笔 西线 东线 纸角 星图','^YY.+','01 02'],
    ['AdE','左入口 右入口 月牙 桌腿','Y+^Y'],
    ['AbFe','爪印 第九印 月尾 红线 月口','^+Y^+','03 13'],
    ['BcF','小满 空衣 救援哨 桌沿','?Y^+','12']
  ]},
  27:{pitch:21.8,rise:2.8,entry:'热水杯',subject:'挑出三枚代写章，跳起转镜定住印台',rooms:[
    ['aDE','退信 杏色纸 第一印 落款','^Y!+','02'],
    ['AbFe','字迹 代笔 第二印 折角 夹层','+^!Y.','12'],
    ['BgE','信封 手影 第三印 真信','Y?!^','12'],
    ['aBfE','杯套 药袋 桌角 杯沿 热水杯','^+Y+?','03 13']
  ]},
  29:{pitch:20.7,rise:3.28,entry:'总机',subject:'日镜接城里，月镜接水下，让两层分线',rooms:[
    ['ABfe','城里 上行 深水 下行 中控','+.YY+','01 23'],
    ['ADc','道岔 尾灯 车影 末班车','Y^?Y'],
    ['abFE','水下 下站 城灯 上站 两层窗','Y+^Y+','01 23'],
    ['aDE','水下灯 城里灯 末班灯 总机','Y+Y.','02 12']
  ]},
  33:{pitch:22.8,rise:2.75,entry:'床沿',subject:'先把睡袋送到第一盏灯，再找爪印',rooms:[
    ['AdE','小睡袋 一盏灯 鞋尖 床底','.+^Y','01 02'],
    ['AbFe','爪印 毛团 小鞋 睡鼠 隧道','^?Y?+','01 23'],
    ['bCe','柜脚 长耳朵 丝带 灯下','Y?^+'],
    ['aBfE','第一只 第二只 第三只 灯芯 床沿','?^?Y+','03 13 23']
  ]},
  38:{pitch:22.2,rise:3.56,entry:'雪垄',subject:'薄冰上别停步，把光送到麦根',rooms:[
    ['aBFe','薄冰 麦根 萌芽 青穗 田埂','*+*^Y','01 23'],
    ['AdE','星灯 白霜 新绿 梯田','+**^','02'],
    ['abFE','药草 小药包 银线 大药包 王庭','*^Y*+','01 23'],
    ['Bce','金片 麦粒 春芽 雪垄','Y*^+','12']
  ]},
  41:{pitch:22.4,rise:3.12,entry:'旧站牌',subject:'影子沿旧路跑，照亮另一条路接住它',rooms:[
    ['AbFe','车门 行李 车窗 旧影 车头','^Y+?Y','13'],
    ['bCe','行李牌 新路 奔影 空座','+Y?^','02 12'],
    ['ADc','邮包 收据 影子 末节','Y^?+','02'],
    ['aBfE','回程牌 新车门 新车窗 小晚 旧站牌','+Y^?Y','13 23']
  ]},
  43:{pitch:20.4,rise:3.44,entry:'值班室',subject:'一处签名，两人应答，让值班人轮休',rooms:[
    ['aBfE','绯灯 薇尔娜 逐羽 雾岛栞 早班','Y?+?^','01 23'],
    ['BfCe','米露 奶蛋 星柚 月眠 午班','^?Y?+','01 23'],
    ['abFE','栗芽 伊芙琳 雪绒 瑟琳娜 夜班','+?Y?^','01 23'],
    ['AdE','奶蛙 小晚 空座 值班室','Y?^+','01 12']
  ]},
  45:{pitch:21.2,rise:3.72,entry:'碎云街',subject:'接上线和梁，给落下来的影子留片晴天',rooms:[
    ['aBFe','细线 红线 木梁 晴天布 云边','Y+~^Y','03 23'],
    ['BgE','檐角 碎云 钟楼 水面','~^Y+'],
    ['AbfE','金灯 披风 冰屑 晴天 长桌','+Y~^~','03 13'],
    ['aDe','凳腿 掌纹 小晚 碎云街','~Y?+','02 12']
  ]}
};
export const stations=Object.keys(houses).map(Number);
export const pace=4.2/60,reach=1.26,island=3.12,width=1.62;
export type Lamp=Point&{
  id:number;name:string;day:boolean;trial:Trial;needs:Lamp[];corner:boolean
};
export type Room={entry:Lamp;lamps:Lamp[];exit:Lamp};
export type Court={rooms:Room[];lamps:Lamp[];origin:Lamp;subject:string;center:Point;pitch:number};
export type Site=Pick<Point,'x'|'z'>;
export const distance=(p:Site,q:Site)=>Math.hypot(p.x-q.x,p.z-q.z);
export const bearing=(p:Site,q:Site)=>Math.atan2(q.x-p.x,q.z-p.z);
export function court(leg:Leg):Court{
  const h=houses[leg.station];
  if(!h)throw RangeError('此站没有借光庭');
  const {pitch,subject}=h,mirror=leg.choice===2?-1:1;
  const center={x:2*pitch*mirror,y:0,z:2*pitch};
  const lamps:Lamp[]=[],rooms:Room[]=[];
  const origin:Lamp={id:0,x:0,y:0,z:0,day:true,trial:'plain',name:h.entry,needs:[],corner:true};
  lamps.push(origin);
  let entry=origin;
  h.rooms.forEach(([layout,names,road,locks],section)=>{
    const [dx,dz]=[[0,1],[1,0],[0,-1],[-1,0]][section];
    const titles=names.split(' ');
    const add=(i:number,out:number,along:number,day:boolean,corner=false)=>{
      const y=corner?0:(day?1:-1)*h.rise*(leg.station===29?1:.77+.23*((i+section)%3)/2);
      const x=entry.x+mirror*(dx*along-dz*out)*pitch,z=entry.z+(dz*along+dx*out)*pitch;
      const node:Lamp={id:lamps.length,x,y,z,day,trial:crossing[road[i]],name:titles[i],needs:[],corner};
      lamps.push(node);return node;
    };
    const group=Array.from(layout,(ch,i)=>add(i,...plan[ch.toLowerCase()],ch===ch.toUpperCase()));
    for(const rule of locks?.split(' ')??[])group[Number(rule[1])].needs.push(group[Number(rule[0])]);
    const exit=section===3?origin:add(layout.length,0,4,(section+leg.station)%2===1,true);
    exit.trial=crossing[road[layout.length]];
    rooms.push({entry,lamps:group,exit});
    entry=exit;
  });
  return {rooms,lamps,origin,subject,center,pitch};
}

// Bridge: local s in metres along the beam, t across it (+ right).
// The landing disks and the first metres of the threshold are always flat.
export class Bridge{
  readonly a:Lamp;readonly b:Lamp;readonly length:number;readonly ux:number;readonly uz:number;
  readonly crest:number;readonly arch:number;
  readonly relays:{s:number;day:boolean}[]=[];
  private vault?:{start:number;end:number;top:number};
  constructor(a:Lamp,b:Lamp,room:Room){
    this.a=a;this.b=b;this.length=distance(a,b);
    this.ux=(b.x-a.x)/this.length;this.uz=(b.z-a.z)/this.length;
    this.crest=this.length*(.44+.04*((a.id+b.id)%4));
    // Long rays lose their image. Optical relays split a long walk into
    // flights, with enough approach on both sides to read the next lens.
    const span=(start:number,end:number)=>{
      const count=Math.ceil((end-start)/24);
      for(let i=1;i<count;i++){
        const s=start+(end-start)*i/count;
        this.relays.push({s,day:this.relays.length%2?b.day:!b.day});
      }
    };
    if(b.trial==='plain'){
      if(!(a.id===0&&room.lamps.length===1))span(0,this.length);
    }else{span(0,this.crest);span(this.crest,this.length);}
    // Vault above a third island on a long diagonal instead of running through it.
    const over=room.lamps.filter(p=>p!==a&&p!==b&&this.along(p)>0&&this.along(p)<this.length&&Math.abs(this.side(p))<island+width);
    this.arch=.28+.17*((a.id+b.id)%4);
    // An intervening landing need not be at the midpoint. Flatten the
    // crown across its whole diameter so even the rim clears the glass.
    if(over.length){
      const along=over.map(p=>this.along(p));
      this.vault={start:Math.min(...along)-island,end:Math.max(...along)+island,
        top:Math.max(...over.map(p=>p.y))+4.86};
    }
  }
  along(p:Site){return (p.x-this.a.x)*this.ux+(p.z-this.a.z)*this.uz;}
  side(p:Site){return (p.x-this.a.x)*this.uz-(p.z-this.a.z)*this.ux;}
  height(s:number){
    if(this.vault){
      const {start,end,top}=this.vault;
      const k=s<start?limit((s-island)/(start-island)):limit((this.length-s-island)/(this.length-end-island));
      const y=s<start?this.a.y:this.b.y;
      return y+(top-y)*k*k*(3-2*k);
    }
    const k=limit((s-island+.4)/(this.length-2*island+.8));
    return this.a.y+(this.b.y-this.a.y)*k*k*(3-2*k)+Math.sin(k*Math.PI)**2*this.arch;
  }
  at(s:number,t=0,y=0):Point{
    return {x:this.a.x+s*this.ux+t*this.uz,y:this.height(s)+y,z:this.a.z+s*this.uz-t*this.ux};
  }
}
