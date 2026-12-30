import type {StarId} from '../characters.ts';

// The dialogue is heard when the player stops, never as a compulsory bark
// over an existing quest. The question and choices belong to walkNotes.
export const landmarks:Record<StarId,{call:string;name:string;memory:string;first?:string}>={
  sunny:{name:'檐下的蓝边碗',memory:'雨靴里的晴天',
    call:'小心头顶！哎，你听，这块篷布在打拍子哎！',
    first:'刚好。最后那一滴，也赶上啦！'},
  eve:{name:'半幅星盘',memory:'迟来的一颗星',
    call:'你肯绕一点路，陪我等一等最后那个人吗？'},
  verna:{name:'墙上的紫影',memory:'影子也有休息日',
    call:'嘘。再看一眼墙上。我的剑，已经收了。',
    first:'坐吧。今夜，你也该歇一歇了。'},
  peach:{name:'会跑的线团',memory:'藏在凳子背后',
    call:'哎呀，别坐！我那团毛线还躲在底下呢。'},
  aster:{name:'小满的观察镜',memory:'副官出勤记录',
    call:'脚别动。你踩着副官刚画的撤离线了。'},
  shiori:{name:'杏色退件条',memory:'信封里的第二行',
    call:'又不是特意等你。船还没来，顺便罢了。'},
  mio:{name:'起雾的空杯',memory:'两个人的休息时间',
    call:'我没事。钥匙先给你拿一下，好吗？'},
  milu:{name:'窝口的橡果灯',memory:'最亮的一小步',
    call:'等、等我一下。灯先过去，我马上就来。',
    first:'这一步，我们是一起走的，对吧？'},
  serenna:{name:'羽纹风铃',memory:'比铃声还轻',
    call:'站到我身边来。别惊动它。'}
};
export const missingKit='小糯不在窝里。那边有脚印，我们去找找，好不好？';
export const fieldLines=Object.entries(landmarks).flatMap(([key,z])=>{
  const id=key as StarId;
  const lines=[z.call];
  if(z.first)lines.push(z.first);
  if(id==='milu')lines.push(missingKit);
  return lines.map(text=>({id,text}));
});


// Silent stage actions are lettered separately from dialogue. Never send
// these captions to the characters' voices.
export const closeups:Record<StarId,[string,string]>={
  sunny:['取餐铃也响了一下。晴铃把干地让给了端汤的人。','她把雨水贴着花根倒下去，回程专挑水洼踩。'],
  eve:['那级台阶上多了一颗星，后面留着两格空白。','她把一颗颗小金点，画在每扇亮着的窗上。'],
  verna:['暮色里，第二道影子终于跟她一起靠住墙。','屋里静了一霎。她侧过耳朵。'],
  peach:['围巾系好了。她先把自己的一只手伸了进去。','她把最后一圈打成活结，往口袋里塞了张纸。'],
  aster:['小满把爪子收回口袋。','她顺手托住了探出半个身子的小满。'],
  shiori:['退件条藏进袖口，她的指尖轻轻碰了一下发夹。','信封藏回斗篷里。她终于抬眼看你。'],
  mio:['她把散下来的一绺头发拢到耳后。','她又取了一只杯子，一人分了半杯。'],
  milu:['小糯爬过最后一块石头。她还牵着你的手。','小糯钻进草窝。米露自己往前挪了一小步。'],
  serenna:['鸟儿掠过风铃。她抬着下颌，又听了很久。','她望着空空的手心，远处传来一声短啼。']
};

