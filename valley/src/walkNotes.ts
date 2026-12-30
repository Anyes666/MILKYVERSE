import {isCharacter,partyOrder,type CharacterId} from './characters.ts';

export type Reply=readonly [words:string,response:string];
export interface PlaceMemory {
  site:string;
  title:string;
  invitation:string;
  scene:string;
  question:string;
  replies:readonly [Reply,Reply];
}

// Keep the addressed traveller unnamed:
// the party leader can be any other member of the family.
export const paths:Record<CharacterId,PlaceMemory>={
  frog:{
    site:'inlet',title:'最小的一双脚',
    invitation:'陪我到南湾踩脚印吧。要在浪头漫上来以前。',
    scene:'奶蛙把两只脚放进沙里一个很大的鞋印，摇摇晃晃蹦了三步。',
    question:'“小时候下雨，大家在前面踩给我走。现在换我走在前面，你跟得上吗？”',
    replies:[['试试你的蛙跳','奶蛙使劲跳过一条细水沟，立刻回头伸出短短的手。“这一段我拉你。”'],
      ['看看身后','两排脚印在浪里一深一浅。奶蛙蹲下来，在中间按了一枚小小的奶滴。']]
  },
  mouse:{
    site:'homePost',title:'告示背后',
    invitation:'我掉了一张字条。就去告示牌那儿找，别跟别人说。',
    scene:'阿鼠取下钉子。整块旧木板背面，都是挤挤挨挨的字。',
    question:'“谁不吃葱、谁怕雷，我怕记混了。只剩一个角，写点什么好呢？”',
    replies:[['阿鼠也要吃热饭','他把这行字描了一遍，又抬头问，“那今天谁替我喊大家吃饭？”'],
      ['今天轮到我们记你','他一口气说了三样爱吃的菜。刚转身，又小跑回来补上一句，“汤里要搁葱。”']]
  },
  egg:{
    site:'bakery',title:'有一道缝的面包',
    invitation:'我闻到烤面包的香气了。咱们去花火面包房等第一炉。',
    scene:'有一只刚出炉的小圆包从中间裂开了。奶蛋抱了好久，又把它捧过来。',
    question:'“跟我的壳好像。你听，里面还在咔嗒咔嗒响。”',
    replies:[['里面住了谁呀','奶蛋把面包贴到耳边。“一只小小的勇气。它也在试着顶开壳。”'],
      ['趁热掰成两半','热气把我们的脸熏得红红的。奶蛋把大的一半塞给我，又从边上揪走一点脆皮。']]
  },
  aban:{
    site:'mother',title:'斑点落在树下',
    invitation:'奶花母树底下有几块影子，跟我背上的斑点一模一样。',
    scene:'阿斑转了半圈，把影子往树荫里一藏。风一来，地上多了好多斑点。',
    question:'“小时候躲在这里，大家每次都能找到我。你猜，哪儿露馅了？”',
    replies:[['尾巴在打拍子','阿斑慌忙把尾巴卷起来。树叶又落下一片，尾尖还是忍不住跟着摇。'],
      ['笑声太响了','我还没说完，他就笑出了声。连挂在树上的相片也沙沙地笑起来。']]
  },
  ember:{
    site:'camp',title:'给晚归的人',
    invitation:'天暗前陪我回趟营地。我有一件想试了很久的事。',
    scene:'绯灯在帐篷后藏了半截灯芯。灯纸上画着一口歪歪的锅，两只耳朵从锅沿上探出来。',
    question:'“要是我也有一天赶不上晚饭，这盏灯该挂在哪儿？”',
    replies:[['挂在帐篷门口','她在纸上添了一股热气。“看见这口锅，我就知道，会有人给我再热一回。”'],
      ['挂在我的挎包上','她把灯绳绕在我的扣子上。“那我就认准这个小亮点，走多远都跟你一起回来。”']]
  },
  brook:{
    site:'dock0',title:'水线边的个子',
    invitation:'村口渡口的木桩上有几条短横线，陪我去量一量。',
    scene:'泠汐摘下水手帽，踮起脚靠着旧木桩。水痕间歪歪扭扭地刻着一排日期。',
    question:'“从前每回来一艘船，我就长高一点。今天轮到我开船，应该刻在哪儿？”',
    replies:[['帽顶也算进去','泠汐把帽子戴得高高的。“这么一来，下一条就得请逐羽飞上去刻啦。”'],
      ['再加上浪花的高度','一片水花扑过来，把两个人都浇透了。最高的那道水痕慢慢晒干，旁边多了一条小鱼。']]
  },
  gale:{
    site:'office',title:'没有邮票的信',
    invitation:'陪我去水帘邮局翻一翻旧信袋，最底下还有一件没送到。',
    scene:'信封只写了四个字，交给家人。折痕处补过好多次，里面是一根青色的绒羽。',
    question:'“头回送信掉下来的。地址写成这样，到底算谁的呢？”',
    replies:[['我来签收','逐羽把袋子倒了个底朝天，终于摸出一方小章。印泥干了，我们只好按了个带水的指印。'],
      ['贴在全家的相册里','青羽夹进第一页。逐羽念了一遍收件人，把“家人”两个字念得格外响。']]
  },
  moss:{
    site:'shelter5',title:'多带一粒种子',
    invitation:'出村往北走，路边第一间汤摊。陪我去给它挑一片树荫。',
    scene:'栗芽从铜壶里倒出两粒种子，放到太阳照得最热的那张长凳旁。',
    question:'“大的这一棵给喝汤的人遮太阳。小的呢？”',
    replies:[['给排队的人','栗芽从凳边走到队尾，丈量了好几步。“等它们长大，正好能把手牵起来。”'],
      ['留给煮汤的人','她绕去灶台背后，蹲下挖了个小坑。“对呀，他站得最久。”']]
  },
  volt:{
    site:'song',title:'碗沿的小缺口',
    invitation:'来听一听六色碗琴。我今天只想敲一个音。',
    scene:'鸣弦用指尖沿着最小的碗走了一圈。轻轻一叩，余音里藏着细细的沙响。',
    question:'“这只碗以前盛过我的第一口饭。有了缺口以后，它倒比别的碗多唱了一个音。”',
    replies:[['给它留一拍空白','大家都安静下来。那声细响穿过风声，轻轻落在空出来的一拍里。'],
      ['用勺子给它伴奏','叮。喀哒。叮。喀哒。鸣弦说这是她写过最短、也最饿的一支曲子。']]
  },
  frost:{
    site:'snow',title:'不融化的礼物',
    invitation:'到望雪台去吧。我想从山上带一点冬天回家。',
    scene:'雪绒把两只手拢成一扇窗，远山、瀑布和灯塔排得整整齐齐。',
    question:'“上回带的雪，走到半山就化成了水。这一次该带什么呢？”',
    replies:[['带一张全家福','她把手框挪向我。“那我要站你旁边。咱们俩中间的这个位置，留给远山。”'],
      ['带融雪煮一锅汤','雪绒笑了。“原来上回我已经带回去啦。难怪那天的汤特别甜。”']]
  },
  dune:{
    site:'kiln',title:'碗底的指纹',
    invitation:'蓝瓷窑里藏着个秘密。得把碗倒过来看。',
    scene:'砂砾把一只不起眼的粗陶碗举到光里。碗底有一圈小指印，偏偏空了一格。',
    question:'“那年烧窑，你在外头跑腿，回来时泥都干透了。这些年一直给你留着呢。”',
    replies:[['补一枚金色指印','她蘸了一点金泥，郑重地托住我的手。“轻一点。好，这回认得出是你了。”'],
      ['我们再捏一只吧','新碗没捏圆，碗边却多了两个耳朵。砂砾把它和旧碗排在一起。“有伴儿了。”']]
  },
  luna:{
    site:'stargazer',title:'最后一颗星',
    invitation:'陪我走到月相台。我画的星图上，少了一颗会动的星星。',
    scene:'月眠的指尖沿着山脊划过去，在山脚下的灯火处停住了。',
    question:'“它有时在渡口，有时在厨房。昨晚我循着它一直走，走到了你身后。”',
    replies:[['是我的灯笼吗','“是你提灯等我的那一小会儿。”她在星图背面，轻轻画了一双停下来的脚。'],
      ['要不要给它起个名字','她收好笔，挽住我的手。“叫等等我。这样你一抬头，就知道该回头看看了。”']]
  },
  sunny:{
    site:'market',title:'先把雨接住',
    invitation:'暖汤埠的取餐铃下面有一块干地。陪我去看看，两个人挤不挤？',
    scene:'晴铃用一只黄雨靴踩住翻卷的雨棚角，把空碗推到檐下。最后一串水珠落进去，叮叮当当。',
    question:'“我以前总抢着把雨赶走。今天听见这只碗响，才想起来，我还没好好跟雨说过再见。”',
    replies:[['让它响完这一小段','我们把取餐铃也轻轻碰了一下。晴铃等碗里的雨滴响完，才把空出来的干地让给端汤的人。'],
      ['把雨留给门边的花','晴铃护着碗绕过汤摊，把水贴着花根慢慢倒下去。回程她专挑水洼踩。“剩下这几声，归我的靴子。”']]
  },
  eve:{
    site:'windmill',title:'走慢一点的星图',
    invitation:'到风琴驿来。我想请你帮我补一颗只在路上看得见的星。',
    scene:'伊芙琳解下星盘，搁在风琴驿的窗沿。刻度都画得很细，回家的那条线却在半路停了下来。',
    question:'“上一次我划了最直的一条路，走到一半，抱着药草的人累得走不动了。这回应该从哪里重新画？”',
    replies:[['从能坐下的那一级台阶','她在那级台阶上画了一颗星，又留出两格空白。“一格给喝水。一格给等他把话说完。”'],
      ['经过每一扇亮灯的窗','伊芙琳在每扇窗上点了金色的小点，中途让星盘停一停。“走累了，就挑一户敲门。今晚我们也在。”']]
  },
  verna:{
    site:'echo0',title:'剑鞘里的一声轻响',
    invitation:'傍晚到屋后找我。我练到最后一剑时，墙上总会多出一个人。',
    scene:'薇尔娜收剑，墙上第二道紫影却又向前踏了一步。她看了一会儿，把剑柄从掌心松开。',
    question:'“我总叫它替我守最后一班。可它跟我站了一整天。收班的时候，该怎么叫它回来？”',
    replies:[['给它挪半张板凳','她把剑横搁在两人之间，安静坐了一会儿。暮色下来，那道影子终于和她一起靠住墙。'],
      ['喊它一起去吃饭','“收班！”薇尔娜这一次喊出了声。屋里有人应了一句“给你盛着呢”，墙上第二道影子便跟着她走了。']]
  },
  peach:{
    site:'stove0',title:'给长凳织条围巾',
    invitation:'能陪我去一趟野炊灶吗？我想再量一量那张漏风的长凳。',
    scene:'桃绒等端汤的人都过去，才把粉线织成的围巾往凳背上一搭。跟她格裙同色的那一角垂下来，她弯腰掖了掖。',
    question:'“等汤的人手冷，就能把手伸到这一层里。可是这儿还剩一格，我要缝起来吗？”',
    replies:[['留着给下一双手','她把边沿绕过一根木条系好，先把自己的手伸进去。“你摸摸，现在有半边已经热啦。”'],
      ['缝个装纸条的口袋','桃绒把最后一圈打成活结，又往口袋里塞了张纸。“先坐下。今天等你的人，会把汤端过来。”']]
  },
  aster:{
    site:'lookout',title:'高台的第二双眼',
    invitation:'陪我上高台。天黑前把两条下山路认清。',
    scene:'星柚在石台的薄灰上画了两条路。小满从卫衣口袋伸出白爪，按住靠溪的那条。她侧耳听了听，用袖口把那条线抹掉。',
    question:'“溪水涨了。走背风的路。你领头，还是我？”',
    replies:[['我来领路','她指了指第一个转角。“在那里等我。还有，路上谁喊‘猫猫’，别答应。副官有名字。”小满把爪子收回了口袋。'],
      ['听你指挥','“跟紧。到坡脚休息。”小满把两只前爪搭到口袋边，她顺手托住了它。“尤其是你。没人批准空降。”']]
  },
  shiori:{
    site:'dock1',title:'退信条的背面',
    invitation:'去北桥渡口吗？我有封信要退。船还有些时候才来。',
    scene:'雾岛栞给一封杏橙色信封压上退件条，停了一会儿，又把纸翻过去。背面只有两行，第二行挤得很小。',
    question:'“第一行写的是‘收件人不在家’。第二行是我写给你的。能陪我等下一班船吗？”',
    replies:[['我陪你等下一班','她把退件条往袖口里掖好，指尖碰了一下发夹。“这回不用签收。你坐近点，船来了我叫你。”'],
      ['第二行可以直接念给我','她把那行挤在一起的字慢慢念完，又将信封小心夹回斗篷里。“我写了三遍。原来这一遍最短。”']]
  },
  mio:{
    site:'shelter1',title:'两杯热可可',
    invitation:'东桥的汤摊掌柜说给我留了热可可。去一趟吧，来回算二十分钟。',
    scene:'月见里澪把湿伞在檐下合拢，习惯性地去拿调度簿。指尖碰到硬壳时，她顿住了，把钥匙搁到你手边。',
    question:'“下一次到点，你替我看一眼雨势，好吗？我想……把这一杯喝完再起来。”',
    replies:[['好，我替你看着','她点头，把散下来的一绺头发拢到耳后。“谢谢。刚才我已经排好醒过来继续干活的班了。幸好没签字。”'],
      ['我也坐下来歇一会儿','她取过一只空杯，一人倒了半杯。“留十分钟。谁先提工作，谁把下一锅可可煮了。”']]
  },
  milu:{
    site:'nest0',title:'灯往前挪一步',
    invitation:'小糯的窝口黑了。你能陪我过去吗？我带了橡果灯。',
    scene:'米露抓住你的衣角。窝里突然有东西动了一下，她手里的灯亮得能看清每一根草。是小糯把脑袋从草堆里伸了出来。',
    question:'“我还是有点怕……不过它找不到回窝的那一步。你能在这儿等我，把手借我一下吗？”',
    replies:[['牵着手，一起往前','米露伸直手把灯举到窝口，小糯循着光爬过最后一块石头。你夸她，她就把半张脸藏进帽子，牵着的那只手还没松。'],
      ['我在这里等你','米露朝你的方向看了一眼，自己往前挪了一步。等小糯钻进草窝，她从帽沿底下轻轻说，“你站着，我就找得到后面的路。”']]
  },
  serenna:{
    site:'chime-west',title:'给风留一指宽',
    invitation:'来林下风铃。那只知更鸟的翅膀已经能张开了。',
    scene:'瑟琳娜托着知更鸟，手指之间留一线空隙。风铃响过一次，它的爪子松开了，她的手还在原处。',
    question:'“再等一声吧。我想听清它飞出去时，翅膀是什么声音。”',
    replies:[['我帮你听左边','瑟琳娜点头，把左掌再放低一点。鸟向两只手之间的空处一跳，掠过风铃。她抬着下颌听了很久。“不是铃。那一声更轻。”'],
      ['它回来时，我们再来听','瑟琳娜先松开拇指，再让开手腕。林子那边传来一声短啼。她望着空手轻声道，“好。记着，把这儿留给它。”']]
  }
};

export type Visit=0|1|2;
type RecordBook=Partial<Record<CharacterId,Visit>>;
export class WalkNotes {
  partner?:CharacterId;
  pages:RecordBook={};
  focus?:CharacterId;
  private key='';
  private changed=new Set<CharacterId>();
  private changedPartner=false;
  private allowed=new Set<CharacterId>();
  allow(unlocked:readonly CharacterId[]){this.allowed=new Set(unlocked);}
  private store?:Pick<Storage,'getItem'|'setItem'>;
  temporary=false;
  connect(source:Pick<Storage,'getItem'|'setItem'>|undefined,slot:string,unlocked:readonly CharacterId[]){
    this.pages={};this.focus=this.partner=undefined;this.allow(unlocked);
    this.changed.clear();this.changedPartner=false;
    this.key='echo-valley.walk.v1.'+slot;
    this.store=source;
    this.temporary=!source;
    try{
      const data=JSON.parse(source?.getItem(this.key)||'{}');
      if(isCharacter(data?.with)&&unlocked.includes(data.with))this.partner=data.with;
      for(const id of partyOrder){
        const v=data?.pages?.[id];
        if(unlocked.includes(id)&&(v===0||v===1||v===2))this.pages[id]=v;
      }
    }catch{/* A damaged optional book never prevents loading the journey. */}
  }
  private persist(){
    if(this.store)try{
      // Only overwrite the participant or page touched by this window.
      // A newly reached marker cannot replace an answer already sent elsewhere.
      const raw=this.store.getItem(this.key);
      let existing: {with?:CharacterId;pages?:RecordBook}={};
      if(raw)try{existing=JSON.parse(raw)||{};}catch{/* Recover an unreadable book. */}
      const pages:RecordBook={};
      for(const id of partyOrder){
        const ext=existing.pages?.[id],old=this.pages[id];
        if((ext===0||ext===1||ext===2)&&(!this.changed.has(id)||!old)){
          pages[id]=ext;
          if(this.allowed.has(id))this.pages[id]=ext;
        }else if(old!==undefined)pages[id]=old;
      }
      const partner=this.changedPartner||!raw?this.partner:isCharacter(existing.with??null)?existing.with:undefined;
      this.store.setItem(this.key,JSON.stringify({with:partner,pages}));
      this.changed.clear();this.changedPartner=false;this.temporary=false;
    }catch{this.temporary=true;}
  }
  invite(id:CharacterId|undefined){if(id&&!this.allowed.has(id))return;this.partner=id;this.changedPartner=true;this.persist()}
  arrive(id:CharacterId){
    if(this.partner!==id||this.pages[id]!==undefined)return false;
    this.pages[id]=0;this.focus=id;this.changed.add(id);this.persist();return this.pages[id]===0;
  }
  reply(id:CharacterId,n:1|2){
    if(this.pages[id]===undefined||(n!==1&&n!==2))return;
    this.pages[id]=n;this.changed.add(id);this.persist();
  }
  get completed(){return partyOrder.filter(id=>!!this.pages[id]).length}
  get waiting(){return partyOrder.find(id=>this.pages[id]===0)}
}
