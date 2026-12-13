import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Foe} from './simulation.ts';
import {attackSpec} from './enemy.ts';
import {clamp} from './world.ts';

/** Keyed from simulation states so the silhouette, attack and floor telegraph agree. */
export function guardianPose(r:Record<string,Mesh>,e:Foe,t:number,friend=false){
  const boss=e.kind==='boss',wisp=e.kind==='wisp';
  const step=friend?0:e.mode==='pursue'?Math.sin(t*(boss?7:13)):0;
  const cast=e.mode==='tell'&&!friend,forward=e.mode==='lunge'&&!friend;
  const broken=e.mode==='exposed'&&!friend;
  const wind=cast?clamp(1-e.clock/attackSpec(e).tell,0,1):0;
  const crouch=wind*wind*(3-2*wind),bounce=Math.max(0,Math.sin(t*3.8));
  const hurt=friend?0:Math.max(0,e.flash/.19);
  const swing=forward?clamp(e.clock*5.1,0,1):0;
  r.Eyes.scaling.y=Math.max(.08,Math.min(1,Math.abs(Math.sin(1.29*t+e.origin.x))*17));
  const squash=1+hurt*.056;
  r.Body.scaling.set(squash,1-hurt*.045-.10*crouch+(forward?.05:0),squash);
  if(wisp){
    const flap=.48*Math.sin(t*(cast?19:10));
    r.WingL.rotation.z=-.11-flap;r.WingR.rotation.z=.11+flap;
    r.Tail.rotation.x=.55*Math.sin(t*3.3);
    r.Body.rotation.x=.07*Math.cos(t*3)-crouch*.19+hurt*.22;
    return;
  }
  r.Head.rotation.x=friend?-.13+.1*Math.sin(t*2.05):broken?-.45:-.12*crouch+.115*step+hurt*.19;
  r.Head.rotation.z=broken?.22:.04*Math.sin(t*1.7);
  r.Head.rotation.y=e.mode==='idle'?.18*Math.sin(t*1.5):friend?.18*Math.cos(t*1.32):.045*step;
  if(boss){
    r.Frown.setEnabled(!friend);
    r.Smile.setEnabled(friend);
    const beat=broken?1.22+.09*bounce:1+.15*crouch;
    r.Core.scaling.setAll(beat);
    for(const [i,side] of ['L','R'].entries()){
      const dir=i===0?-1:1,hand=r['Arm'+side],leg=r['Foot'+side];
      const high=e.attack==='quake'||e.attack==='flurry'||i===1;
      hand.rotation.z=dir*(friend?.24+.17*bounce:broken?.29:.11+(high?.9:.4)*crouch);
      hand.rotation.x=friend?.32+.18*bounce:broken?-.12:high?1.18*crouch+.96*swing+.29*dir*step:.29*dir*step+.47*swing;
      leg.rotation.x=-step*dir*.40;
    }
  }else{
    r.Tail.rotation.y=.50*Math.sin(5.4*t);r.Tail.rotation.x=.16*Math.cos(t*6.1);
    r.ArmL.rotation.x=step*.51+.87*swing;
    r.ArmR.rotation.x=-step*.51+.87*swing;
    r.FootL.rotation.x=-step*.43-.61*swing;
    r.FootR.rotation.x=step*.43-.61*swing;
  }
}
