// x, y, z = soft rain, sunbreak, snowfall. The sky and water share the
// same angular colour field. Daylight.update supplies the physical light
// and shadow camera with the same change of solar bearing.
export const weatherUniforms=`
#ifndef VALLEY_WEATHER
#define VALLEY_WEATHER
uniform vec3 weatherBand;
vec3 weatherSun(vec3 ordinary,float evening){
  vec3 afternoon=vec3(-.272,.205-.06*evening,.927);
  return normalize(mix(ordinary,afternoon,weatherBand.y*(1.-starlit)));
}
#endif
`;

export const bowLight=`
// Red is on the outside of the primary bow. The second, dimmer bow
// reverses the colour order. Use cosine distance around the antisolar
// direction instead of an arc painted at a fixed place on the screen.
vec3 bowTint(float d){
  vec3 bands=(d-vec3(.738,.754,.769))*89.;
  vec3 rgb=exp(-bands*bands);
  return vec3(1.,.295,.104)*rgb.r+vec3(.376,1.,.259)*rgb.g+vec3(.423,.352,1.)*rgb.b;
}
vec3 weatherVault(vec3 c,vec3 ray,vec3 mist,vec3 sun,vec2 uv,float clock,float duskLevel){
  float veil=weatherBand.x+weatherBand.z;
  if(veil>.001){
    // Continuous over the longitude wrap. A second deck slides beneath
    // the high cloud bank, with distant rain shafts along its lower edge.
    float phi=6.283185*(uv.x-.5);
    vec2 q=vec2(uv.x+.149+clock*.00091,.989-.68*ray.y+.028*cos(phi*3.+clock*.019));
    vec2 opposite=q-vec2(step(.5,uv.x),0.);
    vec3 cloud=mix(texture2D(clouds,q).rgb,texture2D(clouds,opposite).rgb,step(.39,abs(.5-uv.x)));
    float d=sin(6.*phi+clock*.046)+.53*sin(11.*phi-clock*.089+.52*ray.y);
    float rib=.51+.25*sin(phi*97.+d+.25*clock)+.15*sin(271.*phi+2.*d+ray.y*1.63);
    float rays=smoothstep(-.18,.86,d)*(.62+.38*rib)*(1.-smoothstep(.04,.38,ray.y));
    float pearl=smoothstep(.52,.97,dot(ray,sun));
    float tint=.43+.24*mist.r+.16*mist.b+.32*cloud.r+.32*cloud.g+.09*d;
    vec3 shade=mix(vec3(.231,.389,.616),vec3(.288,.186,.344),duskLevel);
    shade=mix(shade,vec3(.084,.136,.282),starlit);
    vec3 grey=mix(vec3(.84,.919,.967),vec3(1.,.681,.528),duskLevel);
    grey=mix(grey,vec3(.382,.523,.773),starlit);
    vec3 overcast=mix(shade,grey,clamp(tint*.614+pearl*.27-.25*cloud.r,0.,1.));
    overcast+=grey*(.094*cloud.g+.14*rays);
    c=mix(c,overcast,veil*(.57+.21*cloud.r));
    c+=grey*weatherBand.z*(.064+.124*(1.-smoothstep(.0,.44,ray.y)));
  }
  if(weatherBand.y>.001){
    float d=dot(ray,-sun);
    float glow=exp(-abs(d-.75)*31.);
    float inside=smoothstep(.758,.845,d);
    float dark=smoothstep(.586,.65,d)*(1.-smoothstep(.691,.75,d));
    float strength=weatherBand.y*(1.-starlit)*smoothstep(.012,.108,ray.y);
    vec3 arc=bowTint(d)+.27*bowTint(1.37-d);
    // See the yellow and red bands against a cobalt sky without
    // clipping all three channels over the white rim of a cumulus.
    float density=max(arc.r,max(arc.g,arc.b));
    vec3 misty=c*(1.-.091*glow-.094*dark-.061*inside)+.042*glow+.091*inside;
    vec3 prism=arc*vec3(1.23,1.066,1.14)+density*vec3(.157,.198,.19);
    c=mix(c,misty+(prism-misty*density)*(.43-.181*mist.r),strength);
    // A silver ice halo around the moon after a cold northern shower.
    float lunar=dot(ray,normalize(vec3(.773,.49,-.414)));
    float ring=exp(-abs(lunar-.927)*157.)+.31*exp(-abs(lunar-.927)*31.);
    c+=weatherBand.y*starlit*(1.-mist.r*.66)*ring*vec3(.174,.228,.298);
  }
  return c;
}
`;
