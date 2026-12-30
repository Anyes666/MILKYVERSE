import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import type {Stage} from '../base.ts';
import {tau,limit} from '../base.ts';

export type V=[number,number,number];
export const tint=(hex:string)=>Number.parseInt(hex.slice(1),16);
export function mix(a:number,b:number,w:number){
  const k=limit(w);
  return (Math.round((a>>16)*(1-k)+(b>>16)*k)<<16)|
    (Math.round((a>>8&255)*(1-k)+(b>>8&255)*k)<<8)|Math.round((a&255)*(1-k)+(b&255)*k);
}
export const shade=(c:number,v:number)=>v>1?mix(c,0xffefc1,(v-1)*1.27):mix(0x161b3d,c,v);
const vertex=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec3 eye;
uniform float time;
varying vec3 paint,pos;
varying vec2 brush;
varying float haze,shade;
void main(){
  vec3 q=(world*vec4(position,1.)).xyz;
  if(uv.x==2.)q.x+=(sin(time*1.76+q.x*.57+q.z*.32)+.32*cos(time*3.14+q.z))*uv.y;
  if(uv.x==5.)q.y+=.058*sin(time*3.+q.z+q.x);
  if(uv.x==9.)q.xy+=vec2(.063*sin(time*6.1+2.*q.x),.103*sin(time*9.+11.*q.x))*uv.y;
  if(uv.x==12.||uv.x==13.)q.x+=sin(time*1.76+q.x*.57+q.z*.32)*uv.y*(uv.x==12.?.061:.13);
  if(uv.x==16.){
    float angle=time*.28;
    vec2 centre=vec2(uv.y,color.a);
    q.xy=centre+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(q.xy-centre);
  }
  float d=length(q-eye);
  haze=smoothstep(8.,105.,d)*.97;
  paint=color.rgb;
  shade=color.a;
  pos=q;
  brush=uv;
  gl_Position=viewProjection*vec4(q,1.);
}`;
const fragment=`
precision highp float;
varying vec3 paint,pos;
varying vec2 brush;
varying float haze,shade;
uniform vec3 mist,eye,feet,dust,hearth;
uniform float time,hand;
float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void main(){
  float k=brush.x;
  vec3 c=paint;
  vec2 p=pos.xz;
  float opacity=1.;
  #ifdef FIELD_INK
    // This layer is a wash on the valley. Keep the ink where feet can
    // meet it, even when the player cuts across the path to a letter.
    float reach=distance(p,feet.xz);
    float wash=1.-smoothstep(14.,32.,reach);
    if(wash<=0.)discard;
    opacity=k>16.5?1.-smoothstep(4.,10.,reach):wash;
  #endif
  if(k<.5){
    #ifdef FIELD_INK
      if(brush.y>4.7&&reach>3.6&&shade>.97)discard;
    #endif
    float n=noise(p*1.32)*.42+noise(p*3.12)*.30+noise(p*12.9)*.28;
    float d=brush.y+(n-.5)*1.14;
    float trail=1.-smoothstep(1.46,2.32,d);
    c=mix(c,dust*(.94+.12*n),trail*.88);
    c+=vec3(.19,.16,.1)*(n-.54);
    // Stagger the joints. Keep the centre of the path quiet for the gold drops.
    #ifdef PAVING
      vec2 row=p*vec2(1.14,1.83);
      row.x+=.5*mod(floor(row.y),2.);
      vec2 cell=abs(fract(row)-.5);
      float joint=smoothstep(.435,.496,max(cell.x,cell.y)+(n-.5)*.08);
      c+=trail*(1.-smoothstep(.035,.23,haze))*(.078*(hash(floor(row))-.5)-.094*joint);
    #else
      c+=vec3(.105,.082,.035)*smoothstep(.65,.81,n)*trail;
      c-=vec3(.082,.071,.041)*smoothstep(.73,.87,n)*smoothstep(1.,1.65,d);
    #endif
    float leaf=noise(p*.19+vec2(time*.036,.01));
    c*=.84+.23*smoothstep(.19,.68,leaf);
    c+=vec3(.065,.052,.016)*smoothstep(.64,.87,leaf);
    float sunfleck=smoothstep(.48,.76,n*.58+leaf*.42);
    c=mix(c*vec3(.46,.54,.72)+vec3(.018,.017,.043),c,shade+(1.-shade)*sunfleck*.43);
    c+=vec3(.055,.047,.014)*sunfleck;
    if(hearth.z>.5){
      vec2 local=p-hearth.xy;
      vec2 leg=abs(local-vec2(-.16,1.93))-vec2(.72,.14);
      float under=1.-smoothstep(.02,.72,length(max(leg,vec2(0.))));
      float stove=1.-smoothstep(1.1,1.86,length(local));
      c=mix(c,vec3(.12,.066,.14),.56*max(stove,under));
      vec2 ember=local-vec2(0.,1.56);
      c+=vec3(.30,.09,.015)*(1.-smoothstep(.16,1.41,length(ember)))*(.88+.12*sin(time*6.));
    }
    c-=vec3(.092,.06,.02)*(1.-smoothstep(1.42,2.13,d))*smoothstep(1.11,1.38,d)*.47;
    #ifdef FIELD_INK
      float shore=d+.24*sin(p.y*1.37+p.x*.77)+.42*(leaf-.5);
      float path=1.-smoothstep(1.24,3.32,shore);
      float stepInk=1.-smoothstep(1.26,3.22,reach+(n-.5)*.61);
      float contact=(1.-shade)*(1.-smoothstep(4.,10.,reach));
      opacity*=max(max(path*.91,stepInk*.82),contact*.65);
      // Two torn, gilded edges. The centre stays calm behind the drops.
      float thread=abs(brush.y-1.62+.091*(n-.5)+.084*sin(p.y+p.x*.74));
      float glint=.5+.5*sin(1.62*time+p.y*.9+p.x*.4);
      float line=1.-smoothstep(.019,.07,thread);
      c+=vec3(.27,.18,.055)*(1.-smoothstep(.03,.37,thread))*glint;
      c=mix(c,vec3(1.,.95,.65),line*(.47+.53*glint)*smoothstep(.24,.46,leaf));
    #endif
  }else if(k>2.5&&k<3.5){
    vec2 v=p*vec2(1.81,9.2);
    float a=noise(v+vec2(.4,time*.59));
    float w=noise(v*.35+vec2(0.,-time*.37));
    c=mix(c,vec3(.48,.93,.87),.31+w*.22);
    c+=vec3(.33,.35,.34)*smoothstep(.71,.87,a*.74+w*.26);
    c+=vec3(.19,.22,.17)*smoothstep(2.01,3.68,brush.y+.52*w);
    c+=vec3(.01,.039,.061)*sin(w*8.+time*.6);
    c+=vec3(.36)*(1.-smoothstep(.024,.09,abs(brush.y+.33*w-3.14)));
    #ifdef FIELD_INK
      opacity*=(1.-smoothstep(2.64,3.98,brush.y+.32*(w-.5)))*.82*(1.-smoothstep(6.,14.,reach));
    #endif
  }else if(k>9.5&&k<10.5){
    float wave=noise(p*vec2(2.2,5.1)+vec2(time*.37,-time*.55));
    float lit=1.-step(.25,abs(hand-brush.y));
    float halo=1.-smoothstep(.44,1.64,distance(p,feet.xz));
    c*=.79+.22*wave+.23*lit;
    c+=vec3(.15,.15,.14)*smoothstep(.53,.71,wave);
    c+=vec3(.31,.24,.19)*halo*(.55+.77*lit);
  }else{
    if(k<4.5||k>10.5){
      // Remove only the front obstruction, never the actor's terrain.
      vec3 ray=feet+vec3(0.,.85,0.)-eye;
      float t=dot(pos-eye,ray)/dot(ray,ray);
      if(t<.97&&pos.y>feet.y-.2){
        float r=distance(eye+ray*t,pos);
        if(r<.83+.20*(1.-t)||t<.12)discard;
      }
    }
    if(k<2.5){
      float m=noise((p+pos.y*.52)*4.7);
      c+=.046*(m-.52);
      if(k>1.5)c+=vec3(.082,.076,.017)*(smoothstep(.44,.65,m)-.5);
    }else if(k<4.5){
      vec2 grain=vec2(p.x+p.y,pos.y);
      if(brush.y>.5)grain=grain.yx;
      grain*=vec2(1.46,15.);
      grain.y+=.77*sin(grain.x*2.2+grain.y*.58);
      c*=.91+.175*noise(grain)+.046*sin(grain.y*3.);
    }else if(k>15.5){
      c+=.04*(noise(p*4.+pos.y)-.5);
    }else if(k>14.5){
      float band=noise(p*.86+pos.y*.54)+noise(p*2.18-pos.y*1.36)*.28;
      c*=.91+.115*smoothstep(.47,.65,band);
      c+=vec3(.038,.037,.024)*smoothstep(.75,.81,band);
    }else if(k>13.5){
      float d=noise((p+vec2(pos.y*.83,-pos.y))*2.65)+.38*noise((p-pos.y*.54)*6.2);
      c*=.92+.124*smoothstep(.43,.55,d);
      c+=vec3(.09,.086,.04)*smoothstep(.85,.92,d);
    }else if(k>12.5){
      float y=brush.y,x=abs(2.*shade-1.);
      float v=y-.42*x;
      float width=.20*(1.-x*x);
      float vein=min(abs(v-.07),abs(v-.37));
      bool tip=x<.34*(1.-abs(y-.69)*3.15);
      if(!tip&&vein>width)discard;
      c*=tip?1.05:(v<.22?.87:1.);
      c+=vec3(.093,.08,.015)*(1.-smoothstep(.0,.035,vein));
    }else if(k>11.5){
      float y=brush.y,x=2.*shade-1.;
      float arch=y*(.54+.46*y);
      float middle=abs(x-.12*arch);
      float inner=abs(abs(x+.09*y)-.55*arch);
      float outer=abs(abs(x-.08*y)-1.42*arch);
      if(middle>.177*(1.-y)&&inner>.236*(.83-y)&&outer>.32*(.62-y))discard;
      c*=middle<.11?1.07:.94;
    }else if(k>10.5){
      c+=vec3(.044,.072,.048)*sin(2.1*time+pos.z*1.3);
      c*=1.-.094*smoothstep(.61,.94,cos(pos.y*86.));
    }else c*=1.+.09*sin(3.*time+pos.x*3.+pos.z);
  }
  #ifdef FIELD_INK
    if(opacity<.012)discard;
  #endif
  gl_FragColor=vec4(mix(c,mist,haze),opacity);
}`;

export function inks(stage:Stage,fieldInk=false){
  const {land,stone,mist}=stage.theme;
  const paved=land==='metro'||land==='keep'||land==='port'||land==='deep';
  const defines=(paved?'#define PAVING\n':'')+(fieldInk?'#define FIELD_INK\n':'');
  const mat=new ShaderMaterial(fieldInk?'寻迹 · 沿路洇色':'寻迹 · 岭上霞光',stage.scene,{vertexSource:vertex,fragmentSource:defines+fragment},{
    attributes:['position','color','uv'],uniforms:['world','viewProjection','time','eye','mist','feet','dust','hand','hearth'],
    needAlphaBlending:fieldInk
  });
  if(fieldInk)mat.forceDepthWrite=true;
  mat.backFaceCulling=false;
  const track=land==='snow'?0xc4dbf2:land==='metro'||land==='deep'?0x898a9a:land==='keep'||land==='port'?0xb1929d:0xedc795;
  mat.setColor3('mist',Color3.FromHexString(mist));
  const dust=mix(track,tint(stone),.18);
  mat.setColor3('dust',Color3.FromInts(dust>>16,dust>>8&255,dust&255));
  return mat;
}

// Painter's coordinates use +Z north. All baked scenery in one strip shares
// one draw call and stores its light and brush type at each vertex.
export class Ink {
  coords:number[]=[];indices:number[]=[];colours:number[]=[];uv:number[]=[];
  kind=1;weight=0;
  ox=0;oy=0;oz=0;s=1;
  place(x=0,y=0,z=0,s=1){this.ox=x;this.oy=y;this.oz=z;this.s=s;}
  vertex([x,y,z]:V,c:number,k=this.kind,w=this.weight,light=1){
    const idx=this.coords.length/3;
    this.coords.push(this.ox+x*this.s,this.oy+y*this.s,-this.oz-z*this.s);
    this.colours.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,light);
    this.uv.push(k,w);
    return idx;
  }
  tri(a:V,b:V,c:V,col:number,tip=col){
    this.indices.push(this.vertex(a,col),this.vertex(b,col),this.vertex(c,tip));
  }
  // Two faces per bent spray. UV.y and colour.a are the local coordinates.
  spray(p:V,q:V,w:number,angle:number,c:number,tip:number,twig=false){
    const u=Math.cos(angle)*w,v=Math.sin(angle)*w,k=twig?13:12;
    const i=this.vertex([p[0]-u,p[1],p[2]-v],c,k,0,0);
    this.vertex([p[0]+u,p[1],p[2]+v],c,k,0,1);
    this.vertex([q[0]+u,q[1],q[2]+v],tip,k,1,1);
    this.vertex([q[0]-u,q[1],q[2]-v],tip,k,1,0);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  quad(a:V,b:V,c:V,d:V,col:number,top=col){
    const i=this.vertex(a,col);this.vertex(b,col);this.vertex(c,top);this.vertex(d,top);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0){
    const u=Math.cos(angle),v=Math.sin(angle);
    const q=(i:number,j:number,k:number):V=>[x+(u*i*w-v*k*d)/2,y+h*j/2,z+(v*i*w+u*k*d)/2];
    const a=q(-1,-1,-1),b=q(1,-1,-1),e=q(-1,-1,1),f=q(1,-1,1);
    const A=q(-1,1,-1),B=q(1,1,-1),E=q(-1,1,1),F=q(1,1,1);
    this.quad(a,b,B,A,shade(c,.89),c);this.quad(e,f,F,E,shade(c,.7),shade(c,.87));
    this.quad(a,e,E,A,shade(c,.74),shade(c,.87));this.quad(b,f,F,B,shade(c,.8),shade(c,.96));
    this.quad(A,B,F,E,shade(c,1.11));this.quad(a,b,f,e,shade(c,.62));
  }
  beam(a:V,b:V,r:number,c:number,tip=r,n=6){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=Math.hypot(x,y,z)||1;
    const u=Math.hypot(x,z)||1;
    const e:V=x||z?[z/u,0,-x/u]:[1,0,0];
    const f:V=[y*e[2]/d,(z*e[0]-x*e[2])/d,-y*e[0]/d];
    const q=(p:V,h:number,l:number):V=>[p[0]+(e[0]*h+f[0]*l),p[1]+f[1]*l,p[2]+(e[2]*h+f[2]*l)];
    const j=this.coords.length/3;
    for(let i=0;i<n;i++){
      const h=Math.cos(tau*i/n),l=Math.sin(tau*i/n),col=shade(c,.89+.14*h-.06*l);
      this.vertex(q(a,h*r,l*r),shade(col,.9));this.vertex(q(b,h*tip,l*tip),col);
      const k=j+i*2,m=j+((i+1)%n)*2;
      this.indices.push(k,k+1,m+1,k,m+1,m);
      if(i>1)this.indices.push(j,k-2,k,j+1,k-1,k+1);
    }
  }
  // A turned profile, from the foot to the crown. Keep the hue of the
  // sunlit ridges and shade the far side towards blue-violet.
  lathe(x:number,y:number,z:number,levels:[number,number,number][],n=10,depth=1,rough=0){
    const j=this.coords.length/3;
    levels.forEach(([h,r,c],l)=>{
      for(let i=0;i<n;i++){
        const a=tau*i/n,s=Math.sin(a),u=Math.cos(a),w=r*(1+rough*Math.sin(i*9.57+l*2.4+x-z));
        this.vertex([x+u*w,y+h,z+s*w*depth],shade(c,.95+.092*u-.081*s));
        if(!l)continue;
        const k=j+l*n+i,m=j+l*n+(i+1)%n;
        // A pole is a fan. Avoid submitting a zero-area second face.
        if(levels[l-1][1])this.indices.push(k-n,m-n,k);
        if(r)this.indices.push(k,m-n,m);
      }
    });
  }
  oval(x:number,y:number,z:number,w:number,h:number,d:number,c:number,n=8,rough=0){
    this.lathe(x,y,z,[[-h,0,shade(c,.55)],[-h*.48,w*.88,shade(c,.79)],[h*.27,w,c],[h*.78,w*.64,shade(c,1.08)],[h,0,shade(c,1.2)]],n,d/w,rough);
  }
  ring(x:number,y:number,z:number,r:number,w:number,c:number,n=28,upright=false){
    const j=this.coords.length/3;
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      for(const v of [r-w,r])this.vertex([x+Math.cos(a)*v,y+(upright?Math.sin(a)*v:0),z+(upright?0:Math.sin(a)*v)],c);
      const k=j+i*2,m=j+((i+1)%n)*2;
      this.indices.push(k,m,m+1,k,m+1,k+1);
    }
  }
  // A strip may span both sides of a valley. Split only the render data
  // so Babylon can cull the slopes behind and alongside the camera.
  tiles(width:number){
    const buckets=new Map<number,Ink>(),refs=new Map<number,Map<number,number>>();
    for(let j=0;j<this.indices.length;j+=3){
      const key=Math.floor((this.coords[3*this.indices[j]]+this.coords[3*this.indices[j+1]]+
        this.coords[3*this.indices[j+2]])/(width*3));
      if(!buckets.has(key)){buckets.set(key,new Ink());refs.set(key,new Map());}
      const ink=buckets.get(key)!,lookup=refs.get(key)!;
      for(let i=0;i<3;i++){
        const v=this.indices[j+i];
        let local=lookup.get(v);
        if(local===undefined){
          local=ink.coords.length/3;lookup.set(v,local);
          ink.coords.push(this.coords[v*3],this.coords[v*3+1],this.coords[v*3+2]);
          ink.uv.push(this.uv[v*2],this.uv[v*2+1]);
          ink.colours.push(this.colours[v*4],this.colours[v*4+1],this.colours[v*4+2],this.colours[v*4+3]);
        }
        ink.indices.push(local);
      }
    }
    return buckets.values();
  }
  flush(name:string,mat:ShaderMaterial){
    const mesh=new Mesh(name,mat.getScene()),data=new VertexData();
    data.positions=this.coords;data.indices=this.indices;data.colors=this.colours;data.uvs=this.uv;
    data.applyToMesh(mesh);mesh.material=mat;mesh.isPickable=false;
    return mesh;
  }
}
