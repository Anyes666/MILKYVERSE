import type {Engine} from '@babylonjs/core/Engines/engine';
import type {Scene} from '@babylonjs/core/scene';
import type {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import type {Daylight,PortraitLights} from '../../../../src/light.ts';
import {fitLens} from '../../../../src/acting.ts';
import {dressStar} from '../../../../src/starSilk.ts';
import {frame} from '../../../../src/voyage/dialogueCast.ts';
import {characters,founders,lanternOrder,starOrder,isStar,type CharacterId} from '../../../../src/characters.ts';

export function startReview(engine:Engine,scene:Scene,camera:FreeCamera,day:Daylight,soft:PortraitLights){
  const $=(id:string)=>document.getElementById(id)!;
  const select=(id:string)=>$(id) as HTMLSelectElement;
  const actor=select('actor'),action=select('action'),position=$('position') as HTMLInputElement;
  const actors=[...founders,...lanternOrder,...starOrder] as const;
  for(const id of actors)actor.add(new Option(characters[id].name,id));
  actor.value='brook';
  $('stage').appendChild(engine.getRenderingCanvas()!);
  engine.setSize(1920,896);
  camera.position.set(0,1.25,7);
  camera.setTarget(new Vector3(0,.53,0));
  camera.mode=1;
  scene.clearColor.set(.20,.30,.38,1);
  const lines:Vector3[][]=[];
  for(let i=-4;i<=4;i++){
    lines.push([new Vector3(-2,0,i*.2),new Vector3(2,0,i*.2)]);
  }
  for(let i=-10;i<=10;i++){
    lines.push([new Vector3(i*.2,0,-.8),new Vector3(i*.2,0,.8)]);
  }
  const grid=MeshBuilder.CreateLineSystem('足底参照',{lines},scene);
  grid.color.set(.52,.71,.79);
  grid.alpha=.32;
  async function attach(id:CharacterId,before:boolean){
    const model=await LoadAssetContainerAsync('/'+(before?'before':'after')+'/party-'+id+'.glb',scene);
    if(id==='aban')fitLens(model);
    const silk=isStar(id)?dressStar(model,id).setFloat('smile',0).setFloat('lid',0).setFloat('talk',0):undefined;
    model.addAllToScene();
    const pivot=new TransformNode(before?'before':'after',scene);
    for(const root of model.rootNodes)root.parent=pivot;
    pivot.scaling.setAll(1/frame[id][2]);
    for(const group of model.animationGroups)group.stop();
    return {model,pivot,silk,before,dispose:()=>{model.dispose();pivot.dispose()}};
  }
  type Side=Awaited<ReturnType<typeof attach>>;
  let pair:Side[]=[],playing=true,t=0,seconds=.65,pose=.34,fire=.34;
  let groups:AnimationGroup[]=[],busy=false,published='',lastFrame='';
  function seek(secondsIntoClip:number){
    t=Math.max(0,Math.min(seconds,secondsIntoClip));
    playing=false;
    $('play').textContent='播放';
  }
  function cue(){
    if(pair.length!==2||published!==actor.value)return;
    const id=actor.value as CharacterId,c=characters[id];
    const slot=action.value as 'light'|'follow'|'finish'|'charged'|'cast'|'ultimate';
    seconds=slot==='charged'?.65:c[slot].frames/24;
    pose=slot==='charged'?.34:c[slot].hit/24;
    fire=!isStar(id)&&(slot==='cast'||slot==='ultimate')?1/60:pose;
    const height=({brook:1.8,dune:1.7,egg:2.,mouse:1.65,mio:1.86,verna:1.66} as Record<string,number>)[id]??1.53;
    camera.orthoLeft=-height*960/896;
    camera.orthoRight=-camera.orthoLeft;
    camera.orthoTop=height/2;
    camera.orthoBottom=-height/2;
    for(const g of groups)g.stop();
    groups=pair.map(({model,before,pivot})=>{
      pivot.position.x=(before?-1:1)*height*480/896;
      const name=slot==='charged'?(before&&!isStar(id)?c.finish.clip:'Charged'):c[slot].clip;
      const group=model.animationGroups.find(g=>g.name===name)!;
      group.start(false,1);group.pause();
      return group;
    });
    t=0;
    lastFrame='';
  }
  async function change(){
    if(busy)return;
    busy=true;
    const id=actor.value as CharacterId;
    $('state').textContent='载入中';
    groups=[];
    published='';
    for(const side of pair)side.dispose();
    pair=[];
    try{
      for(const before of [true,false])pair.push(await attach(id,before));
      await scene.whenReadyAsync();
      published=id;
      cue();
      $('state').textContent=characters[id].name;
    }catch(e){
      for(const side of pair)side.dispose();
      pair=[];
      $('state').textContent='加载失败，可重新选择角色';
      console.error(e);
    }finally{
      busy=false;
      if(actor.value!==id)void change();
    }
  }
  actor.onchange=()=>void change();
  action.onchange=cue;
  $('play').onclick=()=>{
    playing=!playing;
    $('play').textContent=playing?'暂停':'播放';
  };
  $('pose').onclick=()=>seek(pose);
  $('fire').onclick=()=>seek(fire);
  $('prev').onclick=()=>seek(t-1/60);
  $('next').onclick=()=>seek(t+1/60);
  position.oninput=()=>seek(position.valueAsNumber*seconds);
  window.onkeydown=e=>{
    if(e.target instanceof HTMLSelectElement||e.target===position||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key===' '){
      e.preventDefault();
      $(e.key==='ArrowLeft'?'prev':e.key==='ArrowRight'?'next':'play').click();
    }
  };
  engine.runRenderLoop(()=>{
    if(busy||groups.length!==2)return;
    const hz=Number(select('hz').value),dusk=Number(select('light').value);
    if(playing)t=(t+Math.min(.1,engine.getDeltaTime()*.001)*Number(select('rate').value))%seconds;
    const shown=playing?Math.floor(hz*t)/hz:t;
    const view=[shown,dusk,select('yaw').value].join('/');
    if(view===lastFrame)return;
    lastFrame=view;
    for(const group of groups)group.goToFrame(group.from+(group.to-group.from)*shown/seconds);
    for(const {pivot,silk} of pair){
      pivot.rotation.y=-Number(select('yaw').value)*Math.PI/180;
      silk?.setFloat('dusk',dusk);
    }
    day.update(dusk);
    soft.update(camera.position,Vector3.Zero(),dusk,false);
    position.value=String(shown/seconds);
    $('time').textContent=(shown*1000).toFixed(1)+' / '+(seconds*1000).toFixed(1)+' ms';
    scene.render();
  });
  void change();
}
