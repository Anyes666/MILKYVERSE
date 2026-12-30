import type {ValleyView} from '../render.ts';
import type {Adventure} from '../simulation.ts';
import {SpellMesh} from '../spellMesh.ts';
import {characters,isStar,type CharacterId} from '../characters.ts';
import {traceTime} from './sleeve.ts';
import {weave} from './ribbon.ts';

const shoulder=(id:CharacterId)=>id==='milu'?.81:id==='peach'||id==='aster'?.79:isStar(id)?1.14:.87;
export class ThreadView{
  private v:ValleyView;
  private draw:SpellMesh;
  constructor(v:ValleyView){
    this.v=v;this.draw=new SpellMesh(v.scene);
    this.draw.mesh.name='扯一下袖口 · 打个结';
  }
  update(g:Adventure){
    const {v,draw}=this,s=g.sleeve,offer=s.available,a=s.response,p=s.guard;
    const actor=a?.actor??offer?.actor??p?.actor;
    if(!actor||v.takingPhoto||v.walk.openBook){draw.mesh.setEnabled(false);return;}
    const h=g.hero,t=g.now,ally=v.walk.atSleeve(actor);
    const low=v.quality==='low',ink=Number.parseInt(characters[actor].color.slice(1),16);
    draw.begin(v.camera.position);
    if(a){
      const origin=ally??h,end=a.target??h,u=traceTime(a,t);
      // In single file the partner may be hidden to protect the near plane.
      // Start at the leader's cuff then, never behind the camera.
      const x=ally?0:.29*Math.cos(h.yaw),z=ally?0:-.29*Math.sin(h.yaw);
      weave(draw,actor,a.kind,{x:origin.x+x,y:origin.y+shoulder(ally?actor:g.character),z:origin.z+z},
        {x:end.x,y:end.y+(a.target?a.target.kind==='boss'?1.26:1:shoulder(g.character)),z:end.z},
        u,low);
    }else if(offer&&ally){
      const u=(t-offer.at),shine=.64+.2*Math.sin(u*7);
      for(const at of [ally,h]){
        const y=at.y+shoulder(at===h?g.character:actor)+.13*Math.sin(u*4);
        const x=at.x+.39*Math.cos(h.yaw),z=at.z-.39*Math.sin(h.yaw);
        draw.glint(x,y,z,.115,.152,ink,shine);
        draw.glint(x,y+.005,z,.065,.084,0xfff0bd,shine+.14);
      }
    }
    if(p){
      const alpha=Math.min(1,(p.ends-t)*2.5),length=low?11:19;
      for(let i=0;i<3;i++){
        const b=t*1.78+i*2.094,r=.64+.038*Math.sin(t*3);
        for(let k=0;k<=length;k++){
          const u=k/length,angle=b+1.44*u;
          draw.point(h.x+Math.sin(angle)*r,h.y+.32+.18*Math.sin(angle*2+t),h.z+Math.cos(angle)*r);
        }
        draw.stroke(.036,ink,.82*alpha,.1,.18,0xfff7db);
        draw.glint(h.x+Math.sin(b)*r,h.y+.32+.18*Math.sin(b*2+t),h.z+Math.cos(b)*r,.051,.081,0xffeeb1,alpha);
      }
    }
    draw.finish();
  }
}
