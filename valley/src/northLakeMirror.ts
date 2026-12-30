import {lakeY,type RidgePatch} from './ridgeTerrain.ts';
import type {LakeMesh} from './northLakeLand.ts';

// Bake a single colour/depth postcard from below the waterline. Projecting
// the original triangles preserves gaps between trees, the broken snowline
// and both lips of the waterfall. Runtime parallax is approximate away from
// the overlook. No extra camera, render target or per-frame CPU traversal.
// Power of two dimensions allow mip filtering on WebGL 1 as well.
export const width=512,height=256;
export function reflectRange(patches:RidgePatch[],bluff:LakeMesh,falls:LakeMesh){
  const image=new Uint8ClampedArray(width*height*4);
  const zbuffer=new Float32Array(width*height);
  function paint(m:LakeMesh,source:'land'|'bluff'|'water'){
    const p=m.positions,f=m.indices.high,c=m.ink,n=(m as RidgePatch).normals;
    const points=new Float32Array(p.length);
    for(let i=0;i<p.length;i+=3){
      const inv=1/Math.max(1,-p[i+2]-435);
      points[i]=width*(.5+.5*(p[i]-5)*inv);
      points[i+1]=height*(p[i+1]+5)*inv/.75;
      points[i+2]=inv;
    }
    for(let k=0;k<f.length;k+=3){
      const i=f[k],a=i*3,b=f[k+1]*3,d=f[k+2]*3;
      if(p[a+2]>-515||source==='land'&&c[4*i+3]>3.5||source==='bluff'&&c[4*i+3]>2.5)continue;
      const x=points[a],y=points[a+1],x1=points[b],y1=points[b+1],x2=points[d],y2=points[d+1];
      const x0=Math.max(0,Math.ceil(Math.min(x,x1,x2))),x3=Math.min(width-1,Math.max(x,x1,x2));
      const y0=Math.max(0,Math.ceil(Math.min(y,y1,y2))),y3=Math.min(height-1,Math.max(y,y1,y2));
      if(x0>x3||y0>y3)continue;
      const u=x1-x,v=y1-y,s=x2-x,t=y2-y;
      const det=u*t-v*s;
      if(Math.abs(det)<1e-6)continue;
      let r=c[i*4],g=c[i*4+1],blue=c[i*4+2];
      if(source==='water'){
        // Average the painted folds over each projected face. Keep the
        // reflection still here, then break it up with the lake's waves.
        const fall=c[4*i+1],rim=Math.abs((c[4*i+2]+c[4*f[k+1]+2]+c[4*f[k+2]+2])/3);
        const foam=Math.max(0,1-Math.abs(fall)*4,5*fall-3.8);
        const light=Math.min(1,.23+.19*Math.cos(2.6*(c[4*i]+c[4*i+3])+fall*4)+.36*rim+.49*foam);
        r=.17+.79*light;g=.63+.37*light;blue=.83+.17*light;
      }
      if(source==='land'&&c[4*i+3]===0){
        const key=Math.max(0,-.54*n[a]+.81*n[a+1]+.27*n[a+2]);
        const ice=p[a+1]>80+64*(1-n[a+1])+18*(r-.5);
        const light=.54+.55*key;
        r=ice?.96:n[a+1]>.79?.19:.34;g=ice?.98:.52;blue=ice?1:n[a+1]>.79?.34:.65;
        r*=light;g*=light;blue*=light;
      }
      const dist=points[a+2],ddx=points[b+2]-dist,ddy=points[d+2]-dist;
      for(let j=y0;j<=y3;j++)for(let l=x0;l<=x3;l++){
        const U=((l-x)*t-(j-y)*s)/det,V=((j-y)*u-(l-x)*v)/det;
        if(U<0||V<0||U+V>1)continue;
        const depth=dist+U*ddx+V*ddy,idx=l+j*width;
        if(depth<=zbuffer[idx]||.75*j/height<(lakeY+5)*depth)continue;
        zbuffer[idx]=depth;
        image[idx*4]=r*255;image[idx*4+1]=g*255;image[idx*4+2]=blue*255;
        image[idx*4+3]=depth*16384;
      }
    }
  }
  for(const p of patches)if(p.positions[2]<=-456)paint(p,'land');
  paint(bluff,'bluff');paint(falls,'water');
  return new Uint8Array(image.buffer);
}
