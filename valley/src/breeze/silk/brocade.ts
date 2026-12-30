import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import type {Scene} from '@babylonjs/core/scene.js';

// Shadow, main dye, lit fold and the stone set in the shuttle.
export const dyes=[
  [0x861444,0xec3646,0xff8661,0x38efde],
  [0x381c78,0x6541e4,0xa3baff,0xff9d55],
  [0x8c206b,0xe75292,0xffac9a,0x67ffe5],
  [0x7e2256,0xf56559,0xffbe8c,0x76dfff],
  [0x115369,0x0aab8f,0x9cf27e,0xff8584],
  [0x992249,0xf45b30,0xffb856,0x9effe1],
  [0x431067,0xb339bb,0xf099fd,0x7ff5ff],
  [0x26358c,0x3388ef,0xa8f8ff,0xffc770],
  [0x99163f,0xf33859,0xffae59,0x46ffca]
];
const css=(c:number)=>'#'+c.toString(16).padStart(6,'0');

// The top quarter wraps behind the catch line. Mipmaps keep the embroidery
// legible at play distance without the fine gold threads flickering.
export function brocade(scene:Scene,low:boolean,n:number){
  const scale=low?.5:1;
  const silk=new DynamicTexture('绸带 · 飞燕纹',{width:1024*scale,height:128*scale},scene,true);
  silk.wrapU=silk.wrapV=0;
  const pen=silk.getContext() as CanvasRenderingContext2D;
  pen.scale(scale,scale);
  const [dark,body,lit,jewel]=dyes[n-1].map(css);
  const gold='#ffc153',ivory='#fff7c6';
  const dye=pen.createLinearGradient(0,0,0,128);
  for(const [stop,c] of [[0,dark],[.13,body],[.24,dark],[.34,lit],[.52,body],[.81,dark],[1,body]] as const)dye.addColorStop(stop,c);
  pen.fillStyle=dye;pen.fillRect(0,0,1024,128);
  for(const [y,h,c] of [[0,12,gold],[1,7,ivory],[15,2,gold],[40,2,ivory],[106,2,gold],
    [113,15,dark],[114,10,gold],[116,6,ivory]] as const){
    pen.fillStyle=c;pen.fillRect(0,y,1024,h);
  }
  // Staggered chain stitch, with a single thicker knot at the landing spot.
  pen.fillStyle=ivory;
  for(let x=0;x<1024;x+=12)pen.fillRect(x,110,7,1.5);
  pen.translate(512,74);
  const shape=(d:string,fill:string,stroke?:string,width=2)=>{
    const p=new Path2D(d);
    pen.fillStyle=fill;pen.fill(p);
    if(stroke){pen.strokeStyle=stroke;pen.lineWidth=width;pen.stroke(p);}
  };
  const star='M0 -26 Q4 -6 23 0 Q4 5 0 26 Q-4 6 -23 0 Q-4 -6 0 -26';
  for(const side of [-1,1]){
    pen.save();pen.scale(side,1);
    for(let i=0;i<4;i++){
      pen.save();pen.translate(48+(n===9?96:108)*i,0);
      shape('M-6 1 Q19 -22 39 -14 Q53 -9 70 -14 Q52 -1 34 -7 Q17 -13 -6 1',gold);
      shape('M0 4 Q26 -4 44 9 Q58 17 74 3 Q56 28 33 15 Q19 5 0 4',ivory);
      shape('M29 1 Q48 -4 56 4 Q39 9 29 1',gold);
      pen.translate(86,0);pen.scale(.82,.83);
      if(n===9){
        // Eight smaller bows surround the ninth knot in the final act.
        shape('M0 0 C-38 -43 -38 43 0 0 C38 -43 38 43 0 0Z',dark,ivory,4);
        pen.scale(.56,.84);shape(star,gold);
      }else{
        shape(star,i%2?gold:ivory);
        pen.scale(.34,.34);shape(star,dark);
      }
      pen.restore();
    }
    shape('M24 -10 Q53 -6 78 -28 Q54 9 24 7',ivory);
    shape('M24 4 Q42 18 74 24 Q34 28 11 8',gold);
    pen.restore();
  }
  shape('M0 -39 L54 0 0 39 -54 0Z',dark,gold,5);
  shape('M0 -31 L42 0 0 31 -42 0Z',body,ivory);
  shape(star,ivory,gold);
  shape('M0 -10 L7 0 0 10 -7 0Z',jewel,dark);
  silk.update(false);
  return silk;
}
