import type {WorldData} from './world.ts';

type Grid=WorldData['grid'];

// A texel stores both ends of one east–west edge. Two nearest reads recover
// the four signed centimetre heights. No float textures or bilinear filtering.
export function soilEdges(g:Grid){
  const pixels=new Uint8Array(4*(g.nx-1)*g.nz);
  let t=0;
  for(let z=0;z<g.nz;z++)for(let x=0;x<g.nx-1;x++){
    for(let j=0;j<2;j++){
      const h=g.heights[x+z*g.nx+j]+32768;
      if(!Number.isInteger(h)||h<0||h>65535)throw Error('地表高程超出树根采样范围');
      pixels[t++]=h>>8;pixels[t++]=h&255;
    }
  }
  return pixels;
}

// Keep the same triangle diagonal and north sign as Valley.ground. Skip the
// separate ridge mesh and the trees planted on top of the waterfall pillars.
// Taper on the trunk, with a bounded uphill lift so rings never turn inside out.
export function rootSoilShader(g:Grid){
  const f=(n:number)=>n.toFixed(7);
  return `
uniform sampler2D rootSoil;
vec2 soilEdge(vec2 uv){
  vec4 a=floor(texture2D(rootSoil,uv)*255.+.5);
  return ((256.*a.rb+a.ga)-32768.)*.01;
}
void plant(inout vec4 p,mat4 tree,float y,inout vec3 N){
  if(y>=1.62)return;
  const vec2 origin=vec2(${f(g.x)},${f(g.z)});
  const vec2 grid=vec2(${f(g.nx-1)},${f(g.nz-1)});
  const float stepM=${f(g.step)};
  vec2 centre=(vec2(tree[3].x,-tree[3].z)-origin)/stepM;
  if(any(lessThan(centre,vec2(0.)))||any(greaterThan(centre,grid)))return;
  vec2 uv=clamp((vec2(p.x,-p.z)-origin)/stepM,vec2(0.),grid);
  vec2 cell=min(floor(uv),grid-1.),f=uv-cell,span=grid+vec2(0.,1.);
  vec2 a=soilEdge((cell+.5)/span),b=soilEdge((cell+vec2(.5,1.5))/span);
  bool first=f.x+f.y<1.;
  vec2 slope=first?vec2(a.y,b.x)-a.x:b.y-vec2(b.x,a.y);
  float soil=first?a.x+dot(f,slope):b.y+dot(f-1.,slope);
  float rise=soil-tree[3].y,scale=length(tree[1].xyz);
  if(abs(rise)>3.25*scale)return;
  float t=clamp((y-.19)/1.43,0.,1.),w=1.-t*t*(3.-2.*t);
  float dy=min(rise,.68*scale);
  float stretch=1.-dy*6.*t*(1.-t)/(1.43*scale);
  p.y+=w*dy;
  N.y/=stretch;
  if(rise<.68*scale)N.xz-=w*N.y*slope*vec2(1.,-1.)/stepM;
  N=normalize(N);
}
`;
}
