import {characters,lanternOrder,partyOrder} from './characters.ts';
import {chapters,greetings,letters} from './lantern.ts';
import {recruitQuests} from './story.ts';
import {keepsakes,stoneVoices} from './supper.ts';
import {hideouts} from './fireflies.ts';
import {songStories} from './echoPlay.ts';
import {postCourses} from './mailFlight.ts';
import {paths} from './walkNotes.ts';
import {fieldLines} from './encounters/script.ts';
import {dyes} from './dyeHouse.ts';
import {goodnight} from './constellation.ts';
import {bellInvitation,requests} from './familyVoice.ts';

type Line=[who:string,text:string];
const shortName=(name:string)=>name===characters.mouse.name?'阿鼠':name;
const lines:Line[]=[];
const byLabel=new Map<string,Line>();

// The menu supplies two strings, field events one. Keep the lookup exact so
// task hints, narration and unsigned notices cannot borrow a character's voice.
export function valleyLine(labelOrWho:string,text?:string):Line|undefined{
  const label=text===undefined?labelOrWho:labelOrWho+'｜'+text;
  const prefix=characters.mouse.name+'｜';
  return byLabel.get(label.startsWith(prefix)?'阿鼠｜'+label.slice(prefix.length):label);
}

function add(who:string,text:string,label?:string){
  if(!text)return;
  who=shortName(who);
  const key=who+'｜'+text;
  let line=byLabel.get(key);
  if(!line){
    line=[who,text];lines.push(line);byLabel.set(key,line);
  }
  if(label)byLabel.set(label,line);
}

// These lines live inside the encounter scripts or renderer-only album cards.
// Keep them independent of the renderer so the offline voice build can use Node.
const scenes:Line[]=[
  // Residents
  ['哞哞','今早他来帮我洗碗。洗了五只，打碎了六块肥皂。'],
  ['哞哞','他把凳子往里挪了挪。现在，谁都不用挤啦。'],
  ['哞哞','听见碗里哗啦啦了？他先替大家盛了汤。快去桌边！'],
  ['哞哞','去山顶敲一下饭铃。他听见了，就认得回家的路。'],
  ['哞哞','饭铃节，一人敲一下碗报平安。那晚我只听见了四声。'],
  ['哞哞','水车、苔林和风口，三处回响石还记得那天的事。'],
  ['哞哞','回家一个，就敲一下碗报平安。那晚只响了四声。你去对岸找找阿鼠的饭帖吧。'],
  ['哞哞','蓝碗的主人呀？涨水那天，他把你们四个小不点儿全装进了碗里。'],
  ['哞哞','在外头迷路了就敲碗，家里的声音能给你带一段路。'],
  ['呼呼','翅膀也能敲碗。滑翔时试试，每次离地有一回上升气流。'],
  ['呼呼','抓住岩壁往上爬。爬到顶，跳起再跳，穿过两道风环。'],
  ['呼呼','我在南边放了起跳台，撞着石头了就回那儿，能重新搭风。'],
  ['果果','桥工说，你送的汤没洒出一滴。真是的，他才不会用勺子呢。'],
  ['果果','北边暖汤埠的饭好了。把热汤捎给断桥的桥工，就能拿三束藤修桥。'],
  ['果果','蜜果吃一个就够了。给奶蛋留两颗，他说自己不饿，那就是饿得要命。'],
  // Approaching a landmark
  ['阿鼠','这几道门是邮差跑出来的。想跟我的影子赛跑吗？'],
  ['奶蛋','嘘……是我坐歪了碗口。走到铜槽那边，把碗口朝自己扳过来，好吗？'],
  ['阿斑','你敲一下，我记一个音。林子在唱一首很小很小的歌。'],
  ['呼呼','信要飞上去！先贴着岩壁跳一下，往上爬。'],
  ['石鼓','别过桥！水还在涨……四个小家伙，你们到家了吗？'],
  ['奶蛙','有人把小灯留在石头下面。进去看看。'],
  // Supper, reunion, then the variants for mail, memories, receipt and soup
  ['阿鼠','这封信走得可真远。收件人，石鼓。麻烦您在这儿按个手印！'],
  ['石鼓','我的碗……谁把缺的那一块补上了？'],
  ['奶蛋','我扶着碗，奶蛙抹的金漆。阿鼠……你尾巴上还有一点。'],
  ['阿斑','我数过了，碗上四个小手印。还差一个大的。'],
  ['奶蛙','把手给我。好啦！明年换你来敲第一声。'],
  ['哞哞','手先别收回去呀。来，锅底最后一勺，归你了。'],
  ['栗芽','我数了两遍，大家都有碗。石鼓，你怎么还往旁边挪呀？'],
  ['石鼓','我坐的这儿……从前是个空位。每年都有人摆一只蓝碗。'],
  ['砂砾','嗯，桌子接长了两回，那只碗一寸也没挪过。'],
  ['石鼓','那我挪一挪，咱们就又有一个空位了。'],
  ['绯灯','小蛙，你看！大家的灯都往河边去了。'],
  ['奶蛙','我给它们指的路。万一今晚，还有人找不到家呢？'],
  ['石鼓','汤凉得刚好。你们真的……等我吃饭了。'],
  ['石鼓','我照着纸船上的地址走，果然一粒米都没走错。'],
  ['奶蛋','八样旧物，连你垫桌脚的石片都在。这次，桌脚我来补。'],
  ['阿斑','我找到那张收据了。修碗费，五个人吃顿饭。今天正好付清。'],
  ['奶蛙','桥工托我也给你捎碗汤。慢点儿，今年谁都不赶路。'],
  ['奶蛙','一、二、三、四、五。正好！明年换你来敲第一声。'],
  // Mill, grove, dining table, bell, water post and regatta
  ['阿斑','先来谱架旁听一遍。记不住音高，就看看哪个碗在亮。'],
  ['阿斑','水、风、叶，最后又是水。听！一首从家门口出发，又回到家的歌。'],
  ['奶蛋','这儿通了。听见咕噜咕噜没有？是水，绝对不是我的肚子。'],
  ['奶蛙','得去山上敲一声饭铃，他才肯下来。'],
  ['奶蛙','饭帖说的那双大手，正好握得住这只碗。'],
  ['奶蛙','四只小的，一只大的。碗底有阿鼠的字！“饭帖藏在对岸木匣里。”'],
  ['石鼓','第五声……石鼓，平安。'],
  ['石鼓','蓝碗还在。咦，里头盛的是……汤？'],
  ['阿鼠','收件人，山顶的大家伙。快，带纸船去石洞那头放下水。'],
  ['阿鼠','好大的风！山上的回声会接力把信送到。他的回信呢？去营地邮筒看看。'],
  ['阿鼠','水把纸船送回家，回声把话捎上山。去营地的邮筒看看吧。'],
  ['果果','这么亮，连乌云都以为天亮了。下次咱们倒着开？'],
  ['果果','我负责划。你负责看路。刚才那道漩涡……算咱俩一起看漏的。'],
  // Photo captions and signed closing notes
  ['哞哞','把照片压在桌角吧。客人进门，先看见有自己的座。'],
  ['奶蛙','一、二、三……要是跳过两块，溪水还记得它们吗？'],
  ['阿鼠','给瀑布写信的话，记得用不化开的墨。'],
  ['奶蛋','水从天上下来，轮子把它接住。咳，我只负责看着。'],
  ['果果','晚霞从桥下面流过去了。你看，明天也会再流回来。'],
  ['守护兽','呼噜！那是我拉过的第一满车笑声。'],
  ['石鼓','这只碗不用再空着了。以后拍饭桌，叫我一起摆碗。'],
  ['栗芽','信绳满啦。绯灯把屋檐的晚霞缝在翼边，泠汐添了一道浪。下次展开滑翔翼，八个人都在风里陪你。'],
  ['阿斑','我本来找的是第五个倒影。翻到最后才发现，镜片里一直坐着我们。把蓝纸留在石鼓的碗下，明年再拍一回。'],
  ['阿斑','这张也夹进去。哪天翻开，就还认得这里。'],
  [characters.ember.name,'我把最后一个烤成了月牙，照着你拍的屋檐掰开，正好一人一半。'],
  [characters.brook.name,'信送到的时候，船早过了弯。可我还是能从你拍的波纹里，认出爸爸掌舵的手势。'],
  [characters.gale.name,'数到第七颗，老邮差说他头一回送信也走过这里。他还往图上画了一块能歇脚的云。'],
  [characters.moss.name,'原来我埋的那颗种子长这么大了！给大家留的八个挂钩，差一点藏在花底下。'],
  [characters.volt.name,'四个音，第四个要拖长。纸鸢在屋顶上绊了一下，我的琴弦正好跟着颤了颤。'],
  [characters.frost.name,'我在台阶上放了两双干鞋。你来收照片时，记得换一双。'],
  [characters.dune.name,'烧出八只深浅不同的碗。叠起来，正是从屋檐到天边的那一截蓝。'],
  [characters.luna.name,'看见我留的那一小点亮了吗？原来从这么远的地方望回去，家也只有一颗星那么大。'],
];
for(const [who,text] of scenes)add(who,text);

for(const {line} of Object.values(recruitQuests)){
  const [who,text]=line.split('｜');
  add(who,text);
}
for(const {name,line} of hideouts)add(name,line);
for(const text of songStories)add('奶蛙',text);
for(const [item,who,text] of keepsakes)add(who,text,who+'｜「'+item+'」'+text);

const lettersFound:Line[]=[
  ['石鼓的手印','“我走得慢，能不能替我把汤吹凉一点？” 信纸一直垂到了地上。'],
  ['石鼓的手印','“没晚。我坐在钟下，一直能闻见你们煮的米。” 末尾印着一颗好大的米粒。'],
  ['阿鼠的歪字','要寄回信的话，顺着木匣往北走。瀑布旁有两盏红灯，钻过石洞就是邮局。'],
  ['阿鼠的歪字','急！过溪踏石往北，有封信在木匣里。请找出收件人。署名，绝对不是阿鼠。'],
  ['没写名字的信','“涨水那天，多亏了你那双大手。今天的饭，也给你留了一份。”'],
];
const quotes=(text:string)=>Array.from(text.matchAll(/“([^”]+)”/g),m=>m[1]);
for(const [item,text] of lettersFound){
  const author=item==='石鼓的手印'?'石鼓':'阿鼠';
  add(author,quotes(text)[0]??text,item+'｜'+text);
}
for(const text of Object.values(stoneVoices)){
  const [words]=quotes(text);
  if(words)add('石鼓',words,'那晚的回声｜'+text);
}

for(const chapter of chapters)for(const [who,text] of chapter.lines)add(who,text);
for(const id of lanternOrder){
  const who=characters[id].name;
  add(who,greetings[id]);
  add(who,letters[id].slice(1).join(''));
}
for(const {writer,letter} of postCourses)add(characters[writer].name,letter);

for(const id of partyOrder){
  const who=characters[id].name;
  add(who,'一、二、三、四。我们都到家了。石鼓，轮到你啦！');
  const walk=paths[id];
  add(who,walk.invitation);
  for(const message of [walk.question,...walk.replies.map(([,response])=>response)]){
    // The second reply to Verna comes from inside the house. Aster, however,
    // speaks twice in her second response, with an action between the lines.
    const words=quotes(message);
    if(id==='verna')words.splice(1);
    add(who,words.join(''),shortName(who)+'｜'+message);
  }
}

// Append new sessions after existing cues so previously rendered takes keep their IDs.
for(const {artist,reply} of dyes)add(characters[artist].name,reply);
for(const id of lanternOrder)add(characters[id].name,goodnight[id]);
add('奶蛙','换哨！');
add('哞哞','给你盛着呢。');
add('石鼓',bellInvitation);
for(const id of lanternOrder)add(characters[id].name,requests[id]);

for(const {id,text} of fieldLines)add(characters[id].name,text);
export const bowlBridgeLines=[
  ['奶蛙','四只小碗，一只大碗。咦？我还没进屋呢，谁在里面喊我回来啦？'],
  ['哞哞','哎，先别收碗。阿鼠刚跑去泥脚印巷了，你看，脚印怎么是倒着的？'],
] as const;
for(const [who,text] of bowlBridgeLines)add(who,text);
export const valleyLines:readonly Line[]=lines;

// A menu may re-render when a save resolves, the model is toggled or photos
// finish loading. Keep the current turn and any follow-up bound to its page.
type VoicePlayer={valley:(label:string)=>void;stop:()=>void;readonly speaking:boolean};
export class ValleyReading{
  private player:VoicePlayer;
  private label='';
  private timer?:number;
  constructor(player:VoicePlayer){this.player=player;}
  show(label=''){
    if(this.label===label)return false;
    this.cancel();
    this.label=label;
    if(label)this.player.valley(label);
    else this.player.stop();
    return true;
  }
  cancel(){
    window.clearTimeout(this.timer);
    this.timer=undefined;
  }
  after(delay:number,next:()=>void){
    this.cancel();
    const advance=()=>{
      if(document.hidden||this.player.speaking){
        this.timer=window.setTimeout(advance,200);return;
      }
      this.timer=undefined;next();
    };
    this.timer=window.setTimeout(advance,delay);
  }
}
