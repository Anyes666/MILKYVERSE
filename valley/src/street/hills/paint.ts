import type {Scene} from '@babylonjs/core/scene.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {grain} from '../../morning/coachParts/ink.ts';
import {span,pier0} from './track.ts';

// Surface codes local to the scenery. The fraction carries animation phase
// or a seat number and stays constant across each triangle.
export const sky=1,cloud=2,far=3,snow=4,river=5,leaves=6,hearth=7,pasture=8,stone=9;
export const lamp=10,windowLight=11,plume=12,wing=13,paw=14,axle=15,mill=16,smoke=17;

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection,world,view,projection;
uniform float age;
varying vec3 N,P,V;
varying vec2 st;
varying vec4 dye;
void main(){
  float f=color.a;
  vec3 q=position;
  dye=color;st=uv;
  if(f>5.5&&f<6.5){
    q.x+=.027*sin(age*1.7+q.z*1.7+q.y*2.3)*smoothstep(.12,1.9,q.y);
  }else if(f>11.5&&f<12.5){
    float t=fract(.64*age+(f-12.)*2.5);
    q*=(.23+1.29*t)*(1.-smoothstep(.72,1.,t));
    q+=vec3(.931-4.38*t*t,1.79+.92*t+.18*t*sin(6.*t+age*1.9),0.);
  }else if(f>12.5&&f<13.5){
    float phase=age*22.+(f-13.)*36.;
    float beat=.18+.82*smoothstep(-.24,.37,sin(3.5*age+f*24.));
    q.y+=.211*uv.x*beat*sin(phase-.8*uv.x);
    q.x+=.033*uv.x*cos(phase-.74);
  }else if(f>13.5&&f<14.5){
    q.y+=.076*sin(age*6.+position.x);
    q.x+=.025*cos(age*6.+position.x);
  }else if(f>14.5&&f<16.5){
    float a=f<15.5?-age*4.12/(.28-(f-15.)):(.59+f-16.)*age;
    q.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*uv-uv;
  }else if(f>16.5){
    q.x+=uv.y*(.33*uv.y+.093*sin(9.*uv.y-2.6*age+position.z));
  }
  N=mat3(world)*normal;
  vec4 w=world*vec4(q,1.);
  P=w.xyz;
  V=-(view*w).xyz*mat3(view);
  gl_Position=worldViewProjection*vec4(q,1.);
  if(f>.5&&f<1.5){
    // Clip-space sky at the back of the depth buffer, including wide phones.
    V=vec3(-q.x/projection[0][0],-q.y/projection[1][1],1.)*mat3(view);
    gl_Position=vec4(q.xy,.999998,1.);
  }
}`;

const fragmentSource=`
precision highp float;
varying vec3 N,P,V;
varying vec2 st;
varying vec4 dye;
uniform float age,dusk,focus;
uniform sampler2D paper;
vec3 daylight(vec3 dir,float sun){
  float h=dir.y;
  vec3 early=mix(vec3(1.,.955,.83),vec3(.53,.855,.94),smoothstep(-.023,.138,h));
  early=mix(early,vec3(.165,.53,.846),smoothstep(.112,.347,h));
  vec3 late=mix(vec3(1.,.88,.602),vec3(1.,.621,.543),smoothstep(-.03,.151,h));
  late=mix(late,vec3(.44,.383,.699),smoothstep(.131,.326,h));
  vec3 sky=mix(early,late,dusk);
  vec2 wisp=dir.xy*vec2(1.68,7.4)+vec2(-age*.00067,0.);
  vec2 cirrus=texture2D(paper,wisp).rg;
  float streak=smoothstep(.54,.86,cirrus.x*.72+cirrus.y*.28);
  sky=mix(sky,vec3(1.,.96,.892),.36*streak);
  sky=mix(sky,vec3(1.,.892,.57),.72*(1.-smoothstep(.012,.27,sun)));
  sky+=vec3(.21,.156,.12)*(1.-smoothstep(.022,.072,sun));
  return mix(sky,vec3(1.,1.,.918),1.-smoothstep(.025,.0268,sun));
}

vec3 current(vec3 v){
  vec2 uv=P.xz*vec2(.196,.741);
  vec2 s=texture2D(paper,uv+vec2(age*.084,-age*.081)).rg;
  vec2 b=texture2D(paper,.57*uv+vec2(age*.027,age*.074)).rg;
  float crest=.67*s.y+.33*b.x;
  float ripple=.58*(s.x-.5)+.39*(b.y-.5);
  float track=-10.94+1.4*sin(.133*P.x+.61)+.48*sin(.227*P.x);
  float shadow=1.-smoothstep(.8,1.71,abs(P.z-track-.6));
  // The mirrored ray through this patch of water intersects the arched
  // line at the same spacing as the actual piers. Ripple the water, not the bridge.
  float t=max(0.,P.z-track)/max(.15,v.z);
  float x=P.x-v.x*t+ripple;
  float y=P.y+v.y*t+.57*(crest-.5);
  float distanceToPier=abs(mod(x-(${pier0})+${span*.5},${span})-${span*.5});
  float mirror=1.-smoothstep(.51,.71,distanceToPier);
  float glint=smoothstep(.706,.818,crest);
  float path=1.-smoothstep(.003,.087,abs(v.x-.314+.34*ripple));
  vec3 tint=mix(dye.rgb,vec3(.553,.508,.646)+.12*s.x,dusk);
  tint+=ripple*.32+vec3(.10,.17,.19)*crest;
  tint*=1.-.27*shadow-.39*mirror;
  tint+=.5*mirror*dusk*vec3(1.,.52,.187)*smoothstep(.54,1.3,y);
  tint+=vec3(1.,.933,.716)*(glint*.692+path*(.18+.32*s.x));
  return tint;
}
void main(){
  float f=dye.a;
  vec3 v=normalize(V);
  float sun=distance(-v,normalize(vec3(-.337,.156-.044*dusk,-1.)));
  if(f>.5&&f<1.5){
    gl_FragColor=vec4(daylight(-v,sun),1.);
    return;
  }
  if(f>4.5&&f<5.5){
    gl_FragColor=vec4(current(v),1.);
    return;
  }
  vec3 n=N*inversesqrt(max(.000001,dot(N,N)));
  if(dot(v,n)<0.)n=-n;
  vec3 key=normalize(mix(vec3(-.55,.82,.31),vec3(-.86,.43,.19),dusk));
  float nl=dot(n,key),edge=1.-max(0.,dot(n,v));
  float glow=1.-smoothstep(.01,.218,sun);
  if(f>1.5&&f<2.5||f>11.5&&f<12.5){
    float white=smoothstep(-.24,.47,nl+.197*n.y);
    vec3 c=mix(vec3(.74,.832,.919),vec3(1.,.996,.956),white);
    c=mix(c,mix(vec3(.785,.575,.68),vec3(1.,.839,.672),white),dusk);
    c*=.77+.24*dye.rgb;
    c+=vec3(1.,.89,.56)*(.17*glow+.13*edge*edge);
    gl_FragColor=vec4(c,1.);return;
  }
  vec3 ink=dye.rgb;
  float lit=smoothstep(-.19,.19,nl);
  float burn=0.;
  if(f>2.5&&f<4.5){
    vec2 grain=texture2D(paper,P.xy*vec2(.064,.143)).rg;
    float ridge=smoothstep(.29,.45,nl+.14*(grain.x-.5));
    ink+=vec3(.085,.076,.02)*ridge+.092*(grain.x-.5);
    if(f>3.5){
      float frost=smoothstep(8.33,8.56,P.y+1.75*grain.x+2.3*grain.y+.41*sin(P.x*1.71));
      ink=mix(ink,mix(vec3(.598,.667,.829),vec3(1.,.956,.824),ridge),frost);
    }
    lit=.48+.43*ridge;
  }else if(f>5.5&&f<6.5){
    vec3 fleck=texture2D(paper,P.xy*.71+P.z*.19).rgb;
    float tuft=smoothstep(.5,.713,.63*fleck.x+.37*fleck.y);
    ink+=vec3(.17,.12,.017)*(tuft-.31)+.063*(fleck.z-.5);
    if(f>6.12)lit=.83;
  }else if(f>6.5&&f<7.5){
    float time=.14+.37*(.5+.5*cos(P.x*7.+P.z*2.61));
    burn=smoothstep(time,time+.296,dusk);
    ink=mix(ink,vec3(1.,.778,.324),burn);
  }else if(f>7.5&&f<8.5){
    vec3 tuft=texture2D(paper,P.xz*vec2(.36,.91)+P.y*vec2(.17,.54)).rgb;
    ink+=vec3(.167,.124,.014)*(smoothstep(.356,.743,tuft.r)-.5);
  }else if(f>8.5&&f<9.5){
    vec3 sand=texture2D(paper,P.xy*.379+P.z*.257).rgb;
    ink*=.91+.118*sand.r+.078*sand.b;
    ink*=.823+.177*smoothstep(-.41,.47,P.y);
  }else if(f>9.5&&f<10.5){
    burn=1.;
  }else if(f>10.5&&f<11.5){
    float stop=floor(.5+(f-11.)/.042)*5.6;
    burn=smoothstep(stop-1.42,stop+.25,focus+.29);
    ink=mix(ink,mix(vec3(1.,.967,.594),vec3(1.,.573,.147),st.y),burn);
    burn=.63+.37*burn;
  }else if(f>16.5){
    burn=.82;
  }
  vec3 early=mix(vec3(.656,.717,.889),vec3(1.063,1.017,.934),lit);
  vec3 late=mix(vec3(.51,.504,.747),vec3(1.09,.823,.617),lit);
  vec3 c=ink*mix(early,late,dusk)*(.937+.106*max(0.,nl));
  c+=vec3(.033,.046,.081)*(1.-lit)+.08*edge*edge;
  c=mix(c,ink*1.067+vec3(.044,.024,.0)*dusk,burn);
  float depth=max(-P.z,0.);
  float haze=.714*(1.-exp(-.022*depth));
  haze+=.046*(1.-smoothstep(.05,2.,P.y));
  vec3 air=mix(vec3(.815,.905,.953),vec3(.946,.69,.681),dusk);
  c=mix(c,air,haze*(1.-.57*burn));
  c+=vec3(.19,.117,.044)*glow*glow*smoothstep(7.,27.,depth);
  gl_FragColor=vec4(c,1.);
}`;

export function airLight(scene:Scene){
  const paper=grain(scene);
  paper.wrapU=paper.wrapV=Texture.WRAP_ADDRESSMODE;
  const mat=new ShaderMaterial('明天街 · 河风与暮霭',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color','uv'],
    uniforms:['world','view','projection','worldViewProjection','age','dusk','focus'],
    samplers:['paper']
  });
  mat.backFaceCulling=false;
  mat.setTexture('paper',paper);
  return {mat,update(age:number,focus:number,dusk:number){
    mat.setFloat('age',age).setFloat('focus',focus).setFloat('dusk',dusk);
  },dispose(){mat.dispose();paper.dispose();}};
}
