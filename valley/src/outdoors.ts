import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import type {Kitchen} from './kitchen.ts';
import {distance,deltaAngle} from './world.ts';
import {arc} from './springs.ts';
import {by} from './input.ts';

class CookingPanel {
  panel=by('cook');
  g:Kitchen;
  constructor(g:Adventure){
    this.g=g.kitchen;
    by('cookLeft').onclick=()=>this.g.choice=-1;
    by('cookRight').onclick=()=>this.g.choice=1;
    by('cookDo').onclick=()=>this.g.press=true;
    by('cookCancel').onclick=()=>this.g.cancel();
    const grip=by('cookFire');
    grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);this.g.held=true;};
    grip.onlostpointercapture=grip.onpointercancel=grip.onpointerup=()=>this.g.held=false;
    window.addEventListener('blur',()=>this.g.held=false);
  }
  update(g:Adventure){
    const k=this.g,active=k.active;
    if(active===this.panel.hidden){this.panel.hidden=!active;document.body.classList.toggle('cooking',active);}
    if(!active)return;
    const heating=k.phase==='heat',choosing=k.phase==='choose',r=k.recipe;
    const touch=document.body.classList.contains('touch');
    const text=(name:string,s:string)=>{const el=by(name);if(el.textContent!==s)el.textContent=s;};
    const action=choosing?'开火':heating?'搅一勺':'再做一碗';
    text('cookTitle',r.title+'　'+(choosing?(k.dish+1)+' / 3':heating?'第 '+(k.round+1)+' 勺':''));
    text('cookAction',choosing?r.price+' · '+r.effect:heating?'火候进金区就搅动　'+k.targetTime.toFixed(1)+' 秒':k.phase==='saving'?'盛汤中……':'炉边小记');
    text('cookDo',action+(touch?'':'　F'));text('cookFire',touch?'长按添柴':'长按 J 添柴');
    text('cookTip',choosing?k.tip||'鱼 '+g.save.picnic.fish+'　蜜果 '+g.save.fruit+'　'+(touch?'点两边切换菜谱':'A / D 换菜谱'):
         heating?k.over>0?'要扑锅了，赶快松手！':k.error<=k.width?'火候正好，搅一勺！':k.heat<k.target?'按住添柴，接近时松手':'别添柴，让温度降下来':k.tip);
    by('cookHeat').hidden=!heating;by('cookFire').hidden=!heating;
    by('cookLeft').hidden=by('cookRight').hidden=!choosing;
    by<HTMLButtonElement>('cookDo').disabled=k.phase==='saving'||choosing&&!k.canCook;
    by('cookDo').classList.toggle('right-now',heating&&k.error<=k.width);
    by('cookBand').style.left=(k.target-k.width)*100+'%';by('cookBand').style.width=k.width*200+'%';
    by('cookHeat').querySelector('b')!.style.left=k.heat*100+'%';
    by('cookFire').classList.toggle('held',k.flame);
  }
}

export class Outdoors {
  v:ValleyView;
  cooks:CookingPanel;
  otters:{node:TransformNode,r:Record<string,Mesh>,shade:Mesh,bell:Mesh}[]=[];
  bells:{root:TransformNode,halo:Mesh}[]=[];
  steam=0;lastRoute=-1;
  constructor(v:ValleyView,g:Adventure){
    this.v=v;this.cooks=new CookingPanel(g);
    for(const k of g.wildlife.kits){
      const node=new TransformNode('汤团獭 '+k.id,v.scene);
      const r=v.village.puppet('Tangtang',node);
      const shade=v.shadow('獭 '+k.id,1.33);
      const bell=v.ring(['#ffeeab','#e6cf9c','#9bf4d0'][k.id],.18);
      bell.parent=node;bell.position.y=1.13;bell.scaling.setAll(.2);bell.billboardMode=Mesh.BILLBOARDMODE_ALL;bell.rotation.x=Math.PI/2;
      this.otters.push({node,r,shade,bell});
    }
    for(const route of v.world.data.bounces)for(let i=0;i<3;i++){
      const a=route[i],b=route[i+1],mid=arc({...a,y:a.y+1.3},{...b,y:b.y+(i<2?1.3:0)},.5);
      const root=new TransformNode('琴菇的风铃',v.scene);
      root.position.set(mid.x,mid.y+1,-mid.z);root.rotation.y=-Math.atan2(b.x-a.x,b.z-a.z);
      const halo=v.ring('#ffdc81',.05);halo.parent=root;halo.rotation.x=Math.PI/2;halo.scaling.setAll(2.32);
      const gong=v.clone('Bell','高空小钟',root);
      gong.scaling.setAll(.31);gong.position.y=2.37;
      this.bells.push({root,halo});
    }
  }
  update(g:Adventure,dt:number){
    const v=this.v,t=g.now,h=g.hero,k=g.kitchen;
    this.cooks.update(g);this.steam-=dt;
    for(const [key,m] of v.village.meals){
      const p=g.world.places.get(key)!;
      if(distance(p,h)>38)continue;
      if(p.kind==='mushroom'){
        const age=g.springs.lastPad===Number(key.slice(4))?t-g.springs.lastKick:10;
        const pulse=age<1?.55*Math.sin(16*age)*Math.exp(-3.1*age):0;
        m.part.position.y=.781+pulse+.034*Math.sin(t*3.1+p.x);
        m.part.scaling.set(1-pulse*.25,1+.48*pulse,1-pulse*.25);
      }else{
        const cooking=k.active&&k.stove?.id===p.id;
        m.part.position.y=.921+(cooking?.026:.006)*Math.sin(t*(cooking?17:4));
        if(this.steam<=0){
          const a=t*17;
          v.fx.emit(0,'#fff2b5',p.x+.17*Math.sin(a),p.y+.96,-p.z+.15*Math.cos(a),.049,cooking?.66:.51,.1,2.32,0);
          if(cooking)for(let i=0;i<2+5*k.heat;i++){
            v.fx.emit(i%2,i%2?'#f8d58a':'#ffb577',p.x+.41*Math.cos(i+a),p.y+.22,-p.z+.36*Math.sin(i+a),.084,.4,.08,1.43+k.heat*1.5,.18);
          }
        }
      }
    }
    if(this.steam<=0)this.steam=k.active?.064:.26;
    if(k.active&&k.stove){
      const p=k.stove;
      const side=h.yaw-.98;
      const goal=new Vector3(p.x-Math.sin(side)*4.72,p.y+3.51,-p.z+Math.cos(side)*4.72);
      v.camera.position.copyFrom(goal);
      v.camera.setTarget(new Vector3(p.x,p.y+.61,-p.z));
    }
    for(const otter of g.wildlife.kits){
      const {node,r,shade,bell}=this.otters[otter.id];
      const d=distance(h,otter),show=d<49&&!g.festival.feast;
      node.setEnabled(show);shade.setEnabled(show);
      if(!show)continue;
      const hop=(otter.pace>0?Math.abs(Math.sin(otter.step))*.136:0);
      node.position.set(otter.x,otter.y+.013+hop,-otter.z);
      node.rotation.y+=deltaAngle(node.rotation.y,Math.PI-otter.yaw)*Math.min(1,dt*12);
      shade.position.set(otter.x,otter.y+.03,-otter.z);
      r.Sad.setEnabled(!otter.happy);r.Happy.setEnabled(otter.happy);
      r.Head.rotation.z=.097*Math.sin(t*2.4+otter.id);
      r.Head.rotation.x=d<3?-.17:.068*Math.cos(t*1.36);
      r.Eyes.scaling.y=Math.max(.05,Math.min(1,15*Math.abs(Math.sin(t*1.33+otter.id))));
      r.Body.scaling.y=1+.028*Math.sin(t*3.6);
      r.Tail.rotation.y=(otter.happy?.6:.19)*Math.cos((otter.happy?8:3)*t);
      const swing=otter.pace>0?.52*Math.sin(otter.step):0;
      r.ArmL.rotation.x=swing;r.ArmR.rotation.x=-swing;r.FootL.rotation.x=-swing;r.FootR.rotation.x=swing;
      bell.setEnabled(!otter.happy&&d<23);bell.position.y=1.21+.085*Math.sin(t*3);
    }
    const bouncing=g.springs.active;
    for(const [i,b] of this.bells.entries()){
      const show=bouncing&&Math.floor(i/3)===g.springs.route&&i%3>=g.springs.leg;
      b.root.setEnabled(show);
      if(!show)continue;
      const target=i===g.springs.lastPad;
      b.halo.material=v.flat(target&&g.springs.hit?'#76edd8':target&&g.springs.ready?'#fff7b5':'#eab35e');
      b.halo.scaling.setAll(2.38+.082*Math.sin(t*5));
    }
    document.body.classList.toggle('in-air-song',bouncing);
    if(bouncing){
      const s=g.springs,indicator=by('airSong');
      indicator.textContent='琴菇 '+(s.leg+1)+'/3　'+(s.struck?s.hit?'叮！接住了':'下次对准最高点':s.ready?'敲碗！':'最高点敲碗')+'　'+s.stars+' 枚';
      indicator.classList.toggle('on',s.ready);
      const b=this.bells[s.lastPad],m=arc(s.from,s.end,.5);
      b.root.position.set(m.x,m.y+1,-m.z);
    }
  }
}
