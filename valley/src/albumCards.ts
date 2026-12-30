import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {Viewport} from '@babylonjs/core/Maths/math.viewport';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {distance,obstacleHeight,type Point} from './world.ts';

type Subject={name:string,center:Vector3,span:number};
export type PhotoWorld={sim:Adventure,view:ValleyView,showPlayer:boolean};
type Shot={anchor:Point,reach:number,subjects:Subject[],landmark?:string};
export type AlbumCard={
  id:string; title:string; place:string; hint:string; line:string;
  shot:(world:PhotoWorld)=>Shot;
  wait?:(world:PhotoWorld)=>string|undefined;
};

export function subject(name:string,x:number,y:number,z:number,span:number):Subject{
  return {name,center:new Vector3(x,y,-z),span};
}
const named=(name:string,center:Vector3,lift:number,span:number):Subject=>({
  name,center:new Vector3(center.x,center.y+lift,center.z),span
});
const table={x:6.1,z:-38.95};
const bowl=({sim}:PhotoWorld)=>subject('第五只碗',table.x,sim.world.ground(table.x,table.z)+1.03,table.z,1.3);
const fixed=(location:Point,reach:number,...subjects:Subject[])=>()=>({anchor:location,reach,subjects});

export const albumCards:readonly AlbumCard[]=[
  {
    id:'bowl',title:'多摆了一只',place:'溪边营地',
    hint:'去营地东侧的长桌边。从空座那头往下拍，把正中间的大碗照清楚。',
    line:'哞哞｜把照片压在桌角吧。客人进门，先看见有自己的座。',
    shot:game=>({anchor:table,reach:12,subjects:[bowl(game)]})
  },
  {
    id:'stones',title:'溪水数到七',place:'营地北面的踏脚石',
    hint:'从帐篷沿东岸往北走。站在浅滩斜下游，把近岸与对岸的踏石接成一条线。',
    line:'奶蛙｜一、二、三……要是跳过两块，溪水还记得它们吗？',
    shot:fixed({x:-5,z:-34},15,subject('近岸踏石',-6.45,.71,-31.97,1.4),subject('对岸踏石',-15.63,.96,-32.03,1.4))
  },
  {
    id:'watermail',title:'水里一盏灯',place:'溪谷裂岩北侧',
    hint:'从裂岩往北找水帘。沿石壁东侧靠近，从下游把水帘和入口前的小灯拍在一起。',
    line:'阿鼠｜给瀑布写信的话，记得用不化开的墨。',
    shot:({sim})=>{
      const fall=sim.world.data.falls[1];
      return {anchor:{x:-22.86,z:13.28},reach:24,subjects:[
        subject('水帘',fall.x,fall.base+fall.rise*.40,fall.z+1.2,fall.width*.76),
        subject('苔灯',-22.86,1.06,13.28,1.1)
      ]};
    }
  },
  {
    id:'mill',title:'管水的两位',place:'水车磨坊',
    hint:'从磨坊南面的铜槽退到开阔地，往西北看。左边留给瀑布，右边留给水轮。',
    line:'奶蛋｜水从天上下来，轮子把它接住。咳，我只负责看着。',
    shot:({sim,view})=>{
      const fall=sim.world.data.falls[0];
      const wheel=view.village.wheels.find(({m})=>m.name==='引水轮')!.m;
      wheel.computeWorldMatrix(true);
      return {anchor:{x:-191,z:80},reach:33,subjects:[
        subject('磨坊瀑布',fall.x,fall.base+fall.rise*.52,fall.z+1.1,fall.width),
        named('水轮',wheel.absolutePosition,0,2.8)
      ]};
    }
  },
  {
    id:'bridge',title:'给溪水披条红被子',place:'苔林吊桥',
    hint:'用山藤接好吊桥，在营火歇到黄昏。回桥东头，从东南朝西北收进桥面和晚霞。',
    line:'果果｜晚霞从桥下面流过去了。你看，明天也会再流回来。',
    wait:({sim,view})=>!sim.save.groveBridge?'吊桥还缺山藤。':!view.skyClock.evening?'去营火边歇到黄昏。':view.dusk<.82?'把天色转回晚霞。':undefined,
    shot:({sim})=>{
      const b=sim.world.data.bridge;
      return {anchor:{x:b.x+9,z:b.z-3},reach:24,subjects:[
        subject('吊桥西端',b.x-6.4,b.y+.32,b.z,2.5),
        subject('吊桥东端',b.x+6.4,b.y+.32,b.z,2.5),
        subject('桥上晚霞',b.x-33,b.y+7.5,b.z+8.5,8)
      ]};
    }
  },
  {
    id:'cart',title:'栗壳出门照',place:'宽敞的平地',
    hint:'给接过招的守护兽分一颗蜜果，再到空地点车轮叫车。上车后，用「合影」把自己和车斗拍进去。',
    line:'守护兽｜呼噜！那是我拉过的第一满车笑声。',
    wait:({sim,showPlayer})=>!sim.cart.unlocked?'先和一只守护兽交朋友。':!sim.cart.active?'上栗壳车再取景。':!showPlayer?'先把伙伴请回画面。':undefined,
    shot:({sim,view})=>({anchor:sim.hero,reach:10,subjects:[
      named('车上的你',view.hero.position,.77,1.1),
      named('栗壳车斗',view.cartView.cart.position,.32,1.75)
    ]})
  },
  {
    id:'home',title:'终于有了碗主人',place:'溪边营地',
    hint:'邀请石鼓回营。走到饭桌西南侧，把桌中央的大碗和桌对面的石鼓一起框住。',
    line:'石鼓｜这只碗不用再空着了。以后拍饭桌，叫我一起摆碗。',
    wait:({sim})=>sim.save.supper.invited?undefined:'回响齐了，就去钟庭请石鼓回家。',
    shot:game=>{
      const {sim,view}=game,drum=view.actors.get(sim.drum.boss.id)?.root;
      return {anchor:table,reach:15,subjects:[bowl(game),
        drum?named('石鼓',drum.position,1.15,2.4):subject('石鼓',6.05,2.2,-36.32,2.4)
      ]};
    }
  }
];

const projection=Matrix.Identity();
export type FrameBox={left:number,top:number,width:number,height:number,canvasWidth:number,canvasHeight:number};

// Test a sight line along the rendered ground and large scenery. Soft foliage
// remains in the photograph without hiding an otherwise readable subject.
function obscured(sim:Adventure,eye:Vector3,subject:Subject,landmark?:string){
  const p=subject.center,len=Vector3.Distance(p,eye),end=len-Math.max(.45,subject.span*.53);
  for(let d=.74;d<end;d+=.74){
    const t=d/len,x=eye.x+(p.x-eye.x)*t,y=eye.y+(p.y-eye.y)*t,z=-eye.z-(p.z-eye.z)*t;
    // South of the last playable row the terrain continues as an inlet.
    // ground() clamps to the dry lip and would mask the hull in open water.
    if(z>=sim.world.data.grid.z&&sim.world.ground(x,z)>y+.09)return true;
    if(sim.world.nearby(x,z).some(o=>
      (!landmark||o.tag!==landmark)&&['CragPillar','Tent','SupperHouse','MillHouse','LoafHall','BlueKiln','GaleOrgan','MoonDome','MilkTree'].includes(o.k)&&y>o.y+.16&&
      y<o.y+obstacleHeight(o)*.87&&distance(o,{x,z})<o.c*.81))return true;
  }
  return false;
}

export function placeHint(shot:Shot,hero:Point){
  const compass=['北','东北','东','东南','南','西南','西','西北'];
  const t=Math.atan2(shot.anchor.x-hero.x,shot.anchor.z-hero.z);
  const dir=compass[(Math.round(t*4/Math.PI)+8)%8];
  return `往${dir}约 ${Math.round(distance(shot.anchor,hero))} 米`;
}

export function checkShot(card:AlbumCard,game:PhotoWorld,box:FrameBox){
  const {sim,view}=game,shot=card.shot(game),wait=card.wait?.(game);
  if(wait)return {ready:false,text:wait};
  const {camera}=view,eye=camera.position;
  if(distance(shot.anchor,sim.hero)>shot.reach)return {ready:false,text:`去${card.place} · ${placeHint(shot,sim.hero)}`};
  if(distance(shot.anchor,{x:eye.x,z:-eye.z})>shot.reach+12)return {ready:false,text:'镜头离景物有点远。'};
  camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(),projection);
  const forward=camera.getTarget().subtract(eye).normalize();
  const viewport=new Viewport(0,0,box.canvasWidth,box.canvasHeight);
  const candidates=shot.subjects.map(part=>{
    const offset=part.center.subtract(eye),depth=Vector3.Dot(offset,forward);
    if(depth<=camera.minZ||depth>=camera.maxZ)return {part,visible:false,tiny:false};
    const at=Vector3.Project(part.center,Matrix.IdentityReadOnly,projection,viewport);
    const x=(at.x-box.left)/box.width,y=(at.y-box.top)/box.height;
    const tiny=part.span*box.canvasHeight/(2*Math.tan(camera.fov/2)*depth*box.height)<.041;
    return {part,tiny,visible:at.z>=0&&at.z<=1&&x>.065&&x<.935&&y>.085&&y<.915};
  });
  const missing=candidates.find(p=>!p.visible);
  if(missing)return {ready:false,text:`把${missing.part.name}移进取景框。`};
  const small=candidates.find(p=>p.tiny);
  if(small)return {ready:false,text:`稍微放大，让${small.part.name}清楚些。`};
  const blocked=shot.subjects.find(p=>obscured(sim,eye,p,shot.landmark));
  if(blocked)return {ready:false,text:`${blocked.name}被挡住了，换个角度。`};
  return {ready:true,text:'都入镜了，可以盖邮戳。'};
}
