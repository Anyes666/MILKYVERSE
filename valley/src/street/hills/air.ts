import {Form,mix,type V} from '../block.ts';
import {random} from '../../voyage/base.ts';
import {cloud,far,snow,wing} from './paint.ts';

const {sin,cos,PI,exp}=Math;

// The ridge is a folded slope. Fork the spurs lower down and let only a
// section of each crest stand above the snow line.
function ridge(m:Form,layer:number){
  const cold=layer===0;
  const z=[-79,-54,-33][layer],amplitude=[6.1,3.6,1.98][layer];
  const width=[252,207,166][layer];
  const ridgeColor=[0x7183b8,0x577ea4,0x498b85][layer];
  const lowColor=[0xb3d1e0,0xa2d3dd,0x90c7b3][layer];
  const n=m.low?104:169;
  m.grid(n,m.low?2:4,(u,v)=>{
    const x=25+(u-.5)*width;
    const t=(x+18.46*layer)*(1+.42*layer);
    const peak=.63*cos(.127*t)+.31*cos(.277*t+.3)+.18*sin(.61*t+3.2)+.067*cos(1.22*t+layer);
    const h=[7.2,4.95,2.74][layer]+amplitude*peak;
    const side=sin(.41*t+v*2.1)+.6*sin(.83*t+v*3.5);
    const y=-2+v*(h+2)+.21*side;
    const d=z+(1-v)*(cold?18:9)+amplitude*(.52*side+.87*cos(.24*t-1.4*v));
    const tone=.16+.68*v+.077*side;
    return [[x,y,d],mix(lowColor,ridgeColor,tone),[u,v]];
  },cold?snow:far);
}

export function ridges(m:Form){
  for(let i=2;i>=0;i--)ridge(m,i);
}

// Banks of cumulus with individual updraughts. A forward-facing half shell
// around each lobe suffices because the camera stays on the river promenade.
export function air(m:Form){
  const rng=random(8879);
  function lobe(x:number,y:number,z:number,w:number,h:number,salt:number){
    m.grid(m.low?8:13,m.low?3:4,(u,v)=>{
      const a=PI*(u-.5)*.998,b=PI*(v-.5);
      const frill=.99+.044*sin(9*a+2*b+salt)*cos(7*b+salt*.3)+.028*sin(6*b+salt);
      const top=sin(b);
      const base=top<0?.26:1.;
      const r=cos(a)*frill;
      return [[x+w*sin(a),y+base*h*top*r,z+w*cos(b)*r*.64],
        mix(0xb6cde3,0xfffdf2,.34+.65*v)];
    },cloud);
  }
  for(const [x,y,z,r] of [
    [-78,10,-87,7],[-54,15.6,-95,13],[-31,9.2,-89,5],[-14,12,-90,8],
    [12,14.4,-98,12],[39,10.2,-88,6.6],[57,14.8,-96,13],[83,11.2,-89,8],
    [98,18,-94,11],[126,11.4,-90,12],[9,29,-92,5],[47,23,-96,4]
  ]){
    const tall=r>=8;
    const count=tall?5:3;
    const center=.34+rng()*.33;
    for(let i=0;i<count;i++){
      const u=i/(count-1),p=x+r*(2.14*u-1);
      const h=r*(.14+.71*exp(-((u-center)**2)*14))*(.62+rng()*.52);
      lobe(p,y+.054*r*sin(i),z+r*.08*cos(i),r*(.34+.27*rng()),h,i+.7*x);
    }
    if(tall){
      for(const s of [-1,1]){
        lobe(x+s*.26*r,y-.111*r,z+.339*r,.49*r,(s<0?.245:.31)*r,x);
      }
    }
    for(let j=0;j<3;j++){
      const px=x+r*[.2,-1.1,1.46][j],py=y-r*[.18,.243,.052][j];
      const rw=r*[1.28,.574,.314][j];
      m.ball([px,py,z+.47*r],[rw,(j===0?.059:.035)*r,.34*r],0xc4d9e9,8,cloud,0xfffdf5);
    }
  }
}

// The two tail feathers are separate from the wings. Wing tips lag the bend
// at the shoulder in the vertex shader, alternating flaps and glides.
export function swallows(m:Form,n:number){
  const blue=0x264563;
  for(let j=0;j<n;j++){
    const h=.92+.13*sin(4.3*j);
    const phase=wing+.07*j;
    m.group([-j*.54,.26*sin(2.23*j),.83*cos(j*1.7)],[.29*cos(j*1.76),-.36+.1*j,0],()=>{
      m.ball([0,0,0],[.156*h,.055,.062],blue,7);
      m.ball([.056,-.026,0],[.084,.034,.049],0xffdbb2,6);
      const beak:V=[.206,.005,0];
      m.tri([.134,.018,.028],[.134,-.024,-.028],beak,0x594252);
      for(const side of [-1,1]){
        m.tri([-.067,.013,0],[-.083,.008,.052*side],[-.33,.051,.115*side],blue);
        m.grid(4,1,(u,v)=>{
          const a=u*.356*h;
          const x=.025+.035*sin(PI*u)-u*u*.198+(.5-v)*(.138*(1-u**3)+.004);
          return [[x,.014+.109*sin(u*2.49),side*a],mix(blue,0x26365c,u),[u,v]];
        },phase);
      }
    });
  }
}
