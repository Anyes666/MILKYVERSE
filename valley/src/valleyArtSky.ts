import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import type {Scene} from '@babylonjs/core/scene';
import {weatherUniforms,bowLight} from './weatherLight.ts';
import {milkDrop} from './constellation.ts';
import {localAsset} from './assets.ts';

/** The low, sculpted cloud banks and high wisps drift independently.
 * Pre-integrated light from both sun directions lives in the green and blue
 * channels. See art/sky/clouds.py for the CPU volumetric bake. */
export function skyStrips(scene:Scene){
 const strip=(key:string)=>{
   const tex=new Texture(localAsset('valley-sky-'+key+'.webp'),scene,false,false,Texture.TRILINEAR_SAMPLINGMODE);
   tex.wrapU=Texture.WRAP_ADDRESSMODE;
   tex.wrapV=Texture.CLAMP_ADDRESSMODE;
   return tex;
 };
 return {clouds:strip('clouds'),cirrus:strip('cirrus')};
}

export const skyLight=`
uniform sampler2D clouds,cirrus;
${weatherUniforms}
${bowLight}
vec3 sunVector(float evening){return weatherSun(vec3(-.66,1.-.86*evening,.34),evening);}

vec2 skyUV(vec3 v){
  float u=atan(v.x,-v.z)*.159154943+.5;
  return vec2(u,1.-atan(v.y,max(.00001,length(v.xz)))*.714285714);
}
vec3 vapor(vec2 uv,float t,float e){
  // Slight angular shear. The two fields complete a loop over the meridian.
  float a=(uv.x-t*.00027)*6.2831853;
  vec2 q=uv+vec2(-t*.00031+.007*sin(a*2.+uv.y*7.+.033*t),
    .004*sin(a*6.+.074*t+uv.y*5.));
  // The equirectangular seam is continuous, but its derivative is not.
  // Sample the opposite half of the periodic texture at the seam.
  vec3 first=texture2D(clouds,q).rgb;
  vec3 other=texture2D(clouds,q-vec2(step(.5,uv.x),0.)).rgb;
  vec2 veil=uv+vec2(-t*.00074+.016*sin(uv.y*6.+t*.022),.003*sin(a*3.+.016*t));
  float ice=texture2D(cirrus,veil).r;
  float alt=texture2D(cirrus,veil-vec2(step(.5,uv.x),0.)).r;
  float meridian=step(.41,abs(.5-uv.x));
  vec3 mass=mix(first,other,meridian);
  return vec3(mass.r,mix(mass.g,mass.b,e),mix(ice,alt,meridian));
}
// The curtains live above the clouds. Travel along magnetic longitude
// bends the lower hem; narrow luminous columns follow the sloping field
// lines up into violet. The river samples the same angular light field.
vec3 ribbonNorth(float a,float h,float clock,float layer){
  float q=a*(1.-.28*h)+.09*h+layer*.172;
  float phase=clock*(.073+.019*layer)+layer*3.85;
  float band=q+.118*sin(4.61*q+phase*.46)+.062*sin(q*7.33-phase*.64);
  float height=.348+.185*layer+.095*sin(band*3.76+.6+phase*.53)
      +.042*sin(band*8.04+phase)+.016*sin(band*19.1-phase*.88);
  float y=h-height;
  float flux=.52+.26*sin(8.8*band-phase)+.213*cos(18.56*q+phase*.58);
  float weave=q+.027*sin(9.9*q+phase*.94)+.006*sin(31.*q-phase*.5);
  float lines=.675+.155*sin(weave*116.+phase*1.84)
    +.095*cos(weave*269.-phase*2.64)+.066*sin(weave*454.+phase*2.12);
  float spine=max(0.,y);
  float ray=exp(-spine*(6.9+2.11*cos(29.*q+phase)))*smoothstep(-.038,.018,y);
  float shell=.28*exp(-abs(y)*32.)+.11*exp(-abs(y)*11.);
  vec3 mint=mix(vec3(.042,.87,.678),vec3(.15,.64,.956),layer);
  vec3 hue=mix(mint,vec3(.631,.228,.913),smoothstep(.031,.3,spine+.056*layer));
  return flux*(.37+.63*flux)*hue*(shell+ray*lines);
}
vec3 northernLights(vec2 uv,float clock){
  float a=(uv.x-.5)*6.2831853,h=(1.-uv.y)*1.4;
  float area=(1.-smoothstep(.92,1.72,abs(a+.13)))*smoothstep(.095,.28,h)*(1.-smoothstep(1.,1.32,h));
  if(area<=0.)return vec3(0.);
  vec3 curtains=ribbonNorth(a,h,clock,0.)+.724*ribbonNorth(a,h,clock,1.);
  float starWindow=1.-.55*exp(-47.*(a*a+(h-.51)*(h-.51)));
  return curtains*area*starWindow;
}
vec3 vault(vec3 v,vec2 uv,vec3 mist,float evening,float clock){
  float h=max(0.,v.y);
  vec3 sun=sunVector(evening);
  float r=dot(v-sun,v-sun);
  vec3 horizon=mix(vec3(.94,.965,.961),vec3(1.,.76,.55),evening);
  vec3 mid=mix(vec3(.253,.738,.955),vec3(.593,.39,.664),evening);
  vec3 zenith=mix(vec3(.061,.281,.747),vec3(.053,.086,.291),evening);
  vec3 c=mix(horizon,mid,smoothstep(-.084,.326,h));
  c=mix(c,zenith,smoothstep(.098,.84,h));
  c+=mix(vec3(.255,.165,.043),vec3(.41,.14,.055),evening)*exp(-r*3.3);
  c+=mix(vec3(.315,.298,.156),vec3(.517,.328,.133),evening)*exp(-r*32.);
  // Streaks of ice are much higher than cumulus.
  float amber=exp(-r*2.8);
  vec3 light=mix(vec3(1.,1.,.998),vec3(1.,.712,.538)+vec3(.06,.175,.079)*amber,evening);
  vec3 shade=mix(vec3(.577,.752,.934),vec3(.347,.305,.551),evening);
  shade+=mix(vec3(.077,.055,.015),vec3(.23,.072,.108),evening)*amber;
  c=mix(c,light,mist.b*(.37-.09*evening));
  float lam=clamp(mist.g/max(.002,mist.r),0.,1.);
  float glow=smoothstep(.57,.859,lam);
  vec3 highlight=mix(vec3(.923,.96,1.),vec3(.941,.592,.603),evening);
  vec3 cloud=mix(shade,highlight,smoothstep(.052,.704,lam));
  cloud=mix(cloud,light,glow);
  // Peach underside with a cooler blue secondary scattering band.
  cloud+=mix(vec3(.037,.053,.079),vec3(.137,.05,.06),evening)
       *(1.-smoothstep(.095,.361,h))*(1.-glow);
  cloud+=vec3(.185,.127,.068)*exp(-r*12.)*(.15+.85*lam);
  if(starlit>.0001){
    float ty=smoothstep(-.034,.427,h);
    vec3 night=mix(vec3(.374,.511,.729),vec3(.074,.176,.398),ty);
    night=mix(night,vec3(.02,.034,.143),smoothstep(.255,.963,h));
    vec2 milk=texture2D(cirrus,uv).gb;
    night+=vec3(.107,.245,.383)*milk.x+vec3(.235,.084,.206)*milk.y;
    night+=northernLights(uv,clock);
    float tint=pow(max(0.,dot(v,normalize(vec3(.773,.49,-.414)))),7.);
    night+=vec3(.067,.148,.208)*tint+vec3(.141,.172,.243)*mist.b;
    vec3 noctilucent=mix(vec3(.113,.148,.313),vec3(.381,.515,.716),min(1.,mist.g/max(.007,mist.r)));
    noctilucent+=vec3(.13,.15,.19)*tint;
    c=mix(c,night,starlit);cloud=mix(cloud,noctilucent,starlit);
  }
  vec3 sky=mix(c,cloud,mist.r);
  return weatherVault(sky,v,mist,sun,uv,clock,evening);
}

// Water calls the same atmospheric function, and supplies its own broken
// sun path rather than a second, perfectly circular solar disk.
vec3 skyReflection(vec3 v,float t,float evening){
  vec2 uv=skyUV(v);
  return vault(v,uv,vapor(uv,t,evening),evening,t);
}
`;

export const skyFragment=`
precision highp float;
varying vec3 ray;
uniform float time,dusk;
uniform float starlit;
uniform vec4 storyStars,drawStars;
uniform float starGuide;
uniform vec2 pickedStar;
${skyLight}

float dots(vec2 x){
  vec3 p=fract(x.xyx*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float points(vec2 uv,float n,float t){
  vec2 tile=uv*vec2(n,n*.22282);
  vec2 k=floor(tile);
  float s=dots(k);
  vec2 offset=fract(vec2(17.42,9.72)*s)-.5;
  vec2 p=abs(fract(tile)-.5-offset*.64);
  float bright=smoothstep(.84,1.,s);
  float star=1.-smoothstep(.003,.024+.035*bright,length(p));
  star+=max(0.,1.-min(p.x,p.y)*42.-max(p.x,p.y)*5.7)*step(.975,s);
  return star*(.18+.64*bright)*(.823+.177*sin(t*1.25+s*92.));
}
vec3 moonlight(vec3 v){
  vec3 moon=normalize(vec3(.773,.49,-.414));
  vec3 across=normalize(cross(moon,vec3(0.,1.,0.)));
  vec2 p=vec2(dot(across,v),dot(cross(across,moon),v));
  float d=length(p);
  float disc=1.-smoothstep(.039,.041,d);
  float cut=smoothstep(.036,.0378,length(p-vec2(.016,.014)));
  vec3 pearl=vec3(.584,.791,1.)*(.17*exp(-d*d*78.)+.174*exp(-d*d*414.));
  pearl+=vec3(1.,.847,.650)*disc*cut;
  return pearl*step(0.,dot(v,moon));
}
// Eight stars, clockwise from the tip of the milk drop. The accent on each
// star follows its owner. Only neighbouring family members draw a link.
vec3 gem(vec2 p,vec2 start,vec2 end,float here,float next,vec3 hue,float t){
  vec2 a=p-start,b=end-start;
  float s=clamp(dot(a,b)/dot(b,b),0.,1.);
  vec2 off=a-b*s;
  float edge=1.-smoothstep(.00039,.00146,length(off));
  float pulse=.89+.11*sin(t*1.54+dot(start,vec2(71.,126.)));
  vec2 flare=abs(a);
  float crossRay=max(0.,1.-min(flare.x,flare.y)*609.-max(flare.x,flare.y)*65.);
  float d=length(a);
  float spark=(1.-smoothstep(.00086,.00343,d))+.31*exp(-d*d*9800.);
  vec3 color=.08*vec3(.73,.799,.96)*spark;
  color+=mix(hue,vec3(1.,.995,.929),.64)*here*pulse*(spark+.72*crossRay);
  color+=.28*hue*exp(-d*d*1920.)*here*pulse;
  color+=vec3(.94,.84,.55)*(.165*edge*here*next);
  float muted=starGuide*(1.-here);
  color+=vec3(.424,.598,.788)*muted*(.369*exp(-d*d*4790.)+.59*(1.-smoothstep(.0005,.00164,abs(d-.003))));
  color+=vec3(.491,.714,.891)*.18*edge*starGuide*(1.-here*next)*smoothstep(.28,.55,fract(s*13.));
  return color;
}
vec3 constellation(vec3 v){
  vec3 front=normalize(vec3(0.,.548,-1.));
  if(dot(v,front)<.966)return vec3(0.);
  vec2 q=vec2(v.x,dot(v,vec3(0.,-front.z,front.y)));
  vec2 ${milkDrop.map(([x,y],i)=>'abdfghjk'[i]+'=vec2('+x+','+y+')').join(', ')};
  vec3 c=gem(q,a,b,storyStars.x,storyStars.y,vec3(1.,.391,.142),time);
  c+=gem(q,b,d,storyStars.y,storyStars.z,vec3(.21,.84,1.),time);
  c+=gem(q,d,f,storyStars.z,storyStars.w,vec3(.46,1.,.778),time);
  c+=gem(q,f,g,storyStars.w,drawStars.x,vec3(.812,1.,.38),time);
  c+=gem(q,g,h,drawStars.x,drawStars.y,vec3(.83,.44,1.),time);
  c+=gem(q,h,j,drawStars.y,drawStars.z,vec3(.603,.899,1.),time);
  c+=gem(q,j,k,drawStars.z,drawStars.w,vec3(1.,.74,.253),time);
  c+=gem(q,k,a,drawStars.w,storyStars.x,vec3(.534,.576,1.),time);
  // A small, open pinwheel sits outside the chosen star. A closed link
  // between stars still means that both people have joined the family.
  if(starGuide>.5&&pickedStar.x<.5){
    vec2 delta=q-pickedStar;
    float r=length(delta);
    if(r<.045){
      float phase=atan(delta.y,delta.x+.0000001)+time*.26;
      float radius=.0107+.0037*pow(abs(cos(phase*2.)),3.);
      float ribbon=1.-smoothstep(.00014,.00123,abs(r-radius));
      float gild=.22*exp(-r*r*2490.)+.95*ribbon+.19*exp(-abs(r-.012)*260.);
      c+=vec3(1.,.777,.315)*gild;
    }
  }
  return c;
}

float shooting(vec3 v,float t){
  // A faint descending trail once in a while, always above the foothills.
  float cycle=floor(t/16.);
  float phase=fract(t/16.)*14.;
  if(phase>1.)return 0.;
  float lon=cycle*2.41;
  vec2 p=vec2(dot(v,vec3(cos(lon),0.,sin(lon))),v.y-.62);
  float front=dot(v,vec3(sin(lon),0.,-cos(lon)));
  p=mat2(.824,.566,-.566,.824)*p;
  float tail=phase*.628-.276-p.x;
  return step(0.,front)*exp(-abs(p.y)*481.)*exp(-abs(tail)*19.)*
      smoothstep(-.006,.001,tail)*sin(phase*3.141593);
}
void main(){
  vec3 v=normalize(ray);
  vec3 sun=sunVector(dusk);
  vec2 uv=skyUV(v);
  vec3 mist=vapor(uv,time,dusk);
  vec3 c=vault(v,uv,mist,dusk,time);
  float d=length(v-sun);
  float halo=exp(-d*d*25.);
  float radius=.032+.012*dusk;
  float disc=(1.-smoothstep(radius-.0015,radius+.0015,d))*(1.-starlit)*(1.-.72*weatherBand.x-.59*weatherBand.z);
  c=mix(c,vec3(1.,1.,.918),disc*(1.-mist.r));
  float theta=atan(v.x*sun.z-sun.x*v.z,sun.y-v.y);
  float rayleigh=(.59+.17*sin(theta*19.+time*.15)+.134*cos(theta*45.-time*.031)
                  +.07*cos(theta*72.+time*.11))*(1.-smoothstep(.05,.53,d));
  c+=vec3(.107,.104,.055)*rayleigh*(1.-.87*mist.r)*(1.-starlit);
  c+=vec3(.075,.091,.142)*halo*(1.-starlit);
  if(dusk>.1&&v.y>.09){
    float veil=(1.-mist.r)*dusk*dusk;
    float starlight=(points(uv,148.,time)+.46*points(uv,328.,time))*
                     smoothstep(.165,.545,v.y)*(1.-smoothstep(.954,.999,v.y));
    if(starlit>.001){
      float mottled=texture2D(cirrus,uv).g;
      starlight+=starlit*smoothstep(.17,.41,v.y)*(1.-smoothstep(.823,.991,v.y))*
        ((.15+.78*mottled)*points(uv,593.,time)+.47*points(uv+vec2(.267,.091),277.,time)+shooting(v,time));
      c+=starlit*(1.-.85*mist.r*(1.-starGuide))*constellation(v);
    }
    c+=veil*(moonlight(v)+vec3(.94,1.,.995)*starlight);
  }
  // Stable sub-code-value dither for the long blue and rose gradients.
  gl_FragColor=vec4(c+(dots(gl_FragCoord.xy)-.5)*.0047,1.);
}`;
