import type {Sculpture} from '../../voyage/pocket/geometry.ts';
import type {Clay,Vec,XY} from '../../voyage/pocket/recipe.ts';
export type {Clay,Vec,XY} from '../../voyage/pocket/recipe.ts';

// Dyes used across all nine afternoons. Deep outlines live in the material
// itself, so small details still read with the sun behind the viewer.
export const cream='#ffedbf',paper='#fff9e2',gold='#ffb638',light='#ffe586',brass='#bb632b';
export const scarlet='#ec3842',rose='#ff7381',blush='#ffb1a5',wine='#8d263f',orange='#ff8040';
export const ink='#342742',blue='#274785',sea='#147e98',sky='#42cadd',ice='#abf4ed';
export const pine='#0c675d',leaf='#54b675',lime='#b6e779',plum='#623967',lilac='#b188e7';
export const wood='#b95c35',tan='#e49951',bark='#713536',snow='#fffaf8';
export const {sin,cos,PI}=Math,turn=2*PI;
export const zero:Vec=[0,0,0],flat:Vec=[PI/2,0,0],sides=[-1,1];
export type Series=(c:Sculpture,pick:0|1|2,low:boolean)=>void;

export function line(c:Clay,dye:string,z:number,r:number,path:XY[],smooth=true){
  c.pipe(dye,path.map(([x,y])=>[x,y,z]),r,false,smooth);
}
export function disc(c:Clay,dye:string,[x,y,z]:Vec,r:number,depth=.032){
  c.post(dye,[x,y,z-depth/2],[x,y,z+depth/2],r);
}
export function heart(c:Clay,dye:string,at:Vec,r:number,angle=0,depth=.032){
  const path:XY[]=[[0,.49],[.28,.75],[.53,.8],[.8,.7],[.96,.46],[.98,.18],[.87,-.1],[.62,-.39],[0,-.96]];
  c.foil(dye,at,[...path,...path.slice(1,-1).reverse().map(([x,y]):XY=>[-x,y])]
    .map(([x,y])=>[x*r,y*r]),depth,[0,0,angle]);
}
export function diamond(c:Clay,dye:string,at:Vec,rx:number,ry=rx*1.43,d=.03){
  c.foil(dye,at,[[-rx,0],[0,ry],[rx,0],[0,-ry]],d);
}
export function flower(c:Clay,at:Vec,r:number,dye:string,pollen=gold,n=5){
  c.nest(at,zero,()=>{
    for(let i=0;i<n;i++){
      const a=turn*i/n;
      c.orb(dye,[-r*.54*sin(a),r*.54*cos(a),0],[r*3.97/n,r*1.04,r*.43],[.19,0,a]);
    }
    c.orb(pollen,[0,0,.13*r],[r*.79,r*.79,r*.57]);
  });
}
// Pointed leaves, with the vein folded up from the two painted halves.
export function sprig(c:Clay,at:Vec,long:number,angle:number,left=lime,right=leaf,tilt=0){
  c.nest(at,[0,tilt,angle],()=>{
    for(const s of sides){
      c.foil(s<0?left:right,zero,[[0,0],[s*.18*long,.15*long],[s*.254*long,.43*long],
        [s*.20*long,.72*long],[0,long]],.045,[0,s*.5,0]);
    }
    c.post(cream,[0,0,.021],[0,.8*long,.022],.032*long,.009*long);
  });
}
export function paw(c:Clay,at:Vec,r:number,dye:string,angle=0){
  c.nest(at,[0,0,angle],()=>{
    c.foil(dye,zero,pad.map(([x,y])=>[r*x,r*y]),r*.23);
    for(const s of sides){
      c.orb(dye,[s*.24*r,.58*r,0],[.41*r,.57*r,.33*r],[0,0,-s*.13]);
      c.orb(dye,[s*.69*r,.26*r,0],[.37*r,.5*r,.31*r],[0,0,-s*.48]);
    }
  });
}
export const pad:XY[]=[[0,-.669],[-.37,-.8],[-.56,-.755],[-.65,-.62],[-.63,-.418],[-.31,.012],
  [-.19,.13],[0,.164],[.19,.13],[.31,.012],[.63,-.418],[.65,-.62],[.56,-.755],[.37,-.8]];

// A small tie also appears where a cord passes through the rim of an object.
export function tie(c:Clay,at:Vec,r:number,dye:string,angle=0){
  c.nest(at,[0,0,angle],()=>{
    for(const s of sides){
      c.pipe(dye,[[0,0,0],[s*r*.73,.4*r,-.06*r],[s*r,.18*r,0],[s*r*.8,-.11*r,.07*r],
        [0,0,.035*r],[s*-.41*r,-.55*r,.04*r],[s*-.67*r,-.67*r,.12*r]],.115*r);
    }
    c.orb(gold,[0,0,.08*r],[.56*r,.54*r,.46*r]);
  });
}
export function flake(c:Clay,at:Vec,r:number,dye:string){
  c.nest(at,zero,()=>{
    for(let j=0;j<6;j++){
      c.nest(zero,[0,0,j*PI/3],()=>{
        c.foil(dye,zero,[[0,0],[-r*.066,r*.08],[-r*.066,r*.49],[-r*.26,r*.63],[-r*.225,r*.72],
          [-r*.06,r*.615],[0,r],[r*.06,r*.615],[r*.225,r*.72],[r*.26,r*.63],[r*.066,r*.49],[r*.066,r*.08]],r*.105);
      });
    }
    disc(c,dye,zero,r*.18,r*.175);
  });
}

// Plane of a paper fold with a narrow cut edge. Project into foil coordinates
// so front, back and rim remain visible even when the fold is almost edge-on.
export function fold(c:Clay,dye:string,a:Vec,b:Vec,d:Vec,thickness=.018){
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2];
  const i=v*z-w*y,j=w*x-u*z,k=u*y-v*x;
  const roll=Math.atan2(i,-j),pitch=Math.atan2(Math.hypot(i,j),k);
  const local=(p:number,q:number,r:number):XY=>[p*cos(roll)+q*sin(roll),
    (q*cos(roll)-p*sin(roll))*cos(pitch)+r*sin(pitch)];
  c.foil(dye,a,[[0,0],local(u,v,w),local(x,y,z)],thickness,[pitch,0,roll]);
}
