import {Form,mix,type V} from '../block.ts';
import {stone,lamp} from './paint.ts';
import {span,pier0,tide,level,track} from './track.ts';

const {sin,cos,PI}=Math;

const trim=0xcc9367,edge=0xffecbc,under=0x587788,light=0xe6c894,dark=0x789394;
const road=(x:number,y:number,z:number):V=>[x,level(x)+y,track(x)+z];

// Spandrels, arch barrels, alternating stonework and the narrow shadow
// beneath the coping all follow the track's grade and bend.
function arch(m:Form,start:number){
  const mid=start+span*.5;
  const outside=mid< -18||mid>70;
  const n=outside?6:m.low?10:16;
  const point=(u:number,out:number,z:number):V=>{
    const theta=(u-.5)*PI;
    const x=mid+(span*.5-.46+out)*sin(theta);
    return road(x,-2.20+(1.69+out)*cos(theta),z);
  };
  m.grid(n,1,(u,v)=>[point(u,0,v*1.38-.69),mix(0x435f7b,0x799094,v)],stone);
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n;
    const l=point(a,0,.69),r=point(b,0,.69);
    const topL=road(l[0],-.206,.69),topR=road(r[0],-.206,.69);
    m.face(l,r,topR,topL,0x9b9e89,stone,0xd9bc90);
    const c=i%2?0xf2d199:0xe4c096;
    m.face(point(a,0,.718),point(b,0,.718),point(b,.16,.718),point(a,.16,.718),c,stone);
    if(!m.low&&!outside){
      m.face(point(a,.16,.718),point(b,.16,.718),point(b,.188,.718),point(a,.188,.718),trim);
    }
  }
  m.face(point(.491,-.055,.737),point(.509,-.055,.737),point(.513,.249,.737),point(.487,.249,.737),edge);

  const k=outside?2:m.low?4:6;
  for(const [y,z,h,d,c] of [
    [-.211,.78,-.307,.78,under],[-.307,.78,-.307,.679,under],
    [-.087,.79,-.211,.79,light],[-.087,-.73,-.087,.79,edge],[0,.46,-.089,.46,dark]
  ]){
    m.grid(k,1,(u,v)=>[road(start+u*span,h+v*(y-h),d+v*(z-d)),c],stone);
  }
  if(!m.low&&!outside){
    m.grid(k,1,(u,v)=>[road(start+u*span,-.139+.029*v,.798),edge]);
    for(let i=0;i<12;i++){
      const x=start+(i+.5)*span/12;
      m.face(road(x-.047,-.213,.792),road(x+.047,-.213,.792),
        road(x+.047,-.342,.785),road(x-.047,-.342,.785),trim);
    }
  }
}

function pier(m:Form,x:number){
  const z=track(x),h=level(x);
  const p=(s:number,y:number,t:number):V=>[x+s,y,track(x+s)+t];
  for(const sign of [-1,1]){
    const fixed=sign*.46,foot=sign*.594;
    m.face(p(foot,tide-.04,-.82),p(foot,tide-.04,.82),p(fixed,h-2.2,.69),p(fixed,h-2.2,-.69),
      under,stone,sign>0?dark:light);
  }
  m.face(p(-.594,tide-.04,.82),p(.594,tide-.04,.82),p(.46,h-2.2,.69),p(-.46,h-2.2,.69),
    0x679298,stone,0xc4ab83);
  m.face(road(x-.46,-2.2,.69),road(x+.46,-2.2,.69),road(x+.46,-.202,.69),road(x-.46,-.202,.69),
    0x9b9e89,stone,0xd9bc90);
  if(x< -18||x>70)return;
  m.block([x,tide+.13,z],[1.38,.31,1.96],dark,stone);
  m.block([x,h-2.23,z],[1.22,.143,1.72],light,stone);
  m.block([x,h-1.26,z+.717],[.56,1.79,.181],0xcda882,stone);
  m.block([x,h-.443,z+.742],[.752,.2,.191],edge,stone);
  // A brass pendant hangs above each pier. The same four-point light
  // appears on the carriages, and on the water after sunset.
  m.group([x,h-1.05,z+.867],[0,0,PI*.25],()=>{
    m.block([0,0,0],[.407,.407,.124],under);
    if(!m.low)m.block([0,0,.082],[.296,.296,.055],trim);
    m.block([0,0,.13],[.198,.198,.081],0xffdb7c,lamp);
  });
  if(!m.low){
    m.block([x,h-1.51,z+.823],[.043,.517,.033],trim);
    m.block([x,h-1.84,z+.831],[.142,.142,.042],edge);
    m.block([x,h-2.121,z+.826],[.739,.104,.13],trim);
    m.block([x,tide+.334,z],[1.512,.111,2.089],0xdbb08a,stone);
  }
}

export function viaduct(m:Form){
  for(let i=-5;i<=13;i++){
    const x=pier0+i*span;
    pier(m,x);arch(m,x);
  }
}
