import {Form,brass,enamel,glow,glass,leaf,oak,plank,stone,weave,gold,cream,mix,curve,gleam,type V} from '../../street/block.ts';
import {groundPoint,type Plot} from './plan.ts';
import type {Valley} from '../../world.ts';

export const ink=0x352e47,beam=0x683c38,honey=0xffcb68,jade=0x388269,clay=0xbf5036,pearl=0xfff1d0;
export const sides=[-1,1],tau=Math.PI*2;
const {cos,sin,PI}=Math;

// Local +Z is the shopfront. Geometry in one Carving shares one vertex
// colour buffer and one material, including glass, brass, pottery and lamps.
export class Carving extends Form{
  readonly plot:Plot;
  readonly near:boolean;
  constructor(p:Plot,near:boolean,low:boolean){
    super(!near||low);this.near=near;this.plot=p;
  }
  foundation(world:Valley){
    const {drop,open,index}=this.plot;
    const stilt=index===31||index===32;
    const width=open?1.09:4.64;
    for(const x of open?[-1.87,1.87]:[0]){
      if(stilt){
        for(const u of [-2,-.7,.7,2])for(const v of [-1,1]){
          this.block([u,-drop*.5,v],[.39,drop+.1,.39],beam,oak);
          this.block([u,-.51,v],[.44,.19,.44],gold,brass);
          this.rod([u,-1.17,v],[u*.65,-.12,v],.1,beam);
        }
      }else{
        this.block([x,-drop/2,0],[width,drop+.08,2.53],0x78616a,stone);
        if(this.near)for(let j=0;j<Math.ceil(drop/.36);j++)for(const v of sides){
          const n=open?2:5+j%2;
          for(let k=0;k<n;k++)this.block([x+width*((k+.5)/n-.5),-.19-.36*j,1.275*v],
            [width/n-.021,.341,.074],mix(0x826670,0xc19b87,.52+.38*sin(1.73*k+j)),stone);
        }
      }
      this.block([x,.064,0],[width+.13,.21,2.73],0xd8b394,stone);
      this.block([x,.192,0],[width+.09,.07,2.67],0xf6d9a9,stone);
    }
    if(!this.near)return;
    // A mixed bed of moss, petals and roots hides the straight stone-to-bank
    // seam on slopes. Each clump has its own terrain elevation.
    for(const s of sides)for(let j=0;j<7;j++){
      const x=s*(j<3?2.33:2.29-.31*(j-3)),z=j<3?.41*j:1.29;
      const at=groundPoint(this.plot,x,z),y=(world.ground(at.x,at.z)-this.plot.y)/this.plot.scale;
      const d=.22+.08*cos(s+j*3.22+index);
      this.ball([x,y,z],[d*1.43,d*1.24,d],0x1e4d4a,8,leaf,0x8eb867);
      if(j%2)this.bloom(x,y+d,z+.13,.16,j===5?this.plot.trim:cream);
      if(j===3&&!open){
        this.block([x*.906,y*.5,1.34],[.184,-y+.31,.133],beam,oak);
        this.ball([x*.906,.14,1.41],[.113,.1,.079],gold,7,brass);
      }
    }
  }
  circle(at:V,r:number,c=gold,t=.044){
    this.tube(curve(this.near?28:14,u=>[at[0]+r*sin(tau*u),at[1]+r*cos(tau*u),at[2]]),t,c,6,brass);
  }
  sun(at:V,r:number,c:number,f=enamel){
    this.rod([at[0],at[1],at[2]-.16],at,r,c,r,this.near?24:14,f);
  }
  dial(at:V,r:number,clock=true){
    this.group(at,[0,0,0],()=>{
      this.sun([0,0,0],r*1.1,ink);
      this.sun([0,0,.05],r,clock?pearl:0x25355d,clock?glow:enamel);
      this.circle([0,0,.065],r,gold,.057*r);
      if(this.near)for(let j=0;j<12;j++)this.group([0,0,.076],[0,0,j*PI/6],()=>{
        this.block([0,r*.81,0],[j%3?.045:.092,r*(j%3?.13:.25),.041],clock?ink:gold,brass);
      });
      if(clock){
        // Only the flower clock is stopped at the time on the receipt.
        const minutes=this.plot.index===12?257:(this.plot.index*127)%720;
        for(const [a,l] of [[-minutes*PI/360,.5],[-minutes*PI/30,.78]])this.group([0,0,.118],[0,0,a],()=>{
          this.rod([0,-r*.16,0],[0,l*r,0],.054,ink,.022);
        });
      }else{
        this.circle([0,0,.106],r*.54,gold,.023);
        gleam(this,[0,0,.143],r*.67,honey);
      }
      this.ball([0,0,.14],[.103,.103,.081],clay,9,brass);
    });
  }
  lamp(x:number,y:number,z:number,r=.21,c=honey){
    this.ball([x,y,z],[r,r*1.38,r],c,10,glow,0xffeda2);
    if(!this.near)return;
    for(const v of sides)this.rod([x,y+v*r,z],[x,y+v*r*1.32,z],r*.75,beam,r*.58,9,brass);
    this.rod([x,y-1.31*r,z],[x,y-2.54*r,z],.025,clay,.057,6,weave);
    this.rod([x,y+r,z],[x,y+r*3,z],.031,beam);
  }
  bloom(x:number,y:number,z:number,r:number,c:number){
    if(!this.near){this.ball([x,y,z],[r,r,.6*r],c,6);return;}
    for(let k=0;k<5;k++)this.group([x,y,z],[0,0,tau*k/5],()=>{
      this.ball([0,.58*r,0],[.36*r,.5*r,.29*r],c,6,leaf,mix(c,pearl,.41));
    });
    this.ball([x,y,z+r*.19],[.4*r,.4*r,.29*r],honey,7,enamel);
  }
  border(x:number,y:number,z:number,w:number,c=0xf76e72){
    this.block([x,y,z],[w,.33,.38],beam,plank);
    this.block([x,y+.148,z],[w+.06,.08,.44],0xbd7757,plank);
    this.ball([x,y+.29,z],[w*.52,.29,.24],0x1d514e,9,leaf,jade);
    if(this.near)for(let i=0;i<Math.ceil(w*3);i++){
      const u=i/Math.ceil(w*3);
      this.bloom(x+(u-.42)*w,y+.48+.118*sin(i*3.71),z+.13,.17+.043*sin(i),i%2?cream:c);
    }
  }
  pane(x:number,y:number,z:number,w:number,h:number,c=honey){
    this.box([x,y,z],[w+.16,h+.16,.12],.14,ink,oak);
    this.box([x,y,z+.061],[w,h,.082],.12,c,c===honey?glow:glass);
    if(!this.near)return;
    this.block([x,y,z+.11],[.068,h,.055],beam,oak);
    this.block([x,y+h*.13,z+.11],[w,.052,.06],beam,plank);
    this.block([x,y-h*.5-.06,z+.05],[w+.27,.1,.28],gold,plank);
  }
  // Swept hip roofs with a shortened ridge, a deep fascia and separate
  // courses. The upturn is applied to both the tiles and the copper edging.
  roof(y:number,h:number,c=this.plot.dye,x=0,w=2.6,d=1.59,ridge=.53){
    const point=(u:number,v:number,s:number):V=>[
      x+w*u*(1-(1-ridge)*v), y+h*(.41*v+.59*v*v)+.19*u**4*(1-v), d*s*(1-v)
    ];
    for(const s of sides){
      const n=this.near?14:6,k=this.near?5:2;
      for(let j=0;j<k;j++){
        const dye=mix(c,ink,.28*(1-j/k)),top=mix(c,cream,.08+.12*j/k);
        for(let i=0;i<n;i++){
          const u=i*2/n-1,b=u+2/n,v=j/k,t=(j+1)/k;
          this.face(point(u,v,s),point(b,v,s),point(b,t,s),point(u,t,s),dye,weave,top);
        }
      }
      this.tri(point(s,0,1),point(s,0,-1),point(s,1,1),c,mix(c,ink,.38),weave);
      this.tube(curve(n,u=>point(2*u-1,0,s)),.106,beam,6,oak);
      this.tube(curve(k,u=>point(s,u,1)),.083,gold,6,brass);
      this.tube(curve(k,u=>point(s,u,-1)),.083,gold,6,brass);
      if(this.near)for(let i=1;i<n;i++){
        this.tube(curve(k,t=>point(2*i/n-1,t,s)),.026,mix(c,cream,.27),5,enamel);
      }
    }
    this.rod([x-ridge*w-.12,y+h,0],[x+ridge*w+.12,y+h,0],.101,gold,.101,8,brass);
    this.block([x,y-.041,0],[w*1.86,.103,d*1.86],beam,oak);
  }
  spire(x:number,y:number,z:number,r:number,h:number,c=this.plot.dye){
    this.lathe([x,y,z],[[0,0],[r,0],[r*.77,.12*h],[r*.37,.46*h],[r*.12,h*.92],[0,h]],c,12,enamel);
    this.rod([x,y-.053,z],[x,y+.053,z],r,gold,r,12,brass);
    this.ball([x,y+h,z],[.126,.18,.126],honey,8,glow);
    if(this.near)for(let i=0;i<8;i++)this.group([x,y,z],[0,i*PI/4,0],()=>{
      this.tube([[0,0,r],[0,.12*h,r*.77],[0,.46*h,r*.37],[0,h,0]],.031,gold,5,brass);
    });
  }
  post(x:number,y:number,z:number,r=.13,c=beam){
    this.rod([x,.21,z],[x,y,z],r,c,r*.85,9,oak);
    if(this.near)for(const t of [.38,y-.17])this.rod([x,t-.11,z],[x,t+.11,z],r*1.33,gold,r*1.33,9,brass);
  }
  house(y:number,c=pearl){
    const {dye,trim,index}=this.plot;
    const frost=index===37,azure=[21,36,43].includes(index),train=index===29;
    const arch=frost||train||index===5;
    const drapes=[18,19,20,45].includes(index);
    if(azure)c=mix(dye,ink,.24);
    if(train)c=0x256274;
    if(index===45)c=0xf4b371;
    if(index===18)c=0xffd7c1;
    this.block([0,.13+y/2,0],[4.22,y-.2,2.15],c,stone);
    for(const s of sides)for(const v of sides)this.post(s*2.06,y,1.075*v,.13,frost?trim:beam);
    this.block([0,y-.15,0],[4.62,.23,2.48],frost?dye:beam,plank);
    this.block([0,.44,0],[4.48,.4,2.36],dye,plank);
    this.block([0,.68,0],[4.49,.082,2.37],gold,brass);
    for(const v of sides){
      this.group([0,0,0],[0,v===1?0:PI,0],()=>{
        for(const s of sides){
          if(azure||index===12){
            this.sun([1.42*s,1.54,1.165],.453,honey,glow);
            this.circle([1.42*s,1.54,1.2],.461,gold,.067);
            if(this.near)for(const tilt of [-.67,.67])this.group([1.42*s,1.54,1.206],[0,0,tilt],()=>{
              this.block([0,0,0],[.059,.93,.051],beam);
            });
          }else if(frost){
            this.box([1.48*s,1.62,1.15],[.412,1.761,.137],.198,honey,glow);
            this.spire(1.48*s,2.38,1.13,.36,.63,trim);
            this.post(1.88*s,y,1.16,.153,pearl);
          }else if(train){
            for(const k of [-1,1])this.pane(1.45*s+.217*k,1.73,1.146,.275,1.13);
          }else this.pane(1.4*s,1.56,1.12,.7,1.12);
          if(!this.near)continue;
          if(drapes){
            this.grid(5,8,(u,v)=>[[s*(1.68+.4*u+.115*sin(PI*v)),2.79-v*1.82,.99+.17*sin(tau*u)+.34],u>.6?trim:dye],weave);
            this.block([s*1.94,1.51,1.426],[.427,.116,.106],gold,brass);
          }
          this.rod([s*2.06,y-.861,1.13],[s*1.19,y-.211,1.13],.067,frost?pearl:beam);
          for(let j=0;j<3;j++)this.block([2.06*s,y-.3+.094*j,1.19],[.28+.117*j,.094,.19+.079*j],j===1?gold:dye,plank);
        }
        if(arch){
          this.box([0,1.31,1.115],[1.88,2.68,.219],.851,frost?dye:ink,oak);
          this.box([0,1.37,1.208],[1.59,2.421,.134],.742,trim,oak);
          this.block([0,.8,1.23],[1.61,1.13,.107],trim,oak);
          this.tube(curve(16,u=>[.817*cos(PI*u),1.82+.81*sin(PI*u),1.283]),.059,gold,6,brass);
          for(const s of sides){
            this.post(.894*s,1.88,1.26,.081,frost?pearl:beam);
            this.pane(.381*s,1.81,1.311,.474,.63);
          }
          this.block([0,1.34,1.341],[.063,2.29,.054],gold,brass);
        }else{
          this.box([0,1.23,1.128],[1.21,2,.21],.28,beam,oak);
          this.box([0,1.23,1.21],[1,1.83,.11],.23,trim,oak);
          if(this.near)this.pane(0,1.64,1.28,.53,.54);
        }
        if(this.near){
          this.ball([.29,1,1.333],[.073,.073,.068],gold,8,brass);
          this.group([2.15,1.62,0],[0,PI/2,0],()=>this.pane(0,0,0,1.07,1.27));
          for(const s of sides)this.block([2.248,.44,.441*s],[.051,.29,.069],gold,brass);
        }
      });
    }
    if(this.near)for(const s of sides){
      if(frost||train){
        this.post(s*1.48,.83,1.33,.104,dye);
        this.lamp(s*1.48,.874,1.36,.149,frost?0xaff7ff:honey);
      }else if(azure){
        for(let j=0;j<4;j++)this.post(s*(.874+.348*j),.91,1.336,.044);
        this.rod([s*.82,.91,1.336],[s*2.04,.91,1.336],.053,gold);
      }else this.border(s*1.46,.56,1.24,1.19,trim);
    }
  }
}

