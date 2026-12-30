import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Constants} from '@babylonjs/core/Engines/constants';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {hideouts} from './fireflies.ts';
import {clamp,distance,riverX,waterY} from './world.ts';

// One small translucent halo per insect. The body writes depth first so that
// the glow never washes out the painted eyes, or shines through a house.
function glow(v:ValleyView){
  const vertexSource=`
    precision highp float;
    attribute vec3 position;
    uniform mat4 worldViewProjection;
    varying vec2 p;
    void main(){
      p=position.xy;
      gl_Position=worldViewProjection*vec4(position,1.);
    }`;
  const fragmentSource=`
    precision mediump float;
    varying vec2 p;
    void main(){
      float q=max(0.,1.-length(p));
      gl_FragColor=vec4(1.,.72,.22,q*q*q*.79);
    }`;
  const m=new ShaderMaterial('晚萤的光',v.scene,{vertexSource,fragmentSource},
    {attributes:['position'],uniforms:['worldViewProjection'],needAlphaBlending:true});
  m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=Constants.ALPHA_ADD;
  return m;
}

function lights(v:ValleyView){
  const mat=glow(v);
  return hideouts.map((p,i)=>{
    const bug=v.clone('MoodLamp',p.name),boat=v.clone('LanternBoat',p.name+'的花灯');
    const halo=MeshBuilder.CreatePlane('萤火',{size:2},v.scene);
    halo.material=mat;halo.billboardMode=Mesh.BILLBOARDMODE_ALL;halo.isPickable=false;
    const z=-42.3+1.85*i;
    return {bug,boat,halo,bank:{x:riverX(z)+3.35,y:waterY(z),z}};
  });
}

export class FireflyView {
  private v:ValleyView;
  private lights:ReturnType<typeof lights>;
  private spark=0;
  private visible=true;
  constructor(v:ValleyView){this.v=v;this.lights=lights(v);}
  update(g:Adventure,dt:number){
    const v=this.v,h=g.hero,t=g.now,f=g.fireflies,feast=g.festival.feast;
    const visible=distance(h,{x:4,z:-36})<45&&(feast||g.save.picnic.dusk||g.save.picnic.flies.length>0);
    if(!visible){
      if(this.visible)for(const {bug,boat,halo} of this.lights){
        bug.setEnabled(false);boat.setEnabled(false);halo.setEnabled(false);
      }
      this.visible=false;return;
    }
    this.visible=true;
    this.spark-=dt;
    for(const [i,{bug,boat,halo,bank}] of this.lights.entries()){
      const p=hideouts[i],home=g.save.picnic.flies.includes(i);
      const age=f.last===i?t-f.joined:100;
      const a=t*2.8+i*2.1,bob=Math.sin(a),turn=Math.cos(a);
      const approach=clamp((age-1.1)/2.6,0,1);
      const dock=home&&!feast&&distance(h,bank)<33;
      boat.setEnabled(dock);
      if(dock){
        boat.position.set(bank.x-.09*turn-2.7*(1-approach),bank.y+.017*bob,-bank.z+.13*Math.sin(a*.47));
        boat.rotation.set(.038*turn,.32*Math.sin(a*.37),.05*bob);
        boat.scaling.setAll(1.28);
      }
      const show=feast?home:g.save.picnic.dusk&&(home?dock:distance(h,p)<(f.target===i?38:9));
      bug.setEnabled(show);halo.setEnabled(show);
      if(!show)continue;
      const asking=f.target===i&&!home,flash=asking&&f.flash,shy=asking&&f.shy;
      let scale=1.21;
      if(feast){
        // Dance above the guests, leaving the table and the fifth seat clear.
        const phase=(t-g.festival.feastStart)*.72+i*2*Math.PI/3;
        const group=g.party.state.unlocked.length>4;
        // Move the fireflies above the back row before the lanterns lift.
        bug.position.set(6.1+(group?4.12:3.23)*Math.cos(phase),(group?5.78:4.37)+.33*bob,
          (group?37.25:38.64)+(group?.69:1.21)*Math.sin(phase));
        scale=group?.96:1.12;
      }else if(home){
        // A lap around the player's shoulder, then a high arc to the stream.
        const u=approach*approach*(3-2*approach),arc=4*u*(1-u);
        const side=g.cameraYaw+age*4.7;
        const x=h.x+1.15*Math.cos(side),z=-h.z+1.15*Math.sin(side);
        bug.position.set(x+(boat.position.x+.34*turn-x)*u,
          (h.y+1.96)*(1-u)+(bank.y+1.45)*u+.16*bob+6.1*arc,
          z+(boat.position.z+.23*bob-z)*u);
        scale+=.26*Math.sin(Math.min(1,age)*Math.PI);
      }else{
        const trust=asking?Math.sqrt(f.trust):0;
        const x=h.x+1.1*Math.cos(g.cameraYaw),z=-h.z+1.1*Math.sin(g.cameraYaw);
        const wave=shy?.094*Math.sin(30*t):.37*turn;
        const y=v.world.ground(p.x,p.z)+(shy?.48:asking?1.92:1.12);
        bug.position.set(p.x+(x-p.x)*trust+wave,y+(h.y+1.84-y)*trust+.15*bob,
          -p.z+(z+p.z)*trust+.22*Math.sin(a*.62));
        // The fruit slope drops away from camp. Keep the expression visible
        // beside the player's head even when looking down the slope.
        if(trust>0){
          const right=Math.cos(g.cameraYaw),depth=Math.sin(g.cameraYaw);
          const side=(bug.position.x-h.x)*right+(bug.position.z+h.z)*depth;
          const lift=clamp(trust*2.8,0,1);
          const offset=Math.max(0,1.06-side)*lift;
          bug.position.x+=offset*right;bug.position.z+=offset*depth;
          bug.position.y+=Math.max(0,h.y+1.93-bug.position.y)*lift;
        }
        scale=shy?.85:flash?1.64:asking?1.37:1.05;
      }
      const pos=bug.position;
      bug.rotation.set(-.13+.08*bob,Math.atan2(v.camera.position.x-pos.x,v.camera.position.z-pos.z),.17*turn);
      if(home&&!feast&&age<1.1){
        const u=age/1.1,bounce=Math.sin(Math.PI*u);
        if(i===0)pos.y+=.46*bounce;
        if(i===1)bug.rotation.z+=2*Math.PI*u*u*(3-2*u);
        if(i===2)scale+=.28*Math.sin(4*Math.PI*u)*bounce;
      }
      bug.scaling.setAll(scale*(1+.037*Math.sin(a*3)));
      halo.position.copyFrom(pos);
      halo.scaling.setAll((flash?2.05:asking?1.4:1.03)+.12*bob);
      if(this.spark<=0){
        const n=flash||age<1.4?5:1;
        for(let j=0;j<n;j++){
          const angle=a*2+Math.PI*2*j/n;
          v.fx.emit(1,i===1?'#88ead9':'#fff2b5',pos.x+.4*Math.cos(angle),pos.y-.09,pos.z+.4*Math.sin(angle),
            flash?.089:.056,.61,.31*Math.cos(angle),1.35,.31*Math.sin(angle));
        }
      }
    }
    if(this.spark<=0)this.spark=v.quality==='low'?.18:.095;
  }
}
