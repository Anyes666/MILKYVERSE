import type {Plateau,Prop,WorldData} from './world.ts';

type XYZ=[number,number,number];
type Color=[number,number,number];
type Pillar=Prop & {s:XYZ};
type Fall=WorldData['falls'][number];
export type CliffMeshData={positions:number[];indices:number[];colors:number[]};
export type CliffGroup={name:string;x:number;z:number;stone:CliffMeshData;plants:CliffMeshData};

const tau=2*Math.PI;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const unit=(n:number)=>Math.max(0,Math.min(n,1));
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const ink=(n:number):Color=>[(n>>16)/255,(n>>8&255)/255,(n&255)/255];
const blend=(a:Color,b:Color,w:number):Color=>[mix(a[0],b[0],w),mix(a[1],b[1],w),mix(a[2],b[2],w)];
const shade=(a:Color,m:number):Color=>[a[0]*m,a[1]*m,a[2]*m];

const wetStone=ink(0x536a64),recess=ink(0x645242),calcite=ink(0xd3b88f);
const mossBase=ink(0x597546),mossTip=ink(0x8a9852);
const ivyShade=ink(0x395438),ivyYoung=ink(0x9bb156),bark=ink(0x59503a);
const deposits=[
  [ink(0x84705d),ink(0xc2ab8a),ink(0x9fa484)], // Mill tufa
  [ink(0x826b5e),ink(0xb7a48e),ink(0x7f907a)], // Post passage sandstone
  [ink(0x757468),ink(0xb2ac91),ink(0x799386)], // North headwater siltstone
  [ink(0x766c61),ink(0xad9e82),ink(0x849477)], // Wind and lookout
];

function buffers():CliffMeshData {
  return {positions:[],indices:[],colors:[]};
}

function push(out:CliffMeshData,[x,y,z]:XYZ,color:Color,wet=0){
  const i=out.positions.length/3;
  out.positions.push(x,y,-z);
  out.colors.push(...color,wet);
  return i;
}

function randomFor(seed:number){
  let state=seed>>>0;
  return ()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/0x100000000;
  };
}

type Bed={u:number;radius:number;color:number;seam:number};
type Face=ReturnType<typeof cliffFace>;

function cliffFace(p:Pillar,phase:number,platform:Plateau|undefined,fall:Fall|undefined,palette:number){
  const [rx,h,rz]=p.s;
  const random=randomFor(Math.round(p.x*6143+p.z*9173+p.y*2753));
  const [dark,light,green]=deposits[palette];
  const sectors=24, step=tau/sectors, start=phase*step;
  const beds:Bed[]=[{u:0,radius:1,color:.27,seam:0}];
  if(fall&&p.y<fall.pool.y+3){
    beds.push({u:.047,radius:1.022,color:.36,seam:.043});
  }
  const count=Math.max(3,Math.min(9,Math.round(h/(fall?3.1:1.75))));
  const spread=platform ? .37 : 1;
  for(let n=0;n<count;n++){
    const thickness=mix(.060,.225,random())/count;
    const center=n===0 ? mix(.107,.143,random()) : (n+mix(.26,.72,random()))/count;
    const lip=mix(.977,1.035,random()), pocket=mix(.895,.977,random());
    const warm=mix(.18,.88,random()), split=mix(.32,.87,random());
    beds.push(
      {u:center-thickness*.80,radius:lip,color:warm,seam:0},
      {u:center,radius:lip-.009,color:warm+.095,seam:.21*split},
      {u:center+thickness*.28,radius:pocket,color:warm*.67,seam:.62*split},
      {u:center+thickness,radius:pocket+.016,color:warm*.79,seam:.07},
    );
  }
  const topWidth=platform ? .975 : mix(.84,.92,random());
  beds.push({u:.979,radius:topWidth+.055,color:.74,seam:.02},{u:1,radius:topWidth,color:.81,seam:0});

  const cosine=Math.cos(p.a),sine=Math.sin(p.a);
  const basin=fall?.pool.y??0;
  const crownRock=!!fall&&p.y>basin+4;
  const passage=fall?.x===-29&&p.c>0&&p.x>-27;
  const lintel=fall?.x===-29&&p.c===0&&p.y-fall.base>6&&p.y-fall.base<8;
  function ring(row:Bed,a:number):XYZ {
    const u=row.u;
    const plane=((a+phase*.62+tau)%(tau/7))-Math.PI/7;
    const facets=Math.cos(Math.PI/7)/Math.cos(plane);
    const ridge=.031*Math.sin(a*3+phase*6+u*.8)+.023*Math.cos(a*5+phase*2-u*2.9);
    const taper=crownRock ? -.027*smooth((u-.67)/.33) : 0;
    const flank=(Math.cos(a*2-phase*2)*.042+Math.sin(a*3+phase*7)*.026)*Math.sin(Math.PI*u);
    const fault=(.62+.38*Math.sin(a*2+phase*8+u*13));
    const weathered=(row.radius-1)*fault+(facets-.962)*.82+ridge+taper+flank;
    let r=Math.max(.855,Math.min(passage?1.01:1.036,(platform ? .987 : .969)+spread*weathered));
    if(platform?.climb){
      const holds=smooth((-Math.sin(a)-.82)/.16);
      r=mix(r,Math.max(r,.985+.009*Math.sin(u*27+phase)),holds);
    }
    const summit=crownRock?smooth((u-.65)/.35):0;
    const dx=rx*r*Math.cos(a)+summit*.32*Math.sin(phase*tau);
    const dz=rz*r*Math.sin(a)+summit*.23*Math.cos(phase*tau);
    const pitch=(.23*Math.cos(a+.49)+.08*Math.sin(3*a+phase*4)+.113*Math.sin(2*a-phase*2))*Math.sin(Math.PI*u)*(fall?1.48:.84);
    const rim=platform ? 0 : (.68*summit+.12)*(.73*Math.cos(a*2+phase*5)+.32*Math.sin(a*5-phase*3))*smooth((u-.88)/.12);
    const soffit=lintel?.54*(.5+.5*Math.sin(a*2+phase))*smooth(1-u/.09):0;
    return [p.x+dx*cosine+dz*sine,p.y+h*u+pitch+rim+soffit,p.z+dz*cosine-dx*sine];
  }

  function tint(row:Bed,a:number,y:number){
    const u=row.u;
    const sunStain=.5+.5*Math.sin(a*3+u*7.5+phase*7);
    const grains=.5+.5*Math.cos(a*7-u*17.4+phase*8);
    const seam=row.seam*(.53+.47*Math.cos(a*3+phase));
    let c=blend(dark,light,unit(row.color*.65+sunStain*.25+grains*.17));
    c=blend(c,recess,seam*.68);
    c=blend(c,calcite,unit((row.color-.69)*1.25)*grains*.63);
    const splash=fall&&p.y<basin+4 ?
      Math.exp(-Math.max(0,y-basin)*.44)*smooth(1-Math.abs(p.x-fall.x)/(fall.width*1.48)) : 0;
    c=blend(c,wetStone,splash*(1-Math.abs(Math.sin(a))*.24)*.75);
    const tintVein=smooth((.5+.5*Math.sin(a*3+phase*7+u*8.25)-.57)*3);
    const bank=fall&&p.y<basin+3 ? .82*Math.exp(-Math.max(0,y-basin)*.63)*(.34+.66*tintVein) : 0;
    const herbs=unit(smooth((u-.86)/.14)*.85+(u<.35?.24:0)*tintVein+tintVein*splash*.45+bank);
    const moss=blend(green,blend(mossBase,mossTip,.15+.43*grains+.27*u),herbs);
    return [blend(c,moss,herbs*.92),Math.max(splash*.67,herbs*.82)] as const;
  }

  const points=beds.map(row=>Array.from({length:sectors},(_,j)=>ring(row,start+j*step)));
  function sample(u:number,a:number,lift=0):XYZ {
    // Interpolate the same two triangles as the shell. The roots stay attached across the seams.
    const q=(((a-start)%tau+tau)%tau)/step;
    const j=Math.min(sectors-1,Math.floor(q)),k=(j+1)%sectors;
    let i=beds.findIndex(b=>b.u>u)-1;
    if(i<0)i=u>=1?beds.length-2:0;
    const s=q-j,t=unit((u-beds[i].u)/(beds[i+1].u-beds[i].u));
    const a0=points[i][j],b=points[i][k],c=points[i+1][j],d=points[i+1][k];
    function axis(n:0|1|2){
      return t>=s ? a0[n]*(1-t)+c[n]*(t-s)+d[n]*s : a0[n]*(1-s)+b[n]*(s-t)+d[n]*t;
    }
    return [axis(0)+Math.cos(a-p.a)*lift,axis(1),axis(2)+Math.sin(a-p.a)*lift];
  }

  function shell(out:CliffMeshData){
    const first=out.positions.length/3;
    beds.forEach((row,i)=>points[i].forEach((pos,j)=>{
      const [color,wet]=tint(row,start+j*step,pos[1]);
      push(out,pos,color,wet);
      if(!i)return;
      const a=first+(i-1)*sectors+j,b=first+(i-1)*sectors+(j+1)%sectors,c=a+sectors,d=b+sectors;
      out.indices.push(a,b,d,a,d,c);
    }));
    const last=first+(beds.length-1)*sectors;
    const crown=push(out,[p.x,p.y+h,p.z],blend(tint(beds.at(-1)!,phase,p.y+h)[0],mossTip,.38));
    const bottom=push(out,[p.x,p.y,p.z],dark);
    for(let j=0;j<sectors;j++){
      const next=(j+1)%sectors;
      out.indices.push(last+j,last+next,crown,first+j,bottom,first+next);
    }
  }

  return {shell,sample,tint,random,h,beds,passage};
}

function leaf(out:CliffMeshData,base:XYZ,aim:XYZ,width:number,color:Color){
  const [x,y,z]=base,[dx,dy,dz]=aim;
  const h=Math.hypot(dx,dz)||1,px=-dz*width/h,pz=dx*width/h;
  const i=push(out,base,shade(color,.68),-1);
  push(out,[x+dx*.39+px,y+dy*.40-.018,z+dz*.39+pz],shade(color,.90),-1);
  push(out,[x+dx*.52,y+dy*.51+.059,z+dz*.52],color,-1);
  push(out,[x+dx*.42-px*.87,y+dy*.37-.023,z+dz*.42-pz*.87],shade(color,.94),-1);
  push(out,[x+dx,y+dy,z+dz],shade(color,1.05),-1);
  out.indices.push(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3);
}

function vine(out:CliffMeshData,face:Face,angle:number,start:number,length:number,sparse:boolean){
  const r=face.random;
  const nodes=Math.max(5,Math.round(length*3.8)),lean=mix(-.19,.17,r()),turn=mix(2,3,r());
  for(let i=0,previous=-1;i<=nodes;i++){
    const progress=i/nodes,a=angle+Math.sin(progress*turn*3)*.071+lean*progress;
    const u=start-progress*length/face.h,thin=.006+.006*(1-progress);
    const index=push(out,face.sample(u,a-thin,.031),bark,-1);
    push(out,face.sample(u,a+thin,.036),shade(bark,1.19),-1);
    if(i)out.indices.push(previous,previous+1,index,index,previous+1,index+1);
    previous=index;
    if(i===0||i===nodes||sparse&&i%3===1)continue;
    const p=face.sample(u,a,.045);
    const dir=(i%2?1:-1)*mix(.045,.12,r());
    const target=face.sample(u-mix(.13,.27,r())/face.h,a+dir,.14);
    leaf(out,p,[target[0]-p[0],target[1]-p[1],target[2]-p[2]],mix(.074,.138,r()),
         blend(ivyShade,ivyYoung,mix(.42,.94,r())));
    if(!sparse&&i%3===2){
      const fork=face.sample(u+.094/face.h,a-dir*.86,.143);
      leaf(out,p,[fork[0]-p[0],fork[1]-p[1],fork[2]-p[2]],.095,blend(ivyShade,ivyYoung,.65));
    }
  }
}

function sprouts(out:CliffMeshData,base:XYZ,face:Face,scale:number,count:number){
  const r=face.random,phase=r()*tau;
  for(let i=0;i<count;i++){
    const a=phase+i*2.4,length=mix(.17,.43,r())*scale;
    leaf(out,base,[Math.cos(a)*length,mix(.12,.42,r())*scale,Math.sin(a)*length],
         mix(.033,.087,r())*scale,blend(mossBase,ivyYoung,mix(.32,.80,r())));
  }
}

function fern(out:CliffMeshData,base:XYZ,face:Face,scale:number,front:number){
  const r=face.random;
  for(let i=0;i<4;i++){
    const angle=front+(i-1.5)*.67+mix(-.13,.13,r());
    const size=scale*mix(.78,1.12,r()),dx=Math.cos(angle),dz=Math.sin(angle);
    let previous=-1;
    for(let j=0;j<=5;j++){
      const t=j/6,length=size*t;
      const p:XYZ=[base[0]+dx*length,base[1]+size*.67*Math.sin(t*2.08),base[2]+dz*length];
      const stem=push(out,[p[0]-.007*dz,p[1],p[2]+.007*dx],mossTip,-1);
      push(out,[p[0]+.007*dz,p[1],p[2]-.007*dx],mossBase,-1);
      if(j)out.indices.push(previous,previous+1,stem,stem,previous+1,stem+1);
      previous=stem;
      if(j===0)continue;
      const wing=size*(.16+.12*Math.sin(t*3.2))*(1-t*.63);
      const color=blend(mossBase,ivyYoung,mix(.48,.91,r()));
      for(const side of [-1,1]){
        leaf(out,p,[dx*.10*size-dz*wing*side,size*.059,dz*.10*size+dx*wing*side],wing*.29,color);
      }
      leaf(out,p,[dx*.18*size,size*.085,dz*.18*size],size*.027,shade(color,.82));
    }
  }
}

function chip(out:CliffMeshData,base:XYZ,angle:number,size:number,color:Color){
  const [x,y,z]=base,i=out.positions.length/3;
  for(let ring=0;ring<3;ring++){
    for(let n=0;n<6;n++){
      const a=angle+n*tau/6,rr=size*(ring===1?1:ring===0?.68:.48)*(.88+.12*Math.sin(n*3.7+angle));
      push(out,[x+rr*Math.cos(a),y+size*(ring*.38-.41+.09*Math.sin(n*1.65)),z+rr*.76*Math.sin(a)],
           shade(color,ring===0?.68:ring===1?.92:1.08),.18);
      if(!ring)continue;
      const b=i+(ring-1)*6+n,c=i+(ring-1)*6+(n+1)%6;
      out.indices.push(b,c,b+6,c,c+6,b+6);
    }
  }
  for(let n=1;n<5;n++)out.indices.push(i+12,i+12+n,i+13+n);
}

export function isCliffPillar(p:Prop):p is Pillar {
  return p.k==='CragPillar'&&Array.isArray(p.s);
}

export function cliffGroups(data:WorldData,ground:(x:number,z:number)=>number):CliffGroup[]{
  const groups=new Map<string,CliffGroup>();
  for(const p of data.props){
    if(!isCliffPillar(p))continue;
    const index=data.falls.findIndex(f=>Math.hypot(p.x-f.x,p.z-f.z)<f.width*1.54);
    const fall=data.falls[index];
    const platform=data.platforms.find(q=>Math.hypot(p.x-q.x,p.z-q.z)<.015);
    const label=fall?['磨坊瀑布','水帘邮路','北桥瀑布'][index]:platform?.id==='low'?'西岸瞭望台':'风口悬台';
    const name=fall?(p.x<fall.x?label+'西':label+'东'):label;
    let group=groups.get(name);
    if(!group){
      const x=fall?fall.x+(p.x<fall.x?-.60:.60)*fall.width:p.x;
      group={name,x,z:fall?.z??p.z,stone:buffers(),plants:buffers()};
      groups.set(name,group);
    }

    const phase=(((Math.round(p.x*17+p.z*23+p.y*19)%97)+97)%97)/97;
    const face=cliffFace(p,phase,platform,fall,fall?index:3);
    face.shell(group.stone);
    const r=face.random;

    // Keep the windward holds and landing surfaces distinct and open.
    if(platform){
      for(let i=0;i<5;i++){
        const a=mix(-.48,3.60,(i+.26*r())/5);
        sprouts(group.plants,face.sample(.968,a,.012),face,mix(.55,.86,r()),4);
      }
      continue;
    }
    if(!fall)continue;
    const lower=p.y<fall.pool.y+3;
    if(!lower){
      for(let i=0;i<5;i++){
        const base=face.sample(mix(.934,.987,r()),r()*tau,.02);
        sprouts(group.plants,base,face,mix(.65,1.08,r()),5);
      }
    }
    const front=1.5*Math.PI+p.a;
    const side=p.x<fall.x?-1:1;
    const vines=face.passage?3:lower?2:1;
    for(let i=0;i<vines;i++){
      const a=front+(i===0?side*.51:i===1?-side*1.08:side*1.21)+mix(-.28,.27,r());
      const start=lower?(i===0?mix(.28,.40,r()):mix(.16,.30,r())):mix(.89,.98,r());
      const length=Math.min((start-.056)*face.h,lower?mix(1.0,2.48,r()):mix(1.5,3.36,r()));
      vine(group.plants,face,a,start,length,!face.passage);
      sprouts(group.plants,face.sample(start,a,.024),face,mix(.68,1.07,r()),4);
    }
    if(!lower)continue;
    for(let i=0;i<4;i++){
      const a=front+mix(-1.52,1.52,r()),foot=face.sample(0,a,-.13);
      const floor=ground(foot[0],foot[2]);
      if(floor<fall.pool.y-.46)continue;
      foot[1]=Math.max(floor,Math.min(floor+.12,fall.pool.y+.04));
      const size=face.passage?mix(.17,.30,r()):mix(.19,.37,r());
      chip(group.stone,foot,a,size,face.tint(face.beds[1],a,foot[1])[0]);
      if(i%2===0){
        const root:XYZ=[foot[0],foot[1]+size*.31,foot[2]];
        if(face.passage)fern(group.plants,root,face,mix(.33,.57,r()),a-p.a);
        else sprouts(group.plants,root,face,mix(.40,.76,r()),4);
      }
    }
  }
  return [...groups.values()];
}
