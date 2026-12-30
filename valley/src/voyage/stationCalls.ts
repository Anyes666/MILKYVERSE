// The announcer speaks over the train intercom. The screen's passenger list
// is a ticket, not a string stitched together out of borrowed syllables.
import type {Dispatch} from './rail/rules.ts';
import {inner,locked} from './rail/rules.ts';
import {platform} from './rail/chart.ts';
export const dispatcher='月见里澪';
const departures=[
  '点两边的圆岔，朝亮着的人和水滴开。',
  '这封信啊，寄件人和收件人同名。',
  '给小个子留个座。坐稳了，我才开。',
  '把报平安的灯，送回各自的窗下。',
  '车顶响了十一下。少的那滴雨呢？',
  '哎呀，纸包全湿了。认认上面的字。',
  '屋檐下面有窝燕子。雨得绕个弯。',
  '还剩一张票。小姑娘，你忘了拿。',
  '慢慢走。花盆重，车会等你。',
  '两列车都叫蜗牛。上车先看方向哦。',
  '温室借去的时间，今天可以取了。',
  '下一圈，陪花钟走过四点十七分。',
  '守门的人，偶尔也该出趟城吧。',
  '红纸包糖，白纸包药。别递错啦。',
  '灯匠分坐两边，桥头桥尾一起修。',
  '换哨车就要出发了。岗亭的钥匙呢？',
  '断线各上一辆车。终点见。',
  '针线箱先放一放。小助手，上车。',
  '借来的礼服，衣领内侧写着名字。',
  '这么多人一起说，我可记不过来。',
  '巡逻车，今晚换条没走过的路吧。',
  '请小满副官接听。对，有尾巴那位。',
  '两块站牌重名了。看背后的星号。',
  '麻烦给后面那位推车的也补张票。',
  '亮灯的窗口，今天还愿意收信。',
  '两行字分开了。记得让它们同站下。',
  '代写的走这边。亲笔信，单独寄。',
  '地址藏在邮戳下面。看得清吗？',
  '末班车第三次经过我身边了。真巧。',
  '听到叹气了？嗯，我忘关话筒了。',
  '这次请跟我来。咱们把车头调回来。',
  '靠窗那排留个座，好吗？没人打扰的。',
  '两位一组，牵好手。小爪子也算。',
  '小家伙们，上风那边才不会呛到。',
  '最后一车了。再数数背篓里的耳朵。',
  '橡果灯指的方向，就是去雪境的出口。',
  '把手搁在暖风口旁边。别贴得太近。',
  '王庭两侧都在等药。两辆车一起走。',
  '有人把一句话，分成两半寄来了。',
  '返程名单上，请添上她的名字。',
  '找行李的旅客，麻烦站到灯下。',
  '名字念到一半，别急着替人回答。',
  '旧的值班表，今天到这儿就作废啦。',
  '我来松开车轮。想走哪边，由你。',
  '有条街掉了下来。接住两头的邻居。',
  '三条路，一个站台。大家挨近一点。',
  '夜渡最后一班，乘客们，准备好了吗？',
  '明天的票，今天可以自己挑座位了。'
];
const finals=[
  '勺子给我。汤啊，咱们一人一碗。',
  '阿鼠，你有一封自己的信。',
  '小晚的票别剪角。让他自己留着。',
  '听，这一回每家都有自己的声音。',
  '晴铃的那一滴，送回云里去吧。',
  '认到自己的纸包了吗？拿好了。',
  '燕子到家啦。屋檐下一滴雨都没有。',
  '票根留着。下次晴天还能用。',
  '您扶好花盆，我替您扶着门。',
  '小蜗牛，两根触角也要进车厢哦。',
  '园丁先生，还您的那一分钟到了。',
  '赶上啦。喜欢哪朵，慢慢挑。',
  '靴底有雪。进城后找个地方烤烤。',
  '糖罐有点沉。小朋友，两只手捧好。',
  '灯梁到了。今晚桥上会很亮吧。',
  '陛下，您也可以买一张下班的票。',
  '线头给我一下。我捏着，你来打结。',
  '小助手，针脚歪一点也挺好看。',
  '礼服还回去以前，留张照片吧。',
  '桃绒，耳尖上的蝴蝶结又松啦。',
  '斥候先生，星图卷起来就能上车了。',
  '小满，车上的铃可不许咬。',
  '迷路了就上车。这一站我认得。',
  '副官，你的座位在车厢里面。',
  '退信不用扔。回来也算一次抵达。',
  '别急着拆。看看角落里那行小字。',
  '两封信，先读自己写的那一封吧。',
  '栞，下车前，检查一下斗篷口袋。',
  '后面那盏尾灯，终于离我们远了。',
  '有只猫在话筒上睡着了。小声点哦。',
  '鸣弦，能借我听听伞上的雨声吗？',
  '靠窗的座位留给我？谢谢啦。',
  '小家伙的爪印，一路印到车窗上了。',
  '想打喷嚏就打吧。我把窗打开。',
  '米露，灯举高一点。咱们一起找奶蛋。',
  '米露，我看见你举的灯了。',
  '小客人，掌心暖和一点了吗？',
  '药师先生，麦穗落在您肩上啦。',
  '请给那只小鸟，留一张安静的长椅。',
  '陛下，回去的车票也替您备好了。',
  '箱子上写的，是你自己的名字吧？',
  '阿斑，看这里。手印正好拼得上。',
  '守夜人，签完这一笔就交班啦。',
  '末班车的乘客们，还有谁想出发？',
  '天放晴啦。搭桥的人也请过桥吧。',
  '抬一下脚。家门槛到了。',
  '小晚，最后一盏门灯，留给你开。',
  '今天不报站了。闻见饭香了吗？'
];
const details={
  back:'别慌。扳好岔，我让车倒回来接。',
  inner:'再扳里侧的岔。让两边亮轨通到金色站台。',
  slow:'看清旅客在哪儿。我们来得及。',
  loose:'两边的联动解开了。现在，慢慢来。',
  link:'链环会一起转。快车过岔，再看慢车。',
  bridge:'这段桥换了上下行。目光跟着亮轨走。'
};
const aside=['先看尾灯，再看下一盏站灯。','休息室到了。请带好随身的小青蛙。','伞放这儿，接下来的站我自己来报。','这次……我也有一张乘客的票。'];
export const broadcasts=[...departures,...finals,...Object.values(details),...aside];
export function stationCall(a:Dispatch){
  if(a.cars.every(locked))return;
  if(a.cars.some(c=>c.back||c.hold))return details.back;
  if(a.index===0&&a.leg.station===1&&a.cars.every(inner))return details.inner;
  if(a.index===0)return departures[a.leg.station-1];
  if(a.index===a.runs.length-1)return finals[a.leg.station-1];
  if(a.slow)return a.run.link?details.loose:details.slow;
  if(a.linked)return details.link;
  if(a.run.bridge.some(Boolean)&&a.cars.some(c=>!c.aboard))return details.bridge;
  if(a.leg.chapter===8&&a.index===Math.floor(a.runs.length/2))return aside[a.leg.station-29];
}
const arrow=['↑','↓'];
export function manifest(a:Dispatch){
  const next=a.runs[a.index+1];
  if(a.cars.every(locked)&&next){
    const first=next.express?'右':'左',link=next.link?' · 联动':'';
    return '下一班　左'+arrow[next.west]+'　右'+arrow[next.east]+'　'+platform[next.berth]+'站台 · '+first+'快'+link;
  }
  return a.run.person+'　·　'+a.run.memory+'　/　'+platform[a.run.berth]+'站台';
}
