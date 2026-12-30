import {lanternOrder,type CharacterId,type LanternId} from './characters.ts';
import type {Progress} from './save.ts';
import {PartyManager,type PartyState} from './party.ts';

export interface LanternDesk {
  walking?:(id:CharacterId)=>void;
  rain?:(id?:CharacterId)=>void;
  track?:(id:string)=>void;
  speak:(name:string,warm?:boolean)=>void; save:()=>Progress; close:()=>void; equip:(order:CharacterId[],active:CharacterId)=>Promise<boolean>;
  invite:(id:LanternId)=>Promise<boolean>; draw:()=>Promise<LanternId|null>; run:(storm:boolean)=>void;
}
export const pool:readonly LanternId[]=['volt','frost','dune','luna'];
export const chapters:{id:LanternId,title:string,goal:string,lines:[string,string][]}[]=[
  {id:'ember',title:'一盏歪灯',goal:'到营地的歪灯旁，和绯灯说话',lines:[
    ['奶蛙','绯灯姐，你把咱家门口的灯挂歪了。照着河滩，台阶上倒是黑的。'],
    ['绯灯','我试了七回才挂这么歪。你蹲低点，趴到草里看。'],
    ['奶蛙','咦？那边的水里也有一盏。两盏灯正好夹着上岸的石头。'],
    ['绯灯','那年涨水，咱们在屋里喊破了嗓子，外面一声也听不清。后来我就想，得有个能看见的记号。'],
    ['奶蛙','……可你自己回家怎么办？这级台阶，我一天能绊三回。'],
    ['绯灯','所以给你也做了一盏。小蛙，今天换你来接我。']
  ]},
  {id:'brook',title:'漏水的纸船',goal:'先接绯灯回家，再打开路边木匣，找到阿鼠的信',lines:[
    ['泠汐','先别展开！信的背面还有几道折痕。对上这两个角，往里一捏。'],
    ['奶蛙','一条船？底下还有个洞！你小时候教我叠的船，就没一条浮得住。'],
    ['泠汐','那是给你洗脸的。这一条，瞧，破洞边上有一圈干掉的奶皮。'],
    ['绯灯','我记起来了。那晚你把自己的水手帽倒扣在水里，给我们一趟趟运热奶。'],
    ['泠汐','可回程的时候，岸上总有个人，把我那份留在一条小船里。'],
    ['奶蛙','今天不用船了。给你留的那碗就在家里。帽子也拿来，我给你洗。']
  ]},
  {id:'gale',title:'退回的家书',goal:'接回泠汐，唤醒任意一块回响石',lines:[
    ['逐羽','有封信跑了三个山头，又回到我包里了。地址只写了“晚上还亮着灯的那家”。'],
    ['泠汐','那还不好找？沿着河走呗。'],
    ['逐羽','我走了呀。第一家说，怕送信的摸黑，留了一盏。第二家说，隔壁亮着，自己也想挂一盏。'],
    ['奶蛙','所以现在整条河都亮了？'],
    ['逐羽','嗯。还有，你们谁见过写信的人？落款是一只沾奶的小爪子。'],
    ['奶蛙','先把包放下，喝口热的。你看杯子上，是不是又多了一只？'],
    ['逐羽','……原来是寄给我的啊。']
  ]},
  {id:'moss',title:'把桌子搬出去',goal:'接回逐羽，再唤醒第二块回响石',lines:[
    ['栗芽','都别进来！我把饭厅挖了。'],
    ['奶蛙','栗芽！你又把过冬的栗子埋在地板底下了？'],
    ['栗芽','我在量树根。从前你们每回说“再挤一挤”，总有人端着碗，悄悄蹲到门外去。'],
    ['绯灯','所以你打算把墙拆了？'],
    ['栗芽','我只拆了一块板。你们搭把手，把桌子抬到树下。缺的那一截，刚好拿它接上。'],
    ['奶蛙','那我去把门口的灯摘下来，挂到树上。'],
    ['栗芽','门口那盏留着呀。奶家人还有在路上的呢。']
  ]}
];
export const greetings:Record<LanternId,string>={
  ember:'小蛙，灯杆给你。走慢点，我在后面看着呢。',
  brook:'船靠岸啦！给我留的那碗，可不许偷偷喝掉。',
  gale:'给奶家人的信，今天我也能拆一封了。',
  moss:'再往旁边挪一点。好！这回谁也不用蹲门口了。',
  volt:'听见这三个音，就知道是我敲门。小时候小蛙还得踩着凳子给我开门呢。',
  frost:'奶蛙寄的围巾太长了。我把另一头带回来，正好咱俩一起围。',
  dune:'谁说桌子不够长？我带了刨子。先吃饭，吃完我跟栗芽一起接。',
  luna:'我在天上认路，看的是咱家那盏歪灯。别扶正呀，扶正我就找不到啦。'
};
export const letters:Record<LanternId,[string,string,string]>={
  ember:['第八回','小蛙，你知道吗？我今天爬上梯子，发现那盏灯被人动过。','这回照得见河滩，也照得见门槛。你垫在下面的那块小饼干，我没舍得吃。'],
  brook:['回程票','我把旧水手帽洗了三次，还是有股奶味。着急了半天，后来才发现，是你把热奶藏在了柜子里。','明天停航一天。船长想坐一回船头，你来划，好不好？'],
  gale:['收件人亲启','邮局新订了一条规矩，送信员也可以收到信。','我把你的爪印描进了邮戳。今天送出去的每封信，翻过来都能看见你跟人打招呼。'],
  moss:['第二年春天','上次拆的那块地板底下，还真有一粒栗子。我没敢说。','今天它从桌板的缝里钻出来了。大家把盘子往旁边挪了挪，给它也留了个位子。'],
  volt:['第四下','从前我回家，琴弹三声，门里就会响起凳子挪动的声音。后来有好些年，我总在曲子里空出这一拍。','今晚你拿汤勺在碗沿上一敲。小蛙，明天我们把这段录下来吧。'],
  frost:['半条围巾','围巾的一头挂在冰原的信箱上，另一头被我攥在手里。大雪封路那几天，怕走丢，我就沿着它往回摸。','今天进门才发现，你一直在往这头织。难怪怎么走，都没走到头。'],
  dune:['桌脚下的秘密','旧桌腿短了半寸。谁在下面垫了三封信？我换了块木楔，把信拿去晒干了。','全是提醒我回来修桌子的。原来你们每年都盼我回家。下次桌子好好的，也要给我寄一封。'],
  luna:['认星图','你问我，天上哪颗星叫奶家。我往下指，你还笑我看反了。','从山顶飞回来的时候，河弯那一串灯里，真有一颗会朝我跑过来。就是你手里那一颗。']
};
export type LanternState={stormBest:number,letters:LanternId[],draws:LanternId[],runs:number,best:number,earned:number};
export type LanternEvent=
  | {type:'inviteHome',id:LanternId,expected:number,members?:PartyState['members']}
  | {type:'lanternDraw',roll:number,expected:number,members?:PartyState['members']}
  | {type:'nightReward',score:number,rounds:number,storm?:boolean,crew?:CharacterId[]};
export function readLantern(raw?:Partial<LanternState>,unlocked:CharacterId[]=[]):LanternState{
  const count=(n=0)=>Number.isSafeInteger(n)&&n>0?Math.min(n,1e9):0;
  const draws=Array.isArray(raw?.draws)?raw.draws.filter(id=>pool.includes(id)&&unlocked.includes(id)):[];
  const runs=count(raw?.runs);
  const letters=lanternOrder.filter(id=>unlocked.includes(id)&&Array.isArray(raw?.letters)&&raw.letters.includes(id));
  return {letters,stormBest:count(raw?.stormBest),draws:[...new Set([...draws,...pool.filter(id=>unlocked.includes(id))])],runs,best:count(raw?.best),earned:Math.min(3*runs,count(raw?.earned))};
}
export function ready(s:Progress,id:LanternId){
  const i=chapters.findIndex(c=>c.id===id);
  return i>=0&&(i===0||s.party.unlocked.includes(chapters[i-1].id))&&
    (i!==1||s.opened.includes('chest0')||s.won)&&s.stones.length>=i-1;
}
export function tickets(s:Progress){
  return Math.max(0,3+s.opened.length+s.stones.length+chapters.filter(c=>s.party.unlocked.includes(c.id)).length+
    s.lantern.earned-3*s.lantern.draws.length);
}
export function drawCandidate(s:Progress,roll:number){
  if(!Number.isFinite(roll)||roll<0||roll>=1||tickets(s)<3)return null;
  const choices=pool.filter(id=>!s.party.unlocked.includes(id));
  return choices[Math.floor(roll*choices.length)]??null;
}
// A draw and the new party member share the same IndexedDB transaction.
export function lanternEvent(s:Progress,c:LanternEvent){
  const l=s.lantern;
  if(c.type==='nightReward'){
    if(!Number.isSafeInteger(c.rounds)||c.rounds<1||c.rounds>3||!Number.isSafeInteger(c.score)||c.score<0)return false;
    l.runs++;l.earned+=c.rounds;
    if(c.storm)l.stormBest=Math.max(l.stormBest,c.score);
    else l.best=Math.max(l.best,c.score);
    if(c.rounds===3)for(const id of lanternOrder){
      if(c.crew?.includes(id)&&s.party.unlocked.includes(id)&&!l.letters.includes(id))l.letters.push(id);
    }
    return true;
  }
  if(s.party.revision!==c.expected)return false;
  const team=new PartyManager({...s.party,members:c.members??s.party.members});
  if(c.type==='inviteHome'){
    if(!ready(s,c.id)||!team.recruit(c.id))return false;
  }else{
    const id=drawCandidate(s,c.roll);
    if(!id||!team.recruit(id))return false;
    l.draws.push(id);
  }
  s.party=team.state;s.party.revision++;
  return true;
}
