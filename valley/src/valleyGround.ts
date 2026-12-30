import type {Scene} from '@babylonjs/core/scene';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {courtPaint} from './workshopWalk.ts';
import {localAsset} from './assets.ts';
import {sunShade} from './valleySunlight.ts';
import {atmosphere} from './light.ts';
import {meadowInk} from './meadowShade.ts';

// art/groundpaint/paint.py produces two opaque lossless RGB data textures.
const masks={trailInk:'valley-brush-trail.webp',stoneInk:'valley-brush-stone.webp'};
export const groundSamplers=Object.keys(masks);
export {courtPaint};
export function bindGround(mat:ShaderMaterial,scene:Scene){
  let trail!:Texture;
  for(const [name,file] of Object.entries(masks)){
    const tex=new Texture(localAsset(file),scene,false,false,Texture.TRILINEAR_SAMPLINGMODE);
    tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel=4;
    mat.setTexture(name,tex);
    if(name==='trailInk')trail=tex;
  }
  return trail;
}

export function groundFragment(noise:string,contact:string){
 return `
 precision highp float;
 varying vec3 vPos,vNormal;
 varying vec4 vColor;
 uniform vec3 eye;
 uniform vec4 extent;
 uniform float time;
 uniform sampler2D groundInk,brush,trailInk,stoneInk;
 #ifdef FIELD_LANES
 uniform sampler2D fieldPaths;
 uniform vec4 fieldMap;
 float fieldTrail(vec2 p){
   return texture2D(fieldPaths,(p-fieldMap.xy)*fieldMap.zw).r;
 }
 #endif
 #ifndef RIDGE_APRON
 uniform sampler2D bedContact;
 uniform vec4 bedOrigin;
 #endif
 ${sunShade}
 ${contact}
 ${atmosphere}
 ${noise}
 ${meadowInk}

 float district(vec2 p,vec2 center,vec2 span){
   vec2 q=(p-center)/span;
   return 1.-smoothstep(.12,1.,dot(q,q));
 }

 vec3 valleySurface(){
   // Registration follows terrainGeometry: east, north. Only the small
   // repeatable strokes are warped, never the light map or shoreline.
   vec2 p=vec2(vPos.x,-vPos.z);
   vec3 n=normalize(vNormal);
   vec2 groundUV=(p-extent.xy)/extent.zw;
   #ifdef RIDGE_APRON
     // Continue the colour wash, without repeating the shadows of trees
     // planted on the playable side. Fine brush strokes stay world-locked.
     vec2 outside=(groundUV-clamp(groundUV,0.,1.))*extent.zw;
     groundUV=1.-abs(1.-abs(groundUV));
   #endif
   vec3 baked=texture2D(groundInk,groundUV).rgb;
   #ifdef RIDGE_APRON
     baked.rb=mix(baked.rb,vec2(1.),smoothstep(.01,3.8,length(outside)));
   #endif
   float wash=noise2(p*.221)-.5;
   float daub=noise2(p*.963+wash)-.5;
   vec2 drift=vec2(wash,baked.g-.5);
   vec2 uv=p+drift*.88;
   // R leaf fans, G sand and chipped pebbles, B scattered petals. The
   // second pass turns and enlarges the marks to break up repeated shapes.
   vec3 pen=texture2D(trailInk,uv/10.24).rgb;
   vec3 broad=texture2D(trailInk,mat2(.8,.6,-.6,.8)*p/17.37).rgb;
   vec2 flecks=texture2D(brush,(p-drift*.62)/8.46).rg-.5;
   float grain=(pen.g-.505)*.63+(broad.g-.505)*.34+flecks.g*.18;
   float leaf=(pen.r-.511)*.48+(broad.r-.511)*.27+flecks.r*.21;
   float tone=smoothstep(.19,.81,baked.g+wash*.27+daub*.16);
   float pigment=clamp(.52+(tone-.5)*.62+daub*.32+grain*.48,0.,1.);

   // Districts overlap along the long connecting trails. Tree shade still
   // comes from the original baked red and blue channels below.
   vec2 land=p+drift*9.;
   float grove=district(land,vec2(-170.,241.),vec2(163.,107.));
   float crag=district(land,vec2(-177.,99.),vec2(121.,89.));
   float wind=district(land,vec2(178.,231.),vec2(161.,183.));
   float stand=smoothstep(.24,.81,meadowCover(p)+.48*daub);
   float leafFan=mix(broad.r-.511,pen.r-.511,.23+.54*stand);
   float understory=mix(leaf,leafFan,.43);
   vec3 grass=meadowPigment(tone,grove,wind)*(.953+.091*stand);
   grass+=vec3(.83,.76,.42)*max(0.,understory)*(.66+.52*stand);
   grass+=vec3(.57,.59,.44)*min(0.,understory)*(.58+.69*stand);

   // Bedding runs across the hillside. On flatter ground broken plates
   // show through only where the moss thins or feet have worn a path.
   vec2 fault=mat2(.91,.41,-.41,.91)*uv;
   fault.y+=vPos.y*1.82;
   float slab=texture2D(stoneInk,fault/vec2(18.7,10.8)).r-.49;
   float face=1.-smoothstep(.57,.89,n.y);
   // A projected ground wash stretches into dark vertical streaks on
   // a cut bank. Follow the two possible rock faces instead, fading to
   // the original wash at the crest. Both use the same tiled pigment.
   float wall=1.-smoothstep(.55,.87,n.y);
   vec2 side=vec2(uv.y-.11*uv.x,1.18*vPos.y+.21*uv.y)+vec2(.17,.24)*daub;
   vec2 front=vec2(uv.x+.14*uv.y,1.18*vPos.y-.14*uv.x)+vec2(.29,-.18)*daub;
   float chip=texture2D(stoneInk,side/vec2(12.9,9.4)).r;
   float plate=texture2D(stoneInk,front/vec2(13.7,9.8)).r;
   float split=mix(plate,chip,smoothstep(-.28,.28,abs(n.x)-abs(n.z)));
   slab=mix(slab,split-.49+.047*daub,wall*.983);
   float exposure=smoothstep(.34,.72,baked.g+wash*.52+daub*.23+slab*.52);
   vec3 shale=mix(vec3(.374,.531,.512),vec3(.686,.756,.648),pigment);
   shale+=crag*vec3(.122,.014,-.048)+vec3(.79,.81,.85)*slab+grain*.35;
   if(wall>.003){
     // Discontinuous seams, tufts of chartreuse lichen and paler mineral
     // flecks. The long stain is also the planting line for saxifrages.
     float seep=.55*sin(.73*p.x-.52*p.y+.61*vPos.y+.63*sin(.426*p.y))
                +.45*sin(.69*p.x+.25*p.y-.45*vPos.y);
     float across=smoothstep(-.21,.21,abs(n.x)-abs(n.z));
     vec2 ledge=vec2(p.y+.088*p.x,vPos.y+.073*p.y)+.094*drift;
     vec2 shelf=vec2(p.x+.089*p.y,vPos.y-.11*p.x)+.093*drift;
     vec2 acc=vec2(5.72,1.97);
     float sand=mix(texture2D(stoneInk,shelf/acc).r,texture2D(stoneInk,ledge/acc).r,across)-.484;
     vec2 crest=mix(texture2D(trailInk,shelf/4.34).rg,texture2D(trailInk,ledge/4.46).rg,across)-vec2(.505);
     float crack=1.-smoothstep(-.12,.02,slab);
     float bed=sin(dot(vPos,vec3(.67,5.53,-.94))+4.1*wash+1.32*seep);
     float stain=.49*seep+.26*wash+.41*daub+.34*leaf+.15*crack+.54*sand+.052*bed;
     float cover=smoothstep(.04,.45,stain+.45*(n.y-.52)+.41*crest.r);
     float fleck=smoothstep(.051,.139,sand+.34*crest.g);
     float fault=smoothstep(-.13,.23,.17-seep*.37+.63*wash+.42*daub-.31*crest.g);
     vec3 rock=shale-vec3(.79,.81,.85)*slab*(.44+.46*fault);
     rock+=vec3(.055,.043,.022)*bed+vec3(.095,.073,.045)*fleck;
     rock+=vec3(.026,.027,.039)*crack+(.061+.276*fault)*sand+.394*crest.g;
     rock*=.967+.127*seep+.183*wash+.114*daub;
     float bloom=smoothstep(.23,.83,stain+.13*pen.r-.19*crack+crest.r*.46);
     vec3 mat=mix(vec3(.144,.356,.306),vec3(.612,.745,.321),bloom);
     mat+=(.47*crest.r+.29*leaf+.11*slab)*vec3(1.,.94,.67);
     shale=mix(shale,mix(rock,mat,cover*.872),wall);
   }
   float outcrop=max(face,.76*crag*exposure+.49*grove*(1.-exposure));
   grass=mix(grass,shale,outcrop);

   // Keep the packed centre clear, with darker ochre shoulders and
   // ragged blades of grass between the stones on the verge.
   float packedSoil=vColor.r;
   #ifdef FIELD_LANES
     packedSoil=max(packedSoil,fieldTrail(p));
   #endif
   float bed=packedSoil+.117*wash+.21*daub+.46*grain-.39*leaf;
   float path=smoothstep(.229,.588,bed);
   float worn=smoothstep(.45,.93,packedSoil+.19*daub);
   vec3 trail=mix(vec3(.679,.424,.261),vec3(.969,.803,.531),pigment);
   trail+=vec3(.056,.077,.078)*(worn-.36)+vec3(.87,.81,.71)*grain;
   float paving=grove*(.37+.51*exposure)+crag*(.73-.43*exposure);
   trail=mix(trail,shale+vec3(.078,.039,.007),paving);
   vec3 c=mix(grass,trail,path);
   float petals=max(pen.b-.189,(broad.b-.189)*.63);
   vec3 petalColor=mix(vec3(1.,.91,.48),vec3(1.,.706,.727),grove);
   c=mix(c,petalColor,petals*(.25+.84*grove+.38*wind)*(.8+.4*wash));

   // paintSand stores signed shore distance scaled to the four-metre bank.
   float shore=vColor.a*4.+wash*.55+daub*.47+grain*.57;
   vec3 sand=mix(vec3(.511,.602,.484),vec3(.934,.821,.612),smoothstep(-.46,.88,shore));
   sand+=grain*vec3(.9,.86,.73)+slab*.11;
   vec3 bank=mix(vec3(.339,.529,.468),vec3(.773,.758,.555),tone)+grain*.56;
   c=mix(c,bank,vColor.g);
   c=mix(c,sand,(1.-smoothstep(.52,1.81,shore))*smoothstep(.53,.95,n.y));
   if(vColor.a<.88)c*=riverShade(vPos.xz);

   // The court is a single painting centred on the six pillars (see
   // festival_layout.py). Only the R channel above is a tiled rock face.
   vec2 yard=p-vec2(${courtPaint.x.toFixed(1)},${courtPaint.z.toFixed(1)});
   float radius=length(yard);
   vec2 carving=texture2D(stoneInk,yard/${courtPaint.span.toFixed(1)}+.5).gb;
   vec3 stone=mix(vec3(.426,.579,.607),vec3(.674,.751,.731),pigment);
   stone+=vec3(.73,.69,.64)*(carving.x-.5)+grain*.31;
   vec3 brass=vec3(.912,.703,.363)+grain*.46;
   stone=mix(stone,brass,.85*carving.y);
   c=mix(c,stone,1.-smoothstep(12.81,14.24,radius+daub*.62+leaf*.83));

   float sun=max(0.,dot(n,valleyKey()));
   float direct=smoothstep(.14,.966,baked.r);
   float proximity=smoothstep(.0,.96,baked.b);
   float nearby=sunShade(vPos);
   direct=min(direct,1.-nearby*.91);
   float veil=softDay(vPos,time,dusk);
   direct*=1.-veil*.45;
   c*=mix(vec3(.535,.674,.862),vec3(1.),direct);
   c*=mix(vec3(.54,.611,.713),vec3(1.),proximity);
   #ifndef RIDGE_APRON
     if(bedOrigin.w>.0){
       vec2 local=(p-bedOrigin.xy)*bedOrigin.z;
       float contact=texture2D(bedContact,local+.5).r;
       float nearField=1.-smoothstep(5.,bedOrigin.w,length(vPos-eye));
       float fade=nearField*(1.-smoothstep(.33,.464,length(local)));
       c*=1.-contact*vec3(.525,.411,.383)*fade;
     }
   #endif
   c*=.80+.295*sun;
   float rain=weatherBand.x+.38*weatherBand.y;
   if(rain>.001){
     float gloss=smoothstep(.54,.73,baked.g+.27*wash+.19*daub-.336*grain-.4*slab);
     float wet=gloss*smoothstep(.61,.97,n.y)*(.53+.47*path);
     float specular=max(0.,dot(reflect(normalize(vPos-eye),n),valleyKey()));
     c*=1.-rain*(.036+.14*wet);
     c+=rain*wet*(.096+pow(specular,16.)*.32)*vec3(.65,.812,.96);
   }
   if(weatherBand.z>.001){
     float powder=smoothstep(.19,.73,n.y*.91-.41*path+.29*wash+.19*daub+.37*slab+.32*leaf);
     powder*=smoothstep(.11,.34,shore)*(1.-smoothstep(0.,.54,vColor.b));
     vec3 ice=mix(vec3(.625,.746,.864),vec3(.994,.986,.963),clamp(.5*direct+.47*sun+grain+leaf,0.,1.));
     c=mix(c,ice,weatherBand.z*.55*powder);
   }
   c=twilight(c,direct*sun);
   c=lampWash(c,vPos,n,time,dusk,starlit);
   c+=vec3(.157,.074,.027)*vColor.b*vColor.b*dusk;
   return air(c,vPos-eye);
 }
 #ifndef RIDGE_APRON
 void main(){
   gl_FragColor=vec4(valleySurface(),1.);
 }
 #endif`;
}
