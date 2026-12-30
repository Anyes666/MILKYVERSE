import type {WorldData} from './world.ts';

export type Lantern={x:number;y:number;z:number;brightness:number;span:number;corona:number;home?:[number,number,number,number]};
const diameter=544,west=-272,south=-79;
export const gridSize=1024;

// Blender (+X east,+Y north,+Z up) in the original, then rule space.
// Use the same centres for the light on the floor and for its soft flare.
export function lightPoints(data:WorldData){
  const lights:Lantern[]=[];
  for(const p of [...data.props,...data.village]){
    const s=typeof p.s==='number'?p.s:1;
    const emit=(x:number,z:number,y:number,power:number,r:number,corona=0)=>{
      const a=Math.cos(p.a),b=Math.sin(p.a);
      lights.push({x:p.x+s*(a*x+b*z),z:p.z+s*(a*z-b*x),y:p.y+s*y,
        brightness:power,span:r*s,corona:corona*s,home:p.k==='SupperHouse'?[p.x,p.y,-p.z,s]:undefined});
    };
    switch(p.k){
      case 'Fire':emit(0,0,.82,1.57,7.1);break;
      case 'Lantern':emit(.5,0,1.69,.73,5);break;
      case 'Stove':emit(0,0,.78,.51,4.8);break;
      case 'SupperTable':emit(0,0,1.53,.77,6.9);break;
      case 'SoupStall':
        for(const i of [-1,1])emit(i*.83,.46,2.214,.52,5,.65);
        emit(0,-.82,1.85,.45,5.9);
        break;
      case 'SupperHouse':
        for(const j of [1,-1,3,-3,5,-5]){
          const q=j*Math.PI/6;
          emit(2.57*Math.sin(q),-2.57*Math.cos(q),1.51,.588,4.43,.886);
        }
        for(const j of [2,6,10]){
          const q=j*Math.PI/6;
          emit(2.65*Math.sin(q),-2.65*Math.cos(q),2.25,.49,4.2,.78);
        }
        emit(0,-2.61,1.52,.51,5.4,.46);
        break;
      case 'LoafHall':
      case 'BlueKiln':
        for(const d of [-1,1])emit(.939*d,-3.253,2.844,.72,5.4,.84);
        emit(0,2.98,1.15,.84,5.74,.71);
        if(p.k==='LoafHall')for(const d of [-1,1])emit(0,d*2.72,5.91,.75,5.86,1.25);
        else emit(0,0,10.68,.61,5.65,1.71);
        break;
      case 'MoonDome':
      case 'GaleOrgan':{
        const moon=p.k==='MoonDome',r=moon?3.587:3.467;
        for(let i=0;i<8;i++){
          const theta=i*Math.PI/4,q=theta+(moon?Math.PI/8:0);
          emit(r*Math.sin(q),-r*Math.cos(q),moon?3.124:2.742,.47,5.54,.69);
          if(i)emit(3.06*Math.sin(theta),-3.06*Math.cos(theta),1.7,.37,4.77,.6);
        }
        break;
      }
      case 'MillHouse':
        emit(0,-1.95,3.12,.875,6.72,1.04);
        emit(-1.44,-1.86,1.57,.54,4.3,.76);
        break;
      case 'SnowLight':emit(0,0,3.36,.94,6.19,.63);break;
      case 'MossLamp':emit(0,0,1.47,.51,3.67,.47);break;
      case 'BridgeFrame':
        for(const i of [-1,1])emit(6.63*i,0,1.46,.48,5.3);
        break;
      case 'FloralGate':
        for(const i of [-1,1])emit(2.46*i,0,2.54,.31,4.88);
        break;
    }
  }
  return lights;
}

// A light field keeps the number of texture taps constant even with all
// the houses in shot. Channels = energy, direction XZ, source height.
export function bakeLanterns(lights:readonly Lantern[],size=gridSize){
  const gain=size/diameter;
  const field=new Float32Array(size*size*4),output=new Uint8Array(field.length);
  for(const light of lights){
    const cx=(light.x-west)*gain-.5,cz=(light.z-south)*gain-.5,r=light.span*gain;
    for(let j=Math.max(0,Math.floor(cz-r));j<=Math.min(size-1,cz+r);j++){
      for(let i=Math.max(0,Math.floor(cx-r));i<=Math.min(size-1,cx+r);i++){
        const dx=cx-i,dz=cz-j,d2=dx*dx+dz*dz,q=d2/(r*r);
        if(q>=1)continue;
        const b=light.brightness*(1-q)**2/(1+1.34*q);
        const k=(i+j*size)*4,scale=b/Math.sqrt(1.14+d2);
        field[k]+=b;field[k+1]+=scale*dx;field[k+2]-=scale*dz;field[k+3]+=b*light.y;
      }
    }
  }
  for(let i=0;i<field.length;i+=4){
    const intensity=field[i];if(intensity<=0)continue;
    output[i]=Math.min(255,Math.round(intensity*118));
    output[i+1]=Math.round(127.5*(1+field[i+1]/intensity));
    output[i+2]=Math.round(127.5*(1+field[i+2]/intensity));
    output[i+3]=Math.max(0,Math.min(255,Math.round((field[i+3]/intensity+8)*4)));
  }
  return output;
}

export const lampWash=`
#ifndef RIDGE_APRON
uniform sampler2D lanternField;
vec3 lampWash(vec3 shade,vec3 p,vec3 n,float t,float evening,float stars){
  if(evening<.002)return shade;
  vec4 lamp=texture2D(lanternField,(vec2(p.x,-p.z)+vec2(272.,79.))/544.);
  if(lamp.r<.002)return shade;
  float lift=lamp.a*63.75-8.-p.y;
  vec3 l=normalize(vec3(lamp.g*2.-1.,.51*lift+.008,2.*lamp.b-1.));
  float light=mix(.4,1.,smoothstep(-.21,.74,dot(l,n)));
  float halo=(1.-smoothstep(1.53,4.74,abs(lift)))*(1.-.57*smoothstep(.71,2.2,-lift));
  float pulse=1.+.021*sin(t*3.45+p.x*.64+p.z*.34)+.019*sin(t*5.23);
  float gain=1.-exp(-2.76*lamp.r*halo*light);
  vec3 glow=vec3(.438,.186,.048)+vec3(.64,.44,.17)*shade;
  return shade+glow*(gain*pulse*evening)*(.56+.406*stars);
}
#else
vec3 lampWash(vec3 shade,vec3 p,vec3 n,float t,float evening,float stars){return shade;}
#endif
`;
