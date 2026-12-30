import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {random,tau,type Stage} from '../base.ts';
import {Batch,ink,lamp,mix,rgb,shade,silk,surf,visibility,type V} from './brush.ts';
import type {Course,Terrain} from './course.ts';
import {landmark,landmarkSite,streamers} from './landmarks.ts';
import {tree,island} from './groves.ts';
import type {Wind} from './rules.ts';

function pendant(b:Batch,x:number,y:number,z:number,r:number,c:number){
  b.band(x,y+r*.87,z,r*.49,r*.28,r*.46,ink);
  b.band(x,y+r*.52,z,r,r*.39,r*.59,c,9,true);
  b.band(x,y-r*.52,z,r,r*1.04,r,mix(c,silk,.32),9,true);
  b.band(x,y-r*.91,z,r*.59,r*.39,r,c,9,true);
  b.band(x,y-r*1.13,z,r*.52,r*.27,r*.52,ink);
  b.band(x,y-r*1.84,z,r*.2,r*.78,r*.07,lamp,5,true);
}

// Curled eaves, a darker underside and a line of gridded paper windows.
function tower(b:Batch,x:number,y:number,z:number,w:number,stories:number,roof:number,wall:number,light:number,fort:boolean){
  const floor=w*.88;
  b.block(x,y-.26,z,w*1.42,.54,w*1.42,shade(wall,.38));
  for(let i=0;i<stories;i++){
    const a=y+floor*i,t=w*(1-i*.07),r=t*.67,v=a+floor*.76;
    b.block(x,a+floor*.26,z,r*2,floor*.95,r*2,wall);
    // On the bend the side windows are closer than the front, so carry
    // the lattice around three walls. Use flat paper insets instead of boxes.
    for(const side of [-1,0,1]){
      const p=(k:number,v:number,d=.024):V=>side?
        [x+side*(r+d),a+floor*v,z+k*t]:[x+k*t,a+floor*v,z-r-d];
      for(let j=-2;j<=2;j++){
        const c=(j+i+side)%4?light:shade(wall,.47);
        const u=j*.251;
        b.face(p(u-.089,.08),p(u+.089,.08),p(u+.089,.51),p(u-.089,.51),mix(c,0xff832a,.26),c);
      }
      b.face(p(-.67,.35,.04),p(.67,.35,.04),p(.67,.38,.04),p(-.67,.38,.04),shade(roof,.33));
    }
    b.block(x,a+.03*floor,z,1.61*t,t*.058,1.61*t,shade(roof,.27));
    if(fort){
      b.block(x,v,z,1.76*t,.23*t,1.76*t,roof);
      for(let j=-2;j<=2;j++)b.block(x+j*.34*t,v+.16*t,z-.73*t,.18*t,.29*t,.22*t,roof);
      continue;
    }
    const p=(u:number,s:number,h:number):V=>[x+Math.cos(u)*s,v+h,z+Math.sin(u)*s];
    const rings=12;
    for(let k=0;k<rings;k++){
      const u=tau*k/rings,q=tau*(k+1)/rings;
      const e=(u:number)=>p(u,1.32*t,t*(.105*Math.cos(4*u)-.095));
      const m=(u:number)=>p(u,1.07*t,-.16*t);
      const top=(u:number)=>p(u,.39*t,.39*t);
      const c=shade(roof,.14+.12*Math.cos(u-.7));
      b.face(e(u),e(q),m(q),m(u),mix(c,light,.24),c);
      const lip=(u:number)=>p(u,1.32*t,t*(.105*Math.cos(4*u)-.139));
      b.face(lip(u),lip(q),e(q),e(u),shade(c,.24),mix(light,c,.31));
      b.face(m(u),m(q),top(q),top(u),shade(c,.21),mix(c,silk,.15));
      b.tri(top(u),top(q),[x,v+.6*t,z],c,mix(c,silk,.24));
    }
  }
  if(!fort)b.band(x,y+floor*stories,z,.1*w,.76*w,0,light,6);
}

function parasol(b:Batch,x:number,y:number,z:number,r:number,c:number){
  b.band(x,y-r*1.55,z,r*.029,r*1.6,r*.028,ink,5);
  for(let j=0;j<12;j++){
    const p=(k:number):V=>[x+r*Math.cos(k*tau/12),y-.24*r,z+r*Math.sin(k*tau/12)];
    b.tri(p(j),p(j+1),[x,y+.37*r,z],j%2?c:silk,mix(c,0xfff9d7,.46));
    b.tri(p(j),p(j+1),[x+.96*r*Math.cos((j+.5)*tau/12),y-.46*r,z+.96*r*Math.sin((j+.5)*tau/12)],j%2?c:silk);
  }
  b.orb(x,y+.39*r,z,.1*r,.16*r,lamp,5);
}

function arc(b:Batch,x:number,y:number,z:number,r:number,c:number,glow:number,finish:boolean){
  const p=(i:number,s:number,v:number):V=>[x+s*Math.cos(i*Math.PI/16),y+1.6+s*Math.sin(i*Math.PI/16),z+v];
  for(let i=0;i<16;i++){
    const fill=i%2?c:mix(c,glow,.15);
    b.face(p(i,r,-.26),p(i+1,r,-.26),p(i+1,r+.56,-.26),p(i,r+.56,-.26),fill);
    b.face(p(i,r,-.26),p(i+1,r,-.26),p(i+1,r,.58),p(i,r,.58),shade(c,.42));
    b.face(p(i,r+.08,-.28),p(i+1,r+.08,-.28),p(i+1,r+.175,-.28),p(i,r+.175,-.28),glow,glow,4);
    if(i%2===1)b.star(...p(i,r+.38,-.34),finish?.38:.18,silk);
  }
  for(const s of [-1,1]){
    const a=x+s*(r+.27);
    b.block(a,y-1,z,.59,5.2,.86,c);
    b.block(a,y+.5,z,.94,1.74,1.23,mix(c,ink,.25));
    b.block(a,y+1.36,z,1.04,.13,1.36,lamp);
    if(finish){
      for(let i=0;i<4;i++)pendant(b,a+s*.6,y+2.7+i*1.5,z-.3,.55,i%2?lamp:0xff6041);
    }else{
      const p=(k:number,h:number):V=>[a+s*k,y+h,z-.47];
      b.face(p(-.41,.57),p(0,1.15),p(.41,.57),p(0,0),glow,silk,4);
      b.tri(p(-.18,-.38),p(.18,-.38),p(0,-2.88),glow,c);
      b.band(a,y-3.87,z,.49,.42,.3,glow,5);
      b.band(a,y-5.62,z,0,1.75,.49,c,5);
    }
  }
}

function stretch(b:Batch,a:number,d:number,track:Course,land:Terrain,stage:Stage){
  const {theme:t}=stage,accent=rgb(t.accent),gold=rgb(t.gold),deep=rgb(t.ink);
  const point=(z:number,f:number,h:number):V=>[track.x(z)+f,track.y(z)+h,z];
  const strip=(x:number,u:number,v:number,w:number,c:number,end=c,mode=0)=>{
    b.face(point(a,x,u),point(a,v,w),point(d,v,w),point(d,x,u),c,end,mode,x,v);
  };
  if(stage.field){
    // Keep the full-width foothold on tile and water. The skirts curve
    // up into eaves or fall away in short scallops, never to a fake floor.
    const tile=mix(rgb(t.top),0x237e99,.58),water=mix(rgb(t.water),0x21bdbd,.62);
    if(land==='檐')strip(-5.48,0,5.48,0,tile,tile,1);
    if(land==='溪')strip(-5.48,0,5.48,0,water,water,3);
    for(const s of [-1,1]){
      const edge=(z:number,k:number):V=>{
        const curl=.5+.5*Math.cos(z*.43),wave=Math.sin(z*.38+s)+.45*Math.cos(z*.86-s);
        if(land==='檐')return point(z,s*(5.48+k*(1.11+.43*curl)),k*(k*.42-.78+.71*curl**4));
        if(land==='溪')return point(z,s*(5.48+k*(.7+.23*wave)),k*k*(-.44-.36*wave));
        return point(z,s*(5.41+k*(.8+.37*wave)),-.22+k*.36*wave);
      };
      const hem=(u:number,v:number,c:number,end:number,mode:number)=>{
        b.face(edge(a,u),edge(a,v),edge(d,v),edge(d,u),c,end,mode,u,v);
      };
      if(land==='檐'){
        hem(0,.64,tile,tile,1);
        hem(.64,.93,deep,mix(deep,tile,.56),0);
        hem(.93,1,gold,silk,8);
        strip(s*5.07,.037,s*5.15,.037,silk,gold,8);
      }else if(land==='溪'){
        hem(0,.51,surf,silk,2);hem(.51,.74,0xd3fff9,surf,8);
        hem(.74,1,surf,water,2);
      }else{
        strip(s*5.31,-.29,s*5.56,-.23,deep,accent,0);
        strip(s*5.36,-.22,s*5.49,-.18,silk,surf,8);
        hem(.69,.82,accent,surf,8);
        if(land==='风')hem(.93,1.04,gold,silk,4);
      }
    }
    return;
  }
  if(land==='檐'){
    const tile=mix(rgb(t.top),accent,.34);
    strip(-5.72,0,5.72,0,tile,tile,1);
    for(const s of [-1,1]){
      strip(5.72*s,0,7.39*s,-1.03,tile,tile,1);
      strip(7.39*s,-1.03,8.41*s,-1.18,shade(tile,.07));
      strip(8.41*s,-1.18,8.41*s,-1.49,deep);
      strip(7*s,-1.09,7*s,-18,shade(deep,.1));
      strip(5.12*s,.04,5.23*s,.04,gold,gold,8);
      strip(5.5*s,.04,5.67*s,.04,shade(deep,.12));
    }
  }else if(land==='溪'){
    const col=mix(rgb(t.water),surf,.25);
    strip(-5.78,0,5.78,0,col,col,3);
    for(const s of [-1,1]){
      strip(5.78*s,0,7.6*s,-.82,rgb(t.water),rgb(t.water),2);
      strip(7.6*s,-.82,7.6*s,-12,rgb(t.water),rgb(t.water),2);
    }
  }else{
    for(const s of [-1,1]){
      strip(s*5.75,-.25,s*5.92,-.22,accent,surf,8);
      if(land==='风'){
        strip(s*5.97,-.25,s*6.09,-.19,silk,gold,4);
        strip(s*6.1,-.19,s*6.6,-.15,deep);
      }
    }
  }
}

// The cloud stretches have no tiles to show speed. Stagger the stitches and
// the long hems on the two sides, always below the rider's feet.
function windStitches(b:Batch,track:Course,a:number,d:number,s:number,accent:number,edge:number){
  const p=(z:number,x:number,h:number):V=>[track.x(z)+s*x,track.y(z)+h,z];
  const n=Math.floor((d-a)/6);
  for(let j=0;j<n;j++){
    const z=a+(j+(s>0?.32:.68))*(d-a)/n;
    b.face(p(z-.93,5.8,-.3),p(z,5.41,-.33),p(z+1.13,5.8,-.3),p(z,6.26,-.28),edge,accent,8);
    b.face(p(z-.52,5.8,-.26),p(z,5.59,-.28),p(z+.74,5.8,-.26),p(z,6.01,-.25),silk,accent);
    const u=4.69+.42*Math.cos(j*1.78);
    b.face(p(z-1.92,u,-.63),p(z,u-.09,-.62),p(z+1.67,u,-.61),p(z,u+.09,-.62),accent,silk,8);
    if(j%2===0){
      const v=7.07+.44*Math.sin(j);
      b.face(p(z-1.61,v,-1.23),p(z,v,-.29),p(z+1.12,v,-.1),p(z,v,-.75),edge,silk,8);
    }
  }
}

// Break up the island edges with small hanging springs. The water has its own
// vertical UVs, separate from the river on the playable surface.
function falls(b:Batch,x:number,y:number,z:number,r:number,c:number){
  for(let i=0;i<5;i++){
    if(i===3)continue;
    const w=r*.153,u=x+(i-2.5)*w,d=12+i%3*3;
    const point=(v:number,h:number,p:number):V=>[u+w*v,y+h,z-r*p];
    const foam=i%2?0xe1fff4:0x8bfeff;
    b.face(point(0,.21,.52),point(1,.21,.52),point(1,.16,.99),point(0,.16,.99),c,foam,7,i,i+1);
    b.face(point(0,.16,.99),point(1,.16,.99),point(1,-.54,1.13),point(0,-.54,1.13),foam,foam,7,i,i+1);
    b.face(point(0,-.54,1.13),point(1,-.54,1.13),point(1,-d,1.28),point(0,-d,1.28),foam,c,7,i,i+1);
  }
}

function ridge(b:Batch,x:number,y:number,z:number,r:number,h:number,stone:number,c:number,snow:boolean){
  for(let i=0;i<9;i++){
    const p=(k:number,a:number,v:number):V=>[x+r*(a*Math.cos(k*tau/9)+.28*v),y+h*v,z+r*a*Math.sin(k*tau/9)];
    const s=(k:number)=>p(k,.5+.09*Math.sin(4*k),.67+.11*Math.cos(3*k));
    const ledge=mix(stone,c,.17+.14*Math.cos(i*3));
    b.face(p(i,1.44,0),p(i+1,1.44,0),s(i+1),s(i),shade(stone,.22),ledge);
    b.tri(s(i),s(i+1),p(i,0,1),snow?0xc0e1ff:ledge,snow?0xffffff:c);
  }
}

// A foot crossing on the inside lip of two neighbouring islands. The droop
// of the hand ropes and the lamp below the centre give the span some scale.
function crossing(b:Batch,a:V,d:V,s:number,c:number,light:number,city:boolean){
  const count=Math.ceil((d[2]-a[2])/.89);
  if(count<9)return;
  const point=(i:number,v:number,h:number):V=>{
    const t=i/count;
    return [a[0]+(d[0]-a[0])*t+s*v,a[1]+(d[1]-a[1])*t+h-5.8*t*(1-t),a[2]+(d[2]-a[2])*t];
  };
  const post=Math.round(count/4);
  for(let j=0;j<count;j++){
    const p=(v:number,h:number)=>point(j,v,h);
    if(city){
      for(const h of [2,2.6]){
        b.face(p(0,h),p(0,h+.09),point(j+1,0,h+.09),point(j+1,0,h),c);
      }
      if(j===0||j===count-1)b.block(...p(0,1),.19,4,.19,c);
      if(j%3===0)b.star(...p(0,2.35),.25,light);
      continue;
    }
    b.face(p(-.71,0),p(.71,0),point(j+.91,.71,0),point(j+.91,-.71,0),c,mix(c,silk,.48));
    for(const u of [-.66,.66]){
      const rope=(k:number)=>.98-.23*Math.sin(Math.PI*(k%post)/post);
      b.face(p(u,rope(j)),p(u,rope(j)+.084),point(j+1,u,rope(j+1)+.084),point(j+1,u,rope(j+1)),light,c);
      if(j%post===0)b.band(...p(u,-.27),.072,1.58,.066,c,5);
    }
  }
  if(!city)pendant(b,...point(count/2,0,-.62),.47,light);
}

export function landscape(stage:Stage,mat:ShaderMaterial,game:Wind){
  const {theme:t,low}=stage,{track,leg}=game;
  const roof=mix(rgb(t.top),rgb(t.ink),.3),dark=rgb(t.ink),petal=rgb(t.petal);
  const gold=rgb(t.gold),leaf=rgb(t.grass),stone=rgb(t.stone),accent=rgb(t.accent),light=mix(gold,silk,.52);
  const end=track.finish/1000;
  // Each chunk is only a quarter of one biome. Seams coincide with changes
  // of running surface and the moving camera never sees a chunk being built.
  const extent=track.length/4,active=new Map<number,Mesh>();
  function chunk(id:number){
    const b=new Batch(),rng=random(leg.seed+id*12423),start=id*extent,land=track.at(start+extent*.5);
    const towerColor=mix(stone,dark,.32);
    const p=(u:number)=>start+extent*u;
    const steps=Math.ceil(extent/1.3);
    for(let j=0;j<steps;j++)stretch(b,p(j/steps),p((j+1)/steps),track,land,stage);
    const bottom=(z:number)=>track.y(z)-14;
    if(!stage.field)for(let j=-8;j<8;j++){
      const l=j*16,r=l+16;
      b.face([l,bottom(start),start],[r,bottom(start),start],[r,bottom(p(1)),p(1)],[l,bottom(p(1)),p(1)],rgb(t.mist),rgb(t.mist),5,l,r);
    }
    if(id===32)arc(b,track.x(end),track.y(end),end,7.7,roof,gold,true);
    const arches=stage.field?1:3;
    if(land==='风')for(let j=0;j<arches;j++){
      const z=p((j+.35)/arches);
      arc(b,track.x(z),track.y(z),z,8.66,roof,accent,false);
    }
    for(const s of [-1,1]){
      if(land==='天'||land==='风')windStitches(b,track,start,p(1),s,accent,roof);
      const n=land==='檐'?4:land==='天'?2:3;
      const offset=stage.field&&land==='檐'?6.41:stage.field&&land==='溪'?6.07:land==='天'?7.25:6.86;
      for(let j=0;j<n;j++){
        const z=p((j+.5)/n),x=track.x(z)+s*offset,y=track.y(z);
        if(land==='檐'){
          b.block(x,y-.08,z,.19,1.66,.2,dark);b.block(x,y+.69,z,.56,.13,.55,gold);
          pendant(b,x,y+1.29,z,.39,j%2?0xff7954:gold);
        }else if(land==='溪'){
          b.band(x,y-.82,z,.38,1.5,.23,roof,6);
          b.band(x,y+.56,z,.39,.23,.28,gold,6,true);
          b.star(x,y+1,z,.27,silk);
        }else{
          b.star(x,y+.06,z,.42,j%2?gold:accent);
          b.star(x+.3*s,y-.62,z,.13,silk);
        }
      }
      const featured=(s>0)===(id%2===0);
      if(featured){
        const {x:u,y:h,z,base}=landmarkSite(track,leg.chapter,id);
        if(id%3===0){
          // Leave a clearing in the nearest row, with a stepped plinth
          // aligned to the bottom of each object. The letter and the empty
          // train float free, the paper boat rides the crest of a spring.
          if(leg.chapter!==11){
            island(b,rng,u,base-.31,z,6.57,stone,leaf,low);
            if([1,2,7,10].includes(leg.chapter)){
              b.band(u,base-.47,z,4.47,.46,5.29,rgb(t.water),12);
              b.band(u,base,z,5.29,0,0,mix(accent,rgb(t.water),.53),12);
              falls(b,u,base-.08,z,6.54,rgb(t.water));
            }else if(leg.chapter!==3&&leg.chapter!==9){
              b.band(u,base-.73,z,4.61,.61,4.75,roof,12);
              b.band(u,base-.12,z,4.75,.12,4.75,gold,12);
              b.band(u,base,z,4.75,0,0,mix(roof,stone,.26),12);
            }
          }
          landmark(b,leg.chapter,u,h,z,petal,accent);
        }
        streamers(b,track.x(z)-9.48*s,track.y(z)+.23,z,-s,petal);
      }
      // Leave long, open sightlines between the chapter miniatures.
      // A single planted outcrop balances the flags on the other side.
      if(stage.field){
        if(featured&&id%3!==0){
          const z=p(.28),x=track.x(z)+s*(13.6+rng()*2.2),y=track.y(z)-3.7;
          island(b,rng,x,y,z,3.84,stone,leaf,low);
          if(land==='檐')tower(b,x,y,z,2.64,2,roof,towerColor,light,t.land==='keep');
          else tree(b,rng,x,y,z,3.11,land==='溪'?petal:leaf,land==='溪',t.land==='snow',low);
        }
        continue;
      }
      let pier:V|undefined;
      for(let j=0;j<3;j++){
        if(featured&&id%3===0&&j>0)continue;
        const z=p((j+.21+rng()*.58)/3),x=track.x(z)+s*(14.8+rng()*7.2);
        const y=track.y(z)+(land==='天'?-11:land==='风'?-4:-2)+rng()*4;
        const r=2.9+rng()*2.52;
        island(b,rng,x,y,z,r,stone,leaf,low);
        if(!featured&&j<=1){
          const end:V=[x-s*r*.61,y+.23,z];
          if(pier)crossing(b,pier,end,s,mix(dark,0x975546,.31),gold,t.land==='metro'||t.land==='deep');
          pier=end;
        }
        if(j===1&&land==='溪')falls(b,x,y,z,r,rgb(t.water));
        const feature=(j+id*2+(s>0?1:0)+7)%3;
        const chapter=leg.chapter===12&&id<26?1+Math.floor(Math.max(0,id)*11/26):leg.chapter;
        if(chapter>1&&chapter<10&&feature===1)tree(b,rng,x,y,z,r*.63,chapter===3?petal:leaf,chapter===3,false,low);
        else if(chapter===4) tower(b,x,y,z,3.1,2+Number(j===0),roof,towerColor,light,true);
        else if(chapter===8||chapter===11){
          const floors=3+Math.floor(rng()*5);
          b.block(x,y+floors,z,5.5,2*floors,4.7,shade(roof,.15));
          for(let k=0;k<floors;k++){
            for(let u=-1;u<=1;u++)b.block(x+u*1.58,y+1+2*k,z-2.38,1.25,1.06,.12,rng()>.39?light:dark);
            b.block(x-s*2.8,y+1+2*k,z,.12,.82,3.7,k%3?accent:petal);
          }
          b.block(x,y+2*floors,z,5.9,.41,5,roof);
          b.band(x,y+2*floors,z,.1,2,.04,dark,5);
          b.orb(x,y+2*floors+2,z,.19,.19,petal,5);
        }else if(chapter===9){
          for(let k=0;k<4;k++){
            const u=x+rng()*4-2,v=z+rng()*4-2,h=3+rng()*8,c=k===0?accent:stone;
            b.band(u,y-1,v,1.5,h,.86,c,5);b.band(u,y+h-1,v,.86,2,0,mix(c,silk,.4),5);
          }
        }else if(chapter===2||chapter===5){
          parasol(b,x,y+r*.87,z,r,chapter===2?gold:petal);
          if(chapter===5)for(let k=-1;k<=1;k++){
            const a=x+k*r*.6;
            b.face([a,y+.8*r,z-r*.7],[a+.56,y+.8*r,z-r*.7],[a+.83,y-2,z-r*.5],[a+.3,y-1,z-r*.5],k===0?accent:petal);
          }
        }else if(chapter===6){
          b.band(x,y,z,.14,8,.09,dark,6);
          b.tri([x,y+7.85,z],[x,y+1,z],[x+s*r,y+1.4,z-.63],light,accent);
          b.tri([x,y+6.45,z],[x,y+1,z],[x-s*r*.63,y+1.3,z-.39],accent,petal);
          b.star(x,y+8,z,.91,gold,5);
        }else if(chapter===7){
          tower(b,x,y,z,3.4,1,roof,towerColor,light,false);
          const h=y+5;
          b.face([x-1.69,h-1,z],[x+1.69,h-1,z],[x+1.69,h+1,z],[x-1.69,h+1,z],silk);
          b.tri([x-1.69,h+1,z-.03],[x+1.69,h+1,z-.03],[x,h-.45,z-.16],0xff8a4c,light);
          b.star(x,h-.4,z-.22,.42,0xc83443,5);
        }else if(chapter===10)tree(b,rng,x,y,z,r*.73,leaf,false,true,low);
        else if(chapter===3||feature===1)tree(b,rng,x,y,z,r*.82,petal,true,false,low);
        else if(feature===0)tower(b,x,y,z,3.33,1+Math.floor(rng()*3),roof,towerColor,light,false);
        else tree(b,rng,x,y,z,r*.74,leaf,false,false,low);
      }
      for(let j=0;j<(low?2:3);j++){
        const z=p(rng()),x=track.x(z)+s*(26+31*rng()),r=4+6*rng();
        const y=track.y(z)-7+rng()*10;
        island(b,rng,x,y,z,r,stone,leaf,true);
        if(t.land==='metro'||t.land==='deep'){
          const h=r*(t.land==='metro'?2.35:1.58);
          b.block(x,y+h*.5,z,r*1.32,h,r*1.21,roof);
          for(let i=1;i<7;i++){
            const k=y+h*i/7;
            b.face([x-.55*r,k,z-.61*r],[x+.55*r,k,z-.61*r],[x+.55*r,k+.49,z-.61*r],[x-.55*r,k+.49,z-.61*r],i%3?accent:light);
          }
        }else if(j===0&&t.land!=='hollow'&&t.land!=='snow')tower(b,x,y,z,r*.61,3,roof,towerColor,light,t.land==='keep');
        else tree(b,rng,x,y,z,r*.66,leaf,false,t.land==='snow',true);
        const h=29+rng()*23;
        ridge(b,x+s*23,track.y(z)-22,z,r*2.24,h,mix(stone,roof,.42),mix(stone,leaf,.48),t.land==='snow');
      }
      for(let j=0;j<4;j++){
        const z=p(rng()),x=track.x(z)+s*(12+rng()*29),y=track.y(z)+6+rng()*14;
        if(t.land==='hollow')b.band(x,y,z,0,13,3+rng()*3,stone,6);
        else if((j+id)%3===0)pendant(b,x,y,z,.55+rng()*.53,j%2?gold:petal);
        else b.star(x,y,z,.29+rng()*.44,light,leg.chapter===6?5:4);
      }
    }
    const m=b.mesh('夜渡 · '+leg.place+' · '+land+id,mat);
    m.freezeWorldMatrix();
    return m;
  }
  return {
    update(){
      const first=Math.floor((game.z-16)/extent),last=Math.ceil((game.z+visibility(stage)+4)/extent)-1;
      for(const [i,m] of active)if(i<first||i>last){m.dispose();active.delete(i);}
      for(let i=first;i<=last;i++)if(!active.has(i))active.set(i,chunk(i));
    },
    dispose(){for(const m of active.values())m.dispose();active.clear();}
  };
}

export {pendant};
