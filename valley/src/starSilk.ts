import type {AssetContainer} from '@babylonjs/core/assetContainer.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Shaders/ShadersInclude/bonesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/bonesVertex.js';
import type {StarId} from './characters.ts';
import {atmosphere} from './light.ts';
import {portraits,starBlink,starExpression} from './starSilkFace.ts';

const portrait=`
uniform vec4 rightEye,leftEye,mouth,face,articulation;
uniform float smile,automaticSmile,lid,automaticLid,talk,lipCurve,wince;
uniform float lookX,lookY;
uniform mediump int role;
const int EVE=0,VERNA=1,SUNNY=2,PEACH=3,ASTER=4;
const int SHIORI=5,MIO=6,MILU=7,SERENNA=8;
float lift(){return (smile<0.?automaticSmile:smile)*(role==SERENNA?.34:1.);}
float blink(){return lid<0.?automaticLid:lid;}
float shut(){
  // Sunny's painted neutral pose is an open smile. Restore the painted
  // expression on recovery and leave syllables audible through the hit.
  return max(max(0.,-talk),.974*wince*(1.-smoothstep(.035,.32,abs(talk))));
}
float lipSeam(float x){return articulation.x+x*(articulation.y+x*articulation.z);}
varying vec2 vUV;
varying vec3 point,normalW,oval,rest;
`;

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec4 iris;
uniform float slope;
#include<bonesDeclaration>
${portrait}
void main(){
  mat4 finalWorld=world;
  #include<bonesVertex>
  vUV=uv;
  rest=position*1000.;
  vec3 local=position;
  // The sculpted lips and chin move in head space before applying skinning.
  vec2 d=(rest.xy-mouth.xy)/mouth.zw;
  float corner=d.x*d.x*exp(-.83*d.x*d.x-.173*d.y*d.y);
  float front=smoothstep(face.z,face.z*1.4,rest.z);
  local.y+=.001*mouth.z*corner*(.245*lift()-(role==PEACH||role==ASTER?.757:role==SUNNY?.389:.397)*wince)*front;
  // Carry the original painted iris and corneal catchlights with the eye.
  // Deform a small patch of the actual mesh, pinning lids, brows, bangs,
  // the bridge of the nose and any geometry behind the face. Fade the
  // excursion before a blink so it cannot drag the painted closed eyelid.
  if((abs(lookX)+abs(lookY)>.0001)&&rest.z>face.z*.78&&rest.z<face.w+.068*face.y){
    float side=rest.x<.5*(rightEye.x+leftEye.x)?-1.:1.;
    vec4 eye=side<0.?rightEye:leftEye;
    vec2 off=rest.xy-eye.xy;
    vec2 q=vec2(off.x*side,off.y-off.x*slope);
    vec2 pupil=(q-iris.xy)/iris.zw;
    vec2 lidSpace=q/eye.zw;
    bool roundEye=role==PEACH||role==ASTER||role==SUNNY||role==MILU;
    float stay=1.-smoothstep(.832,1.34,length(pupil));
    stay*=1.-smoothstep(.645,1.065,length(lidSpace*vec2(.91,1.)));
    if(roundEye)stay*=.802;
    stay*=smoothstep(face.z*.78,face.z,rest.z)*(1.-smoothstep(face.w,face.w+.06*face.y,rest.z));
    stay*=1.-smoothstep(.064,.7,blink());
    if(role==MIO)stay*=1.-smoothstep(38.9,41.2,rest.z);
    if(role==SHIORI)stay*=1.-smoothstep(65.7,67.3,rest.z)*smoothstep(.44,.94,lidSpace.y);
    vec2 turn=vec2(lookX,lookY)*iris.zw;
    local.xy+=turn*stay*.001;
    local.z-=.00019*stay*dot(turn,vec2(pupil.x*side,pupil.y));
  }
  // Coarticulate in the head's own space. Pull the corners together on
  // rounded vowels, push the lip ridge outwards, keep the chin anchored.
  if(abs(lipCurve)>.001&&abs(d.x)<2.6&&abs(d.y)<2.1&&front>0.){
    float mound=exp(-.63*d.x*d.x-1.14*d.y*d.y);
    float turn=lipCurve*front*.001*mouth.z;
    local.x-=turn*(role==SUNNY?.304:.146)*mound*d.x;
    local.z+=turn*.077*mound;
  }
  if(talk>0.&&(role!=SUNNY||shut()<.005)&&abs(d.x)<4.&&d.y<2.&&front>0.){
    float height=d.y-lipSeam(clamp(d.x,-1.,1.));
    float jaw=smoothstep(-1.25,1.23,-height)*exp(-.295*d.x*d.x);
    jaw*=smoothstep(-.79,-.29,(rest.y-mouth.y)/face.y);
    float open=clamp(talk,0.,1.)*front*.001*articulation.w;
    float lip=exp(-1.22*d.x*d.x-.65*height*height);
    local.y+=open*(.117*lip-jaw);
    local.z+=open*(.141*lip-.315*jaw);
    local.x-=open*.274*d.x*exp(-.58*d.x*d.x-.26*d.y*d.y);
  }else if(role==SUNNY&&shut()>0.&&front>0.&&dot(d,d)<2.89){
    // Bring the recessed geometry forward to meet the closed lips. This
    // keeps the resting smile continuous across the profile of the cheeks.
    float close=clamp(shut(),0.,1.)*front;
    float oralZone=1.-smoothstep(1.18,1.68,length(d));
    float cheek=136.8+8.83*d.y-1.95*d.y*d.y-4.87*d.x*d.x;
    float open=1.-close;
    local.z=mix(local.z,cheek*.001,oralZone*(1.-open*open*open*open));
    local.y+=close*oralZone*mix(.0037,-.0008,smoothstep(-.95,.68,d.y));
  }
  normalW=mat3(finalWorld)*normal;
  vec2 centre=.5*(rightEye.xy+leftEye.xy);
  // Milu lifts the inner ends of her anxious brows when she starts to speak
  // and draws them together when she flinches. Keep the bangs in front.
  if(role==MILU&&front>0.&&abs(rest.y-968.)<33.){
    float side=rest.x<centre.x?-1.:1.;
    vec2 p=vec2(abs(rest.x-centre.x)-39.,rest.y-970.-3.*side)/vec2(18.,15.);
    float worry=exp(-dot(p,p))*(1.-smoothstep(130.,140.,rest.z))*(1.-.71*lift());
    local.y+=worry*(.00092+.0028*blink()+.00138*clamp(talk,0.,1.));
    local.x-=side*worry*.00133;
  }
  point=(finalWorld*vec4(local,1.)).xyz;
  oval=mat3(finalWorld)*vec3((rest.xy-centre)/face.xy*vec2(.98,.75),1.);
  gl_Position=viewProjection*vec4(point,1.);
}`;

const fragmentSource=`
precision highp float;
${portrait}
${atmosphere}
uniform sampler2D albedo,cloth;
uniform vec3 cameraPosition,skin,ink;
#ifdef STAGE_ACTOR
uniform float lampLight,flush;
#endif
uniform vec4 iris;
uniform float slope;
float saturate(float t){return clamp(t,0.,1.);}
float spot(vec2 d){return exp(-dot(d,d));}

// The winter portrait has pale, nearly white baked irises. Keep the original
// upward eye line and frame the cold lower reflection under a heavy upper lid.
vec3 winterEyes(vec3 base,vec2 e,vec2 pupil,vec2 reflection){
  float x=e.x;
  float top=.49+.215*x-.521*x*x;
  float low=-.77+.18*x+.666*x*x;
  float width=1.-smoothstep(.83,1.046,abs(x));
  float aperture=width*smoothstep(low-.09,low+.09,e.y)*(1.-smoothstep(top-.05,top+.073,e.y));
  vec3 white=mix(vec3(.951,.87,.855),vec3(.657,.614,.685),smoothstep(low,low+.96,e.y));
  float radius=length(pupil);
  vec3 gem=mix(vec3(.614,.839,.829),vec3(.107,.245,.315),smoothstep(-.675,.35,pupil.y));
  gem=mix(gem,vec3(.053,.117,.163),.925*(1.-smoothstep(.26,.42,radius)));
  gem*=1.-.48*smoothstep(.66,.992,radius);
  vec3 eye=mix(white,gem,1.-smoothstep(.9,1.035,radius));
  eye+=vec3(.92,.984,1.)*spot((reflection-vec2(-.258,.089))*6.8);
  eye+=vec3(.71,.95,1.)*spot((reflection-vec2(.4,-.33))*9.);
  float soften=(1.-smoothstep(.92,1.44,length(e*vec2(.9,.84))));
  vec3 makeup=mix(base,skin,.58*soften);
  vec3 color=mix(makeup,eye,aperture);
  float wing=top+.106+.59*smoothstep(.69,1.13,x);
  float taper=smoothstep(-1.08,-.49,x)*(1.-smoothstep(.8,1.178,x));
  float lash=1.-smoothstep(.084*taper,.248*taper+.052,abs(e.y-wing));
  return mix(color,ink,lash*taper);
}

// The eyelids slide over the painted irises in bind space. The head mesh,
// highlights, raised lashes and foreground locks all keep their real depth.
vec3 eyes(vec3 base,vec2 e,vec2 pupil,vec2 reflection,float block,float incidence){
  vec3 c=base;
  float r=length(pupil);
  if(role==EVE){
    // The source has a scarlet fringe along the edge of the sclera.
    float red=smoothstep(.144,.31,c.r-c.g)*smoothstep(.34,.75,c.r);
    float line=smoothstep(.28,.74,e.y)*smoothstep(.21,.63,c.g);
    c=mix(c,mix(skin,ink,.076*line),red*.96);
    float tint=(1.-smoothstep(.86,1.03,r))*smoothstep(-.035,.05,c.b-c.r);
    vec3 gem=mix(vec3(.427,.844,.87),vec3(.086,.28,.413),smoothstep(-.96,.5,pupil.y));
    c=mix(c,gem,.63*tint);
    c=mix(c,vec3(.084,.15,.22),.83*(1.-smoothstep(.33,.445,length(pupil*vec2(1.16,.97)))));
  }
  if(role==VERNA){
    float tint=(1.-smoothstep(.84,1.04,r))*smoothstep(.38,.71,c.b);
    vec3 gem=mix(vec3(.858,.493,.98),vec3(.31,.115,.483),smoothstep(-.78,.43,pupil.y));
    c=mix(c,gem,.59*tint);
    c=mix(c,vec3(.164,.04,.261),tint*(1.-smoothstep(.28,.412,length(pupil*vec2(1.25,.89)))));
  }
  if(role==SERENNA){
    c=winterEyes(c,e,pupil,reflection);
  }else if(role==SHIORI||role==MIO){
    float tint=(1.-smoothstep(.83,1.012,r))*smoothstep(.127,.41,max(c.r,c.g));
    float gradient=smoothstep(-.93,.58,pupil.y);
    vec3 amber=mix(vec3(1.,.838,.259),vec3(.593,.185,.053),gradient);
    vec3 jade=mix(vec3(.393,.916,.706),vec3(.077,.222,.187),gradient);
    c=mix(c,role==SHIORI?amber:jade,.54*tint);
    float shape=length((pupil-vec2(0.,.134))*vec2(role==SHIORI?1.31:1.15,.82));
    c=mix(c,ink,.83*(1.-smoothstep(.218,.42,shape)));
    c+=vec3(.959,.925,.836)*spot((reflection-vec2(-.193,.246))*6.7);
    c+=vec3(.58,.606,.475)*spot((reflection-vec2(.37,-.47))*10.);
  }else if(role==EVE || role==VERNA){
    float glint=spot((reflection-vec2(-.26,.246))*6.)+.75*spot((reflection-vec2(.36,-.48))*11.);
    c+=glint*vec3(1.,.92,.791)*(.7+.4*incidence);
  }else{
    float reflected=spot((pupil-vec2(.14,-.61))*vec2(2.35,3.84));
    c+=reflected*vec3(.072,.106,.154)*incidence;
  }
  float b=blink();
  float joy=lift();
  if(b>.001||joy>.001){
    float x=e.x;
    float x2=x*x;
    float tip=smoothstep(.57,1.25,x);
    float closed=-.475+.204*x2+.143*tip+.067*x+.15*joy;
    float tilt=role==VERNA?.56*x:0.;
    float y=e.y-tilt;
    float upper=mix(1.184-.62*x2,closed,b);
    float lower=mix(-1.06+.254*x2+.162*joy,closed,b*b);
    float cover=max(smoothstep(upper-.047,upper+.03,y)*smoothstep(0.,.12,b),1.-smoothstep(lower-.02,lower+.035,y));
    float lifted=smoothstep(0.,.18,b+.24*joy);
    float envelope=length(vec2(x*.9,y*.91));
    if(role==VERNA&&y<0.)envelope=length(vec2(x*.853,y*.739));
    if(role==SHIORI)envelope=length(vec2(x*.832,y*(y>0.?.643:.985)));
    float mask=1.-smoothstep(1.11,1.35,envelope);
    if(role==SUNNY||role==PEACH||role==ASTER)mask*=1.-smoothstep(1.,1.16,-y);
    if(role==MILU)mask*=1.-smoothstep(1.1,1.32,-y);
    // Carry the cheek tint and the warmth of the upper lid across the
    // moving boundary. Keep all gradients in the eye's own rest space.
    float cheek=smoothstep(.03,1.43,-y);
    float outer=smoothstep(-.91,1.04,x);
    float curve=spot(vec2((x+.06)*.93,(y-upper-.23)*1.88));
    float rose=smoothstep(.18,1.29,y)*(.41+.59*outer);
    vec3 lid=skin-vec3(.012,.023,.012)*outer-vec3(.002,.029,.017)*cheek;
    vec3 shadow=vec3(.018,.062,.059);
    if(role==EVE){
      lid+=vec3(.016,.011,.004)-vec3(.006,.039,.033)*cheek;
      shadow=vec3(.019,.074,.057);
    }else if(role==VERNA){
      lid-=vec3(.016,.052,.028)*rose;
      shadow+=vec3(.131,.147,.063);
    }else if(role==MILU){
      lid+=vec3(.009,.001,.001)-vec3(.007,.061,.038)*cheek;
      lid-=vec3(.017,.033,.007)*rose;
      shadow=vec3(.024,.079,.057);
    }else if(role==SERENNA){
      lid-=vec3(.007,.034,.051)+vec3(-.026,.093,.107)*rose;
      lid-=vec3(.023,.042,.022)*outer;
      shadow=vec3(.031,.087,.071);
    }else if(role==SHIORI||role==MIO){
      lid-=vec3(.004,.059,.031)*cheek+vec3(.018,.094,.083)*rose;
      shadow=vec3(.029,.104,.082);
    }
    vec3 eyelid=lid-shadow*curve*.57;
    // The skin surrounding the actual paint need not be hidden. Reveal
    // its original colour at the rim without ghosting the edge of an iris.
    float localSkin=smoothstep(.61,.852,c.r)*smoothstep(.406,.623,c.g)
                  *smoothstep(.031,.128,c.r-c.g)*(1.-smoothstep(.076,.16,c.b-c.g));
    float perimeter=smoothstep(.83,1.31,envelope);
    float boundary=(role==MIO||role==SHIORI||role==VERNA)?.12:.68;
    float fade=mix(boundary,.64,smoothstep(.41,1.24,y));
    eyelid+=clamp(c-eyelid,vec3(-.079),vec3(.057))*fade*perimeter*localSkin;
    float highlight=spot(vec2((x+.17)*1.7,(y-upper-.48)*5.7));
    eyelid+=vec3(.022,.014,.011)*highlight;
    float width=(role==VERNA||role==SERENNA||role==MIO?.173:.082)*(.69+.63*smoothstep(-.91,.62,x));
    float taper=smoothstep(-1.,-.35,x)*(1.-smoothstep(.87,1.17,x));
    float stroke=1.-smoothstep(width*taper*.69,width*taper+.038,abs(y-upper));
    float lash=y-upper;
    float liftTip=role==SERENNA||role==MIO||role==VERNA?1.3:.88;
    float wing=1.-smoothstep(.009,.061,abs(lash-liftTip*(x-.774)));
    wing*=smoothstep(.72,.814,x)*(1.-smoothstep(.82,1.07,x));
    float quill=1.-smoothstep(.004,.041,abs(lash-liftTip*1.34*(x-.648)));
    quill*=smoothstep(.61,.69,x)*(1.-smoothstep(.69,.814,x));
    stroke=max(stroke*taper,max(wing,.77*quill));
    float crease=spot(vec2((x-.08)*1.64,(lash-.354+.092*x2)*13.));
    float lowerShade=spot(vec2(x*1.21,(lash+.091)*8.2));
    eyelid=mix(eyelid,ink,.113*crease+.071*lowerShade);
    vec3 painted=mix(c,eyelid,cover);
    painted=mix(painted,ink,stroke*smoothstep(.02,.27,b));
    c=mix(c,painted,lifted*mask);
  }
  return mix(c,base,block);
}

// The winter queen has a narrow cupid's bow. High contrast, disconnected
// texels at the seam otherwise give her a jagged black corner and a second
// lower lip as the jaw opens. Use the measured downturned arc and let the
// soft edge of the pigment follow the moving lower rim.
vec3 winterRouge(vec3 original,vec2 lip){
  float x=lip.x,u=abs(x),y=lip.y-lipSeam(clamp(x,-1.,1.));
  float influence=1.-smoothstep(.88,1.35,length(lip*vec2(.84,.59)));
  float span=1.-smoothstep(.05,1.05,u);
  float opening=saturate(talk);
  float width=(.894-.137*opening+.044*lift())*(1.-.284*lipCurve);
  float offset=.769*opening*sqrt(max(0.,1.-x*x/(width*width)));
  vec3 porcelain=mix(vec3(.967,.884,.884),vec3(.921,.855,.871),smoothstep(-1.,1.1,x));
  float bow=.713*(1.-smoothstep(.29,1.,u))-.16*exp(-52.*x*x);
  float upper=smoothstep(-.43,.18,y)*(1.-smoothstep(bow-.21,bow+.26,y));
  float bottom=spot(vec2(x*1.68,(y+offset+.292*span)*2.45));
  float shadow=spot(vec2((x+.07)*2.39,(y+offset*.51+.96)*4.62));
  float cheeks=1.-smoothstep(.61,1.04,u);
  vec3 rouge=mix(porcelain,vec3(.886,.496,.429),upper*cheeks*.814);
  rouge=mix(rouge,vec3(.94,.651,.596),bottom*.81);
  rouge=mix(rouge,vec3(.749,.462,.422),shadow*.375);
  float gloss=spot(vec2((x+.099)*4.1,(y+offset+.393)*12.));
  rouge+=vec3(.049,.071,.071)*gloss;
  float line=(1.-smoothstep(.885,1.039,u))*exp(-y*y*64.);
  rouge=mix(rouge,vec3(.432,.174,.165),line*.776);
  float dirty=1.-smoothstep(.38,.665,original.r);
  float weight=max(max(.71,dirty),smoothstep(.33,.81,u));
  return mix(original,rouge,influence*max(weight,smoothstep(.03,.29,-y)*.96));
}

// The opening follows the individual painted smile. Its roof stays tucked
// behind the upper lip while the tongue rises towards the lower edge.
vec3 speaking(vec3 base,vec2 lip){
  float a=saturate(talk);
  float x=lip.x/((.894-.137*a+.044*lift())*(1.-.284*lipCurve));
  float y=lip.y-lipSeam(lip.x);
  float span=max(0.,1.-x*x);
  float roof=a*span*(.154-.33*x*x*articulation.z);
  float floorY=-a*sqrt(span)*(role==VERNA||role==SERENNA?.769:1.123);
  float edge=min(roof-y,y-floorY);
  float reveal=smoothstep(-.092,.065,edge)*smoothstep(0.,.12,span)*smoothstep(.01,.18,a);
  float depth=saturate((roof-y)/max(.089,roof-floorY));
  vec3 interior=mix(vec3(.344,.086,.118),vec3(.622,.154,.176),depth);
  float tongue=smoothstep(.473,.744,depth-.322*x*x);
  interior=mix(interior,vec3(.931,.408,.393),tongue*.87);
  float teeth=(1.-smoothstep(.123,.227,depth+.204*x*x))*smoothstep(.263,.785,a);
  interior=mix(interior,vec3(.998,.862,.785),teeth*.8);
  interior*=.84+.16*span;
  return mix(base,interior,reveal);
}

// Sunny's neutral pose is already a wide smile. Her upper teeth descend
// slightly as the lower lip moves up to meet them during a short pause.
vec3 closeSunny(vec3 base,vec2 lip){
  float close=saturate(shut());
  float x=lip.x/((1.-.124*close)*(1.-.118*lipCurve));
  float arc=sqrt(max(0.,1.-x*x));
  float seam=-.146+.316*x*x;
  float top=mix(.464+.47*arc,seam,close);
  float low=mix(.464-1.481*arc,seam,close);
  float inside=min(lip.y-low,top-lip.y);
  float width=1.-smoothstep(.966,1.04,abs(x));
  vec3 cheeks=vec3(.968,.823,.748);
  vec3 pigment=vec3(.887,.28,.222);
  float outline=smoothstep(-.078,-.014,inside)*width;
  vec3 color=mix(cheeks,pigment,outline);
  float depth=saturate((top-lip.y)/max(.051,top-low));
  vec3 inner=mix(vec3(.613,.148,.102),vec3(.992,.681,.584),smoothstep(.06,.966,depth));
  float tooth=(1.-smoothstep(.132,.168,depth+.067*x*x))*(1.-smoothstep(.67,.84,abs(x)));
  inner=mix(inner,vec3(.988,.923,.877),tooth*(1.-smoothstep(.44,.88,close)));
  color=mix(color,inner,smoothstep(-.015,.045,inside)*width*(1.-smoothstep(.85,.986,close)));
  float mask=1.-smoothstep(1.27,1.59,length(lip));
  return mix(base,color,mask*smoothstep(0.,.208,close));
}

void main(){
  vec3 base=texture2D(albedo,vUV).rgb;
  #ifdef LINEAR_ATLAS
    base=max(1.055*pow(base,vec3(.416667))-.055,vec3(0.));
  #endif
  float rough=texture2D(cloth,vUV).g;
  vec3 view=cameraPosition-point;
  vec3 V=normalize(view);
  vec3 N=normalize(normalW);
  vec3 L=valleyKey();
  vec3 H=normalize(V+L);
  vec3 softN=normalize(oval);
  vec2 centre=.5*(rightEye.xy+leftEye.xy);
  vec2 f=(rest.xy-centre)/face.xy;
  if(role==SHIORI){
    float violet=smoothstep(.042,.093,base.b-base.g)*(1.-smoothstep(.43,.66,base.g));
    base*=mix(vec3(1.),vec3(.694,1.026,1.036),violet);
  }
  float orbit=0.,complexion=0.;
  float warm=smoothstep(.016,.105,base.r-base.g)*smoothstep(.54,.82,base.r)
             *(1.-smoothstep(.075,.154,abs(base.b-base.g)));
  float zone=(1.-smoothstep(.94,1.21,length(f)))*smoothstep(face.z*.78,face.z,rest.z);
  if(zone>.001){
    float side=rest.x<centre.x?-1.:1.;
    vec4 anchor=side<0.?rightEye:leftEye;
    vec2 d=rest.xy-anchor.xy;
    vec2 local=vec2(d.x*side,d.y-d.x*slope);
    vec2 e=local/anchor.zw;
    float block=smoothstep(face.w,face.w+.09*face.y,rest.z);
    vec2 pupil=(local-iris.xy)/iris.zw;
    // The blue fringes sit on top of the outer eyelashes, even where the
    // sculpt has a continuous surface between the two.
    if(role==ASTER||role==SUNNY){
      float fringe=smoothstep(1.15,1.28,length(pupil))*smoothstep(.07,.205,base.b-base.r);
      block=max(block,fringe);
    }
    if(role==PEACH){
      float fringe=smoothstep(.45,.67,e.y)*smoothstep(.011,.065,base.b-base.g)*smoothstep(.71,.91,base.r);
      block=max(block,fringe);
      warm*=1.-smoothstep(-.013,.018,base.b-base.g);
    }
    if(role==SHIORI){
      // Long navy side locks wrap behind the near lash, while the short
      // strands above the iris lie in front of it.
      float navy=smoothstep(.036,.102,base.b-base.g);
      float strands=smoothstep(65.7,66.9,rest.z)*smoothstep(.49,.99,e.y);
      float temple=smoothstep(.75,1.04,e.x)*smoothstep(55.8,58.97,rest.z);
      block=max(block,navy*max(max(strands,temple),smoothstep(1.02,1.18,e.x)));
    }
    if(role==MIO){
      // The fringe crosses the right iris. The beauty mark below the left
      // lash must stay uncovered even through the last part of a blink.
      block=max(block,smoothstep(38.9,41.2,rest.z));
      if(side>0.)block=max(block,smoothstep(1.2,1.73,-e.y));
    }
    if(role==MILU){
      float curl=smoothstep(.89,1.04,e.x)*smoothstep(.64,.784,base.r)*(1.-smoothstep(.58,.746,base.g));
      block=max(block,curl);
      float brow=spot((vec2(e.x,e.y)-vec2(-.49,2.2))*vec2(1.18,2.4));
      float line=smoothstep(.186,.246,base.r-base.g)*(1.-smoothstep(.704,.824,base.g));
      base*=1.-brow*line*.299;
    }
    if(role==SERENNA){
      float silver=smoothstep(.965,1.13,e.x)*smoothstep(.079,.144,base.b-base.g);
      block=max(block,silver);
      float nose=spot((f-vec2(.024,-.337))*vec2(5.2,9.3));
      base=mix(base,skin,nose*.77);
      // Resolve tiny atlas seams near the bridge and retain both nostrils.
      vec2 n=rest.xy-vec2(-2.15,988.6);
      n.y-=n.x*.064;
      vec2 na=vec2(abs(n.x)-3.63,n.y);
      float bridge=spot(na*vec2(.41,.46));
      float fold=spot(vec2(na.x-.24*n.y,n.y)*vec2(1.319,.894));
      base=mix(base,skin*vec3(1.011,.974,.966),bridge*.94);
      base=mix(base,vec3(.49,.276,.262),fold*.787);
      // Two small tea-coloured marks beneath her left eye. Depth excludes
      // the silver side lock. Rest coordinates follow every nod and blink.
      vec2 beauty=rest.xy-vec2(24.25,994.44);
      float grain=spot(beauty*vec2(1.57,1.345))*.737+
                  spot((beauty-vec2(.49,-3.08))*vec2(2.10,1.754))*.514;
      base=mix(base,vec3(.446,.249,.195),grain*(1.-smoothstep(10.1,12.8,rest.z)));
      warm=max(warm,(1.-smoothstep(.79,1.,abs(f.x)))*smoothstep(.62,.895,base.r));
    }
    vec2 reach=e;
    if(role==SHIORI&&e.y>0.)reach.y*=.682;
    orbit=(1.-smoothstep(1.12,1.49,length(reach)))*(1.-block);
    if(orbit>.001){
      // Both eyes catch the same light. Undo the mirrored temple axis
      // before sliding the reflection as the camera or sun moves.
      float sweep=dot(vec2(softN.z,-softN.x),H.xz);
      vec2 reflection=vec2(pupil.x*side-.144*sweep,pupil.y);
      base=eyes(base,e,pupil,reflection,block,saturate(dot(V,softN)));
    }
    vec2 lip=(rest.xy-mouth.xy)/mouth.zw;
    float mouthMask=1.-smoothstep(1.04,1.46,length(lip));
    if(role==SERENNA&&abs(lip.x)<1.65&&abs(lip.y)<2.4&&rest.z>13.){
      base=winterRouge(base,lip);
    }
    if(role==SUNNY){
      float inside=smoothstep(.197,.316,base.r-base.g)*mouthMask;
      float depth=1.-smoothstep(119.,130.,rest.z);
      base=mix(base,vec3(.582,.117,.083),inside*(.73+.17*saturate(talk))*depth*smoothstep(-.93,.86,lip.y));
      if(shut()>0.&&length(lip)<1.6){
        base=closeSunny(base,lip);
        float outer=1.-smoothstep(1.29,1.6,length(lip));
        mouthMask=mix(mouthMask,outer,smoothstep(0.,.2,shut()));
      }
    }else if(talk>0.&&mouthMask>.001){
      base=speaking(base,lip);
    }
    complexion=zone*max(max(orbit,warm),mouthMask);
    float blush=spot((vec2(abs(f.x),f.y)-vec2(.52,-.378))*vec2(3.5,5.));
    if(role==SERENNA)blush*=.34;
    base+=vec3(.027,-.018,-.014)*blush*complexion*(1.+lift()*.34);
    float fringe=smoothstep(.08,.56,f.y)*warm*zone*(1.-block);
    base*=vec3(1.)-vec3(.061,.123,.121)*fringe;
    N=normalize(mix(N,softN,complexion*.957));
  }
  float light=dot(N,L);
  float incidence=abs(dot(N,V));
  float veil=weatherBand.x+.72*weatherBand.z;
  float silk=saturate((.813-rough)*5.15);
  float hair=smoothstep(.072,.67,f.y);
  float dark=1.-smoothstep(.17,.65,max(max(base.r,base.g),base.b));
  float sun=.59*smoothstep(-.21,.255,light)+.41*saturate(.47+.57*light);
  sun=mix(sun,.52,.54*veil);
  float shade=1.-sun;
  vec3 shadow=mix(vec3(.725,.717,.821),vec3(.928,.838,.867),complexion);
  vec3 lit=mix(vec3(1.019,1.009,.997),vec3(1.041,1.044,1.04),complexion);
  vec3 c=base*mix(shadow,lit,sun);
  c+=base*vec3(.011,.025,.045)*saturate(N.y);
  c+=shade*vec3(.022,.019,.043)*(1.-complexion);

  // Broad satin reflection on folds, a narrow bright edge on glossy trim.
  float spec=saturate(dot(N,H));
  float gloss=pow(spec,29.)*(.044+.095*silk)+pow(spec,93.)*.079*silk;
  float edge=1.-incidence;
  float rim=edge*edge*(.045+.105*smoothstep(-.2,.76,light));
  vec3 shine=mix(vec3(.671,.747,.987),vec3(1.,.921,.797),sun);
  float band=spot(vec2((N.y-H.y)*5.4,0.))*smoothstep(.19,.94,spec);
  float reserve=1.-.68*smoothstep(.71,.99,min(min(base.r,base.g),base.b));
  c+=shine*(gloss+band*.093*hair+rim)*reserve*(1.-.9*complexion)*(1.-.37*veil);
  c+=vec3(.039,.049,.085)*dark*edge*(1.-complexion);
  c=mix(c,base*vec3(1.005,1.,1.032),.275*orbit);
  // Keep the warm camera-side fill in twilight and restore aerial perspective.
  vec3 evening=twilight(c,sun);
  float fill=.26+.26*complexion;
  evening=mix(evening,c*vec3(1.,.907,.88),fill*max(dusk,starlit));
  // Preserve the pink dye's hue as bright highlights roll off towards white.
  if(role==PEACH){
    float peak=max(evening.r,max(evening.g,evening.b));
    float excess=max(0.,peak-.928);
    float shoulder=excess*inversesqrt(1.+excess*excess/(.072*.072));
    evening*=1.-(excess-shoulder)/max(peak,.928);
  }
  if(role==MILU){
    // The acorn lamp hangs from its own joint. Its glass stays warm after
    // sunset without bleaching the cut-out star or the wooden cap.
    vec3 lamp=(rest-vec3(19.,644.,164.))/vec3(64.,47.,65.);
    float falloff=dot(lamp,lamp);
    float gold=smoothstep(.069,.179,base.g-base.b);
    float glass=(1.-smoothstep(1.07,1.52,falloff))*smoothstep(.733,.927,base.r)*gold;
    vec3 litGlass=base*vec3(1.06,.959,.896)+vec3(.027,.043,.043);
    evening=mix(evening,max(evening,litGlass),glass);
    evening+=(1.-glass)*vec3(.149,.077,.02)*exp(-.304*falloff)*(.52+.48*dusk);
  }
  #ifdef STAGE_ACTOR
    // Diffuse light thrown back from the oak lantern. Keep the cheek tint
    // in face space, clear of the eyelashes, hands and hood.
    if(flush>.0&&zone>.0){
      vec2 rel=(abs(f)-vec2(.49,.29))/vec2(.27,.135);
      if(f.y<0.)evening+=vec3(.021,-.057,-.033)*exp(-dot(rel,rel))*zone*warm*flush;
    }
    if(abs(lampLight)>.001){
      float scatter=.32+.68*saturate(dot(N,vec3(-.32,-.58,.74)));
      vec3 warmSide=lampLight>.0?vec3(.304,.152,.032):vec3(.037,.148,.253);
      evening+=(1.-evening)*abs(lampLight)*scatter*warmSide;
      if(role==MILU&&lampLight>.0){
        vec3 r=(rest-vec3(19.,644.,164.))/vec3(92.,84.,88.);
        evening+=vec3(.43,.251,.069)*lampLight*exp(-.44*dot(r,r));
      }
    }
  #endif
  gl_FragColor=vec4(air(evening,-view),1.);
}`;

/** Dress once after importing the GLB. A Daylight.collect pass picks up the
 * rain and sky uniforms. Optional lid and smile controls (0..1, -1 automatic)
 * are useful for a portrait or a held expression. The talk uniform follows
 * the current voice amplitude, from 0 at rest to 1 for a fully open vowel.
 * For Sunny only, a pause can take it from 0 down to -1 for closed lips. */
export function dressStar(asset:AssetContainer,id:StarId,onStage=false){
  const mesh=asset.meshes.find(m=>m.getTotalVertices()>0) as Mesh|undefined;
  if(!mesh)throw Error('星雨角色缺少网格 '+id);
  if(mesh.material instanceof ShaderMaterial)return mesh.material;
  const source=mesh.material as PBRMaterial|null;
  if(!source?.albedoTexture||!source.metallicTexture)throw Error('星雨角色缺少颜色或衣料贴图 '+id);
  const mat=new ShaderMaterial('星雨 · '+id,mesh.getScene(),{vertexSource,fragmentSource},{
    attributes:['position','normal','uv'],samplers:['albedo','cloth'],
    uniforms:['world','viewProjection','cameraPosition','dusk','starlit','weatherBand',
      'role','rightEye','leftEye','mouth','face','slope','iris','skin','ink','lid','automaticLid','smile','automaticSmile',
      'articulation','talk','lipCurve','wince','lookX','lookY',...(onStage?['lampLight','flush']:[])],
    defines:[...(source.albedoTexture.gammaSpace?[]:['#define LINEAR_ATLAS']),...(onStage?['#define STAGE_ACTOR']:[])]
  });
  if(onStage)mat.setFloat('lampLight',0).setFloat('flush',0);
  const p=portraits[id];
  mat.backFaceCulling=false;
  mat.setTexture('albedo',source.albedoTexture).setTexture('cloth',source.metallicTexture)
     .setVector4('rightEye',new Vector4(...p.right)).setVector4('leftEye',new Vector4(...p.left))
     .setVector4('mouth',new Vector4(...p.mouth)).setVector4('face',new Vector4(...p.face))
     .setVector4('articulation',new Vector4(...p.articulation)).setFloat('talk',0).setFloat('lipCurve',0)
     .setVector4('iris',new Vector4(...p.iris)).setVector3('skin',new Vector3(...p.skin))
     .setVector3('ink',new Vector3(...p.ink)).setFloat('slope',p.slope)
     .setInt('role',({eve:0,verna:1,sunny:2,peach:3,aster:4,shiori:5,mio:6,milu:7,serenna:8})[id])
     .setFloat('lookX',0).setFloat('lookY',0).setFloat('wince',0)
     .setFloat('lid',-1).setFloat('smile',-1).setFloat('automaticLid',0).setFloat('automaticSmile',0)
     .setFloat('dusk',0).setFloat('starlit',0).setVector3('weatherBand',Vector3.Zero());
  const start=performance.now();
  const acting=asset.animationGroups.filter(g=>['Greet','Welcome','Offer','Taste','Groove','Hurt'].includes(g.name));
  mesh.onBeforeBindObservable.add(()=>{
    let lid=starBlink(id,(performance.now()-start)*.001),smile=0,wince=0;
    for(const group of acting){
      if(!group.isStarted||group.to<=group.from)continue;
      const fraction=(group.getCurrentFrame()-group.from)/(group.to-group.from);
      const pose=starExpression(group.name,fraction);
      const weight=group.weight<0?1:Math.min(1,group.weight);
      if(group.name==='Hurt')wince=Math.max(wince,pose.lid*weight);
      lid=Math.max(lid,pose.lid*weight);
      smile=Math.max(smile,pose.smile*weight);
    }
    mat.setFloat('automaticLid',lid).setFloat('automaticSmile',smile).setFloat('wince',wince);
  });
  mesh.material=mat;
  asset.materials.push(mat);
  return mat;
}
