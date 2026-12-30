// The leaf fans in the trail painting are reused for small echoes of
// the silhouette on the crown. All strokes move with the branch, never
// through the canopy when the wind blows or the camera passes beneath.
export const canopyPaint=`
varying vec2 bladeUv;
uniform sampler2D groveInk;
vec3 treeStroke(vec3 paint,vec3 ray,float light,float rim){
  float closeUp=1.-smoothstep(10.,26.,distance(eye,vPos));
  if(closeUp<.005)return paint;
  vec2 cut=vec2(vLocal.x+.52*vLocal.z,vLocal.y+.32*vLocal.z);
  vec2 page=vec2(vLocal.z-.18*vLocal.y,vLocal.x+.62*vLocal.y);
  vec2 wash=texture2D(groveInk,cut/6.73).rg-vec2(.506,.501);
  vec2 dab=texture2D(groveInk,page/8.35).rg-vec2(.504,.50);
  if(bladeUv.x<-.5&&bladeUv.x>-1.5){
    // Lenticular strokes across the birch. Vertical fluting in the oaks
    // and conifers. A quiet green fringe stays near the buried root.
    float pale=step(.5,bladeUv.y);
    float seam=vLocal.x+.57*vLocal.z+.031*sin(2.8*vLocal.y+vLocal.z*5.);
    vec2 grain=mix(vec2(seam*19.,vLocal.y*2.4),vec2(seam*6.73,vLocal.y*28.),pale);
    float stripe=noise2(grain+.72*wash)-.5;
    float scuff=smoothstep(.135,.36,stripe+.23*dab.g);
    float bark=stripe*.147-scuff*mix(.104,.225,pale)+wash.g*.34+dab.g*.21;
    vec3 wood=paint*(1.+bark)+vec3(.034,.027,.012)*smoothstep(.24,.42,-stripe);
    float moss=(1.-smoothstep(.04,.79,vLocal.y+.238*stripe+wash.r))*(.55+dab.r+wash.r);
    wood=mix(wood,vec3(.414,.501,.228)*(.62+.49*light),clamp(moss,0.,1.)*.56);
    return mix(paint,wood,closeUp);
  }
  float cloud=wash.r*.88+dab.r*.65+wash.g*.13;
  vec3 green=paint*(1.+.52*cloud);
  if(bladeUv.x>=0.){
    // Pale central line, curved lateral veins, and one darker folded wing.
    float t=bladeUv.y,u=bladeUv.x-.50+.025*sin(t*6.28);
    float folded=1.-smoothstep(-.12,.074,u);
    float body=smoothstep(.025,.21,t)*(1.-smoothstep(.73,1.,t));
    float stem=1.-smoothstep(.003,.023,abs(u));
    float spoke=abs(fract((t-abs(u)*.477-u*u*.23)*5.36+.5)-.5);
    float fine=(1.-smoothstep(.01,.068,spoke))*(1.-smoothstep(.19,.39,abs(u)));
    green*=1.+body*(.078-.165*folded+stem*.305+fine*.116);
    green+=vec3(.038,.039,.016)*stem*body;
    green*=.975+.094*t;
  }else if(bladeUv.y<.5){
    green+=vec3(.049,.073,.044)*(.52+cloud);
  }
  float back=smoothstep(.08,.86,-dot(ray,valleyKey()));
  green+=vec3(.102,.119,.022)*(.64+wash.r+dab.r)*(.24+.76*back)*(.46+.54*rim);
  return mix(paint,green,closeUp);
}
`;
