import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Sculpture} from '../voyage/pocket/geometry.ts';
import type {Vec} from '../voyage/pocket/recipe.ts';
import type {ValleyView} from '../render.ts';

const {PI,sin,cos,sqrt}=Math;
const dyes={
  free:Color3.FromHexString('#ed3854'),strike:Color3.FromHexString('#ff7015'),
  cover:Color3.FromHexString('#1396fc'),won:Color3.FromHexString('#ffc32e')
};
const plum='#53203b',gold='#ffbf45',ivory='#fffada',jade='#0e797e';
type Feet={x:number;y:number;z:number};

// RGB is fixed print, the fourth channel admits light through the dyed panes.
// Both faces of each pleat are visible. No transparent sorting at folded edges.
function paper(v:ValleyView){
  const mat=new ShaderMaterial('纸鱼 · 透色',v.scene,{
    vertexSource:`precision highp float;
      attribute vec3 position; attribute vec4 color;
      uniform mat4 worldViewProjection; uniform vec3 dye; uniform float flash,glow;
      varying vec3 ink;
      void main(){
        vec3 base=min(vec3(1.),color.rgb+color.a*dye);
        ink=mix(base,vec3(1.,1.,.82),flash*max(color.a,base.r)*.6+glow*color.a);
        gl_Position=worldViewProjection*vec4(position,1.);
      }`,
    fragmentSource:`precision mediump float;varying vec3 ink;
      void main(){gl_FragColor=vec4(ink,1.);}`
  },{attributes:['position','color'],uniforms:['worldViewProjection','dye','flash','glow']});
  mat.backFaceCulling=false;
  return mat;
}

class Paper {
  private xyz:number[]=[];
  private rgba:number[]=[];
  private indices:number[]=[];
  point([x,y,z]:Vec,c:number,dye=0,l=1){
    this.xyz.push(x,y,z);
    this.rgba.push((c>>16)*l/255,(c>>8&255)*l/255,(c&255)*l/255,dye*l);
  }
  grid(n:number,m:number,draw:(i:number,j:number)=>void){
    const start=this.xyz.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      draw(i,j);
      if(!i||!j)continue;
      const k=start+i+j*(n+1);
      this.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  trim(s:Sculpture){
    const start=this.xyz.length/3;
    for(let i=0,j=0;i<s.positions.length;i+=3,j+=4){
      const l=.84+.19*Math.max(0,s.normals[i+1]*.8+s.normals[i+2]*.6);
      this.xyz.push(s.positions[i],s.positions[i+1],s.positions[i+2]);
      this.rgba.push(l*s.colors[j],l*s.colors[j+1],l*s.colors[j+2],0);
    }
    for(const i of s.indices)this.indices.push(i+start);
  }
  make(name:string,mat:ShaderMaterial,parent?:Mesh,origin?:Vec){
    const m=new Mesh('纸鱼 · '+name,mat.getScene());
    m.material=mat;m.isPickable=false;
    m.setVerticesData('position',this.xyz);m.setVerticesData('color',this.rgba,false,4);
    m.setIndices(this.indices);
    if(parent)m.parent=parent;
    if(origin)m.position.set(...origin);
    return m;
  }
}

// The head is a round lantern. The back pinches into a short gilt ferrule.
// Angles start at the crown so the same scale pattern wraps over both flanks.
function hull(z:number,a:number,lift=0):Vec{
  const r=z>.15?sqrt(Math.max(0,1-((z-.15)/.63)**2)):.62+.38*cos((z-.15)*4.25);
  return [(.519*r+lift)*sin(a),(.495*r+lift)*cos(a),z];
}
function body(p:Paper){
  const rings=[-.633,-.59,-.52,-.45,-.38,-.31,-.24,-.17,-.1,-.03,.04,.11,.18,.25,.32,.39,.46,.53,.6,.66,.71,.75,.77,.78];
  p.grid(40,rings.length-1,(i,j)=>{
    const z=rings[j],a=i*PI/20,up=cos(a),inset=i%2?.003:0;
    const l=.91+.09*up+(i%2?.026:0);
    const face=z>.18;
    if(face){
      const r=sqrt(Math.max(0,1-((z-.15)/.63)**2)),light=up*r;
      p.point(hull(z,a,inset*r),light<-.55?0xffaf6a:0xffefbc,0,1+.21*light-.069*r);
    }else if(up<-.65)p.point(hull(z,a,inset),0xffde92,0,l);
    else p.point(hull(z,a,inset),0x260f15,.91,l);
  });
  // The crown is a second piece of paper, cut in a shallow scallop above the eyes.
  p.grid(48,10,(i,j)=>{
    const a=(i/24-1)*1.67,v=j<8?j*.12:j===8?.93:j===9?.98:1;
    const edge=.215+.49*cos(a*.94)**2+.041*cos(a*7)*cos(a);
    const z=.186+(edge-.186)*v,light=(i%2?.92:1)*(.78+.22*cos(a));
    const pos=hull(z,a,.013);
    if(j===10)p.point(pos,0xa33c2a,0,light);
    else if(j===9)p.point(pos,0xffdf70,0,light);
    else p.point(pos,0x210710,.67+.34*sin(v*2.98),light);
  });
  // Staggered cut-paper scales, each with a second, narrower sweep of foil.
  for(let row=0;row<4;row++){
    const z=.205-.175*row;
    for(let k=-3;k<=3;k++){
      const a=(k+.5*(row%2))*PI/5;
      if(Math.abs(a)>2.2)continue;
      p.grid(10,5,(i,j)=>{
        const u=i/5-1,bow=sqrt(1-u*u);
        const v=[0,.52,.58,.84,.94,1][j];
        const pos=hull(z-v*(.11+.131*bow),a+u*PI/10,.012+.026*v);
        const l=.92+.08*cos(a)+.036*bow;
        if(j===5)p.point(pos,0x6f273c,0,l);
        else if(j===4)p.point(pos,0xffdf78,0,l);
        else if(j===2)p.point(pos,0x864325,.57,l);
        else p.point(pos,j===0?0x140b27:0x30131a,j===0?.52:1,l);
      });
    }
  }
  const bands:[number,number,number][]=[
    [.135,.021,0x6b2030],[.146,.045,0xffa427],[.17,.047,0xfff4b1],
    [.18,.041,0x702037],[.19,.04,0x086271],[.225,.039,0x18b2a6],
    [.23,.046,0xfff8ac],[.261,.039,0xffa22d],[.27,.014,0xb6332f]
  ];
  p.grid(40,bands.length-1,(i,j)=>{
    const [z,h,c]=bands[j],a=i*PI/20;
    p.point(hull(z+.035*cos(a*2),a,h),c,0,.94+.07*cos(a));
  });
  p.grid(20,5,(i,j)=>{
    const a=i*PI/10,z=[-.68,-.65,-.635,-.602,-.59,-.56][j],r=[.1,.157,.16,.135,.152,.135][j];
    p.point([sin(a)*r,cos(a)*r,z],[0x8b2840,0xffbc38,0xfff6a3,0x7e1d3a,0xffbc38,0x9b4132][j]);
  });
}

function face(p:Paper){
  const s=new Sculpture(true);
  for(const side of [-1,1]){
    s.nest([side*.241,.066,.693],[-.14,.504*side,0],()=>{
      s.orb('#bd383d',[0,0,0],[.305,.314,.088]);
      s.orb(gold,[0,0,.013],[.29,.3,.089]);
      s.orb(ivory,[0,0,.024],[.248,.27,.091]);
      s.orb('#331830',[-side*.013,.003,.046],[.191,.225,.082]);
      s.orb('#b65d34',[-side*.012,-.061,.077],[.111,.054,.022]);
      s.orb('#ffffff',[-.028,.048,.086],[.067,.071,.019]);
      s.orb(ivory,[.032,.012,.089],[.024,.027,.012]);
    });
    s.orb('#ff8473',[side*.326,-.097,.632],[.181,.077,.048],[.25,side*.792,-side*.09]);
    // Curled whiskers turn back into a bead at each end.
    s.pipe('#d34935',[[side*.169,-.126,.713],[side*.282,-.187,.679],
      [side*.457,-.182,.55],[side*.51,-.081,.433],[side*.478,.005,.431]],.013);
    s.orb(gold,[side*.478,.005,.431],[.069,.07,.07]);
    s.orb('#ed5137',[side*.486,.071,.346],[.047,.068,.065]);
    s.orb('#fc9540',[side*.481,.149,.306],[.042,.045,.045]);
    // Paired cord loops tied to the carrying ring at the crown.
    s.pipe('#c42b30',[[0,.546,.227],[side*.123,.674,.208],[side*.216,.672,.181],
      [side*.213,.601,.19],[side*.12,.568,.226],[side*.033,.574,.235]],.022);
    s.pipe(gold,[[0,.557,.23],[side*.109,.63,.209],[side*.155,.632,.205]],.01);
    s.pipe('#f6563e',[[side*.026,.567,.234],[side*.161,.502,.242],[side*.262,.465,.238]],.019);
    s.orb(gold,[side*.262,.465,.238],[.06,.064,.061]);
  }
  s.orb('#ec4d30',[0,.545,.215],[.142,.163,.137]);
  s.orb(gold,[0,.56,.249],[.118,.126,.116]);
  s.orb(jade,[0,.565,.291],[.081,.085,.066]);
  s.pipe(plum,[[-.135,-.054,.759],[-.099,-.086,.763],[0,-.103,.777],[.099,-.086,.763],[.135,-.054,.759]],.018);
  s.orb('#ea5844',[0,-.124,.761],[.123,.051,.027],[.23,0,0]);
  s.nest([0,.291,.683],[-.74,0,0],()=>{
    s.foil('#bc3030',[0,0,0],[[0,.145],[.124,0],[0,-.107],[-.124,0]],.039);
    s.star(gold,[0,0,.024],.109,.022);
    s.star(ivory,[0,0,.036],.063,.02);
  });
  p.trim(s);
}

// Radiating pleats follow a curved outside edge. Their ridges, gilt border
// and the deep notches in the tips are part of the silhouette.
function fan(p:Paper,n:number,edge:(u:number)=>Vec,bend:Vec){
  const rows=[.02,.15,.36,.55,.71,.76,.84,.88,.95,1];
  p.grid(2*n,rows.length-1,(i,j)=>{
    const u=i/(2*n),v=rows[j],tip=edge(u),fold=i%2?.021:-.016;
    const bow=sin(PI*v)+fold*9*v,len=v*(i%2?1:.952);
    const pt:Vec=[tip[0]*len+bow*bend[0],tip[1]*len+bow*bend[1],tip[2]*len+bow*bend[2]];
    const l=i%2?1.04:.77;
    if(j===0||j===9)p.point(pt,0x94303d,0,l);
    else if(j===8)p.point(pt,0xffcf4f,0,l);
    else if(j===7)p.point(pt,0xfff5b9,0,l);
    else if(j===6)p.point(pt,0x982234,0,l);
    else if(j===5)p.point(pt,0x914c2a,.58,l);
    else if(i===0||i===2*n)p.point(pt,0xffb546,0,l);
    else p.point(pt,j===1?0x27102b:0x2e171f,j===1?.51:1,l);
  });
}
function fin(side:number,mat:ShaderMaterial,body:Mesh){
  const p=new Paper();
  fan(p,7,u=>[side*(.422+.095*sin(PI*u)-.057*u*u),.23-.587*u,-.154-.276*u],[side*.024,-.012,.093]);
  fan(p,4,u=>[side*(.337-.186*u),-.226-.116*u,-.416-.051*u],[side*.09,-.051,0]);
  const s=new Sculpture(true);
  s.orb(jade,[0,0,0],[.19,.216,.209]);
  s.orb(gold,[side*.048,.02,.035],[.146,.157,.142]);
  s.orb(ivory,[side*.072,.032,.058],[.093,.099,.102]);
  p.trim(s);
  return p.make('折扇鳍',mat,body,[side*.486,-.122,.176]);
}
function tail(mat:ShaderMaterial,body:Mesh){
  const p=new Paper();
  for(const s of [-1,1]){
    fan(p,8,u=>[s*(.038+.23*(1-u)**2),s*(.57*(1-u)-.027*u),-.658+.27*u*u-.06*sin(PI*u)],[s*.14,s*.036,0]);
    fan(p,6,u=>[s*(.49-.29*u),.225-.408*u,-.38-.181*sin(PI*u)],[s*.053,.09,0]);
    // Loose streamers under the tail cross in profile, separate in plan.
    p.grid(3,15,(i,j)=>{
      const u=j/15,w=(i/3-.5)*(.027+.091*sin(PI*u));
      p.point([s*(.32*u+.066*sin(u*5)+w),-.255*u-.146*sin(u*5)+w,-u*.718-w*.43],
        i===0||i===3?0xffce53:0xe73243);
    });
  }
  return p.make('燕剪双尾',mat,body,[0,0,-.62]);
}
function tassel(mat:ShaderMaterial,body:Mesh){
  const s=new Sculpture(true),p=new Paper();
  s.lathe('#94352c',[0,0,0],[[0,0],[.113,0],[.127,-.048],[.057,-.075],[.05,-.102],[0,-.106]]);
  s.hoop(gold,[0,-.049,0],.116,.018,[PI/2,0,0]);
  s.orb(jade,[0,-.111,0],[.112,.11,.112]);
  s.post('#d73137',[0,-.11,0],[0,-.303,0],.018,.062);
  s.hoop(gold,[0,-.166,0],.034,.012,[PI/2,0,0]);
  p.trim(s);
  return p.make('小穗',mat,body,[0,-.449,.148]);
}

export class PaperFish{
  private mat:ShaderMaterial;
  private body:Mesh;
  private tail:Mesh;
  private fins:Mesh[];
  private tassel:Mesh;
  constructor(v:ValleyView){
    const mat=this.mat=paper(v),p=new Paper();
    body(p);face(p);
    const crest=new Paper();
    fan(crest,8,u=>[0,.299-.509*u*u,-.116-.566*u],[.082,.051,0]);
    const b=this.body=p.make('镂金锦鳞',mat);
    crest.make('背鳍',mat,b,[0,.438,.152]);
    this.tail=tail(mat,b);this.fins=[fin(-1,mat,b),fin(1,mat,b)];
    this.tassel=tassel(mat,b);
    this.hide();
  }
  update(at:Feet,yaw:number,t:number,flash:number,phase:keyof typeof dyes){
    const b=this.body,beat=t*3.7,kick=flash*cos((1-flash)*6.4);
    b.setEnabled(true);
    this.mat.setColor3('dye',dyes[phase]);this.mat.setFloat('flash',flash);
    this.mat.setFloat('glow',phase==='won'?.197+.175*sin(6*t):0);
    b.position.set(at.x,at.y+1.05+.062*sin(t*2.65)+.113*flash,-at.z);
    // Local nose +Z faces (sin yaw, 0, -cos yaw) in Babylon.
    b.rotation.set(-.191+.042*sin(beat)-.158*kick,PI-yaw+.132*sin(beat*.58),.068*cos(beat*.58)+.16*kick);
    b.scaling.set(1+.113*kick,1+.086*kick,1-.169*kick);
    // Counter the nose lift so the lower lobe clears the water on impact.
    this.tail.rotation.set(.125+.076*cos(beat)+.16*kick,.37*sin(beat-.61)-.4*kick,.41*cos(beat*.57));
    this.tail.scaling.y=1+.083*cos(beat-.41)+.086*flash;
    for(let i=0;i<2;i++){
      const side=2*i-1;
      this.fins[i].rotation.set(.125*sin(beat+.9),side*(-.195+.107*cos(beat)+.171*kick),side*(.23*sin(beat+.3)+.38*kick));
    }
    this.tassel.rotation.set(.21+.16*sin(beat-.57)+.44*kick,0,.24*cos(beat-.37));
  }
  hide(){this.body.setEnabled(false);}
}
