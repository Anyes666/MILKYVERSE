import type {Activity,Meter} from './base.ts';
import type {Trail} from './trail/rules.ts';
import type {Wind} from './wind/rules.ts';
import type {Trace} from './trace/rules.ts';
import type {Ferry} from './tide/rules.ts';
import type {Loom} from './loom/rules.ts';
import type {Watch} from './watch/rules.ts';
import type {Dispatch} from './rail/rules.ts';
import type {Carry} from './carry/rules.ts';
import type {Unpick} from './unpick/rules.ts';
import type {Prism} from './prism/rules.ts';
import type {Toll} from './toll/rules.ts';

// The meter owns the award. These are explanations of this run, never a
// second score, a condition to continue, or a persisted personal best.
function missing(activity:Activity){
  const join=(...gaps:(string|false)[])=>gaps.filter(Boolean).join(' · ');
  switch(activity.leg.route){
    case 'trail':{
      const a=activity as Trail;
      return '岔路边还藏着 '+(3-a.leaves.size)+' 枚粉色花笺';
    }
    case 'tide':{
      const a=activity as Ferry;
      return join(a.bumps>0&&'避开全部礁涡（本次撞了 '+a.bumps+' 回）',a.pearls<a.pearlGoal&&'蓝珠再拾 '+(a.pearlGoal-a.pearls)+' 颗');
    }
    case 'trace':{
      const a=activity as Trace;
      return join(a.duets<a.rooms.length&&'换人同踏再接 '+(a.rooms.length-a.duets)+' 次',a.slips>2&&'失误再少 '+(a.slips-2)+' 次');
    }
    case 'rail':{
      const a=activity as Dispatch;
      return join(a.assisted&&'自己认路，试试不问路',a.misses>0&&'折返 '+a.misses+' 次，争取全程准点');
    }
    case 'loom':{
      const a=activity as Loom,goal=Math.ceil(7*a.count/10);
      return join(a.perfect<goal&&'亮金圈再接，还差 '+(goal-a.perfect)+' 次合拍',a.errors>2&&'错接再少 '+(a.errors-2)+' 次');
    }
    case 'watch':{
      const a=activity as Watch;
      const alert=a.relights||a.hp<=0?'守住灯':'';
      const team=a.needTeam>0&&a.needFire>0?'再配合 '+a.needTeam+' 次或拾 '+a.needFire+' 点金火':'';
      return [alert,team].filter(Boolean).join(' · ');
    }
    case 'wind':{
      const a=activity as Wind;
      const rings=a.assists>=2?16:20;
      const more=a.gold>=rings?'':a.assists<2&&a.gold>=16?'再换手接灯 '+(2-a.assists)+' 次':'再穿 '+(rings-a.gold)+' 个金环';
      const stars=a.centres<4?'再中 '+(4-a.centres)+' 颗白星'+(a.highCentres?'':'（含高空）'):a.highCentres?'':'中一次高空白星';
      return [a.letters?'':'高低合信',stars,more].filter(Boolean).join(' · ');
    }
    case 'toll':{
      if(activity.guide.name==='合抬'){
        const a=activity as Carry,first=a.leg.station===1,spare=first?0:2;
        return join(a.centres<a.goal&&'再合力收 '+(a.goal-a.centres)+' 枚同心',!first&&a.high<2&&'再走 '+(2-a.high)+' 道金路',
          a.drops>spare&&(first?'别洒汤':'失手再少 '+(a.drops-spare)+' 次'));
      }
      if(activity.guide.name==='松线'){
        const a=activity as Unpick;
        return a.leg.station===2?'先试绳，两条线里选会抖的那一条':join(a.errors>1&&'绕错和碰扣合计不超过一次',a.caught<1&&'接一颗星珠');
      }
      if(activity.guide.name==='借光')return '桥上跳起，再接 '+(3-(activity as Prism).sparks.size)+' 枚粉星';
      const a=activity as Toll;
      return join(!a.relays&&'换人或留影接光',a.perfect<a.target&&'再合拍 '+(a.target-a.perfect)+' 次',a.drops>3&&'失误再少 '+(a.drops-3)+' 次');
    }
  }
}

export function endMeter(activity:Activity):Meter{
  const meter=activity.meter();
  if(activity.status!=='clear'||meter.stars===3||meter.stars===0)return meter;
  return {...meter,starTip:missing(activity)};
}
