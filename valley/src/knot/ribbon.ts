import type {CharacterId} from '../characters.ts';
import type {SpellMesh} from '../spellMesh.ts';

type Point={x:number;y:number;z:number};
type Stitch='strike'|'cover';
const {PI,sin,cos}=Math;
const silk=0xfffce6,gold=0xffc350;
const ease=(u:number)=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};

// Dyed edge, contrasting thread, lining. The edge needs to read even in sunlight.
const dye:Record<CharacterId,[number,number,number]>={
  frog:[0x068eac,0x40f5d9,0xc1fff5],mouse:[0x198965,0xb2f54e,0xffef96],
  egg:[0xc26a24,0xffae42,0xffefba],aban:[0x8946dc,0xff84b9,0x8dfbff],
  ember:[0xd52c45,0xff7132,0xffdf68],brook:[0x236ee8,0x3edcff,0xb2fff7],
  gale:[0x008467,0x35e6a8,0xc3ffbd],moss:[0x549715,0xb6ee41,0xffe76a],
  volt:[0x6c35ce,0xdb72ff,0xffdf68],frost:[0x3176d5,0x88edff,0xfbeaff],
  dune:[0xae501a,0xffbc23,0xfff19b],luna:[0x6354c7,0xa998ff,0xffe389],
  sunny:[0x2778e3,0x57e1ff,0xffdc67],eve:[0xda7125,0xffc649,0x91ffda],
  verna:[0x4c18a0,0xb16afa,0xffa4fd],peach:[0xbe326b,0xff759f,0xffced8],
  aster:[0x3238b5,0x828bff,0xffda69],shiori:[0xc52e24,0xff8839,0xffe9b0],
  mio:[0x037e77,0x4ce1bd,0xffdb66],milu:[0x628d28,0xb6eb62,0xffce51],
  serenna:[0x4662c5,0x73d6ff,0xebfdff]
};
const rainbow=[0xff757b,0xffdd58,0x64ffc2,0x75aaff];

/** The drawing frame uses screen-right, world-up and distance towards the
 * camera in rule space. SpellMesh alone performs the final Z conversion. */
class Loom {
  private readonly draw:SpellMesh;
  private readonly curve=new Float32Array(26*3);
  private sx=1;
  private sz=0;
  private x=0;
  private y=0;
  private z=0;
  private size=1;
  private alpha=1;
  private edge=0;
  private thread=0;
  private light=0;
  constructor(draw:SpellMesh){this.draw=draw;}

  paint(id:CharacterId,which:Stitch,o:Point,d:Point,t:number,low:boolean){
    const eye=this.draw.mesh.getScene().activeCamera?.position;
    const ex=eye?eye.x-d.x:0,ez=eye?-eye.z-d.z:-1,len=Math.hypot(ex,ez);
    this.sx=len>.001?-ez/len:1;
    this.sz=len>.001?ex/len:0;
    const colors=dye[id],cover=which==='cover';
    this.edge=colors[0];this.thread=colors[1];this.light=colors[2];
    const pull=ease((t-.59)/.41),open=ease((t-.44)/.15);
    const a=ease(t/.105)*(1-pull);
    if(a<.012)return;
    this.size=1;this.alpha=a;
    for(let s=-1;s<=1;s+=2)this.ribbon(id,o,d,s,t,cover,low,pull);
    if(t<.44)return;
    this.x=d.x;this.y=d.y;this.z=d.z;
    if(cover)this.cradle(open,pull,low);
    else this.cut(open,pull,low);

    // Pin the embroidered charm off the face, on the near fold of the thread.
    const offset=cover?.75:.53;
    this.x+=this.sx*offset+this.sz*.43;
    this.z+=this.sz*offset-this.sx*.43;
    this.y+=(cover?.66:.77)+.18*pull;
    this.size=(cover?.31:.34)*(1.12-.12*open-.24*pull);
    this.charm(id,open+pull);
  }

  private ribbon(id:CharacterId,o:Point,d:Point,s:number,t:number,cover:boolean,low:boolean,pull:number){
    // The tips reach their respective marks together. Once taut, the caster's
    // end comes loose first. The final stitches vanish at the recipient.
    const flight=Math.min(1,t/.44),front=.43*flight+.57*ease(flight),back=pull*.985;
    const dx=d.x-o.x,dy=d.y-o.y,dz=d.z-o.z;
    const length=Math.hypot(dx,dz),lift=Math.min(1.03,.35+.13*length);
    const steps=Math.ceil((low?12:23)*(front-back))+2;
    const tension=1-.38*ease((t-.29)/.15);
    // A side-on camera already sees the full distance. Reduce the lateral
    // curl so the stroke does not fold back on itself on short crossings.
    const curl=1-.79*Math.abs(dx*this.sx+dz*this.sz)/Math.max(length,.001);
    const color=s>0?this.thread:this.light;
    const width=(cover?.134:.111)*(1-.38*pull);
    const curve=this.curve;
    for(let i=0;i<=steps;i++){
      const u=back+(front-back)*i/steps,v=1-u,h=sin(PI*u);
      const twist=PI*(u*2.06-.16)+.48*(1-flight);
      let side,up,near;
      if(cover){
        side=s*(.32*v+.5*u+h*(.32+.34*curl));
        up=h*(lift*.85+s*.16)-.08*v+.06*u;
        near=.42*u-.32*h;
      }else{
        side=s*(.32*v+.72*h*cos(twist)*tension*curl);
        up=h*(.55*lift+s*.59*sin(twist)*tension)-.08*v;
        near=s*h*.29*sin(twist);
      }
      // Signature movement stays inside the same launch and landing poses.
      switch(id){
        case 'frog':up+=.29*h*sin(PI*2*u)**2;break;
        case 'mouse':up-=.28*h;side*=1-.65*h;break;
        case 'egg':up+=.35*h;break;
        case 'aban':up+=s*.28*h*(1-2*u);break;
        case 'ember':up+=.33*h*u;side+=s*.15*h*curl;break;
        case 'brook':up+=.24*h*sin(PI*2*u);break;
        case 'gale':up+=.54*h*v;break;
        case 'moss':up-=.32*h*v;side+=s*.27*h*curl;break;
        case 'volt':up+=.12*h*sin(PI*5*u);break;
        case 'frost':up+=.27*s*h;break;
        case 'dune':up+=.86*h*u;break;
        case 'luna':up+=.18*h;side-=s*.48*h*curl;break;
        case 'sunny':up+=.41*h*sin(PI*2*u)**2;break;
        case 'eve':up+=s*.21*h*cos(PI*u);break;
        case 'verna':up+=s*.38*h;break;
        case 'peach':side+=s*.23*h*sin(PI*4*u)*curl;break;
        case 'aster':side+=s*.32*h*(1-2*u)*curl;up-=h*.23;break;
        case 'shiori':up+=.22*h*sin(PI*3*u);break;
        case 'mio':if(!cover){side=s*(.32*v+.23*h);up=.24*h-.08*v;near=0;}break;
        case 'milu':up+=.49*h*u;break;
        case 'serenna':side+=s*.27*h*curl;up+=.32*h*v;break;
      }
      const j=i*3;
      curve[j]=o.x+dx*u+this.sx*side+this.sz*near;
      curve[j+1]=o.y+dy*u+up;
      curve[j+2]=o.z+dz*u+this.sz*side-this.sx*near;
    }
    // Identical curves in three widths give a dyed selvedge, satin and a
    // fine white filament. Keep the contrasting edge on the low setting.
    for(let pass=0;pass<(low?2:3);pass++){
      for(let j=0;j<=steps*3;j+=3)this.draw.point(curve[j],curve[j+1],curve[j+2]);
      if(pass===0)this.draw.stroke(width*1.56,this.edge,this.alpha*.54,.24,.46,this.thread);
      else if(pass===1)this.draw.stroke(width,color,this.alpha*.94,.25,.55,low?silk:this.light);
      else this.draw.stroke(width*.28,silk,this.alpha*.96,.21,.68);
    }
    if(!low)for(let i=3;i<steps;i+=5){
      const j=i*3,k=.038+.02*sin(23*i/steps-11*t);
      this.draw.glint(curve[j],curve[j+1]+.084,curve[j+2],k,k*1.7,silk,this.alpha*.82);
    }
    const j=steps*3,x=curve[j],y=curve[j+1],z=curve[j+2],tip=(cover?.128:.105)*(1-.55*pull);
    this.draw.glint(x,y,z,tip,tip*1.54,color,this.alpha);
    this.draw.glint(x,y,z,tip*.51,tip,silk,this.alpha);
  }

  private p(u:number,v:number,depth=0){
    this.draw.point(this.x+this.sx*this.size*u+this.sz*depth,this.y+this.size*v,
      this.z+this.sz*this.size*u-this.sx*depth);
  }
  private ink(w:number,c:number,end=c,start=.8,tip=.8,a=1){
    this.draw.stroke(w*this.size,c,this.alpha*a,start,tip,end);
  }
  private flash(u:number,v:number,r:number,c:number,depth=0){
    const x=this.x+this.sx*this.size*u+this.sz*depth,y=this.y+this.size*v;
    const z=this.z+this.sz*this.size*u-this.sx*depth,k=r*this.size;
    this.draw.glint(x,y,z,k*.49,k*1.48,c,this.alpha);
    this.draw.glint(x,y,z,k*1.14,k*.36,c,this.alpha);
    this.draw.glint(x,y,z,k*.28,k*.86,silk,this.alpha);
  }
  private tri(u:number,v:number,b:number,h:number,q:number,k:number,c:number){
    const x=this.x,y=this.y,z=this.z,r=this.size,sx=this.sx*r,sz=this.sz*r;
    this.draw.facet(x+sx*u,y+r*v,z+sz*u,x+sx*b,y+r*h,z+sz*b,x+sx*q,y+r*k,z+sz*q,c,this.alpha);
  }
  private fold(u:number,v:number,b:number,h:number,w:number,c:number,lining:number){
    const x=u+(b-u)*.58,y=v+(h-v)*.58,dx=(v-h)*w,dy=(b-u)*w;
    this.tri(u,v,x+dx,y+dy,b,h,c);
    this.tri(u,v,x-dx,y-dy,b,h,lining);
  }

  private cut(open:number,pull:number,low:boolean){
    const reach=.62+.38*open+.2*pull;
    for(let i=0;i<4;i++){
      const t=.54+i*PI/2,r=reach*(i%2?.71:1.04);
      const u=cos(t)*r,v=sin(t)*r;
      this.p(u*.04,v*.04,.32);this.p(u*.44,v*.44,.41);this.p(u,v,.51);
      this.ink(.137*(1-.45*open),this.thread,this.light,1,.01);
      this.p(u*.06,v*.06,.34);this.p(u*.52,v*.52,.46);this.p(u*1.08,v*1.08,.55);
      this.ink(.045,silk,silk,.92,0);
      if(!low&&i)this.flash(u*1.02-v*.17,v*1.02+u*.17,.077,this.light,.5);
    }
    this.flash(0,0,.32-.15*open,this.light,.52);
  }

  private cradle(open:number,pull:number,low:boolean){
    // Two upturned cuffs with dart-shaped folds. Leave the center open.
    for(let s=-1;s<=1;s+=2){
      const spread=.77+.15*open-.17*pull;
      for(let i=0;i<(low?1:2);i++){
        const k=i*.12;
        this.p(s*(spread+.11),.43-k,.03);
        this.p(s*spread,-.04-k,.31);
        this.p(s*.68,-.29-k,.53);
        this.p(s*.38,-.36-k,.58);
        this.p(s*.08,-.23-k,.6);
        this.ink(i?.036:.13,i?silk:this.thread,this.light,.02,.12);
      }
      for(let i=0;i<3;i++){
        const u=s*(.71+i*.068),v=-.23+.16*i;
        this.fold(u,v,u+s*(.39-.044*i),v+.21+.17*open,.17,this.thread,i===1?silk:this.light);
      }
      this.flash(s*.52,.06,.13,this.light,.43);
    }
  }

  private charm(id:CharacterId,phase:number){
    const c=this.thread,b=this.edge,l=this.light;
    switch(id){
      case 'frog':
        for(let s=-1;s<=1;s++)this.fold(.12*s,-.58,.95*s,s?.39:1,.23,c,silk);
        this.p(-.94,-.36);this.p(0,-.69);this.p(.94,-.36);this.ink(.21,c,l,.02,.02);
        break;
      case 'mouse':
        this.tri(-1,.24,1,.68,-.39,-.18,l);this.tri(-.39,-.18,1,.68,-.18,-.7,b);
        this.tri(-.12,-.13,1,.68,.34,-.69,c);
        this.p(-1,-.55);this.p(-.49,-.37);this.ink(.13,silk,silk,.03,1);
        break;
      case 'egg':
        this.p(-.77,.23);this.p(-.54,-.51);this.p(0,-.8);this.p(.54,-.51);this.p(.77,.23);this.ink(.31,c,l);
        this.p(-.77,.23);this.p(-.38,-.09);this.p(0,.22);this.p(.38,-.09);this.p(.77,.23);this.ink(.15,silk);
        this.flash(.08,.6,.36,gold);
        break;
      case 'aban':
        this.tri(-.82,-.57,0,.89,0,-.57,b);this.tri(.82,-.57,0,.89,0,-.57,l);
        this.p(-.82,-.57);this.p(0,.89);this.p(.82,-.57);this.p(-.82,-.57);this.ink(.14,silk,c);
        this.flash(.36,.31,.37,silk);
        break;
      case 'ember':
        this.fold(-.1,-.86,.27,1.06,.32,b,c);this.fold(-.09,-.8,-.62,.53,.31,c,l);
        this.fold(0,-.78,.61,.24,.22,l,gold);this.flash(0,-.19,.4,silk);
        break;
      case 'brook':
        this.p(-1,-.27);this.p(-.29,-.69);this.p(.43,-.57);this.p(.76,0);this.p(.53,.61);
        this.p(-.06,.77);this.p(-.52,.37);this.p(-.26,0);this.ink(.37,b,l,.02,.15);
        this.flash(.63,.48,.29,silk);
        break;
      case 'gale':
        for(let i=0;i<4;i++)this.fold(-.73+.22*i,-.69+.09*i,.32+.19*i,.96-.33*i,.16,i%2?c:b,l);
        break;
      case 'moss':
        this.fold(0,-.67,-.98,.46,.33,b,c);this.fold(0,-.51,.78,.86,.28,c,l);
        this.p(0,-.99);this.p(0,-.32);this.p(.32,.24);this.ink(.15,silk,l);
        break;
      case 'volt':
        this.p(-.4,-.44);this.p(-.4,.65);this.p(.61,.92);this.p(.61,-.16);this.ink(.19,c,l);
        this.fold(-.99,-.74,-.22,-.33,.34,b,silk);this.fold(.02,-.51,.81,-.06,.34,c,silk);
        break;
      case 'frost':
        for(let i=0;i<6;i++){
          const u=sin(i*PI/3),v=cos(i*PI/3);
          this.fold(0,0,u,v,.14,c,l);
          this.p(.62*u-.18*v,.62*v+.18*u);this.p(.45*u,.45*v);this.p(.62*u+.18*v,.62*v-.18*u);
          this.ink(.09,silk);
        }
        break;
      case 'dune':
        this.p(-.55,-.96);this.p(.25,.36);this.ink(.28,b,l);
        this.p(-.48,.84);this.p(.89,.04);this.ink(.72,c,b,1,1);
        this.p(-.6,.65);this.p(.76,-.15);this.ink(.14,silk);
        break;
      case 'luna':
        for(let i=0;i<=12;i++){const t=1.47+i*.34;this.p(.85*cos(t),.85*sin(t));}
        this.ink(.44,c,l,.01,.01);this.flash(.23,.24,.41,gold);
        break;
      case 'sunny':
        for(let j=0;j<4;j++){
          const r=1.03-.122*j;
          for(let i=0;i<=9;i++){const a=.14+2.86*i/9;this.p(r*cos(a),r*sin(a)-.34);}
          this.ink(.135,rainbow[j],rainbow[j],.36,.36);
        }
        this.fold(0,.29,0,-.84,.33,b,c);this.flash(.11,-.28,.21,silk);
        break;
      case 'eve':
        for(let i=0;i<6;i++){
          const t=i*PI/3+phase*.28;
          this.fold(.24*sin(t),.24*cos(t),sin(t),cos(t),.32,c,i%2?silk:l);
        }
        this.p(-.48,.22);this.p(0,0);this.p(.53,.84);this.ink(.13,b,silk);
        this.flash(0,0,.23,gold);
        break;
      case 'verna':
        this.fold(-.36,-.32,.88,1.02,.11,b,l);
        this.p(-.76,-.81);this.p(-.36,-.32);this.ink(.16,c);
        this.p(-.82,.11);this.p(-.36,-.32);this.p(.13,-.69);this.ink(.18,l,silk,.04,.04);
        this.p(-.64,.97);this.p(-.89,.28);this.p(-.63,-.43);this.p(.17,-.84);this.p(.91,-.53);
        this.ink(.22,b,c,.01,.01);
        break;
      case 'peach':
        for(let s=-1;s<=1;s+=2){
          this.tri(0,0,.9*s,.58,.87*s,-.25,c);
          this.p(0,0);this.p(.71*s,.56);this.p(.94*s,.42);this.p(.88*s,-.25);this.p(0,0);
          this.ink(.16,b,l);
          this.p(.09*s,0);this.p(.32*s,-.58);this.p(.69*s,-.91);this.ink(.26,c,l,.42,.98);
        }
        this.flash(0,0,.32,gold);
        break;
      case 'aster':
        for(let s=-1;s<=1;s+=2){
          this.tri(.13*s,.42,.87*s,.96,.77*s,-.06,b);
          this.tri(0,.48,0,-.69,.92*s,-.19,b);
          this.p(0,.42);this.p(.31*s,.4);this.p(.86*s,.85);this.p(.81*s,.11);
          this.p(.89*s,-.32);this.p(.49*s,-.68);this.p(0,-.74);this.ink(.13,c,silk);
          this.fold(.18*s,-.21,.55*s,.02,.31,gold,silk);
        }
        this.flash(0,.66,.23,l);
        break;
      case 'shiori':
        this.tri(-.94,.59,.94,.59,-.94,-.61,l);this.tri(.94,.59,-.94,-.61,.94,-.61,c);
        this.p(-.94,.59);this.p(-.94,-.61);this.p(.94,-.61);this.p(.94,.59);this.ink(.14,c,silk);
        this.p(-.94,.59);this.p(0,-.14);this.p(.94,.59);this.ink(.18,b);
        this.tri(-.33,.08,0,.22,.02,-.36,b);this.tri(.33,.08,0,.22,-.02,-.36,b);
        this.flash(.77,.45,.29,silk);
        break;
      case 'mio':
        for(let s=-1;s<=1;s+=2){
          this.tri(0,.72,.98*s,-.07,0,-.1,c);
          this.p(0,.72);this.p(.54*s,.58);this.p(.89*s,.23);this.p(.98*s,-.07);
          this.p(.48*s,.04);this.p(0,-.1);this.ink(.14,l,silk);
          this.p(0,.72);this.p(.35*s,.37);this.p(.48*s,.04);this.ink(.1,b);
        }
        this.p(0,.92);this.p(0,-.71);this.p(.18,-.84);this.p(.4,-.68);this.ink(.13,silk,l);
        break;
      case 'milu':
        this.fold(0,.51,0,-.94,.44,gold,l);
        this.p(0,.97);this.p(.08,.59);this.ink(.2,b);
        this.p(-.81,.2);this.p(-.53,.57);this.p(0,.69);this.p(.53,.57);this.p(.81,.2);this.ink(.31,b,c);
        this.p(-.79,.2);this.p(.79,.2);this.ink(.16,c);
        this.flash(0,-.23,.41,silk);
        break;
      case 'serenna':
        for(let s=-1;s<=1;s+=2){
          for(let i=0;i<3;i++)this.fold(.11*s,-.25,(1.13-.1*i)*s,.83-.33*i-.17*phase,.18,b,i%2?c:l);
          this.fold(0,-.12,.48*s,-.91,.22,c,silk);
        }
        this.fold(0,.64,0,-.61,.22,c,silk);this.flash(0,.58,.26,gold);
        break;
    }
  }
}

// Only geometry is shared with the caller. No emitters, timers or per-frame
// material allocations, and no retained scene after the batch is disposed.
const looms=new WeakMap<SpellMesh,Loom>();
export function weave(draw:SpellMesh,id:CharacterId,which:Stitch,origin:Point,dest:Point,t:number,low:boolean):void{
  if(!(t>0&&t<1))return;
  let loom=looms.get(draw);
  if(!loom){loom=new Loom(draw);looms.set(draw,loom);}
  loom.paint(id,which,origin,dest,t,low);
}
