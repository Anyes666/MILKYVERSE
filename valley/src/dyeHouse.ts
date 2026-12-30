import type {LanternId} from './characters.ts';

export type Dye={artist:LanternId;name:string;warm:string;cool:string;offer:string;reply:string};
export type House={id:string;name:string;model:string;story:string;a:Dye;b:Dye};
export const dyeHouses:readonly House[]=[
  {id:'bakery',name:'花火面包房',model:'LoafHall',story:'师傅留了两只长面包，明早要送到很远的地方。纸鸢上得留个记号。小蛙，你想让收信的人先看见什么？',
    a:{artist:'ember',name:'柿灯',warm:'#f87319',cool:'#981e3d',offer:'画刚亮的炉火',reply:'我把第一炉的颜色记下来了。天还没亮就起床揉面的人，才知道火苗的尖儿有多红。'},
    b:{artist:'moss',name:'栗芽青',warm:'#97cc3b',cool:'#126441',offer:'画面包里的芽',reply:'等一下。面包里的栗子都烤熟了，哪儿还能发芽？我得往信封里再塞两颗生的。'}},
  {id:'kiln',name:'蓝瓷窑',model:'BlueKiln',story:'新烧的碗上多了一条蓝纹。泠汐说像回家的水路，砂砾说像他掌心的裂口。两个人都往颜料里添了一笔。',
    a:{artist:'brook',name:'水手蓝',warm:'#3992ea',cool:'#1b416f',offer:'顺着水路画',reply:'从这里往上划，拐第三道弯就到家了。哎呀，别把碗转过来，我又得从头数！'},
    b:{artist:'dune',name:'砂金',warm:'#d98235',cool:'#6e4c94',offer:'用金线补上',reply:'手上这道？早好啦。碗上的留着吧。上次小蛙把碗摔成两半，我就着这条线分了两份布丁。'}},
  {id:'windmill',name:'风琴驿',model:'GaleOrgan',story:'屋顶的铜管漏了一拍。逐羽往里塞了一截羽毛，鸣弦拿猫胡子试了试。风琴一响，桌上的两张色纸都飞了起来。',
    a:{artist:'gale',name:'远岚',warm:'#24bea9',cool:'#335db1',offer:'接住青绿那张',reply:'这张有折痕。上次送急信，我把它夹在翅膀底下，忘了寄。你凑近点，还能听见风。'},
    b:{artist:'volt',name:'紫电',warm:'#ab58ed',cool:'#284272',offer:'把紫色的弹回来',reply:'听，是不是少一拍？我特意空出来的。屋里的人敲两下，门外的你敲一下，我才肯开门。'}},
  {id:'stargazer',name:'月相台',model:'MoonDome',story:'雪绒把围巾晾在浑仪上，月眠却当成天边多了一条银河。明早围巾就要收了，今晚把它画在哪一边？',
    a:{artist:'frost',name:'初雪',warm:'#a7e8ff',cool:'#6d83c1',offer:'画在山的白边上',reply:'那是我织错的一行。拆了两次，后来索性把整条山脊都织了进去。你摸，最高的这个结就是谷钟。'},
    b:{artist:'luna',name:'星莓',warm:'#de5fa6',cool:'#45328b',offer:'画在月亮背面',reply:'好。背面也有家。等月亮转过身，我就拿这张纸鸢，跟它说说我们正面发生的事。'}}
];

export const dyes=dyeHouses.flatMap(h=>[h.a,h.b]);
export type Dyes={learned:LanternId[];worn:LanternId|null};
export function readDyes(value:unknown):Dyes{
  const data=value as Partial<Dyes>|null;
  const known=Array.isArray(data?.learned)?data.learned:[];
  const learned=dyes.map(d=>d.artist).filter(id=>known.includes(id));
  return {learned,worn:data?.worn&&learned.includes(data.worn)?data.worn:null};
}
export function wear(state:Dyes,id:LanternId|null){
  if(id&&!state.learned.includes(id))return state;
  return {...state,worn:id};
}
export function learn(state:Dyes,house:House,id:LanternId){
  if(id!==house.a.artist&&id!==house.b.artist)return state;
  return readDyes({learned:[...state.learned,id],worn:id});
}
export function nextDye(state:Dyes):Dyes{
  const items=[null,...state.learned];
  return wear(state,items[(items.indexOf(state.worn)+1)%items.length]);
}
export class DyeBox{
  id:string;
  state:Dyes=readDyes(null);
  constructor(key:string){this.id=key+'.dyes.v1';this.refresh();}
  refresh(){
    try{
      const data=readDyes(JSON.parse(localStorage.getItem(this.id)??'{}'));
      this.state=readDyes({learned:this.state.learned.concat(data.learned),worn:this.temporary?this.state.worn:data.worn});
    }catch{/* Local storage may be blocked on this device. */}
  }
  private temporary=false;
  get paint(){return dyes.find(d=>d.artist===this.state.worn);}
  change(current?:House,choice?:Dye){
    this.refresh();
    this.state=current&&choice?learn(this.state,current,choice.artist):nextDye(this.state);
    try{
      localStorage.setItem(this.id,JSON.stringify(this.state));this.temporary=false;
    }catch{this.temporary=true;}
    return !this.temporary;
  }
}
