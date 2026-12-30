import type {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {limit,random,tau} from '../voyage/base.ts';
import {Form,beam,dust,glass,type V} from './coachParts/form.ts';
import {colors} from './coachParts/light.ts';
import {interior,crank,handlePlate,mailbag,envelope} from './coachParts/woodwork.ts';
import {chartHook,chartPin,dozing,knot,lampChart,tornCushion,undercarriage} from './coachParts/ninth.ts';
import {blueTicket,cocoa,cutStar,pedestal,punchTool,shadow,table} from './coachParts/table.ts';
import {clouds,hamlet,hedge,hedgeWidth,pasture,peaks,swifts} from './coachParts/country.ts';
import {chimney,goose,kitchen,lastStop,laundry,platform,smoke,step,wing} from './coachParts/stops.ts';

// Babylon right-handed coordinates, here +Z points towards the viewer.
// Ticket centres are generous touch targets. The holes are the actual dies.
export const coachSpots={
  left:[-.34,.60,.45],right:[.34,.60,.45],leftHole:[-.1175,.60,.4395],rightHole:[.1175,.60,.4395],
  handle:[2.19,1.43,-.53],view:[0,1.57,-.78],post:[2.15,.77,.10]
} satisfies Record<string,V>;
export const coachShots={
  wide:{eye:[0,1.47,4.55],target:[0,1.22,0],fov:.64},
  tickets:{eye:[0,2.24,1.42],target:[0,.61,.37],fov:.55},
  window:{eye:[-.195,1.535,3.95],target:[-.216,1.458,-.78],fov:.576}
} satisfies Record<string,{eye:V;target:V;fov:number}>;
export type CoachState={
  age:number;distance:number;handle:number;punched:number;press:number;stamp:0|1|2|3;post:number;
};

const {sin,cos,PI}=Math;
const ease=(t:number)=>{t=limit(t);return t*t*(3-2*t);};
function lightShafts(m:Form){
  m.face([-1.871,.862,-.854],[1.871,.862,-.854],[1.871,2.474,-.854],[-1.871,2.474,-.854],0xffe8b4,glass);
  const rng=random(164);
  for(let i=0;i<(m.low?32:73);i++){
    const x=(rng()-.56)*3.45,y=.61+rng()*1.82,z=-.621+rng()*1.54,r=.006+.013*rng();
    m.face([x-r,y-r,z],[x+r,y-r,z],[x+r,y+r,z],[x-r,y+r,z],0xffe5a2,dust+rng()*.4);
  }
  if(!m.low)for(const [x,w] of [[-1.813,.732],[-.805,.205],[-.411,.164]]){
    m.face([x+1.36,.049,.664],[x+1.57+w,.053,.664],[x+w,2.439,-.706],[x,2.439,-.706],0xffda8e,beam);
  }
}
function movingPaper(left:Mesh,right:Mesh,letter:Mesh,post:number,flip:number){
  // Holding the ticket lifts its leading edge in the insert shot. The two
  // tickets part company only after release, as the camera pulls back.
  const a=ease((post-.23)/.48),t=ease((post-.23)/.415),leave=ease((post-.681)/.319);
  const arc=sin(t*PI),rise=.142*Math.abs(sin(flip*tau))+.077*sin(flip*PI);
  const lift=ease(post/.23)*(1-t);
  // The actor faces +.587 radians after its solo blocking offset. Bend
  // the middle of the ticket over the belly and tuck both edges under
  // the resting fingertips. No character mesh or skeleton is modified.
  left.position.set(-.34-1.084*a,.60+.25*a+.238*sin(a*PI)+rise,.45-.228*a+.107*sin(a*PI));
  left.rotation.set(1.524*a+flip*tau,.047+.54*a,0);
  left.scaling.setAll(1-.393*a);
  right.position.set(.34+1.912*t,.60+.156*t+.528*arc+rise+.128*lift,.45-.412*t+.322*arc);
  right.rotation.set(-flip*tau+1.382*t+.17*lift,.047*(t-1)-.19*t,-.384*arc);
  right.scaling.setAll(1-.48*t);
  right.setEnabled(post<.645);
  // Lift past the mail carrier's ear before banking across the window.
  const sail=sin(PI*leave),liftOff=sin(PI*Math.sqrt(leave));
  letter.position.set(2.276+2.66*leave**3-.65*sail+.288*liftOff,
    .851+1.02*leave+.596*sail+.32*sin(PI*leave**.55),.109+.69*leave+.112*sail);
  letter.rotation.set(.177-.311*sail,-.168+.911*leave,.049+.32*sail+.19*sin(tau*leave));
  letter.scaling.setAll(1+.39*sail);
  return a;
}

// All paths, including the nearby hedge, can be traversed in reverse.
// The copper tool retains its cut on the return stroke until the state
// machine records the punch at the end of the action.
export class CoachSet{
  private readonly pieces:Mesh[]=[];
  private readonly ink:ReturnType<typeof colors>;
  private readonly pose:(s:CoachState,flip:number)=>void;
  private marked=0;
  private flipAt=-10;
  private seen=false;
  constructor(scene:Scene,low:boolean,seat:0|1|2=0,root?:TransformNode){
    const paint=this.ink=colors(scene,low,seat===1);
    const toCoach=root?Matrix.Invert(root.computeWorldMatrix(true)):Matrix.Identity();
    for(const mat of [paint.inside,paint.outside,paint.soft])mat.setMatrix('toCoach',toCoach);
    const mesh=(name:string,mat:ShaderMaterial,m:Form)=>{
      const piece=m.finish('头班车 · '+name,mat);
      this.pieces.push(piece);
      return piece;
    };
    const room=(name:string,build:(m:Form)=>void)=>{
      const m=new Form(low);build(m);return mesh(name,paint.inside,m);
    };
    const field=(name:string,build:(m:Form)=>void)=>{
      const m=new Form(low);build(m);return mesh(name,paint.outside,m);
    };
    const soft=(name:string,build:(m:Form)=>void)=>{
      const m=new Form(low);build(m);return mesh(name,paint.soft,m);
    };
    room('蓝窗与行李架',m=>{
      interior(m,seat);pedestal(m);
      if(seat)undercarriage(m);
      if(seat===1)chartHook(m);
      if(seat===2)tornCushion(m);
      m.group(coachSpots.handle,[0,0,0],()=>handlePlate(m));
    });
    const map=seat===1?room('小晚画的灯线图',lampChart):undefined;
    const cat=seat===2?room('打盹的小满',dozing):undefined;
    const shaft=room('摇把',crank);
    shaft.position.set(...coachSpots.handle);
    const bag=room('邮袋',mailbag);
    const letter=room('阿鼠的加急信',envelope);
    soft('浮尘与窗光',lightShafts);
    soft('桌脚和行李投影',m=>{
      shadow(m,.089,.019,.274,.68,.482,.45);
      shadow(m,-2.196,.384,.15,.471,.332,.385);
      if(seat)shadow(m,-1.507,.019,.217,.657,.533,.49);
      if(seat===2){
        shadow(m,-2.403,.385,.245,.261,.26,.37);
        shadow(m,-2.089,.385,.269,.16,.188,.4);
      }
    });
    soft('邮袋投影',m=>shadow(m,2.309,.354,.136,.392,.275,.40)).parent=bag;

    const rests=new Form(low),haze=new Form(low);
    const slab=room('摇晃的餐桌',m=>table(m,rests));
    const flat=mesh('碟影',paint.soft,rests);flat.parent=slab;
    const cup=room('热可可',m=>cocoa(m,haze));cup.parent=slab;
    const hot=mesh('热气',paint.soft,haze);hot.parent=cup;
    const left=room('小晚的蓝票',m=>blueTicket(m,true));
    const right=room('寄回去的蓝票',m=>blueTicket(m,false));
    const contact=soft('两张蓝票的影子',m=>{
      for(const s of [-1,1])shadow(m,.013+s*.34,.593,.467,.416,.208,.406);
    });
    const stamp=room('打孔的铜钳',punchTool);
    const stars=[room('左票的星星',cutStar),room('右票的星星',cutStar)];
    for(const p of [left,right,contact,stamp,...stars])p.parent=slab;

    const far=root?undefined:field('云上远山',peaks);
    const sky=root?undefined:field('薄云',clouds);
    const birds=field('燕群',swifts);
    const village=root?undefined:field('油菜花田与小村',hamlet);
    const land=field('近岸与晒被坡',pasture);
    const rail=field('木栅栏',hedge);
    const repeat=rail.clone('头班车 · 另一段栅栏',null,true);
    this.pieces.push(repeat);
    const start=field('回响谷站台',m=>platform(m,true));
    const end=field('还没有名字的站',m=>platform(m,false));
    const bird=field('白鹅',goose);
    const feathers=[-1,1].map(side=>{
      const w=field('白鹅的翅膀',m=>wing(m,side));w.parent=bird;
      w.position.set(-.056,.034,side*.110);
      return w;
    });
    const hill=field('最矮的小被子',laundry);
    const stove=field('炊烟人家',kitchen);
    const vapor=field('拐个弯的炊烟',smoke);
    vapor.parent=stove;vapor.position.set(...chimney);
    // The vertex shader moves each puff beyond the rest bounds.
    vapor.alwaysSelectAsActiveMesh=true;
    // Only the miniature moving foreground travels past this window.
    // Beyond that, preserve the actual bay, hills and sky of the live scene.
    if(root)for(const m of this.pieces)if(!m.parent)m.parent=root;
    const marks=Vector3.Zero();
    let cut=-1,arrival=-1;
    this.pose=(s,flip)=>{
      const now=s.age,press=limit(s.press),post=limit(s.post);
      const from=limit(s.distance,0,lastStop);
      const destination=post>0?Math.min(lastStop,from+.69):lastStop;
      const d=from+(destination-from)*ease((post-.26)/.74);
      if(press<.001)cut=-1;
      if(press>.89)cut=s.punched;
      const punch=s.punched+(cut===s.punched?1:0);
      marks.set(punch>=1?1:0,punch>=2?1:0,s.stamp);
      paint.inside.setVector3('punch',marks);
      paint.outside.setFloat('now',now);paint.soft.setFloat('now',now);
      // The new board arrives blank. Only after the letter leaves does the
      // stamp and the child's station name appear, from left to right.
      paint.station(s.stamp);
      if(post<1)arrival=-1;
      else if(arrival<0)arrival=now;
      const reveal=!s.stamp&&d<3?1:arrival<0?0:ease((now-arrival)/.65);
      paint.outside.setFloat('arrival',reveal);
      shaft.rotation.z=-s.handle*tau;
      bag.setEnabled(!!s.stamp||post>0);
      letter.setEnabled(!!s.stamp&&post<.999);
      const bounce=sin(d*67.03);
      if(map){
        const swing=.023+.017*sin(now*2.11)+.018*sin(d*18);
        map.rotation.z=swing;
        map.position.set(chartPin[0]-knot[0]*cos(swing)+knot[1]*sin(swing),
          chartPin[1]-knot[0]*sin(swing)-knot[1]*cos(swing),chartPin[2]-knot[2]);
      }
      if(cat){
        const breath=sin(now*1.98);
        cat.position.set(-2.181,.592+.004*breath,.174);
        cat.rotation.set(.085+.023*breath,.143,-.103+.017*breath);
      }
      slab.rotation.z=.0036*bounce;
      slab.position.y=.0026*sin(d*52.56);
      cup.position.set(.002*bounce,.595,.132-.049*ease(d*12));
      cup.rotation.z=.007*sin(d*62);
      paint.inside.setFloat('cradle',movingPaper(left,right,letter,post,flip));
      contact.setEnabled(post<.23);
      stamp.setEnabled(press>.001&&s.punched<2);
      const aim=s.punched===0?coachSpots.leftHole:coachSpots.rightHole;
      stamp.position.set(aim[0],.601+.31*(1-press),aim[2]);
      stamp.scaling.setAll(.001+.999*ease(press*4));
      for(let i=0;i<2;i++){
        const p=stars[i],v=punch>i?(s.punched>i?1:1-press):0;
        const side=2*i-1;
        p.setEnabled(v>.001);
        p.position.set(side*(.1175+(.027+i*.039)*v),.595+.136*sin(v*PI),.4395+(.245+i*.031)*v);
        p.rotation.set(tau*v,side*v*2.19,side*.39*sin(v*PI));
      }

      if(far)far.position.x=-d*.447;
      if(sky)sky.position.x=-d*.712+.324*sin(.157*now);
      birds.position.set(-1.97-.81*d+2.03*sin(.139*now),3.095+.086*sin(.75*now),-12.17);
      if(village)village.position.x=-5.2*d;
      land.position.x=-step*d;
      const shift=hedgeWidth*.5-(d*9.25+hedgeWidth*.5)%hedgeWidth;
      rail.position.x=shift;
      repeat.position.x=shift+(shift<0?hedgeWidth:-hedgeWidth);

      start.position.set(-step*d,0,-4.29);
      const approach=post>0?1-ease((post-.26)/.74):1-ease((d-3)/.60);
      end.position.set((destination-d)*step+1.38*approach,0,-4.29);
      const beat=now*3.94;
      bird.position.set(step*(1-d),1.762+.068*sin(beat-.58),-4.091);
      bird.rotation.z=.066+.038*cos(beat);
      for(let i=0;i<2;i++)feathers[i].rotation.x=(1-2*i)*(.469+.814*sin(beat)+.095*cos(beat*2));
      hill.position.set(step*(2-d),0,-4.209);
      stove.position.set(step*(3-d),0,-4.594);
      // Cull stops beyond the window even on very wide theatre screens.
      for(const p of [start,end,bird,hill,stove])p.setEnabled(Math.abs(p.position.x)<6.55);
      if(post>0&&from<2)hill.setEnabled(false);
      if(post>0&&from<3)stove.setEnabled(false);
    };
    this.pose({age:0,distance:0,handle:0,punched:0,press:0,stamp:0,post:0},0);
  }
  update(s:CoachState){
    if(this.seen&&s.stamp&&s.stamp!==this.marked)this.flipAt=s.age;
    this.seen=true;this.marked=s.stamp;
    this.pose(s,s.stamp&&!s.post?ease((s.age-this.flipAt)/.544):0);
  }
  dispose(){
    for(const p of this.pieces)p.dispose(true);
    this.pieces.length=0;
    this.ink.dispose();
  }
}
