import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {riverX,waterY} from './world.ts';
import type {Adventure} from './simulation.ts';
import type {ValleyView} from './render.ts';
import {lanternCount} from './regatta.ts';

// Unlit whirlpools retain a salmon outer rim at dusk. Winding strips and
// travelling white caps give the player a direction cue even without colour.
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 st;
void main(){st=uv*2.-1.;gl_Position=worldViewProjection*vec4(position,1.);}`;
const fragmentSource=`
precision highp float;
varying vec2 st;
uniform float time;
void main(){
  float r=length(st);
  if(r>.99) discard;
  float theta=atan(st.y,st.x+.00001)+time*2.15+r*6.;
  float edge=.91+.024*sin(6.*theta+.3*time);
  float foam=smoothstep(.76,.98,sin(theta*3.))*(.7+.3*sin(r*26.+time*6.));
  float rim=1.-smoothstep(.019,.04,abs(edge-r));
  vec3 c=mix(vec3(.038,.16,.235),vec3(.19,.47,.58),smoothstep(.0,.85,r));
  c=mix(c,vec3(.83,.98,.97),foam*smoothstep(.04,.15,r));
  c=mix(c,vec3(1.,.49,.29),rim);
  gl_FragColor=vec4(c,(1.-smoothstep(edge,edge+.05,r))*.94);
}`;

export class RegattaView {
  private v:ValleyView;
  private root:TransformNode;
  private hull:Mesh;
  private helm:TransformNode;
  private crew:Record<string,Mesh>;
  private paddle:Mesh;
  private lamps:{mesh:Mesh,ring:Mesh}[]=[];
  private eddies:Mesh[]=[];
  private material:ShaderMaterial;
  private target=Vector3.Zero();
  private seat=new Vector3(-.54,.098,0);
  private nextTrail=0;
  private collected=0;
  private previousLift=0;
  constructor(v:ValleyView){
    this.v=v;
    const root=this.root=new TransformNode('溪上灯会',v.scene);
    this.hull=v.clone('FestivalOar','竞渡碗舟',root);
    this.helm=new TransformNode('果果掌舵',v.scene);
    this.helm.parent=this.hull;
    this.helm.position.set(.54,.09,0);
    this.helm.rotation.y=Math.PI;
    this.crew=v.village.puppet('Guoguo',this.helm);
    this.paddle=v.clone('WoodPaddle','桃木桨',this.hull);
    for(let i=0;i<lanternCount;i++){
      const mesh=v.clone('LanternBoat','莲花灯 '+(i+1),root);
      const ring=v.ring('#ffdf93',.073);
      ring.parent=root;
      this.lamps.push({mesh,ring});
    }
    this.material=new ShaderMaterial('洄水',v.scene,{vertexSource,fragmentSource},
      {attributes:['position','uv'],uniforms:['worldViewProjection','time'],needAlphaBlending:true});
    this.material.backFaceCulling=false;
    for(let i=0;i<5;i++){
      const m=MeshBuilder.CreateGround('洄水 '+i,{width:3.22,height:3.22},v.scene);
      m.material=this.material;m.parent=root;m.isPickable=false;
      this.eddies.push(m);
    }
    root.setEnabled(false);
  }
  update(sim:Adventure,dt:number){
    const v=this.v,s=sim.sail,b=s.boat,t=v.clock;
    if(!s.active){
      if(this.root.isEnabled()){
        this.root.setEnabled(false);v.heroShadow.setEnabled(true);
        v.hero.rotation.x=v.hero.rotation.z=0;
        this.previousLift=this.collected=0;
      }
      return;
    }
    this.root.setEnabled(true);v.heroShadow.setEnabled(false);
    const d=s.direction,beat=s.elapsed*5.48;
    this.hull.position.set(b.x,b.y,-b.z);
    this.hull.rotation.set(b.pitch,-b.yaw,b.roll);
    Vector3.TransformCoordinatesToRef(this.seat,this.hull.computeWorldMatrix(true),v.hero.position);
    v.hero.rotation.set(-b.pitch*.73,Math.PI-b.yaw,-b.roll*.72);
    const row=Math.sin(beat);
    this.helm.rotation.z=.036*row;
    this.helm.rotation.x=.085*Math.cos(beat);
    this.crew.ArmR.rotation.x=.82+.52*row;
    this.crew.ArmR.rotation.z=-.37+.09*row;
    this.crew.ArmL.rotation.x=.28-.47*row;
    this.crew.Head.rotation.y=(s.countdown>0?.98:.08)+.16*row;
    this.crew.Head.rotation.z=.055*row;
    this.crew.Eyes.scaling.y=Math.max(.07,Math.min(1,Math.abs(Math.sin(t*1.57))*14));
    this.paddle.position.set(.988,1.067+.088*Math.cos(beat),-.155+.11*row);
    this.paddle.rotation.set(-.55*row,0,.468+.205*Math.cos(beat));
    if(this.previousLift>.01&&s.lift<=.01){
      for(let i=0;i<18;i++){
        const x=Math.cos(i*2.4),z=Math.sin(i*2.4);
        v.fx.emit(2,'#a4f6e4',b.x+x,b.y+.07,-b.z+z,.28,.64,x*1.88,1.4+i%5*.36,z*1.88);
      }
    }
    this.previousLift=s.lift;
    if(s.speed>.4&&s.lift<.18&&t>=this.nextTrail){
      this.nextTrail=t+(v.quality==='low'?.06:.031);
      for(const side of [-1,1]){
        const x=b.x+side*.84,z=-b.z+d*.47;
        v.fx.emit(2,'#a4f6e4',x,b.y+.06,z,.19+.05*Math.sin(t*17),.51,side*1.42,.65+Math.sin(beat+side)*.54,d*1.83);
        v.fx.emit(2,'#68c7be',x,b.y+.055,z,.38,.57,side*.9,.44,d*2.03);
      }
    }
    for(let i=0;i<this.lamps.length;i++){
      const {mesh,ring}=this.lamps[i],p=s.board.lamps[i];
      const visible=i>=s.next&&p.s-s.along<58;
      mesh.setEnabled(visible);ring.setEnabled(visible);
      if(!visible)continue;
      mesh.position.set(p.x,p.y+.116+.07*Math.sin(t*3.7+i),-p.z);
      mesh.rotation.y=t*.92+i;
      mesh.scaling.setAll(i===s.next?1.31:1);
      ring.position.set(p.x,p.y+.081,-p.z);
      ring.scaling.setAll(i===s.next?1+.14*Math.sin(t*5):.68);
    }
    if(s.total>this.collected){
      this.collected=s.total;
      const p=s.board.lamps[s.next-1];
      for(let i=0;i<13;i++){
        const a=i*2.4;
        v.fx.emit(1,'#ffdf93',p.x+.18*Math.cos(a),p.y+.42,-p.z+.19*Math.sin(a),.132,.85,
          1.84*Math.cos(a),2.7+Math.cos(i),1.84*Math.sin(a));
      }
    }
    this.material.setFloat('time',t);
    for(let i=0;i<this.eddies.length;i++){
      const p=s.board.eddies[i],m=this.eddies[i],near=p.s-s.along;
      m.setEnabled(near<58&&near>-7);
      m.position.set(p.x,p.y+.107,-p.z);
    }
    const water=waterY(b.z);
    v.yaw=s.heading;
    // Keep the horizon stable through jumps. Look down the channel instead
    // of swinging the camera with each stroke of the paddle.
    const focusX=riverX(b.z+4*d);
    v.camera.position.set(.42*b.x+.58*riverX(b.z-4*d),water+5.21+.23*s.lift,-b.z+d*8.44);
    v.camera.setTarget(this.target.set(.27*b.x+.73*focusX,water+.48+.11*s.lift,-b.z-d*3.44));
  }
}
