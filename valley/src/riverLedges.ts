import {riverX,waterY,type Valley} from './world.ts';
import {Z} from './space.ts';

type Bank={points:number[];colors:number[];indices:number[]};
type RGB=[number,number,number];
type Shadow=(x:number,z:number,r:number,opacity:number)=>void;
const {sin,cos,abs,min,max,hypot}=Math;
const mix=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

// Broken shelving in the steep cuts. Every base vertex is set into the
// triangle under it. The lip is a shallow relief on the original slope,
// including near the bridge which remains passable on both approaches.
export function riverLedges(w:Valley,banks:Bank[],contact:Shadow){
  const crossing=w.data.bridge.z;
  const gates=[Z(-32),Z(32),crossing];
  const footways=[...w.data.items.filter(p=>p.kind==='dock'||p.id==='chest0'),
     {x:-4.25,z:-36.8},{x:-3,z:104.8},{x:1.4,z:238}];
  const palette:RGB[]=[[.476,.553,.596],[.523,.59,.583],[.42,.492,.527],[.532,.571,.536],[.45,.52,.579]];
  const moss:RGB[]=[[.424,.641,.304],[.553,.713,.313],[.306,.535,.247]];
  const green:RGB=[.279,.564,.296],ochre:RGB=[.787,.788,.307];
  let seed=261226,facets=0,fronds=0;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const color=(t:RGB[])=>t[Math.floor(rnd()*t.length)];
  let b=banks[0];
  function point(x:number,y:number,z:number,tint:RGB,light:number,tip=0){
    b.colors.push(tint[0]*light,tint[1]*light,tint[2]*light,-1-tip);
    return b.points.push(x,y,-z)/3-1;
  }
  function quad(a:number,d:number,e:number,f:number){b.indices.push(a,d,e,d,f,e)}
  // Little folded leaves take root in crevices. The dark two-sided ridge
  // carries their shadow without a second draw call.
  function fern(x:number,z:number,side:number,width:number){
    const y=w.ground(x,z)-.037,angle=rnd()*Math.PI;
    fronds++;
    for(let f=0;f<8;f++){
      const a=angle+2.4*f,r=width*(.41+.56*rnd()),dx=cos(a)*r*1.12-side*.079,dz=sin(a)*r;
      const h=.152+(.9-f*.073)*r,leaf=mix(green,ochre,.07+.39*rnd());
      const u=.075*sin(a),v=-.075*cos(a);
      const i=point(x,y,z,green,.48);
      for(const t of [.42,.73]){
        const ex=x+t*dx,ez=z+t*dz,ey=y+h*sin(2.26*t)+.074*t;
        const k=point(ex+u,ey,ez+v,leaf,.82+.22*t,t*.4);
        point(ex,ey+.049,ez,leaf,1.13+.12*t,t*.4);
        point(ex-u,ey,ez-v,leaf,.681+.27*t,t*.4);
        if(k===i+1)b.indices.push(i,k,k+1,i,k+1,k+2);
        else{quad(k-3,k-2,k,k+1);quad(k-2,k-1,k+1,k+2)}
      }
      point(x+dx,y+h*(.44+rnd()*.66)+.127,z+dz,leaf,1.21,.73);
      b.indices.push(i+4,i+5,i+7,i+5,i+6,i+7);
    }
  }
  function shelf(s:number,z:number,d:number,rx:number,rz:number,local:boolean){
    const x=riverX(z)+s*d;
    if(d-rx<3.82||gates.some(g=>abs(g-z)<2.295+rz))return;
    if(footways.some(a=>hypot(x-a.x,z-a.z)<2.13+max(rx,rz)+.28*rz))return;
    const top=w.ground(x+s*rx,z),low=w.ground(x-s*rx,z),tilt=(top-low)/rx*.5;
    if(tilt<.258||low>waterY(z)+2.85)return;
    b=banks[Math.floor((z+64)/32)];
    const face=color(palette),greenery=color(moss);
    const high=rnd()>.38,shift=.12*(rnd()-.5),angle=(rnd()-.5)*.22;
    const r=min(.22,.066+rx*(.117+.217*tilt))*(.71+.29*rnd());
    const start=b.points.length/3,segments=9;
    const north=.96+.075*s;
    const wall=local?.39:.59;
    for(let j=0;j<segments;j++){
      const a=j*Math.PI*2/segments+angle+.131*sin(j*132.+z*4.7);
      const u=cos(a),v=sin(a);
      const dx=rx*s*Math.sign(u)*Math.pow(abs(u),wall)*(.782+.218*rnd());
      const dz=rz*Math.sign(v)*Math.pow(abs(v),wall)*(.78+.22*rnd());
      const key=.848-.22*u*s+.122*v+.061*rnd();
      const chip=1.+(rnd()-.5)*.125,ledge=.69+.18*rnd();
      const accent=high&&v+shift>-.33;
      const wax=accent?mix(face,greenery,.28+.35*rnd()):face;
      const crown=accent?mix(face,greenery,.52):mix(face,[.743,.776,.72],.23);
      function layer(size:number,y:number,ink:RGB,tint:number){
        const zz=z+dz*size,xx=riverX(zz)+d*s+dx*size;
        return point(xx,w.ground(xx,zz)+y,zz,ink,tint*chip,-.102-.713*(1.-size));
      }
      layer(1,-.147,face,.42*key);
      layer(.974,-.007,face,.57*key);
      layer(.906,r*(.644-.255*u),face,.837*key);
      layer(ledge,r*(.77-.22*u),wax,north*(.977+.217*key));
      layer(ledge*.86,r*(.81-.25*u)+.023,crown,1.09+.08*v);
    }
    const centre=point(x,w.ground(x,z)+r+.027,z,high?mix(face,greenery,.359):face,.997,-.781);
    for(let j=0;j<segments;j++){
      const i=start+j*5,k=start+((j+1)%segments)*5;
      for(let f=0;f<4;f++)quad(i+f,k+f,i+f+1,k+f+1);
      b.indices.push(i+4,k+4,centre);
    }
    facets++;
    contact(x,z,min(1.45,rx*1.41),93);
    if(rnd()<(local?.37:.162)&&d>4.59&&abs(z-crossing)>3.14&&rz>.515)
      fern(x-.43*s*rx,z+.58*rz,s,.207+.226*rnd());
  }
  for(const s of [-1,1]){
    for(let row=0;row<4;row++){
      for(let z=79+.71*rnd();z<245;){
        const bridge=abs(z-crossing)<12.7;
        const length=(bridge?.47:.79)+rnd()*(bridge?.98:1.46);
        const mid=z+length*.5;
        z+=length*(bridge?.966:1.13);
        const offset=.35*sin(.55*mid+s)+.11*sin(1.17*mid+s);
        const d=4.412+row*.911+offset*.65+(rnd()-.5)*.384;
        const mass=.51+.185*sin(mid*.272+s)+.21*sin(.93*mid+row*.433)+.107*cos(mid*.56+row);
        if(!bridge&&mass+rnd()*.28<.617+.052*row)continue;
        shelf(s,mid,d,min(.41+rnd()*.282,d-3.84),length*(.56+.17*rnd()),bridge);
      }
    }
  }
  return {facets,fronds};
}
