import {riverSurface} from './riverside.ts';
import {ridgeTerrain,channel,inlet,tide,newPatch,type RidgePatch,type Site} from './ridgeTerrain.ts';
import type {Valley,Prop} from './world.ts';
import {bounds,groveLevel,maxCameraZoom} from './space.ts';
import treebelt from './frontier/treebelt.json' with {type:'json'};

type Location=ReturnType<typeof ridgeTerrain>['sites'][number];
const {sin,cos,PI}=Math;
const tau=2*PI;
const distance=(a:Site,b:Site)=>Math.hypot(a.x-b.x,a.z-b.z);
function face(p:RidgePatch,a:number,b:number,c:number,level=0){
  p.indices.high.push(a,b,c);
  if(level<=1)p.indices.medium.push(a,b,c);
  if(level===0)p.indices.low.push(a,b,c);
}
function vertex(p:RidgePatch,x:number,y:number,z:number,nx:number,ny:number,nz:number,
                paint:number,shade=1,kind=1){
  const i=p.positions.length/3;
  p.positions.push(x,y,-z);p.normals.push(nx,ny,-nz);
  p.ink.push((paint>>16)*shade/255,(paint>>8&255)*shade/255,(paint&255)*shade/255,kind);
  return i;
}

// Continue the actual graded stream cross section into a widening estuary.
function estuary(w:Valley){
  const stream=riverSurface(w),p=newPatch();
  const edge=stream.points[2],n=stream.points.findIndex((v,i)=>i%3===2&&v!==edge);
  const width=(n-2)/3,half=(width-1)/2;
  for(let j=0;j<=49;j++){
    const d=j+j*j*.077;
    for(let i=0;i<width;i++){
      const k=i*3,u=(i-half)/half,v=Math.abs(u),t=Math.min(1,d/13);
      const x=stream.points[k]*(1-t)+(channel(d)+u*(inlet(d)+5))*t;
      const rim=Math.max(0,(v-.80)*5);
      const y=stream.points[k+1]*(1-t)+(tide(d)-rim*rim*1.7)*t;
      const a=vertex(p,x,y,-edge-d,0,1,0,0,1,2);
      // Preserve depth and velocity coordinates at the last row of the
      // river. The fourth value routes this sector to the water material.
      const f=i*4,s=t*t*(3-2*t),side=x-channel(d);
      p.ink[a*4]=stream.colors[f]*(1-s)+(1.37-1.514*rim*rim)*s;
      p.ink[a*4+1]=stream.colors[f+1]*(1-s)+side*s;
      p.ink[a*4+2]=stream.colors[f+2]*(1-s)+Math.abs(side)*s;
      if(i&&j){face(p,a-width-1,a-1,a);face(p,a-width-1,a,a-width);}
    }
  }
  return p;
}

// Three curved crown panels share a centre at the root. The outer branches
// sit behind the trunk, so an oblique view never exposes crossed planes.
function grove(s:Location,r:()=>number,shade:Uint8Array,trees:Prop[]){
  const p=s.patch,h=(5.3+r()*7.7)*(1.18-s.y*.004);
  // Same 3 by 2 colour atlas as the playable woodland (art/canopy/build.py).
  const tile=s.y<33&&r()<.55?[0,1,3,5][Math.floor(4*r())]:r()<.5?2:4;
  const w=h*(.403+.11*r());
  const flip=r()<.5?1:-1,tone=.79+r()*.31,lean=(r()-.5)*w*.25;
  // The lake's rock shelves and rooted conifers replace the original
  // treeline here. Consume its draws first to preserve the other shores.
  if(s.x>-159&&s.x<65&&s.z>479&&s.z<704)return;
  // A row of shop fronts occupies the eastern bank. Keep the random
  // sequence (including the far treeline on the opposite bank) intact.
  if(inBayStreet(s.x,s.z))return;
  const scale=Math.min(1.79,h/6.45);
  trees.push({x:s.x,y:s.y-.17-(1-s.lift)*.51,z:s.z,k:'Tree'+tile,a:lean*7,
    s:scale,q:groveLevel,c:.34*scale,tag:''});
  for(let i=0;i<=3;i++){
    const side=(2*i-3)/3,a=p.positions.length/3;
    for(const v of [0,1]){
      const b=vertex(p,s.x+lean*v+w*side,s.y-.67+h*v,s.z-w*side*side*.44,s.x,w,s.z,0,1,5);
      p.ink[b*4]=(tile%3+.5+flip*side*.497)/3;
      p.ink[b*4+1]=(Math.floor(tile/3)+.997-.994*v)/2;p.ink[b*4+2]=tone;
    }
    if(i){face(p,a-2,a-1,a,s.level);face(p,a,a-1,a+1,s.level);}
  }
  contact(shade,s,w*.87,h*.55);
}

function contact(shade:Uint8Array,s:Site,r:number,reach:number){
  const x=(s.x+512)*.5,z=(s.z+317)*.5;
  for(let i=0;i<4;i++){
    const u=x+i*reach*.148,v=z+i*reach*.076,b=.9+r*(.57-.044*i);
    for(let j=Math.floor(v-b);j<=v+b;j++)for(let k=Math.floor(u-b);k<=u+b;k++){
      const a=(1-((j-v)**2+(k-u)**2)/(b*b))*(253-31*i);
      const l=k+j*512;
      if(a>shade[l])shade[l]=a;
    }
  }
}

const stone=0xb8a18b,wood=0x64313a,plaster=0xffebbf,teal=0x157780,red=0xcf4542;
const brass=0xffb740,light=0xffdb72,slate=0x5c6572;
const heading=(s:Site)=>Math.atan2(195-s.z,-3-s.x);

// Profile stations carry the colour of the band above them. Ring shading
// stays continuous around a wall, with sharp changes of slope at the eaves.
function lathe(s:Location,n:number,profile:[number,number,number,number?][],scale=1){
  const p=s.patch,angle=heading(s)-PI/n;
  for(let j=1;j<profile.length;j++){
    const [y,r,paint,kind]=profile[j-1],[h,R]=profile[j];
    const a=p.positions.length/3,dy=h-y,dr=r-R;
    for(let i=0;i<n;i++){
      const t=angle+tau*i/n,x=cos(t),z=sin(t);
      // Darken the wall just beneath the overhang. Break up the stonework
      // below the floor without adding another texture to the ridge shader.
      const tint=y<0?.86+.14*sin(i*4.1+j+s.x):1;
      vertex(p,s.x+x*r*scale,s.y+y*scale,s.z+z*r*scale,x*dy,dr,z*dy,paint,.81*tint,kind);
      vertex(p,s.x+x*R*scale,s.y+h*scale,s.z+z*R*scale,x*dy,dr,z*dy,paint,
        paint===plaster?.70:1.04*tint,kind);
      const b=a+i*2,c=a+(i+1)%n*2;
      face(p,b,b+1,c);
      if(R>0)face(p,b+1,c+1,c);
    }
  }
}

// Each opening is fitted to a wall facet, including its taper and its
// apothem. Concentric billboards otherwise float off an octagon at grazing
// angles. Offset the successive layers along the face, in building units.
function storey(s:Location,n:number,y:number,r:number,h:number,R:number,
                style:'cottage'|'door'|'loft'|'watch'|'lantern'|'cellar',scale=1){
  const p=s.patch,apothem=cos(PI/n),slope=(r-R)*apothem/(h-y);
  for(let i=0;i<n;i++){
    const t=heading(s)+tau*i/n,x=cos(t),z=sin(t);
    function point(u:number,v:number,ink:number,depth:number,tone=1){
      const d=r*apothem-slope*(u-y)+depth;
      return vertex(p,s.x+(x*d-z*v)*scale,s.y+u*scale,s.z+(z*d+x*v)*scale,
        x,slope,z,ink,tone,ink===light?3:1);
    }
    function panel(base:number,top:number,w:number,ink:number,depth:number,level=0,
                   left=0,right=left,diamond=false){
      const a=p.positions.length/3;
      if(diamond){
        point(base,0,ink,depth,.85);point((base+top)/2,w,ink,depth);
        point((base+top)/2,-w,ink,depth);point(top,0,ink,depth);
      }else{
        point(base,left-w,ink,depth,.85);point(base,left+w,ink,depth,.85);
        point(top,right-w,ink,depth);point(top,right+w,ink,depth);
      }
      face(p,a,a+1,a+2,level);face(p,a+2,a+1,a+3,level);
    }
    const corner=sin(PI/n);
    if(style==='cellar'){
      // Splayed stone ribs run down into the hillside. The dark arches
      // frame a narrow strip of lamplight under the terrace.
      const w=R*corner*.68,arch=0x343341;
      const a=point(-7.2,-w,arch,.06,.52);
      point(-7.2,w,arch,.06,.52);point(-3.1,-w,arch,.06);
      point(-3.1,w,arch,.06);point(-2.02,0,arch,.06);
      face(p,a,a+1,a+2);face(p,a+2,a+1,a+3);face(p,a+2,a+3,a+4);
      panel(-4.78,-2.97,.22,light,.11);
      for(const side of [-1,1]){
        const b=point(y,side*(r*corner-.7),slate,0,.57);
        point(y,side*(r+1.1)*corner,slate,1.1*apothem,.84);
        point(h,side*(R*corner-.49),stone,0);
        point(h,side*(R+.43)*corner,stone,.43*apothem,side<0?.84:1.06);
        face(p,b,b+1,b+2);face(p,b+2,b+1,b+3);
      }
      continue;
    }
    if(style==='lantern'){
      panel(y,h,.15,wood,.04,0,r*corner-.15,R*corner-.15);
      continue;
    }
    const home=style==='cottage',entry=(home||style==='door')&&i===0;
    if(style!=='watch')panel(y,h,.13,wood,.035,1,r*corner-.13,R*corner-.13);
    if(!home&&i%2){
      if(style!=='watch'){
        const span=R*corner-.26;
        panel(h-1.56,h,.125,wood,.056,1,0,span);
        panel(h-1.56,h,.125,wood,.056,1,0,-span);
        const mid=y+(h-y)*.42;
        panel(mid-1.05,mid+1.05,.73,teal,.061,0,0,0,true);
        panel(mid-.71,mid+.71,.45,brass,.10,1,0,0,true);
      }
      continue;
    }
    const base=entry?y:y+(h-y)*.24,top=y+(h-y)*(entry?.79:.74);
    const w=entry?(home?.67:.87):home?.48:.56;
    panel(base-.09,top+.22,w+.18,wood,.048);
    panel(base+.08,top,w,entry?teal:light,.092);
    if(entry){
      panel(top-1.25,top-.08,.44,brass,.14,0,0,0,true);
      panel(top-1.06,top-.27,.27,light,.18,1,0,0,true);
    }else panel(base+.08,top,.075,wood,.14,1);
    if(!home){
      panel(base-.15,base+.07,w+.32,brass,.13,1);
      panel(top-.66,top-.49,w,wood,.16,2);
    }
  }
}

// The eastern mill stands on a spur dropping over ten metres within the
// span of the terrace. A battered stone footing disappears into the slope
// below the coarsest surface as well as the full resolution one.
function terrace(s:Location,n:number,r:number){
  lathe(s,n,[[-16,9.2,slate],[-4.8,7.09,stone],[-1.55,6.48,slate],
    [-.95,7.18,teal],[-.58,7.15,stone],[-.27,6.99,stone],[-.26,5.22,wood],
    [1,r,wood]]);
  storey(s,n,-16,9.2,-1.55,6.48,'cellar');
  for(let i=0;i<n;i++){
    const t=heading(s)+(i+.5)*tau/n;
    lathe({...s,x:s.x+cos(t)*6.59,z:s.z+sin(t)*6.59},4,
      [[-.54,.39,slate],[.54,.3,brass],[.84,0,brass]]);
  }
}

function beacon(s:Location){
  terrace(s,12,5.5);
  lathe(s,12,[[1,5.5,wood],[1.6,5.7,plaster],[6.2,4.25,red],
    [9.4,3.96,plaster],[16.9,3.4,red],[19.5,3.2,plaster],[23,3.13,wood],
    [23.55,5.36,brass],[24,5.36,teal],[24.8,3.41,wood],[25.1,3.1,light,3],
    [29,3.1,wood],[29.55,5.1,brass],[29.92,5.08,teal],[31.8,2.48,teal],
    [34.7,1.06,brass],[35.4,.92,red],[36.3,.62,brass],[37,1.17,brass],[38,.64,brass],[41,0,brass]]);
  storey(s,12,9.4,3.96,16.9,3.4,'watch');
  storey(s,12,1.6,5.7,6.2,4.25,'door');
  storey(s,12,25.1,3.1,29,3.1,'lantern');
  lathe(s,12,[[25.42,4.66,brass],[25.61,4.66,brass],[25.69,4.54,wood]]);
  for(let i=0;i<10;i++){
    const t=tau*i/10;
    lathe({...s,x:s.x+cos(t)*4.55,z:s.z+sin(t)*4.55},4,
      [[24.1,.16,wood],[25.6,.14,brass],[25.8,0,brass]]);
  }
}

function mill(s:Location){
  terrace(s,10,5);
  lathe(s,10,[[1,5,wood],[1.4,5,plaster],[7,4.2,wood],[7.4,4.7,teal],
    [8.6,3.8,plaster],[14.2,3.44,wood],[14.6,4.5,brass],[15,4.54,red],[17.4,2.24,red],
    [20,.48,brass],[21.7,0,brass]]);
  storey(s,10,1.4,5,7,4.2,'door');
  storey(s,10,8.6,3.8,14.2,3.44,'loft');
  const p=s.patch,angle=heading(s),dx=cos(angle),dz=sin(angle);
  const x=s.x+dx*4.92,z=s.z+dz*4.92,y=s.y+13;
  const axle=p.positions.length/3;
  for(let i=0;i<6;i++){
    const u=cos(tau*i/6),v=sin(tau*i/6);
    for(const d of [-1.86,.2])
      vertex(p,x+dx*d-dz*u*.48,y+v*.48,z+dz*d+dx*u*.48,-dz*u,v,dx*u,wood);
    const a=axle+2*i,b=axle+2*((i+1)%6);
    face(p,a,b,a+1);face(p,b,b+1,a+1);
  }
  // The sail pivot travels in the normal attribute. The shader rotates only
  // these vertices, without an extra mesh, draw call or CPU matrix update.
  function panel(t:number,u0:number,u1:number,v0:number,v1:number,rake:number,paint:number,depth:number){
    const a=p.positions.length/3;
    for(const u of [u0,u1])for(const v of [v0,v1]){
      const w=v+(u===u1&&v===v1?rake:0);
      const horizontal=u*cos(t)-w*sin(t);
      vertex(p,x-dz*horizontal+dx*depth,y+u*sin(t)+w*cos(t),z+dx*horizontal+dz*depth,
        x,y,z,paint,1,4);
    }
    face(p,a,a+1,a+2);face(p,a+2,a+1,a+3);
  }
  for(let i=0;i<4;i++){
    const t=tau*i/4;
    panel(t,0,10.91,-.18,.18,0,wood,.08);
    panel(t,2.7,9.83,.1,1.12,1.48,plaster,0);
    panel(t,9.83,10.64,.1,2.6,0,red,0);
    for(let j=0;j<3;j++)panel(t,4.7+2*j,4.87+2*j,.12,1.56+.38*j,0,brass,.07);
  }
  panel(PI/4,-1,1,-1,1,0,wood,.24);
  panel(0,-.82,.82,-.82,.82,0,brass,.35);
  panel(PI/4,-.48,.48,-.48,.48,0,red,.44);
}

function cottage(s:Location,scale:number,roof:number){
  const variant=sin(s.x*.71+s.z*.19);
  const crown=8.6+variant*.91;
  const tiles=roof===teal?(variant>.42?0x286497:variant<-.45?0x368971:teal)
    :(variant>0?0xce623d:red);
  lathe(s,8,[[-8,4.51,slate],[-.64,3.98,stone],[.83,3.84,teal],[1.15,3.4,plaster],
    [4.21,3.4,wood],[4.59,4.49,brass],[4.84,4.49,tiles],[6.18,2.83,tiles],[crown,0,tiles]],scale);
  storey(s,8,1.15,3.4,4.21,3.4,'cottage',scale);
  lathe({...s,x:s.x-2.16*scale,z:s.z+.91*scale},4,
    [[5,.52,stone],[8.1,.49,wood],[8.48,.72,wood],[8.54,0,wood]],scale);
}

// Close the otherwise bare strip between the last playable meadow and the
// first groves. Reuse the same 3D trees, shrubs and lods as the valley.
function timberline(border:ReturnType<typeof ridgeTerrain>['border'],shade:Uint8Array){
  const props:Prop[]=[];
  const trees:Site[]=[];
  const {x0,x1,z0,z1}=bounds;
  let seed=15917;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const s of border){
    // Keep the seeded tree/rock mask stable while letting roots follow the slope.
    const {x,baseY:y,z,lift,woods,d}=s;
    const u=Math.hypot(Math.max(0,x0-x,x-x1),Math.max(0,z0-z,z-z1));
    if(u<maxCameraZoom+2.2||y<-.26)continue;
    // Preserve the view of the estuary and leave gaps facing both summits.
    const water=z<-66&&Math.abs(x-channel(-66-z))<inlet(-66-z)+4.15;
    const gate=water||z>440&&Math.abs(x-5)<22||x>208&&Math.abs(z-228)<22;
    const draw=rand(),tone=rand(),size=rand(),angle=rand()*tau;
    const group=.63+.26*sin(.24*x+.128*z)+.22*cos(.087*z-.205*x);
    let k='',scale=1,sink=0,q=0;
    if(!gate&&d>=14&&lift>.71&&draw<(.089+.315*woods)*group&&
        !trees.some(p=>(x-p.x)**2+(z-p.z)**2<54)){
      const choices=x>131||z>366?[2,5,4,3]:z<76||x<-160&&z<164?[3,0,5,1]:[0,2,1,4];
      k='Tree'+choices[Math.floor(tone*4)];
      scale=.72+size*.73;sink=.153+(1-lift)*.53;
      trees.push(s);
      contact(shade,s,scale*2.96,scale*4.63);
    }else if(d<=19&&(!water||y>.68)&&draw<.19*(1.26-group*.69)+(1-lift)*.49){
      k='Rock'+Math.floor(tone*6);
      scale=.83+size*1.93;sink=scale*(.095+.41*(1-lift));
      contact(shade,s,scale*.82,scale*.25);
    }else if(d<=14&&draw<.25+.33*group&&lift>.73&&y>.04){
      k=tone>.35?'Shrub1':'Shrub3';scale=.92+size*1.44;sink=.086;
      q=tone>.61?2:1;
      contact(shade,s,scale*.39,0);
    }else continue;
    props.push({x,y:s.y-sink,z,k,a:angle,s:scale,q,c:0,tag:''});
  }
  return props;
}

function inBayStreet(x:number,z:number){return x>=15&&x<=122&&z>=-102&&z<=-84;}

export function ridgeScenery(w:Valley){
  const {patches,sites,border}=ridgeTerrain(w);
  const shade=new Uint8Array(512*512);
  const towns:Location[]=[],homes:Location[]=[];
  const buildings:Prop[]=[],trees:Prop[]=[];
  const plans:[number,number,typeof beacon,number][]=[
    [-83,-146,beacon,7],[320,259,mill,10],[-342,57,mill,6],[89,537,beacon,5]
  ];
  let seed=1226401;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const [x,z,build,n] of plans){
    const area=sites.filter(s=>!s.level&&s.lift>.86&&Math.hypot(s.x-x,s.z-z)<60);
    const score=(s:Location)=>s.y-.46*Math.hypot(s.x-x,s.z-z)+9*s.lift;
    const peak=area.sort((a,b)=>score(b)-score(a))[0];
    if(!peak)continue;
    towns.push(peak);build(peak);contact(shade,peak,7,16);
    buildings.push({x:peak.x,y:peak.y-16,z:peak.z,k:build===beacon?'RidgeBeacon':'RidgeMill',
      a:heading(peak),s:[9.2,build===beacon?57:40,9.2],q:0,c:7.17,tag:''});
    let count=0;
    for(const s of area){
      if(distance(s,peak)<16||distance(s,peak)>53||homes.some(o=>distance(o,s)<11))continue;
      const size=.79+.47*rand();
      cottage(s,size,rand()<.45?red:teal);
      buildings.push({x:s.x,y:s.y-8*size,z:s.z,k:'RidgeHouse',a:heading(s),
        s:[size,17.6*size,size],q:0,c:4.5*size,tag:''});
      homes.push(s);contact(shade,s,5,6);
      if(++count===n)break;
    }
  }
  for(const s of sites){
    if(s.y>66||s.woods<.39||rand()>.46*s.woods||towns.some(o=>distance(s,o)<12)||
        homes.some(o=>distance(s,o)<6))continue;
    grove(s,rand,shade,trees);
  }
  patches.push(estuary(w));
  const props=timberline(border,shade);
  const verge=props.filter(p=>!inBayStreet(p.x,p.z));
  for(const [x,z,y,k,s,a] of treebelt){
    const tree=k<6;
    verge.push({x,z,y,k:tree?'Tree'+k:'Shrub'+(k-6),a,s,q:tree?0:1,c:0,tag:''});
    contact(shade,{x,z,y},s*(tree?3:.4),tree?s*4.7:0);
  }
  return {patches,shade,props,trees,buildings,verge};
}
