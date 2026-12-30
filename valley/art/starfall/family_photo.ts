// Dawn on the kitchen landing. The cast is photographed one actor at a time
// through the same long lens so the full 22 sets of textures never coexist.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial';
import {Vector3,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {Daylight,PortraitLights} from '../../src/light.ts';
import {fitLens} from '../../src/acting.ts';
import {dressStar} from '../../src/starSilk.ts';
import {portraits} from '../../src/starSilkFace.ts';
import {characterModel,isStar,partyOrder,type CharacterId} from '../../src/characters.ts';
import {familyFace} from '../../src/voyage/dialogueFace.ts';
import {tieScarf} from '../../src/voyage/dialogueKnot.ts';
import {frame} from '../../src/voyage/dialogueCast.ts';
import {paper,withSheet,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,
  flowers,clouds,homes,wood,lantern,ridge,bough} from './postcards.ts';

const W=1600,H=900;
type Role=CharacterId|'echo';
type Seat=[role:Role,x:number,floor:number,height:number,yaw:number,tilt:number,
  clip:string,beat:number,smile:number,talk:number];
const cast:Seat[]=[
  ['mio',801,769,707,.035,-.024,'Greet',.46,.91,.17],
  ['verna',551,771,684,-.171,-.06,'Idle',.32,.86,.06],
  ['serenna',1047,771,679,.339,.105,'Offer',.37,.89,.02],
  ['shiori',317,750,636,-.326,-.105,'Greet',.51,.97,.12],
  ['eve',1293,748,633,.317,.128,'Welcome',.51,.91,.12],

  ['sunny',665,693,471,-.159,.067,'Welcome',.46,.98,.16],
  ['milu',929,679,456,-.137,-.057,'Idle',.3,1,0],
  ['peach',426,649,411,-.251,-.097,'Taste',.52,.93,.19],
  ['aster',1170,669,421,.569,.124,'Groove',.42,.63,.06],

  ['gale',185,540,271,-.337,-.069,'Wave',.39,.8,.71],
  ['frost',1442,554,288,.459,.055,'Greet',.41,.84,.53],
  ['dune',281,641,267,-.184,.113,'ReedDance',.62,.79,.48],
  ['luna',1315,639,256,.153,-.08,'Offer',.52,.73,.38],
  ['moss',466,745,281,-.178,.092,'Wave',.47,.83,.56],
  ['volt',1128,741,272,.215,-.041,'ReedDance',.36,.84,.76],
  ['brook',164,765,278,-.364,-.083,'Greet',.41,.79,.57],
  ['ember',1404,767,284,.276,.119,'Wave',.34,.75,.81],
  ['egg',803,657,244,-.12,.084,'Greet',.53,.75,.18],

  ['mouse',329,822,276,-.224,.052,'GreetEar',.49,.9,.34],
  ['aban',1254,824,274,.307,-.065,'Greet',.47,.86,.56],
  ['frog',681,837,303,-.219,-.065,'Greet',.29,.86,.76],
  ['echo',930,838,296,.269,.127,'Offer',.44,.9,.4]
];
const canvas=document.createElement('canvas');
const engine=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
const scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor.set(0,0,0,0);
const day=new Daylight(scene),soft=new PortraitLights(scene);
day.update(.09);
const camera=new FreeCamera('长焦',new Vector3(0,1,4),scene);
camera.minZ=.005;camera.fov=.21;
async function expose(seat:Seat){
  const [role,,floor,height,yaw,tilt,clip,beat,smile,talk]=seat;
  const echo=role==='echo',id=echo?'frog':role;
  const actor=await LoadAssetContainerAsync(characterModel(id),scene);
  try{
    if(id==='aban')fitLens(actor);
    if(id==='frog'&&!tieScarf(actor,echo))throw Error('围巾缺失');
    if(echo){
      const skin=actor.materials[0];
      if(skin instanceof PBRMaterial){
        skin.albedoColor.set(.167,.681,1);
        skin.emissiveColor.set(.005,.03,.51);
      }
    }
    if(isStar(id)){
      // In this take Milu relaxes her trembling lip, and Shiori finally smiles.
      // Lift the cheeks on the bound surface, in millimetres, before skinning.
      if(id==='milu'||id==='shiori'){
        const {mouth:[cx,cy,w,h],face:[,,depth]}=portraits[id];
        const mesh=actor.meshes.find(m=>m.getTotalVertices())!;
        const v=mesh.getVerticesData('position')!;
        for(let i=0;i<v.length;i+=3){
          const x=(v[i]*1000-cx)/w,y=(v[i+1]*1000-cy)/h,z=v[i+2]*1000;
          if(z<depth||x*x+y*y>32)continue;
          const rise=Math.min(1.6,x*x)*Math.exp(-.48*x*x)-.39*Math.exp(-3*x*x);
          v[i+1]+=rise*Math.exp(-.099*y*y)*w*.00046;
        }
        mesh.setVerticesData('position',v);
      }
      dressStar(actor,id).setFloat('smile',smile).setFloat('lid',0).setFloat('talk',talk).setFloat('dusk',.08);
    }else{
      for(const m of familyFace(actor,id,echo)){m.talk=talk;m.time=1.14;}
    }
    actor.addAllToScene();
    for(const g of actor.animationGroups)g.stop();
    const g=actor.animationGroups.find(a=>a.name===clip)!;
    g.start(false,1);g.pause();g.goToFrame(g.from+(g.to-g.from)*beat);
    for(const mesh of actor.meshes){
      const targets=mesh.morphTargetManager;
      const open=targets?.getTargetByName('SmileOpen');
      if(open)open.influence=talk;
      if(targets)void targets.influences;
    }
    const head=actor.transformNodes.find(n=>n.name==='Head');
    const q=head?.rotationQuaternion;
    if(q)Quaternion.RotationYawPitchRoll(id==='serenna'?-.183:yaw*.27,id==='serenna'?.186:-.026,tilt).multiplyToRef(q,q);
    const span=frame[role][2]*1.33,level=frame[role][2]*.505;
    const pitch=(floor>800?.119:.053);
    const d=span/(2*Math.tan(camera.fov/2));
    camera.position.set(d*Math.sin(yaw)*Math.cos(pitch),level+d*Math.sin(pitch),d*Math.cos(yaw)*Math.cos(pitch));
    camera.setTarget(new Vector3(0,level,0));
    soft.update(camera.position,Vector3.Zero(),.09,false);
    const size=Math.ceil(height*2.9);
    const width=height>500?Math.ceil(size*.7):size;
    engine.setSize(width,size);
    await scene.whenReadyAsync();scene.render();scene.render();
    const sheet=paper(width,size);sheet.drawImage(canvas,0,0);
    const pixels=sheet.getImageData(0,0,width,size).data;
    let top=size,left=width,right=0,bottom=0;
    for(let i=3;i<pixels.length;i+=4){
      if(pixels[i]<64)continue;
      const n=i>>2,x=n%width,y=Math.floor(n/width);
      left=Math.min(x,left);top=Math.min(y,top);right=Math.max(x,right);bottom=Math.max(y,bottom);
    }
    if(bottom<=top||!top||bottom>=size-1||!left||right>=width-1)throw Error('构图越界 '+role+' '+[left,top,right,bottom]);
    // Leave a slim margin around hair, threads and translucent edges.
    const k=height/(bottom-top+1),w=right-left+7,h=bottom-top+7;
    const print=paper(w,h);
    print.drawImage(sheet.canvas,3-left,3-top);sheet.canvas.width=1;
    console.log(role,'px',Math.round(k*w),height);
    return {src:print.canvas,w:w*k,h:h*k,dx:(left-width/2-3)*k,dy:-(bottom-top+4)*k};
  }finally{actor.dispose();}
}
type Print=Awaited<ReturnType<typeof expose>>;

function morning(){
  rect(-32,-32,1670,965,grad(0,0,0,353,'#769ec8','#ffd0a3','#ffebac'));
  layer(2.3,()=>{
    clouds('#fff5d558');
    glow(694,123,389,'#fff19fdb');oval(694,123,63,63,'#fffbd3');
    around(0,0,1.5,0,()=>{
      ridge(148,82,'#b39490','#c79b83');
      ridge(189,52,'#698493','#f4a974',31);
    });
    for(let x=0;x<1700;x+=rand(46,91))homes(x,364+rand(-25,9),rand(.56,1.47));
    rect(-32,365,1700,250,grad(0,365,0,539,'#dfbd91','#7eb6b1','#377387'));
    for(let i=0;i<400;i++)oval(rand(-20,1640),rand(368,563),rand(1.4,32),rand(.47,1.69),'#fff2b490');
    for(const flip of [1,-1]){
      c.save();if(flip<0){c.translate(W,0);c.scale(-1,1);}
      bough(-56,-26,1.2,-.15,['#245661','#40796a','#7aab64','#e1ce72']);
      lantern(82,65,1.44);lantern(197,34,.81);
      c.restore();
    }
    glow(667,116,262,'#ffdf9eb5');
  });
  path('M-12 23 Q221 140 530 -9 M1050 -13 Q1348 146 1617 15','#753d32',2.6);
  for(let j=0;j<2;j++)for(let i=0;i<13;i++){
    const t=(i+.5)/13;
    const x=j?1050+596*t-29*t*t:-12+466*t+76*t*t;
    const y=(j?-13+318*t-290*t*t:23+234*t-266*t*t);
    const a=rand(8,29);
    line(x,y,x,y+a,'#965633',1.3);oval(x,y+a,4.4,6.4,'#fffdc5');glow(x,y+a,25,'#ffc55fa3');
  }
}
function landing(){
  c.save();
  // The centre of the landing opens towards the kitchen, leaving a step
  // in front of the inner row. The wings run right up to the far bank.
  c.clip(new Path2D('M0 512 H330 V589 H1280 V512 H1600 V901 H0 Z'));
  wood(512,1050);
  for(const y of [557,621,703,797,891]){
    line(-12,y,1620,y,'#652e39b5',3);line(-15,y+3,1620,y+3,'#ffd684bd',2);
  }
  for(const x of [225,580,1004,1378]){
    line(x,557,x+(x-800)*.022,621,'#75403287',2);
    line(x,703,x+(x-800)*.04,797,'#84463283',2);
  }
  rect(221,514,1170,76,grad(0,514,0,590,'#f9c27b','#e8ac67','#aa603a'));
  rect(221,590,1170,57,grad(0,590,0,647,'#dd9158','#a15a43','#763944'));
  line(221,592,1391,592,'#fff3ad',3);line(221,620,1391,620,'#f3a765',2);
  c.restore();
  layer(1.1,()=>{
    for(const x of [-31,1620])flowers(x,455,.61,['#ffe1a6','#f8b461','#fff1b6']);
  });
}
function step(){
  rect(368,625,854,45,grad(0,625,0,670,'#e59a5b','#ffce87','#edaa6c'));
  rect(368,670,854,54,grad(0,670,0,724,'#ba7240','#833848','#934641'));
  rect(368,670,854,3,'#ffdc88');rect(368,718,854,2,'#ffab57');
  for(let i=0;i<21;i++){
    const x=401+40*i,y=695;
    path('M'+x+' 684 q2 9 11 11 q-9 2 -11 11 q-2 -9 -11 -11 q9 -2 11 -11','#ffc973');
    oval(x+19,y,2.4,2.4,'#f4a364');
  }
  rect(368,724,854,11,grad(0,724,0,735,'#67314099','#69323a00'));
}
function seatActor([role,x,y,h]:Seat,s:Print){
  const echo=role==='echo';
  around(x,y,1,0,()=>{
    if(h<400){
      c.save();c.scale(1,.157);glow(7,-6,h*.46,'#451932d1');glow(1,-5,h*.23,'#311631ed');c.restore();
    }
    // The lowest shoes may be on different sides of a step. Anchor the shadow
    // of each shoe just inside the hem, including the raised toe on a greeting.
    if(y>700&&h<400){
      const w=s.src.width,sh=s.src.height;
      const px=s.src.getContext('2d')!.getImageData(0,sh-Math.round(sh*.12),w,Math.round(sh*.12)).data;
      for(let col=0;col<w;col+=2){
        for(let k=0;k<px.length/4/w;k++){
          if(px[px.length-1-(w-1-col+w*k)*4]<140)continue;
          const offset=3-k*s.h/sh;
          oval(s.dx+col*s.w/w,offset-1,2.8,3.9,'#34152a42');
          break;
        }
      }
    }
    c.shadowColor='#2d172950';c.shadowBlur=17;c.shadowOffsetY=7;
    if(echo){
      c.globalAlpha=.85;c.shadowColor='#53dedb';c.shadowBlur=34;
    }
    c.drawImage(s.src,s.dx,s.dy,s.w,s.h);
    s.src.width=1;
  });
}
function foreground(){
  rect(0,795,W,105,grad(0,795,0,900,'#27113000','#27113088'));
  c.save();c.globalCompositeOperation='screen';
  glow(694,104,261,'#ffe0952c');glow(606,437,181,'#ff9d4518');
  glow(884,496,158,'#ffc46218');glow(915,632,135,'#58b8ea2e');
  c.restore();
  layer(3.8,()=>{
    const colors=['#fff0ac','#fff4ba','#fc9474','#fbba4f'];
    flowers(13,811,1.29,colors);flowers(1584,813,1.38,colors);
  });
  for(let i=0;i<105;i++){
    const x=rand(1,W),y=rand(0,H);
    if(x>82&&x<W-80&&y<789&&y>78)continue;
    if(i%3===1)glint(x,y,rand(3,7));
    else{glow(x,y,rand(7,21),'#fff59a88');oval(x,y,2,2,'#fff3c0')}
  }
}
async function familyPhoto(){
  if(cast.length!==22||!['echo',...partyOrder].every(id=>cast.some(p=>p[0]===id)))throw Error('合照缺员');
  const shots:Print[]=[];
  for(const seat of cast)shots.push(await expose(seat));
  engine.dispose();
  const plate=withSheet(W,H,2,1748,()=>{
    morning();
    cast.forEach((seat,i)=>{
      if(seat[0]==='gale')landing();
      if(seat[0]==='moss')step();
      seatActor(seat,shots[i]);
    });
    foreground();
  });
  const final=paper(2560,1440);final.drawImage(plate,0,0,2560,1440);
  const data=final.canvas.toDataURL('image/webp',.962);
  const img=new Image();img.src=data;await img.decode();
  if(img.width!==2560||img.height!==1440||!data.startsWith('data:image/webp;base64,'))throw Error('编码失败');
  const preview=paper(W,H);preview.drawImage(img,0,0,W,H);
  return {'voyage-family.webp':data,'proof.png':preview.canvas.toDataURL('image/png')};
}
Object.assign(window,{familyPhoto});
