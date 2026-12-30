import type {Leg} from '../base.ts';

// Travel is measured along the track, not as the crow flies on the signal diagram.
// 30 units/m. Both loops have 80 m of rail, including the submerged approaches.
export const metre=30, length=80*metre;
export type Bit=0|1;
export const flip=(b:Bit):Bit=>b===0?1:0;
export type Berth=0|1|2;
export const platform=['上','中','下'];
export const forkX=.143, pointsX=.341, stopX=.241, quayX=.438;
export const islandY=[.254,.497,.747];
export const trackY=[.325,.669];
export const ferryX=(side:Bit,x:number)=>side?1-x:x;
export const slowKey={u:.896,v:.858};

// Each station has a passenger, a recollection, a timetable and an interlocking
// plan. 0/3 head for the outer quays. 1/2 bring opposite branches to the middle.
// 4/5 are same-bank transfers to the middle. Letters describe physical bridges
// and linkages, independent of the destination. Last calls are specified separately.
const charts=[
 ['小蛙','汤香','01230514','.','..'],
 ['阿鼠','爪印','24315021','.w','w'],
 ['小晚','旧票','10432520','.e','e'],
 ['哞哞','灶火','35240132','we.','b'],
 ['听雨人','笑声','15034213','ew','e'],
 ['船主','包裹','50213401','w.b','w'],
 ['屋主','燕巢','24103514','bew','b'],
 ['晚归人','干地','32510420','ebb.','a'],
 ['花商','花盆','30412504','.a','a'],
 ['小蜗牛','分针','52031451','e.a','ae'],
 ['园丁','窗光','01453240','aw.e','aw'],
 ['迟到客','凭条','14253045','eaba','ab'],
 ['哨兵','靴声','25031425','a.w','ae'],
 ['孩子','糖罐','34105213','ea.a','aw'],
 ['灯匠','灯梁','20435142','a.be','ab'],
 ['薇尔娜','门钥匙','43052103','aewb','ab'],
 ['裁缝','袖口','30251420','.i','i'],
 ['助手','针脚','05423051','ie.w','iw'],
 ['衣主','礼服','53102415','iwe.','ie'],
 ['桃绒','耳尖','21034521','ia.w','ib'],
 ['斥候','星图','32150432','awb','iw'],
 ['小满','哨音','10543203','iaei','ie'],
 ['领航员','路标','24051324','bewi','ab'],
 ['副官','座椅','41305214','iaeb','ib'],
 ['送信人','退信','10534213','iwa','aw'],
 ['收件人','笔迹','32041523','aieb','ie'],
 ['写信人','杯沿','45203143','ieaw','ab'],
 ['雾岛栞','门把','01452301','aiwb','ib'],
 ['夜班客','尾灯','40351240','eabi','ae'],
 ['小猫','叹息','32145032','iwba','iw'],
 ['鸣弦','伞尖','05143215','eaiw','ab'],
 ['月见里澪','热可可','14502310','iawb','ib'],
 ['小住客','爪印','30215430','awi','aw'],
 ['小龙','喷嚏','45103241','ebia','ie'],
 ['奶蛋','星灯','01245321','ibae','ab'],
 ['米露','鸟影','35410235','aewi','ib'],
 ['幼兽','体温','20345102','bawi','iw'],
 ['药师','麦穗','05132450','ieba','ae'],
 ['知更鸟','长椅','41203514','awie','ib'],
 ['瑟琳娜','白羽','32045130','aibw','ab'],
 ['旅人','行李','21405321','iwea','ie'],
 ['阿斑','手印','30415203','abea','aw'],
 ['守夜人','签名','52034150','wiba','ab'],
 ['末班客','名字','04351240','bawi','ib'],
 ['搭桥人','晴天','31542031','eawb','ae'],
 ['一家人','门槛','14035214','ieaw','iw'],
 ['小晚','门灯','52431025','iabe','ab'],
 ['小晚','晚饭','03125430','iawb','ib'],
] as const;
export type Run={
  west:Bit;east:Bit;berth:Berth;
  link:0|1|2;bridge:[boolean,boolean];express:Bit;human:Bit;
  person:string;memory:string;
};
// The last manifest belongs to the scene itself. The other cars carry
// neighbours and details from that district. A pair is always transferred
// together, including when the passenger and memory swap banks.
const districts=[
  '厨娘/米香 小邻居/饭铃 渡客/桨声 送信人/门牌 老爷爷/空碗 洗碗工/泡沫 小店主/收据 孩子/雨靴 灯匠/灶灯 小客人/汤勺',
  '伞匠/伞骨 船夫/橹声 屋主/水痕 邮差/纸船 晒衣人/衣夹 燕子/屋檐 小画家/晴天 孩子/靴声 乘船客/雨篷 船匠/麻绳',
  '花童/叶尖 园丁/温室 摊主/盆底 钟匠/齿轮 迟到客/花票 蜜蜂/花粉 小蜗牛/银线 游客/日影 女孩/花环 牧童/笛声',
  '巡夜人/靴声 哨兵/号角 孩子/糖纸 店主/姜汤 驿卒/木牌 小工/斜灯 药师/药包 灯匠/木梁 老兵/哨音 归人/家门',
  '针娘/银针 衣主/袖扣 小帮工/顶针 新娘/裙摆 住客/线头 孩子/蝴蝶结 店主/碎布 老裁缝/软尺 织工/线轴 访客/风声',
  '水手/航灯 领航员/星图 巡逻员/哨声 观星客/月灯 乘务员/座椅 哨兵/旗语 舵手/海风 小猫/铃声 船医/白布 侦察员/铅笔',
  '邮差/投递章 寄信人/落款 老邻居/门铃 小学徒/信纸 收件人/地址 店员/热茶 读者/铅字 旅客/明信片 少年/墨水 看门人/铜锁',
  '夜班客/尾灯 乘务员/车铃 小猫/遥控器 司机/报站声 孩子/玩偶 维修工/扳手 老乘客/靠窗票 常客/甜点券 引导员/站牌 站长/长伞',
  '小獭/睡袋 幼兽/爪印 小鸟/羽毛 猫头鹰/树枝 孩子/床头灯 牧人/山风 守灯人/灯芯 松鼠/橡果 游客/回音 小兽/绒毛',
  '麦农/青穗 药师/药盒 小鸟/长椅 访客/披风 小兽/体温 侍卫/白羽 登山客/雪光 燕子/巢穴 宫人/烛焰 牧人/麦田',
  '旅人/行李牌 候车客/车窗 保管员/钥匙 掌灯人/灯芯 站务员/签名簿 乘务员/空座 孩子/手印 夜班客/困意 搬运工/旧箱子 归人/回信',
  '奶鼠/红绳 奶蛋/脚印 阿斑/旧照片 绯灯/屋梁 桃绒/蝴蝶结 小满/银哨 雾岛栞/信封 月见里澪/热可可 米露/星灯 瑟琳娜/白羽',
];
const patternTable=[
  [0,0,0],[0,1,1],[1,0,1],[1,1,2],[0,0,1],[1,1,1],
] as const;

export function timetable(leg:Leg):Run[]{
  const [person,memory,order,plan,final]=charts[leg.station-1];
  const manifest=districts[leg.chapter-1].split(' ');
  // The next two cars need the same arrival tracks. They leave the two depots
  // only once both previous cars have docked and transferred their loads.
  const count=Math.ceil(leg.span/(length/5));
  const runs:Run[]=[];
  let departures=-1,arrivals=-1;
  for(let i=0;i<count;i++){
    const last=i===count-1;
    const signals=last?final:plan[(i+leg.choice)%plan.length];
    const bridge:[boolean,boolean]=[signals.includes('w')||signals.includes('b'),signals.includes('e')||signals.includes('b')];
    const [guest,item]=manifest[(i+leg.station+leg.choice-1)%manifest.length].split('/');
    const link=signals.includes('a')?1:signals.includes('i')?2:0;
    // Preserve the previous points. Reorder trains within the district so
    // both dispatch and arrival require a different routing on every run.
    const start=Number(order[(i+leg.choice)%order.length]);
    const options=patternTable.map((_,k)=>{
      const [w,e,berth]=patternTable[(start+k)%patternTable.length];
      const west=bridge[0]?flip(w):w,east=bridge[1]?flip(e):e;
      return {west,east,berth,d:west*2+east,a:(berth-w)*2+berth-e};
    }).filter(p=>p.d!==departures&&p.a!==arrivals);
    const best=options.find(p=>!link||!i||(link===1?(p.d^departures):(p.a^arrivals))!==3)??options[0];
    const {west,east,berth}=best;
    departures=best.d;arrivals=best.a;
    runs.push({
      west,east,berth,bridge,link,
      express:leg.station<3?0:((i+leg.station+leg.choice)%2) as Bit,
      human:leg.chapter<3||last?0:(i+leg.station)%2 as Bit,
      person:last?person:guest,
      memory:last?memory:i===Math.floor(count/2)&&leg.token&&leg.token.length<=5?leg.token:item,
    });
  }
  return runs;
}
