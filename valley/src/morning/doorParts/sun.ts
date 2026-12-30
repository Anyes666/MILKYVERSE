import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture.js';
import type {Scene} from '@babylonjs/core/scene.js';

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec3 origin;
uniform vec4 time;
varying vec4 paint;
varying vec3 p,n;
varying vec2 q;
void main(){
  p=(world*vec4(position,1.)).xyz-origin;
  n=mat3(world)*normal;
  paint=color;
  q=uv;
  if(color.a==19.){
    p.x+=.068*sin(time.x*.61+p.z);
    p.y+=.024*sin(time.x*1.64+p.z)+.014*sin(time.x*4.1+q.x*10.);
  }
  if(color.a==11.||color.a==18.){
    float w=color.a==18.?.046:.009;
    p.x+=w*uv.y*sin(time.x*1.66+p.x*2.53+p.y*2.+p.z);
    p.z+=w*.38*uv.y*cos(time.x*1.9+p.x*2.1);
  }
  gl_Position=viewProjection*vec4(p+origin,1.);
}`;

const fragmentSource=`
precision highp float;
varying vec4 paint;
varying vec3 p,n;
varying vec2 q;
uniform vec3 eye,origin;
uniform vec4 time,story;
uniform sampler2D paper;
float hash(vec2 x){
  vec3 v=fract(x.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 x){
  vec2 a=floor(x),b=fract(x);
  b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
}
float lightPool(vec3 v){return 1./(1.+dot(v,v));}
vec4 card(vec2 coord){return texture2D(paper,coord/2048.);}
float ripples(vec2 v){
  vec2 g=vec2(.17*time.x,-.12*time.x);
  float wobble=noise(v*1.67-g);
  float line=noise(v*vec2(4.1,7.4)+g+vec2(wobble,wobble*1.94));
  return 1.-smoothstep(.024,.105,abs(line-.5));
}
vec3 pane(){
  vec2 v=(q-vec2(0.,1.91))/.57;
  vec3 c=card(vec2(1280.,1280.)+vec2(v.x,-v.y)*506.).rgb;
  #ifdef DREAM
    c=mix(c,c*vec3(.40,.85,1.01)+vec3(.012,.033,.156),.49+.44*time.y);
    c+=vec3(.297,.128,.024)*(1.-smoothstep(.14,.48,length(v+vec2(.04,.15))));
  #endif
  float glow=time.z*(1.-smoothstep(.01,.56,length(v)));
  if(story.x>1.5||time.z>.01){
    vec2 st=vec2(v.x+.05,-v.y+.035)*1.7;
    vec4 m=card(vec2(1664.)+clamp(st,-.495,.495)*250.);
    float hand=story.x>1.5?.94:.45*time.z;
    c=mix(c,story.x>1.5?m.rgb:vec3(.86,.45,.26),m.a*hand);
  }
  c+=vec3(.31,.34,.23)*glow;
  c+=vec3(.92,.8,.53)*time.z*(1.-smoothstep(.005,.018,abs(length(v)-.49*(1.-time.z))));
  return c;
}
vec3 stone(vec3 c){
  vec2 a=p.xz;
  float d=noise(a*2.33),b=noise(a*vec2(4.2,29.)+vec2(0.,time.x*.24));
  float wet=smoothstep(.49,.53,d*.72+.28*b);
  vec3 reflection=mix(vec3(.24,.56,.68),vec3(.99,.86,.63),smoothstep(.55,1.3,abs(a.x)+.51*b));
  reflection+=vec3(.35,.31,.23)*smoothstep(.78,.86,b);
  c*=.91+.18*noise(a*31.)+.047*noise(a*92.);
  c=mix(c,reflection,wet*.54);
  c+=wet*vec3(.22,.28,.32)*smoothstep(.63,.96,b);
  c*=.77+.23*smoothstep(.06,.51,p.z);
  return c;
}
void main(){
  float k=floor(paint.a+.5);
  vec3 N=normalize(n),V=normalize(eye-origin-p);
  if(dot(N,V)<0.)N=-N;
  vec3 c=paint.rgb;
  float interior=1.-smoothstep(-1.55,-.28,p.z);
  vec3 key=normalize(mix(vec3(-.78,.65,.55),vec3(-.71,.58,-.61),interior));
  float diff=max(0.,dot(N,key)),up=N.y*.5+.5;
  float shine=max(0.,dot(N,normalize(key+V)));
  float edge=1.-max(0.,dot(N,V));edge=edge*edge*edge;
  if(k==6.){gl_FragColor=vec4(pane(),1.);return;}
  if(k==7.){gl_FragColor=vec4(c*(1.+.026*sin(time.x*3.+p.y*7.)),1.);return;}
  if(k==9.){
    vec2 a=p.xz;
    float glow=lightPool(vec3(a*vec2(.92,.6),0.));
    float w=noise(a*vec2(1.1,9.4)+time.x*.21),r=ripples(a*.93);
    c=mix(vec3(.018,.104,.219),vec3(.062,.497,.61),glow+.18*w);
    c+=vec3(.14,.54,.63)*smoothstep(.65,.96,w)*(.3+.76*r);
    c+=vec3(.68,.41,.24)*exp(-abs(a.x+.27*w)*3.7)*smoothstep(.5,.8,w);
    gl_FragColor=vec4(c,1.);return;
  }
  if(k==4.){
    c*=card(vec2(q.x+1.,2.45-q.y)*512.).rgb;
    vec2 border=min(vec2(.855,2.23)-vec2(abs(q.x),q.y),vec2(2.,q.y-.16));
    c*=.74+.26*smoothstep(-.02,.095,min(border.x,border.y));
  }else if(k==1.||k==2.){
    vec2 v=k==1.?q:q.yx;
    v=vec2(v.x+p.z*.17,v.y);
    #ifdef DREAM
      if(p.z>.155&&p.y<.13)v=vec2(p.z,p.x);
    #endif
    float warp=noise(v*vec2(9.6,1.95));
    float grain=noise(v*vec2(109.,4.7)+vec2(warp*5.,0.));
    c*=.83+.11*warp+.21*grain;
    c+=vec3(.072,.036,.019)*smoothstep(.67,.83,grain);
  }else if(k==5.){
    vec4 decal=card(q);
    if(decal.a<.32)discard;
    c=decal.rgb;
    if(q.y>1536.&&q.x<1536.)c+=vec3(.14,.102,.068)*time.z;
    if(q.x<1024.&&q.y>=1280.){
      if(p.z>0.){
        float streak=p.x-.86*p.y;
        c=mix(c,vec3(.32,.60,.68),.34);
        c+=vec3(.17,.18,.15)*(1.-smoothstep(.19,.244,abs(fract(streak*1.28)-.5)));
      }
      gl_FragColor=vec4(c,1.);return;
    }
  }else if(k==8.)c=stone(c);
  else if(k==10.||k==15.){
    vec2 v=p.xy+p.z*.25;
    c*=.94+.072*noise(v*5.4)+.06*noise(v*74.);
    if(k==15.){
      float l=abs(p.x);
      c*=.73+.27*smoothstep(1.16,1.41,l);
      c*=.62+.38*smoothstep(.48,.83,p.y);
      c*=1.-.16*smoothstep(2.05,2.58,p.y);
    }
  }else if(k==11.||k==18.){
    c+=vec3(.09,.085,.02)*(1.-smoothstep(.008,.067,abs(q.x)))*q.y;
    c*=.82+.20*q.y;
  }else if(k==12.){
    vec2 v=p.xz;
    c*=.81+.13*noise(v*vec2(8.,71.))+.084*noise(v*5.4);
    c+=vec3(.29,.154,.05)*smoothstep(-.51,-.44,v.x-.61*v.y)*.66;
  }else if(k==13.){
    vec2 a=abs(fract(q*8.8)-.5);
    c=mix(c,vec3(.99,.93,.76),.34*step(.28,a.x)+.36*step(.28,a.y));
  }else if(k==16.){
    c=mix(c,vec3(1.,.94,.77),time.w*.41);
  }else if(k==17.){
    float gradient=smoothstep(-.3,4.6,p.y);
    c=mix(c,vec3(.035,.392,.503),gradient);
    vec2 wall=vec2(p.x*.66,p.y*.95+.037*p.x*p.x);
    wall.x+=.5*mod(floor(wall.y),2.);
    vec2 block=abs(fract(wall)-.5);
    c+=vec3(.019,.052,.062)*(hash(floor(wall))-.5);
    c*=1.-.136*smoothstep(.46,.5,max(block.x,block.y));
    float ray=p.x*.74-p.y*.35;
    float beam=noise(vec2(ray*2.8+time.x*.26,1.24))*.35+noise(vec2(ray-time.x*.19,1.14))*.65;
    c+=vec3(.12,.47,.44)*smoothstep(.28,.87,beam)*(.18+.69*gradient);
    c+=vec3(.024,.082,.068)*ripples(p.xy*.52);
    gl_FragColor=vec4(c,1.);return;
  }else if(k==19.){
    c=mix(c,vec3(.055,.31,.43),smoothstep(.4,3.18,-p.z)*.84);
    gl_FragColor=vec4(c,1.);return;
  }
  float keyLight=.53*diff+.47*smoothstep(.12,.32,diff);
  vec2 wall=vec2(p.x+min(p.z,.96)*.91,p.y-.57*min(p.z,.96));
  vec2 shadeUV=vec2(.75,.25)+clamp(vec2(wall.x,-wall.y+1.42)*vec2(.073,.148),-.242,.242);
  shadeUV+=vec2(.0018*sin(time.x*.94+wall.y*4.9),.0008*cos(time.x+wall.x*5.3));
  float canopy=texture2D(paper,shadeUV,1.58).r;
  float rafters=1.-smoothstep(2.16,2.71,wall.y);
  float pool=.20+.80*canopy*rafters;
  vec3 ambient=vec3(.56,.60,.74)+vec3(.126,.128,.11)*up;
  vec3 sun=vec3(.56,.414,.209)*keyLight*(.13+.87*pool);
  vec3 room=vec3(.74,.597,.533)+vec3(.22,.187,.153)*up+vec3(.53,.448,.28)*keyLight;
  c*=mix(ambient+sun,room,interior);
  c+=vec3(.084,.05,.014)*keyLight*pool;
  c+=vec3(.16,.07,.018)*interior*lightPool((p-vec3(.11,1.72,-3.15))*.92);
  if(k==3.){
    float reflected=N.y+.20*sin(N.x*6.+N.z);
    c*=.86+.31*smoothstep(-.36,-.21,reflected);
    c+=vec3(.43,.31,.14)*smoothstep(.43,.64,reflected);
    c+=vec3(.86,.80,.57)*pow(shine,43.)+vec3(.17,.12,.08)*edge;
  }else if(k==14.){
    c+=vec3(.38,.42,.40)*pow(shine,34.)+vec3(.12,.15,.15)*edge;
  }else c+=edge*vec3(.078,.134,.16);
  vec3 lamp=p-vec3(-1.58,1.89,.39);
  c+=vec3(.53,.236,.054)*lightPool(lamp*5.3);
  #ifdef DREAM
    float depth=1.-smoothstep(1.13,2.46,abs(p.x));
    vec2 ray=p.xy+vec2(.43,.62)*p.z;
    float blue=ripples(ray*.74);
    vec3 moon=c*vec3(.41,.71,.997)+vec3(.012,.037,.114);
    moon+=vec3(.041,.142,.14)*blue*(.22+.78*up);
    moon+=vec3(.054,.116,.141)*smoothstep(.51,.83,noise(ray*2.+time.x*.21));
    if(k==3.||k==5.)moon=mix(moon,c,.69);
    if(p.y<.15&&p.z>.157&&abs(p.x)<.66)moon=mix(moon,c,.38);
    moon+=vec3(.5,.176,.027)*lightPool(lamp*4.);
    c=mix(c,moon,(.68+.32*time.y)*(1.-interior));
    c=mix(c,vec3(.022,.165,.268),.38*(1.-depth));
  #endif
  gl_FragColor=vec4(c,1.);
}`;

const mistVertex=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform vec4 time;
varying vec4 paint;
varying vec2 q;
varying float amount;
void main(){
  q=uv;paint=color;amount=normal.x;
  vec3 p=position;
  float age=time.x,offset=normal.y;
  if(color.a==2.){
    float t=fract(age*.38+offset);
    p.y+=t*.88;p.x+=.10*sin(6.7*t+offset*16.)+.08*t;
    amount*=sin(3.141593*t);
    p.xy+=uv*vec2(.102,.076)*t;
  }else if(color.a==3.){
    p.x+=.076*sin(age*.84+offset*25.);
    p.y+=.084*sin(age*1.12+offset*10.);
    amount*=.4+.59*sin(age*1.51+offset*31.);
  }else if(color.a==4.){
    float t=fract(offset+age*.129);
    p.y+=t*3.6;p.x+=.086*cos(t*11.+offset*26.);
    amount*=sin(3.141593*t);
  }
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const mistFragment=`
precision highp float;
varying vec4 paint;
varying vec2 q;
varying float amount;
void main(){
  // Varyings need rounding even on a constant-colour quad; otherwise
  // perspective interpolation leaves thin screen-space stripes in the mist.
  float k=floor(paint.a+.5),d=dot(q,q),a=1.-smoothstep(.0,1.,d);
  if(k==1.)a*=a;
  if(k==2.)a*=.78+.22*cos(q.x*6.+q.y*4.);
  if(k==3.)a+=.31*(1.-smoothstep(.02,.16,d));
  if(k==4.){
    float rim=1.-smoothstep(.012,.21,abs(d-.76));
    a=.11*a+rim*(.42+.24*q.y)+.84*(1.-smoothstep(.025,.27,length(q-vec2(-.34,.49))));
  }
  if(k==5.)a=(1.-smoothstep(.31,.98,abs(q.x+.31*q.y)))*(1.-smoothstep(.71,1.,abs(q.y)));
  gl_FragColor=vec4(paint.rgb,max(0.,a*amount));
}`;

export function morningLight(scene:Scene,t:BaseTexture,early:boolean){
  const mat=new ShaderMaterial('门廊 · 斜阳与漆纹',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color','uv'],uniforms:['world','viewProjection','origin','eye','time','story'],
    samplers:['paper'],defines:early?['#define DREAM']:[],
  });
  mat.setTexture('paper',t);
  mat.backFaceCulling=false;
  const haze=new ShaderMaterial('门廊 · 炊烟与水泡',scene,{vertexSource:mistVertex,fragmentSource:mistFragment},{
    attributes:['position','normal','color','uv'],uniforms:['worldViewProjection','time'],needAlphaBlending:true,
  });
  haze.backFaceCulling=false;haze.disableDepthWrite=true;
  return {mat,haze};
}
