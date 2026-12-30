import type {Instructions} from './base.ts';

export function promptFor(guide:Instructions,touch:boolean){
  if(!touch)return guide.intro;
  if(guide.name==='水下调度')return '轻点圆岔换轨，金车接人，蓝车拾忆。让两辆车停在同一座亮灯站台。'+
    (guide.intro.includes('两端')?'链环两端一起转。点右下「解联」可暂时分开并缓行。':'看不清时点「缓行」。')+
    (guide.intro.includes('预扳')?'两车进站时，可先点外岔接下一班。':'');
  return touchHint(guide.intro);
}

export function touchHint(s:string){
  return s.replaceAll('方向键或摇杆','左下摇杆').replaceAll('方向键','摇杆')
    .replaceAll('按 A / D 或点左右','点左右半屏').replace(/或按 [AD](?=补接)/gu,'')
    .replace(/（(?:A \/ D|[ADJEK])）/gu,'');
}
