import {moraine} from './moraine.ts';
import {lakeY,type RidgePatch} from './ridgeTerrain.ts';
import type {Quality} from './settings.ts';
import type {Prop} from './world.ts';

const {sin,cos,max,min,abs,PI}=Math,tau=2*PI;
const tiers=['high','medium','low'] as const;
export type LakeMesh={
  positions:number[],ink:number[],indices:Record<Quality,number[]>
};
const batch=():LakeMesh=>({positions:[],ink:[],indices:{high:[],medium:[],low:[]}});
function point(m:LakeMesh,x:number,y:number,z:number,r:number,g:number,b:number,a:number){
  m.positions.push(x,y,-z);m.ink.push(r,g,b,a);
  return m.positions.length/3-1;
}
function face(m:LakeMesh,a:number,b:number,c:number,level:number){
  m.indices.high.push(a,b,c);
  if(level<2)m.indices.medium.push(a,b,c);
  if(level<1)m.indices.low.push(a,b,c);
}
function quad(m:LakeMesh,a:number,b:number,c:number,d:number,level:number){
  face(m,a,b,c,level);face(m,c,b,d,level);
}

// Extrude only the wet triangles of the existing bed to the water plane.
// Their interpolated signed depth is exact, even where the coarse diagonal
// changes. The terrain itself draws over the landward part of each face.
function water(patches:RidgePatch[]){
  const m=batch();
  for(const p of patches){
    const pos=p.positions,ids=new Map<number,number>();
    if(pos[2]>-456)continue;
    function wet(i:number){
      const x=pos[i*3],z=-pos[i*3+2];
      return pos[i*3+1]<lakeY&&z>495&&z<604&&x>-106&&x<59;
    }
    function vertex(i:number){
      if(!ids.has(i)){
        const k=i*3;
        ids.set(i,point(m,pos[k],lakeY,-pos[k+2],lakeY-pos[k+1],0,0,0));
      }
      return ids.get(i)!;
    }
    for(const q of tiers){
      const f=p.indices[q];
      for(let j=0;j<f.length;j+=3){
        const a=f[j],b=f[j+1],c=f[j+2];
        if(p.ink[a*4+3]!==0)break;
        if(wet(a)||wet(b)||wet(c))m.indices[q].push(vertex(a),vertex(b),vertex(c));
      }
    }
  }
  return m;
}

// Each run leaves a different notch. The narrow middle jets hit a projecting
// ledge and break sideways, with a second shower at the point of contact.
type Run=[offset:number,width:number,drift:number,reach:number,lift:number,deflect?:number];
type Plunge=[x:number,z:number,y:number,width:number,end:number,runs:Run[],shelf?:number];
const chutes:Plunge[]=[
  [-34,611,78.2,8.9,37.8,[
    [-4.1,1.2,-1.6,9.1,-1.1],[-1.7,4.2,1.4,11.1,0,-1.7],
    [.9,1.4,2.7,10.2,-.25,1.8],[3.05,3.1,4.3,12.2,-.6]
  ],46.1],
  [-26.7,612.4,75.6,2.4,42.3,[[-.4,1.9,1.8,10.8,.2],[1,.56,3.,9.4,-.7]],44.5],
  [-33,593,46.8,9.6,16.3,[
    [-3.8,2.6,-3.5,8.6,-1.2],[-.46,5.1,-1.1,11.4,.2,-1.9],
    [2.4,1.34,.15,10.7,-.2,3.1],[4.04,1.57,.78,9.,-.75]
  ]],
  [-22.9,595.6,44.1,6.7,16.3,[
    [-2.77,1.36,-1.2,10.,-.31],[-.23,4.22,2.2,12.9,.3],
    [2.57,1.85,3.4,10.3,-1.4]
  ]],
  [-16.8,596.1,41.6,1.4,16.3,[[0,1.4,2.4,9.4,0]]],
  [-40.4,595.8,43.3,1.3,16.3,[[0,1.3,-2.35,9.2,0]]]
];

export function lakeLandscape(patches:RidgePatch[],shade?:Uint8Array,firs?:Prop[]){
  const lake=water(patches),bluff=batch(),falls=batch(),spray=batch();
  let seed=338701;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function tint(x:number,y:number,z:number,paint:number,shade:number,kind:number){
    return point(bluff,x,y,z,(paint>>16)*shade/255,(paint>>8&255)*shade/255,(paint&255)*shade/255,kind);
  }
  function cap(first:number,tip:number,n:number,level:number){
    for(let i=0;i<n;i++)face(bluff,first+i,first+(i+1)%n,tip,level);
  }

  // Contact shading is stamped into the existing 2 m ridge shadow atlas.
  function contact(x:number,z:number,r:number){
    if(!shade)return;
    const u=(x+512)*.5-.5,v=(z+317)*.5-.5,b=.56+r*.59;
    for(let j=Math.floor(v-b);j<=v+b;j++)for(let k=Math.floor(u-b);k<=u+b;k++){
      const strength=1-((u-k)**2+(v-j)**2)/(b*b);
      const i=j*512+k;
      if(strength>0)shade[i]=max(shade[i],min(251,Math.round(strength*311)));
    }
  }

  // A stack of tilted beds. Contract each undercut before flaring the next
  // stratum. Variable dip across the valley keeps the terraces out of sync.
  function slab(x:number,z:number,base:number,top:number,w:number,d:number,level=0,grass=true){
    const h=top-base,tall=h>15,back=tall&&!grass;
    const n=tall?11:7,start=rand()*tau,slant=(rand()-.5)*min(6,w);
    const rock=[0x526381,0x567187,0x525d74,0x687e83,0x65677b][Math.floor(rand()*5)];
    const turf=rand()>.5?0x86b85d:0x479460;
    const step=.27+.16*rand(),dent=.5+.23*rand();
    const bands=tall?[[0,1.43,.47],[step-.10,1.24,.97],[step,1.28,1.14],[step+.038,.96,.60],
      [dent,1.09,.91],[dent+.054,1.17,1.19],[dent+.094,.94,.62],[.91,.87,1.08],[1,.56,1.22]]:
      [[0,.91,.39],[.61,1.12,.58],[.84,.94,1.06],[1,.56,1.11]];
    const count=bands.length,ridge=bluff.positions.length/3;
    const dip=min(w*.58,h*.16),twist=rand()*tau;
    for(let i=0;i<n;i++){
      const angle=start+i*tau/n,r=.76+.43*rand(),a=r*cos(angle),b=r*sin(angle);
      const tone=.73+.35*rand(),lean=(.3-rand())*.63;
      for(let j=0;j<count;j++){
        const [t,radius,light]=bands[j],upper=j===count-1;
        const shift=sin(t*5+twist),swell=(radius+(rand()-.52)*(tall?.25:.19));
        const ride=t*(2-t)*dip*(a*.6+b*.21+lean+.24*shift);
        const lateral=slant*(1-t)+min(h*.12,w*.53)*(1-t)*shift;
        const X=x+w*a*swell+lateral;
        let Z=z+d*b*swell-(tall?d*.47:0)*(1-t);
        if(back)Z=max(z-d*1.012,Z);
        // Keep the two water channels open even where the outcrops flare.
        if(tall&&!back&&Z<612&&Z>567){
          if(x<=-43&&X> -40)Z=max(Z,595+(X+40)*1.8);
          if(x>=-19&&X< -16)Z=max(Z,595+(-16-X)*1.8);
        }
        tint(X,base+h*t+ride,Z,grass&&upper?turf:rock,tone*light,0);
      }
    }
    const tip=tint(x,top+dip*.16,z,grass?turf:rock,1.16,0);
    for(let i=0;i<n;i++){
      const a=ridge+i*count,b=ridge+(i+1)%n*count;
      for(let j=0;j<count-1;j++)quad(bluff,a+j,b+j,a+j+1,b+j+1,level);
      face(bluff,a+count-1,b+count-1,tip,level);
      if(!tall||back)continue;
      // Broken lips carry trailing moss. Anchor each strand to an actual
      // ledge so it cannot float across the water from an oblique view.
      const pos=bluff.positions;
      for(const j of [2,5]){
        const k=(a+j)*3,l=(b+j)*3;
        if(-pos[k+2]>z-d*.31||-pos[l+2]>z||pos[k+1]<22)continue;
        for(let m=0;m<7;m++){
          const phase=sin(14*m+7.43*i+z);
          if(sin(m*2.9+z*.41+i*8.74)<-.47)continue;
          const t=(m+.5+.41*phase)/7;
          const X=pos[k]+(pos[l]-pos[k])*t,Y=pos[k+1]+(pos[l+1]-pos[k+1])*t;
          const Z=-pos[k+2]+(pos[k+2]-pos[l+2])*t;
          const length=min(3.9,h*.14)*(1+.73*phase),width=.23+.16*sin(1.6*m+j);
          if(Y-length<lakeY+.9)continue;
          const paint=phase>.1?0x4a823e:0x296853;
          const root=bluff.positions.length/3;
          for(let s=0;s<=5;s++){
            const f=s/5,ax=X+sin(phase*4+s*1.72)*width*.56,ay=Y+.21-length*f;
            const az=Z-.12-.61*f,arm=width*(1-.70*f)*(.94+.37*cos(s*2.5));
            tint(ax-arm,ay,az,paint,1.43-.77*f,1);
            tint(ax+arm,ay-.31,az-.08,paint,1.09-.69*f,1);
            const id=root+2*s;
            if(s)quad(bluff,id-2,id-1,id,id+1,m%3===0?0:1);
          }
        }
      }
    }
    contact(x,z,w);
  }
  // The bowed outer sprays use the valley's six-species foliage atlas.
  // Each side bends back into the solid crown to retain volume off axis.
  function sprayLeaves(x:number,y:number,z:number,w:number,h:number,tile:number,level:number,
                       frost:boolean,flip:number,shrub=false,amber=false){
    const a=Math.atan2(5-x,z-435);
    for(let i=0;i<=4;i++){
      const v=(i-2)*.5,u=w*v,depth=w*(.42*v*v-(shrub?.09:.27));
      const X=x+u*cos(a)-depth*sin(a),Z=z+u*sin(a)+depth*cos(a);
      const ix=bluff.positions.length/3;
      for(const j of [0,1]){
        const s=(tile%3+.5+v*flip*.496)/3;
        const t=(Math.floor(tile/3)+.004+(1-j)*(shrub?.72:.992))/2;
        point(bluff,X,y+h*j,Z,s,t,(.64+j*.48)*(1-.17*v*v),amber?5:frost?4:3);
      }
      if(i)quad(bluff,ix-2,ix-1,ix,ix+1,level);
    }
  }

  // Each whorl is folded around its own axis. Dark gaps under drooping
  // boughs, leaf tips and narrower snow-laden upper sprays share a trunk.
  function fir(x:number,z:number,y:number,h:number,level:number,amber=false){
    const w=h*(.154+rand()*.099),a=rand()*tau,lean=(rand()-.55)*.16*h;
    firs?.push({x,z,y:y-.8,k:'RidgeFir',s:[w,h+1,w],a,c:w*.114,q:level,tag:''});
    const pine=amber?(rand()>.54?0xfcae48:0xd95839):
      [0x185d54,0x227470,0x28886a,0x397c5d,0x1b5d66][Math.floor(5*rand())];
    const first=bluff.positions.length/3;
    for(let i=0;i<4;i++)tint(x+w*.114*cos(a+i*PI*.5),y-.8,z+w*.114*sin(a+i*PI*.5),0x684338,.81,2);
    cap(first,tint(x+lean*.52,y+h*.56,z,0x734837,.92,2),4,level);
    const n=h>7?7:5,count=h>6?5:4;
    const frost=!amber&&y>50&&rand()>.3;
    for(let j=0;j<count;j++){
      const t=j/count,r=w*(1-t*.69)*.60,base=.139+t*.74;
      const ring=bluff.positions.length/3;
      for(let i=0;i<n;i++){
        const phi=a+i*tau/n+j*2.12,k=r*(.77+rand()*.52);
        const light=.67+.37*t+.18*rand(),dy=base+.071*rand();
        const limb=(angle:number,size:number,lift:number,color:number,shade:number)=>
          tint(x+lean*lift+cos(angle)*k*size,y+h*lift,z+sin(angle)*k*size,color,shade,1);
        limb(phi,.98,dy,pine,light*.76);
        limb(phi+.29,.81,dy+.061,frost?0x97c7bf:pine,light*1.23);
        limb(phi+.67,.49,dy+.034,pine,light*.48);
      }
      const peak=j===count-1?.938:base+.364;
      const tip=tint(x+lean*peak,y+h*peak,z,frost?0xd4e7f4:pine,1.28+t*.24,1);
      cap(ring,tip,n*3,level);
    }
    sprayLeaves(x+lean*.48,y-.33,z,w*1.82,h*1.112,2,level,frost,a>PI?-1:1,false,amber);
    contact(x,z,w*1.45);
  }

  function bush(x:number,z:number,y:number,r:number,level:number){
    const tile=rand()>.84?3:rand()>.52?0:1;
    for(let j=0;j<3;j++){
      const a=tau*rand(),u=x+cos(a)*.5*r,v=z+sin(a)*.24*r;
      sprayLeaves(u,y-1.15*r,v,(1.1+rand()*.65)*r,(1.77+rand()*.75)*r,
        j===0?0:tile,level,false,rand()>.5?1:-1,true);
    }
    contact(x,z,r*1.68);
  }
  function sedge(x:number,z:number,y:number,q:Quality){
    const h=.57+.23*sin(x*.44-z);
    for(let i=0;i<10;i++){
      const angle=i*2.4+x,r=.69+.33*sin(i*4.12+z);
      const dx=h*r*cos(angle),dz=h*r*sin(angle);
      const a=tint(x-.2*dx,y-.26,z-.2*dz,0x2c684b,.73,1);
      tint(x+.36*dx+.27*dz,y+.41*h,z+.36*dz-.27*dx,0x6fa445,.91,1);
      tint(x+.32*dx-.27*dz,y+.45*h,z+.32*dz+.27*dx,0x7bb653,1,1);
      tint(x+dx,y+h*(1.25-.48*r),z+dz,0xd6dd64,1.09,1);
      bluff.indices[q].push(a,a+1,a+2,a+2,a+1,a+3);
    }
    contact(x,z,.83);
  }
  // Long rock ribs behind the cascade. Keep the lip buried in running
  // water and split the two lower veils with a projecting pier.
  slab(-29,623,31,77,17,12.7,0,false);
  slab(-28,604,10,45,21,10.9,0,false);
  for(const [x,z,y,w,d] of [
    [-57,609,60,13,17],[-52,622,88,15,17],[-43,618,76,6,11],
    [-15,623,82,13,18],[-10,617,63,10,16],[-2,611,56,12,14],
    [-47,598,51,7,11],[-10,597,52,5.6,10],[-28,596,42,2.1,5],
    [-58,590,37,13,12],[-48,589,27,6,8],[-9,589,32,6,11],
    [4,588,46,12,13],[14,584,35,9,11],[24,576,33,8,9],
    [-80,573,45,10,12],[-76,557,31,8,13],[-82,543,29,11,9]
  ]){
    slab(x,z,10,y,w,d);
    if(w>4)fir(x,z,y,5+rand()*6,0,false);
  }
  // A wooded spit below the eastern village, and smaller submerged stones.
  for(const [x,z,h,w] of [[27,560,6.1,6.7],[21,559,3.1,3.8],[32,557,3.2,5],
    [35,565,4.4,6],[-50,530,4.1,5.1],[-45,528,1.8,3.7],[-60,553,2,2.2]]){
    slab(x,z,6,lakeY+h,w,w*.67);
    if(h>3)fir(x,z,lakeY+h,h+5,0,x>24&&x<30);
    for(let i=0;i<7;i++){
      const a=tau*rand(),r=w*(1+rand()*.69);
      slab(x+r*cos(a),z+.7*r*sin(a),6,lakeY+.45+rand()*1.1,.7+rand()*1.5,1.3,i%3,false);
    }
  }

  // Plant on the vertices actually used by each preset. Bed geometry is
  // shared across sector seams, so key the candidates by position.
  const used=new Set<string>();
  for(const p of patches){
    if(p.positions[2]>-456)continue;
    const low=new Set(p.indices.low),mid=new Set(p.indices.medium);
    for(let i=0;i<p.ink.length/4&&p.ink[i*4+3]===0;i++){
      const x=p.positions[3*i],y=p.positions[3*i+1],z=-p.positions[3*i+2];
      if(x< -151||x>64||z<491||z>645||y<lakeY+.82||y>76||p.normals[3*i+1]<.52)continue;
      if(x> -51&&x< -7&&z>576&&z<632)continue;
      const key=x+','+z;
      if(used.has(key))continue;
      used.add(key);
      const level=low.has(i)?0:mid.has(i)?1:2;
      const clear=z<517&&abs(x)<43;
      const wet=y<lakeY+4;
      const lift=p.normals[3*i+1];
      if(z<497&&abs(x)<68||lift<.75)continue;
      if(rand()<(wet?.32:.09)&&z>515&&lift>.87){
        const r=.89+rand()*1.51;
        slab(x,z,y-5.4,y+r*.38,r,r*.75,level,!wet&&rand()>.38);
        if(wet||rand()>.65)bush(x+.4*r,z-.31*r,y,.51*r,level);
      }else if(rand()<(wet?.52:.16)&&lift>.85&&y<47){
        bush(x,z,y,1.14+rand()*1.08,level);
      }else if(!clear&&rand()<.22+.48*p.ink[i*4]){
        const h=4.1+7.9*rand();
        fir(x,z,y,h,level,rand()>.90&&y<48);
      }
    }
  }

  for(const [x,z,rise,w] of [[-49,578,6,5],[-44,581,3,3.6],[-48,575,1.7,2.4],
    [-62,580,3.2,4.7],[-12,582,4,3.7],[-8,578,2.8,2.9],[-2,580,4.2,4.6],[5,579,4,4.2]]){
    slab(x,z,9,lakeY+rise,w,w*.66);
    if(rise>2)bush(x,z,lakeY+rise,w*.41,0);
  }

  for(const [x,z,y,w,end,runs,shelf=lakeY] of chutes){
    // Extend the upper outlets beneath the uneven rock shelf. Their visible
    // impact and mist stay on the shelf rather than at the buried endpoints.
    const arrival=Math.sqrt((y-shelf)/(y-end));
    const strike=.61*arrival;
    // Sample both the ribbon and its spray from the same flight. A short
    // folded inlet sinks into the bank instead of showing a straight cap.
    function flight(run:Run,t:number,v:number){
      const [offset,width,drift,reach,lift,kick=0]=run;
      const u=v*width*.5,b=max(t,0),phase=x+offset+u,hit=max(0,(b-strike)/(1-strike));
      const lip=y+lift+.42*sin(phase*1.36)+.16*cos(phase*2.9);
      const spread=1-.21*sin(PI*b)+(.47+.24*cos(offset+x))*b*b+.34*hit*abs(kick);
      const X=x+offset+u*spread+drift*b+kick*hit+.18*sin(phase*2.6+4*t);
      const Y=lip-(lip-end)*b*b+min(t,0)*13;
      const Z=z+(t<0?8:-reach*b)+.64*v*v+.49*cos(1.83*phase+2*t)-.48*hit*abs(kick);
      return {X,Y,Z,u};
    }
    for(const run of runs){
      const cols=Math.ceil(run[1]*1.74),rows=10;
      for(let j=-1;j<=rows;j++)for(let i=0;i<=cols;i++){
        const t=j/rows,v=i*2/cols-1,{X,Y,Z,u}=flight(run,t,v);
        const a=point(falls,X,Y,Z,u,t,v,x+run[0]);
        if(i&&j>=0)quad(falls,a-cols-2,a-cols-1,a-1,a,0);
      }
    }
    for(let i=0;i<Math.ceil(12*w);i++){
      const run=runs[i%runs.length],hit=run[5]&&i%5<2;
      const mist=(i+Math.floor(i/7))%3===0,level=i%3===2?2:i%4===0?1:0;
      const {X,Y,Z}=flight(run,hit?strike:arrival,rand()*1.8-.9);
      const depth=Z-rand()*1.53-(hit?2.5:0),seed=rand(),a=spray.positions.length/3;
      for(const v of [-1,1])for(const u of [-1,1])point(spray,X,Y,depth,u,v,seed,mist?1:0);
      quad(spray,a,a+1,a+2,a+3,level);
    }
  }
  // Scatter short grasses inside the actual triangles of each preset.
  // Using only terrain vertices would trace the regular survey rows.
  for(const p of patches)for(const q of tiers){
    if(p.positions[2]>-456)continue;
    const f=p.indices[q],v=p.positions;
    for(let j=0;j<f.length;j+=3){
      const a=f[j]*3,b=f[j+1]*3,c=f[j+2]*3;
      if(p.ink[4*f[j]+3]!==0)break;
      if(v[a+2]>-485||v[a+2]<-539||abs(v[a])>76)continue;
      const u=rand(),t=rand()*(1-u);
      const at=(i:number)=>v[a+i]*(1-u-t)+v[b+i]*u+v[c+i]*t;
      const x=at(0),z=-at(2),y=at(1);
      if(z<487||y<lakeY+.55||y>36||rand()>.49+.31*sin(x*.46+z*.16))continue;
      sedge(x,z,y,q);
    }
  }
  moraine(patches,{point:tint,tri:(a,b,c,level)=>face(bluff,a,b,c,level),bush,contact});
  // Set each apron into the headwall. Two flared noses sit at 61% of flight
  // where the upper and lower runs part and throw up spray.
  slab(-33.1,615,46,77.4,8.5,5.6,0,false);
  slab(-34.2,597.6,10,46.4,7.9,5.9,0,false);
  slab(-21.8,600.4,10,43.7,7.4,6.8,0,false);
  slab(-27.7,595.8,10,48.2,2.1,4.7);
  slab(-33.5,608.5,41,67.1,2.8,6.6,0,false);
  slab(-31.3,589.8,10,36.5,2.32,5.7,0,false);
  return {lake,bluff,falls,spray};
}

