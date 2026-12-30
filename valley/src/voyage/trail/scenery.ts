import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {limit,random,tau,type Stage} from '../base.ts';
import type {Trail} from './rules.ts';
import {Ink,mix,shade,tint,type V} from './ink.ts';
import {decor,festivalWire} from './landmarks.ts';
import {verge} from './districts.ts';
import {cell,type Prop,type TrailMap} from './map.ts';

function bloom(g:Ink,x:number,y:number,z:number,h:number,c:number,grass:number){
  const a:V=[x-.033,y,z],b:V=[x+.038,y,z],p:V=[x+h*.29,y+h,z];
  g.tri(a,b,p,grass,0xa9c061);
  g.tri([x,y+h*.3,z],[x-h*.35,y+h*.5,z],[x-h*.46,y+h*.73,z],grass,shade(grass,1.3));
  const sz=h*.267;
  for(let j=0;j<5;j++){
    const t=tau*j/5+.4*Math.sin(x+z);
    const petal=(a:number,k:number):V=>[p[0]+Math.cos(a)*sz*k,p[1]+Math.sin(a)*sz*k,p[2]+Math.sin(a)*.056];
    g.quad(petal(t-.57,.33),petal(t-.37,.94),petal(t+.37,1),[p[0],p[1],p[2]-.03],shade(c,1.23),c);
  }
  g.tri([p[0]-sz*.27,p[1]+sz*.14,p[2]-.036],[p[0]+sz*.3,p[1]+sz*.18,p[2]-.036],
    [p[0],p[1]-sz*.34,p[2]-.036],0xffb23f,0xffefa0);
}
function tuft(g:Ink,x:number,y:number,z:number,h:number,grass:number,tip:number){
  const turn=Math.sin(x*13.7+z*4.8);
  g.spray([x,y,z],[x+turn*.18*h,y+h,z+.137*h],.69*h,turn*.9,shade(grass,.79),tip);
}
function meadow(g:Ink,from:number,to:number,map:TrailMap,stage:Stage,rnd:()=>number){
  const grass=tint(stage.theme.grass),petal=tint(stage.theme.petal),snow=stage.theme.land==='snow';
  const area=stage.field?0:(to-from)*(map.hi-map.lo);
  g.kind=2;g.weight=.041;
  for(let i=0;i<area*(stage.low?.074:.137);i++){
    const a=map.lo+rnd()*(map.hi-map.lo),b=from+rnd()*(to-from);
    if(Math.abs(a-map.bank(b))<3.7||map.near(a,b)<2.58)continue;
    const green=mix(grass,0x134454,.22+rnd()*.36);
    const color=rnd()<.36?0xfff1cf:petal;
    for(let j=0;j<5;j++){
      const x=a+rnd()*1.62-.81,z=b+rnd()*1.35-.68,y=map.floor(x,z)-.042;
      const h=(.27+rnd()*.41)*(snow?.49:1);
      if(j===0&&i%3===0){bloom(g,x,y,z,h,color,green);continue;}
      const tip=shade(grass,.99+rnd()*.37);
      tuft(g,x,y,z,h,green,tip);
    }
  }
  // Denser, hand-placed patches along the road. Keep the inside edge clear.
  for(const road of map.roads){
    const a=road.from,b=road.to,x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z);
    if(Math.min(a.z,b.z)>to+6||Math.max(a.z,b.z)<from-6)continue;
    const detail=road.stroll?1.73:stage.low?1.37:.85;
    for(let i=0;i<len;i+=detail)for(const sign of [-1,1]){
      const k=(2.11+rnd()*1.63)*sign;
      const u=a.x+(x*i-z*k)/len,v=a.z+(z*i+x*k)/len;
      if(v<from||v>=to||Math.abs(u-map.bank(v))<3.55||map.near(u,v)<1.86||!map.clear(u,v))continue;
      const green=shade(grass,.71+rnd()*.17);
      const pet=road.stroll?0xff85ac:rnd()<.55?0xfff6cb:rnd()<.4?0xbcb0ea:petal;
      for(let j=0;j<4;j++){
        const ax=u+rnd()*.96-.48,az=v+rnd()*.96-.48,ay=map.floor(ax,az)-.042;
        const h=(.29+rnd()*.29)*(snow?.53:1);
        if(j===0&&!road.stroll&&i%4<1.87&&map.near(ax,az)>2.14){
          verge(g,ax,ay,az,h*1.38,stage.theme,green);
        }else if(j<2&&i%4<1.87)bloom(g,ax,ay,az,h,pet,green);
        else tuft(g,ax,ay,az,h,green,shade(grass,1.19));
      }
    }
  }
  g.kind=1;g.weight=0;
}

function districtRiver(g:Ink,map:TrailMap,stage:Stage,from:number,to:number,rnd:()=>number){
  const land=stage.theme.land;
  if(land==='metro'||land==='deep'){
    if(stage.field){
      // Only the piers have collisions. Mark the old railway with capped
      // bronzework instead of drawing another skyline over the valley.
      for(const {x,z} of map.rails)if(z>=from&&z<to){
        g.lathe(x,map.floor(x,z),z,[[0,.63,0x324659],[.13,.64,0xffc875],
          [.18,.49,0x374960],[1.16,.42,0x678094],[1.21,.49,0xffbd52],
          [1.43,.41,0xfff3af],[1.55,.43,0x493e59],[1.66,0,0xffc875]],8);
      }
      return;
    }
    const span=(z:number):V=>[map.bank(z)+5.2,map.height(map.bank(z)+5.2,z)+7.8,z];
    for(let z=from;z<to;z+=6){
      const [x,y]=span(z),[u,v]=span(z+6);
      if(map.rails.some(p=>p.z===z)){
        g.box(x,(map.floor(x,z)+y)/2,z,.66,y-map.floor(x,z)+.52,.68,0x475065);
        g.box(x,y-.29,z,3.47,.57,1.43,0x324659);
        g.box(x,y-.37,z-.8,2.95,.11,.08,0xffc875);
      }
      for(const sign of [-1,1])g.beam([x+sign*.84,y,z],[u+sign*.84,v,z+6],.17,0xd4ae82,.17,5);
      for(let i=0;i<6;i++){
        const t=i/6;
        g.box(x+(u-x)*t,y+(v-y)*t-.13,z+i,2.32,.19,.27,0x493e59);
      }
    }
    return;
  }
  for(let z=from+3;z<to;z+=5.75){
    const s=rnd()>.5?1:-1,x=map.bank(z)+s*(3.67+rnd()*.55),y=map.floor(x,z);
    if(map.near(x,z)<3||stage.field&&map.near(x,z)>5)continue;
    g.place(x,y,z);
    if(land==='rain'||land==='post'){
      const mid=map.bank(z),v=map.height(mid,z)-.5;
      g.place(mid,v,z);
      g.kind=5;
      for(const v of [-1,1])g.tri([-.75,0,0],[.75,0,0],[v*1,.46,0],0xffca83,0xfffcde);
      g.tri([-.42,0,-.08],[.42,0,-.08],[0,.72,-.08],0xef8b76,0xfff0aa);
      g.kind=1;
    }else if(land==='snow'){
      for(let i=0;i<3;i++){
        const h=1+1.3*rnd();
        g.lathe(i*.44,0,i*.2,[[-.7,.39,0x5080b3],[h*.67,.32,0xa5eaff],[h,.04,0xf0fcff]],5);
      }
    }else{
      for(let i=0;i<17;i++){
        const u=.92*rnd()-.46,v=rnd()-.5,h=.33+rnd()*.8;
        g.tri([u-.064,-.26,v],[u+.074,-.26,v],[u+.29*s,h,v+.15],0x235957,0xbecf74);
        if(i%5===0)g.beam([u+.25*s,h-.06,v+.13],[u+.3*s,h+.19,v+.17],.046,0xae7145,.039,5);
      }
    }
    g.place();
  }
}

// The old forest and mountain silhouettes belong to the valley now.
// Its local collision circles still matter off the road. Keep their exact
// footprint as mossy stones and coppiced stems, well below eye level.
function landmark(g:Ink,p:Prop,map:TrailMap,stage:Stage,rnd:()=>number){
  const {x,z,r,kind}=p,y=map.floor(x,z),start=g.coords.length;
  const stone=tint(stage.theme.stone),moss=tint(stage.theme.grass);
  if(kind==='fir'||kind==='oak'){
    g.kind=17;
    g.lathe(x,y,z,[[0,r,0x553f43],[.22,r*.85,0x986446],[.68,r*.71,0x764737],
      [.71,r*.65,0xeaba81],[.715,r*.41,0xbd774a],[.72,0,0xeac285]],8,1,.09);
    for(const s of [-1,1])g.quad([x,y+.71,z],[x+s*.24,y+.75,z+.17],
      [x+.42*s,y+.96+.14*s,z+.12],[x+s*.1,y+.86,z+.04],0x346358,moss);
  }else if(kind==='rock'||kind==='spire'||kind==='house'){
    g.kind=17;
    const h=Math.min(1.1,r*.49);
    g.lathe(x,y,z,[[0,r,shade(stone,.54)],[h*.51,r,shade(stone,.83)],
      [h,r*.83,stone],[h+.06,r*.72,moss],[h+.15,0,shade(moss,1.19)]],10,1,.052);
    for(let j=0;j<5;j++){
      const a=j*2.4,u=x+r*.61*Math.sin(a),v=z+r*.61*Math.cos(a);
      g.tri([u-.093,y+h,v],[u+.091,y+h,v],[u+.22*Math.cos(a),y+h+.43,v+.12],moss,shade(moss,1.3));
    }
  }else decor(g,p,map,stage.theme,rnd,stage.low);
  g.kind=1;
  // Buried supports are visible through a feathered edge. Trim them to
  // the same triangular surface used by the stepping rule.
  for(let i=start;i<g.coords.length;i+=3){
    const floor=map.floor(g.coords[i],-g.coords[i+2]);
    g.coords[i+1]=Math.max(g.coords[i+1],floor-.045);
  }
}

export function scenery(game:Trail,stage:Stage,mat:ShaderMaterial){
  const map=game.map,{theme}=stage;
  const grass=mix(tint(theme.grass),0x2c9459,theme.land==='valley'||theme.land==='home'?.26:0);
  const stone=tint(theme.stone),water=tint(theme.water);
  const strips:{mesh:ReturnType<Ink['flush']>;from:number;to:number}[]=[];
  const stove=map.props.find(p=>p.kind==='stove');
  mat.setVector3('hearth',stove?new Vector3(stove.x,-stove.z,1):Vector3.Zero());
  const unit=cell,depth=24,rows=Math.round(depth/unit);
  const lower=Math.floor((map.lo-12)/unit)*unit;
  const columns=Math.ceil((map.hi+12-lower)/unit);
  for(let from=-depth;from<map.end+depth;from+=depth){
    const to=from+depth,g=new Ink();
    const upload=(ink:Ink,layer:number)=>{
      for(const tile of ink.tiles(32)){
        const mesh=tile.flush('寻迹 · '+game.leg.place+' '+from,mat);
        if(stage.field)mesh.alphaIndex=layer;
        mesh.freezeWorldMatrix();
        strips.push({mesh,from,to});
      }
    };
    const rnd=random(game.leg.seed+from*987+34);
    const props=map.props.filter(p=>p.z>=from-12&&p.z<to+12);
    const day=theme.land==='valley'||theme.land==='garden'||theme.land==='home';
    const shad=day?0x233954:0x1d264c;
    const ground=stage.field?new Ink():g;
    for(let i=0;i<=rows;i++){
      const z=from+i*depth/rows;
      for(let j=0;j<=columns;j++){
        const x=lower+j*unit,bank=Math.abs(x-map.bank(z));
        const y=map.floor(x,z);
        const track=map.near(x,z);
        const mottled=Math.sin(x*.4+z*.16)+.8*Math.sin(z*.51-x*.22)+.38*Math.cos(z*.8+x*.76);
        const slope=(map.height(x+.64,z-.58)-map.height(x-.64,z+.58));
        let c=shade(grass,.956-slope*.076+mottled*.044);
        c=mix(c,stone,limit((5.9-bank)*.42)*.92);
        c=mix(c,shad,limit((3.2-bank)*.18));
        let amount=0;
        for(const o of props){
          if(Math.abs(x-o.x)>11||Math.abs(z-o.z)>11)continue;
          const dx=(x-o.x)/o.size,dz=(z-o.z)/o.size;
          const tree=!stage.field&&(o.kind==='oak'||o.kind==='fir');
          const r=tree?o.kind==='oak'?3.76:2.54:o.r/o.size+1.14;
          const reach=tree?2.1:!stage.field&&o.kind==='spire'?3.6:r*.45;
          const u=dx-reach,v=dz-.52*reach;
          const shadow=limit(1-(u*u*.78+v*v)/(r*r));
          const base=tree?2.04:r;
          amount=Math.max(amount,.73*shadow,1-(dx*dx+dz*dz)/(base*base));
          if(o.kind==='stove'){
            amount=Math.max(amount,.97-.39*(dx+.16)**2-.84*(dz+1.91)**2);
          }else if(o.kind==='kitchen'&&Math.abs(dz)<4.25){
            amount=Math.max(amount,limit(6.1-Math.abs(dx))*.92);
          }
        }
        if(game.leg.station===1&&z<9)c=mix(c,0xf2a557,.41*limit(1-Math.hypot(x-3.6,z-2.8)/5));
        const k=ground.vertex([x,y,z],c,0,track,1-amount);
        if(i&&j&&(!stage.field||x>=map.lo-4&&x<=map.hi+5&&z>=-10&&z<=map.end+5))
          ground.indices.push(k-columns-2,k-columns-1,k,k-columns-2,k,k-1);
      }
    }

    // Follow the actual bed rather than a horizontal plane, even on the
    // climb. Wading slows walking. The same crossing can be skimmed.
    const width=10,stream=stage.field?new Ink():g;
    for(let i=0;i<=rows*2;i++){
      const z=from+i*depth/(2*rows);
      for(let j=0;j<=width;j++){
        const offset=(j-width/2)*.86,x=map.bank(z)+offset,y=map.height(x,z)-.568;
        const k=stream.vertex([x,y,z],shade(water,.83+Math.abs(offset)*.058),3,Math.abs(offset));
        if(i&&j)stream.indices.push(k-width-2,k-width-1,k,k-width-2,k,k-1);
      }
    }
    for(const p of props)if(p.z>=from&&p.z<to){
      if(stage.field)landmark(g,p,map,stage,rnd);
      else decor(g,p,map,theme,rnd,stage.low);
    }
    for(const p of map.wires)if(p.z>=from&&p.z<to)festivalWire(g,map,p.x,p.z,theme);
    districtRiver(g,map,stage,from,to,rnd);
    meadow(g,from,to,map,stage,rnd);
    if(stage.field){
      upload(ground,-24);upload(stream,-23);upload(g,-22);
      continue;
    }
    // The high outer ridge is visible from bends and from both banks.
    for(let s=0;s<2;s++)for(let i=0;i<3;i++){
      const x=s?map.lo-13-rnd()*6:map.hi+13+rnd()*6,z=from+rnd()*depth;
      const y=map.height(x,z)-11,v=10+rnd()*11;
      g.lathe(x,y,z,[[0,12,shad],[v*.46,11,stone],[v,5,mix(stone,grass,.55)],[v+4,1,grass]],8,.92,.32);
    }
    if(to>map.end&&from<map.end)for(let i=0;i<18;i++){
      const x=map.lo+i*(map.hi-map.lo)/17,z=map.end+21+rnd()*26;
      g.lathe(x,-4,z,[[0,21,shad],[13,15,stone],[20+rnd()*17,2,mix(stone,grass,.48)]],8,1,.24);
    }
    // skyStage already supplies the airborne particles, including the
    // upward rain at stop seven. Keep this pass tied to the ground.
    upload(g,0);
  }
  return strips;
}
