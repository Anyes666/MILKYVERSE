import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {grain,lampDrawing,printSheet} from './ink.ts';

const vertexSource=`
precision highp float;
attribute vec3 position, normal;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection,world,view,toCoach;
uniform float now,cradle;
varying vec4 dye;
varying vec3 N,W,V,P;
varying vec2 tex;
void main(){
  vec3 p=position;
  tex=uv;dye=color;
  #ifdef CAR
    if(color.a>6.5&&color.a<7.5){
      p.y+=cradle*(.032-.068*smoothstep(.05,.23,abs(p.x)));
    }
  #endif
  #ifdef FIELD
    if(color.a>2.5&&color.a<3.5){
      float w=pow(uv.y,1.5);
      p.x+=.093*w*sin(4.2*now-4.*uv.y+.53*position.x);
      p.z+=w*(.152+.095*cos(3.8*now+5.*uv.x-2.8*uv.y+.53*position.x));
      p.y+=.024*w*cos(3.2*now+5.8*uv.x+.61*position.x);
    }
    if(color.a>5.5&&color.a<6.5){
      p.x+=.009*sin(2.5*now+p.x*1.9+p.z);
    }
    if(color.a>6.5&&color.a<7.5){
      p.x+=.032*smoothstep(.4,1.8,p.y)*sin(1.74*now+1.7*p.y+.4*p.z);
    }
    if(color.a>8.5&&color.a<9.5){
      float t=fract(now*.115+(color.a-9.)*2.5);
      p*=.34+smoothstep(0.,1.,t)*.80;
      p*=1.-smoothstep(.82,1.,t);
      float breeze=smoothstep(.04,.33,t)*(.278*sin(8.8*t)+.046*sin(now*.9+t*6.3));
      p+=vec3(.64*t*t+breeze,1.026*t,.0);
    }
  #endif
  #ifdef AIR
    if(color.a>1.5&&color.a<2.5){
      float k=(color.a-2.)*45.;
      p.x+=.052*sin(.46*now+k);
      p.y+=.085*cos(.53*now+2.7*k);
    }
  #endif
  P=p;W=(world*vec4(p,1.)).xyz;
  N=mat3(toCoach)*mat3(world)*normal;
  V=-(view*vec4(W,1.)).xyz;
  W=(toCoach*vec4(W,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}`;

const common=`
precision highp float;
varying vec4 dye;
varying vec3 N,W,V,P;
varying vec2 tex;
uniform sampler2D prints,noiseMap;
uniform mat4 view,toCoach;
uniform float now;
uniform vec3 punch;
float sat(float f){return clamp(f,0.,1.);}
float sq(float x){return x*x;}
vec3 facing(){return normalize(mat3(toCoach)*(normalize(V)*mat3(view)));}
`;

const salon=common+`
#ifdef CHART
uniform sampler2D sketch;
#endif
vec3 ticket(float side){
  vec2 q=tex;
  float hole=length((q-vec2(side>.5?.13:.87,.5))*vec2(1.,.46667));
  float state=side>.5?punch.y:punch.x;
  if(state>.5&&hole<.048)discard;
  vec2 edge=(.5-abs(q-.5))*vec2(600.,280.);
  if(length(max(vec2(17.)-edge,0.))>17.)discard;
  if(abs(q.y-.5)<.065&&length(vec2(edge.x,(q.y-.5)*280.))<13.)discard;
  bool back=punch.z>.5;
  float row=back?2.:side;
  vec3 col=texture2D(prints,(vec2(2.,row*300.+2.)+q*vec2(596.,276.))/1024.).rgb;
  if(back){
    vec2 uv=(q*vec2(600.,280.)-vec2(213.,140.))/207.+.5;
    if(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.){
      vec4 stamp=texture2D(prints,(vec2(655.,5.+335.*(punch.z-1.))+uv*330.)/1024.);
      col=mix(col,stamp.rgb,stamp.a);
    }
  }
  if(state>.5)col*=.62+.38*smoothstep(.048,.053,hole);
  return col;
}

void main(){
  float f=dye.a;
  vec3 c=dye.rgb;
  vec3 D=facing(),n=normalize(N);
  float facingEye=dot(D,n);
  if(facingEye<0.)n=-n;
  float rim=1.-abs(facingEye);
  float shine=0.;
  bool paper=f>6.5&&f<8.5;
  vec2 q=P.xy+P.z*vec2(.34,-.23);
  if(f>.5&&f<2.5){
    if(f>1.5)q=q.yx;
    if(abs(n.y)>.82)q=P.xz+P.y*.51;
    float fleck=texture2D(noiseMap,q*.63).r;
    q.y+=.044*fleck+.007*sin(7.*q.x+q.y*5.);
    vec3 grain=texture2D(noiseMap,q*vec2(.71,2.18)).rgb;
    float annual=sin(193.*q.y+6.*fleck+1.7*sin(q.x*5.));
    float streak=.91+.26*(grain.g-.34)+.21*(fleck-.54)+.063*(grain.b-.5)+.033*annual;
    c*=streak;
    c+=vec3(.045,.030,.015)*smoothstep(.75,.93,grain.g);
    shine=.28;
  }else if(f>2.5&&f<3.5){
    // Two broad reflected bands on the brass and a narrow polished lip.
    float band=sin(8.1*n.y+2.45*n.x+.44*D.x);
    c*=.9+.16*band;
    c+=vec3(.17,.14,.08)*smoothstep(.60,.96,band);
    shine=1.35;
  }else if(f>3.5&&f<4.5){
    shine=.89;
  }else if(f>4.5&&f<5.5){
    vec2 u=(abs(n.z)>.61?P.xy:P.xz)*9.;
    vec2 line=abs(fract(vec2(u.x+u.y,u.x-u.y))-.5);
    float diamond=smoothstep(.42,.5,max(line.x,line.y));
    c*=.97+.078*diamond+.058*(texture2D(noiseMap,u*.21).b-.5);
  }else if(f>5.5&&f<6.5){
    c=texture2D(prints,vec2(650.-40.*tex.y,20.+200.*tex.x)/1024.).rgb;
  }else if(paper){
    c=ticket(f>7.5?1.:0.);
  }else if(f>8.5&&f<9.5){
    vec2 g=fract(tex*vec2(12.,15.));
    c=mix(c,vec3(1.,.85,.54),.23*step(.7,g.y)+.13*step(.7,g.x));
    float band=abs(tex.x-.5);
    if((band>.395&&band<.44)||(band>.46))c=mix(c,vec3(1.,.86,.58),.8);
  #ifdef CHART
  }else if(f>11.5){
    c=texture2D(sketch,tex).rgb;
  #endif
  }else if(f>10.5){
    vec4 seal=texture2D(prints,(vec2(655.,5.+335.*(punch.z-1.))+tex*330.)/1024.);
    c=mix(c,seal.rgb,seal.a);
  }else if(f>9.5){
    vec2 u=tex*vec2(13.,6.);
    vec2 cell=fract(u)-.5;
    float v=length(cell);
    c*=1.-.17*smoothstep(.21,.27,v)*(1.-smoothstep(.29,.35,v));
    if(tex.y>.88+.10*cos(6.283*u.x))discard;
  }

  vec3 L=normalize(vec3(-.58,.82,.54));
  float key=.42+.46*dot(n,L)+.12*n.y;
  float fill=smoothstep(-.14,.67,key);
  vec3 light=mix(vec3(.55,.56,.70),vec3(1.07,.99,.92),fill);
  vec3 color=c*light+vec3(.014,.018,.035);
  float layer=W.z+.77;
  vec2 window=W.xy+vec2(-.69,.73)*layer;
  float sun=smoothstep(.80,1.03,window.y)*(1.-smoothstep(2.31,2.49,window.y));
  sun*=1.-smoothstep(1.62,1.96,abs(window.x));
  sun*=.82+.18*smoothstep(-.91,-.78,sin(7.*window.x+1.25*window.y));
  float over=max(dot(n,normalize(vec3(-.67,.88,-1.))),.0);
  color+=vec3(.35,.25,.10)*sun*(.25+.75*over)*(.24+c);
  color+=vec3(.77,.58,.26)*sun*pow(rim,3.)*.55;
  float spec=max(0.,dot(n,normalize(L+D)));
  color+=vec3(1.,.91,.69)*shine*(.12*pow(spec,9.)+.31*smoothstep(.963,.998,spec));
  color+=vec3(.21,.33,.47)*pow(rim,3.2)*(.3+shine*.49);
  if(paper||abs(f-6.)<.5)color=mix(color,c,.88);
  #ifdef CHART
  else if(f>11.5)color=mix(color,c,.54);
  #endif
  else{
    if(W.z<-.68&&f>.5&&f<2.5){
      vec2 frame=max(abs(W.xy-vec2(0.,1.661))-vec2(1.67,.633),0.);
      float shade=1.-smoothstep(.36,.59,length(frame));
      shade+=1.-smoothstep(.232,.389,distance(W.xy,vec2(-2.353,1.856)));
      shade+=1.-smoothstep(.167,.325,length((W.xy-vec2(2.42,1.93))*vec2(1.,.81)));
      color*=1.-.25*min(1.33,shade);
    }
    float edge=smoothstep(1.97,4.10,abs(W.x));
    color*=1.-.22*edge;
    color*=.71+.29*smoothstep(.02,.54,W.y);
    color*=1.-.18*smoothstep(2.38,3.04,W.y);
    vec3 high=max(color-.82,vec3(0.));
    color=min(color,vec3(.82))+high/(1.+3.6*high);
  }
  gl_FragColor=vec4(color,1.);
}`;

const field=common+`
uniform float arrival;
void main(){
  vec3 n=normalize(N),Vw=facing();
  if(dot(n,Vw)<0.)n=-n;
  vec2 dir=-Vw.xy/max(.05,Vw.z);
  float r=distance(dir,vec2(-.183,.112));
  float glow=1.-smoothstep(.01,.24,r);
  float f=dye.a;
  vec3 col=dye.rgb;
  if(f>.5&&f<1.5){
    vec3 morning=mix(vec3(1.,.912,.735),vec3(.45,.819,.902),smoothstep(-.039,.167,dir.y));
    morning=mix(morning,vec3(.20,.586,.831),smoothstep(.132,.346,dir.y));
    vec2 uv=dir*vec2(2.,9.);
    morning+=.05*(texture2D(noiseMap,uv).r-.5);
    morning=mix(morning,vec3(1.,.859,.576),glow*.87);
    morning+=vec3(.40,.37,.25)*(1.-smoothstep(.024,.052,r));
    morning=mix(morning,vec3(1.,1.,.905),1.-smoothstep(.024,.025,r));
    gl_FragColor=vec4(morning,1.);return;
  }
  if(f>1.5&&f<2.5){
    vec2 uv=P.xz*vec2(.63,1.1);
    float wave=texture2D(noiseMap,uv+vec2(now*.04,.05*now)).g;
    float glint=smoothstep(.71,.84,wave);
    col+=vec3(.42,.32,.21)*glint;
    col+=vec3(.1,.10,.04)*wave;
  }else if(f>2.5&&f<3.5){
    vec2 p=fract(tex*vec2(5.,6.))-.5;
    if(tex.y>.79&&tex.y<.85)col=mix(col,vec3(1.,.93,.67),.74);
    if(tex.y<.13)col*=.84;
    float radius=length(p);
    float petal=.18+.076*cos(atan(p.x,p.y)*5.);
    col=mix(col,vec3(1.,.97,.81),.77*(1.-smoothstep(petal-.025,petal+.025,radius)));
  }else if(f>4.5&&f<5.5){
    float x=P.x*13.,y=P.z*10.;
    float tile=fract(x);
    float edge=smoothstep(.0,.12,fract(y+.057*cos(tile*6.283)));
    col*=.78+.19*edge+.061*cos(tile*6.283);
  }else if(f>6.5&&f<7.5){
    vec2 leaf=P.xy*vec2(1.44,2.73)+P.z*.74;
    vec3 seed=texture2D(noiseMap,leaf).rgb;
    float spot=smoothstep(.53,.73,seed.r*.72+seed.g*.28);
    col=col*(.89+.17*seed.r)+vec3(.113,.082,.011)*spot;
  }else if(f<.5&&col.g>col.b*1.28&&col.g>col.r*.89){
    vec3 tufts=texture2D(noiseMap,P.xz*vec2(.78,1.24)).rgb;
    col+=vec3(.133,.064,-.035)*smoothstep(.51,.76,tufts.r);
  }else if(f>7.5&&f<8.5){
    vec3 label=texture2D(prints,(vec2(4.,892.)+tex*vec2(592.,122.))/1024.).rgb;
    float ink=smoothstep(.0,.36,arrival*1.36-tex.x);
    col=mix(vec3(1.,.942,.76),label,ink);
  }
  vec3 L=normalize(vec3(-.72,.82,.38));
  float key=.48+.48*dot(n,L);
  vec3 light=mix(vec3(.60,.68,.80),vec3(1.122,1.067,.89),smoothstep(.1,.79,key));
  if((f>3.5&&f<4.5)||f>8.5)light=mix(vec3(.857,.885,.973),vec3(1.08,1.04,.923),key);
  if(f>7.5&&f<8.5)light=vec3(1.);
  vec3 painted=col*light;
  float fog=smoothstep(4.8,31.,-W.z);
  painted=mix(painted,vec3(.807,.885,.932),fog*.72);
  painted+=vec3(.04,.046,.068)*(.83-key);
  painted+=vec3(.28,.16,.045)*glow*glow;
  gl_FragColor=vec4(painted,1.);
}`;

const air=common+`
void main(){
  float f=dye.a;
  vec3 c=dye.rgb;
  float a=0.;
  vec2 g=tex-.5;
  if(f<1.5){
    // The two corkscrew trails emerge from different parts of the mug.
    float t=1.-tex.y;
    float x=g.x+.16*t*sin(t*8.-now*2.34+5.*(f-1.))+.14*t*sin(t*6.-now);
    float halo=1.-smoothstep(.018,.25,abs(x));
    a=(.31*halo+.36*(1.-smoothstep(.003,.049,abs(x))))*(1.-smoothstep(.03,.92,t))*smoothstep(.0,.14,t);
  }else if(f<2.5){
    a=.77*(1.-smoothstep(.02,.48,length(g)))*(.74+.26*sin(now*2.43+(f-2.)*80.));
  }else if(f<3.5){
    float q=tex.x-.29*tex.y;
    a=.02+.044*smoothstep(.28,.55,abs(g.y));
    a+=.045*(1.-smoothstep(.01,.029,abs(q-.41)))+.049*(1.-smoothstep(.004,.006,abs(q-.48)));
    a+=.078*(1.-smoothstep(.04,.12,abs(q+.025)));
    a+=.12*(1.-smoothstep(.0,.074,min(tex.y,1.-tex.y)));
  }else if(f<4.5){
    a=(1.-smoothstep(.06,.49,length(g)))*(.13+f-4.);
  }else{
    a=(.076+.026*sin(now*.71))*smoothstep(.0,.39,tex.x)*(1.-smoothstep(.72,.99,tex.x))*(1.-tex.y);
  }
  gl_FragColor=vec4(c,a);
}`;

export function colors(scene:Scene,low:boolean,withMap=false){
  const noise=grain(scene),{tex:sheet,station}=printSheet(scene,low);
  const drawing=withMap?lampDrawing(scene,low):undefined;
  function paint(name:string,fragmentSource:string,defines:string[],transparent=false){
    const samplers=transparent?[]:['prints','noiseMap'];
    if(drawing&&fragmentSource===salon){samplers.push('sketch');defines.push('#define CHART');}
    const m=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','uv','color'],
      uniforms:['worldViewProjection','world','view','toCoach','now','punch','cradle','arrival'],
      samplers,defines,needAlphaBlending:transparent
    });
    m.backFaceCulling=false;m.disableDepthWrite=transparent;
    m.setFloat('now',0);
    if(!transparent)m.setTexture('prints',sheet).setTexture('noiseMap',noise);
    return m;
  }
  const inside=paint('头班车 · 蜜蜡和旧漆',salon,['#define CAR']);
  if(drawing)inside.setTexture('sketch',drawing);
  const outside=paint('头班车 · 乡野迎晨',field,['#define FIELD']);
  const soft=paint('头班车 · 窗光与薄雾',air,['#define AIR'],true);
  return {inside,outside,soft,station,dispose(){
    inside.dispose();outside.dispose();soft.dispose();sheet.dispose();noise.dispose();drawing?.dispose();
  }};
}
