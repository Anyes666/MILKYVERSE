import {type Form,type V,type Pair,brass,cream,enamel,glow,oak,weave,curve,gleam} from '../../block.ts';
import {axis,sides,PI,sin,cos,ink,bronze,honey,gilt,vermilion,screw,coin,arc,relief,star,turned} from './fittings.ts';
import {jade,cocoa,cinnamon,violet} from './station.ts';

function wagon(m:Form,c:number){
  for(const x of [-.178,.178]){
    m.rod([x,.066,-.15],[x,.066,.15],.022,bronze,.022,7,brass);
    for(const z of [-.133,.133]){
      const d:V=[x,.066,z];
      turned(m,d,[[0,-.021],[.064,-.021],[.066,.012],[.062,.022],[0,.022]],ink,enamel,14);
      coin(m,[x,.066,z+.025],.049,honey,brass,.016,12);
      screw(m,[x,.066,z+.03],.024,bronze);
    }
  }
  m.box([0,.13,0],[.532,.083,.341],.038,cocoa,oak);
  m.box([0,.169,0],[.623,.114,.391],.051,c,enamel,.027);
  m.box([0,.209,0],[.662,.056,.413],.023,gilt,brass);
  m.box([0,.235,0],[.629,.024,.407],.01,c,enamel);
  for(const s of sides){
    m.block([.285*s,.156,.012],[.044,.093,.348],bronze,brass);
    screw(m,[.266*s,.164,.197],.019);
    for(const y of [.151,.18])m.block([.142*s,y,.194],[.141,.011,.011],gilt,brass);
  }
  coin(m,[0,.164,.208],.067,bronze,brass,.018,15);
  coin(m,[0,.164,.217],.053,cream,enamel,.013,15);
  star(m,[0,.164,.22],.045,vermilion);
}

export const pivot=.334;
export function teaCar(m:Form){
  wagon(m,vermilion);
  m.rod([0,.242,0],[0,pivot,0],.108,bronze,.064,14,brass);
  m.rod([0,pivot,-.138],[0,pivot,.138],.048,honey,.048,14,brass);
  coin(m,[0,pivot,.158],.036,cocoa,brass,.026,12);
  screw(m,[0,pivot,.164],.022);
}
export function chocolate(m:Form){
  m.group([-.026,0,0],axis,()=>{
    m.lathe(axis,[[0,0],[.184,0],[.251,.033],[.241,.048],[.168,.033],[0,.033]],cream,24,enamel);
    m.lathe(axis,[[.113,.027],[.132,.029],[.154,.061],[.182,.082],[.216,.211],[.216,.335],
      [.204,.361],[.189,.355],[.181,.285],[0,.271]],0xffebbb,26,enamel);
    m.lathe(axis,[[.214,.287],[.221,.3],[.22,.332],[.215,.351]],0xc94b38,26,enamel);
    m.lathe(axis,[[.216,.328],[.217,.342],[.206,.357],[.191,.36]],honey,26,brass);
    m.lathe(axis,[[.182,.289],[.192,.324],[.162,.33],[0,.326]],0x812f23,28,enamel);
    m.tube(curve(22,u=>{
      const r=.146-.073*u,t=8*u-.42;return [r*sin(t),.333,r*cos(t)];
    }),.009,0xfab979,6,enamel);
    for(let i=0;i<7;i++){
      const t=i*2.597;
      m.ball([.163*sin(t),.332,.163*cos(t)],[.016,.009,.017],cinnamon,7,enamel,gilt);
    }
    arc(m,[.225,.208,0],.112,-.412,PI+.647,.032,vermilion,16,enamel);
    arc(m,[.225,.208,.029],.112,-.134,PI+.269,.008,gilt,16,brass);
    coin(m,[0,.19,.221],.094,honey,brass,.063,22);
    coin(m,[0,.19,.227],.082,vermilion,enamel,.011,22);
    m.foil([0,.19,.231],[[-.055,.018],[-.045,.038],[-.021,.041],[0,.024],[.018,.044],[.047,.036],[.053,.014],[.044,-.011],[0,-.052],[-.043,-.009]],cream);
    for(const s of sides){
      m.group([.136*s,.186,.143],[0,.756*s,0],()=>{
        gleam(m,[0,0,.012],.038,cinnamon);
        gleam(m,[.034,.038,.013],.017,honey);
      });
    }
  });
}

export function marshmallow(m:Form){
  // A soft marshmallow settles into the foamed circle. Its lower edge
  // stays submerged even at the highest point of the final bounce.
  m.lathe(axis,[[0,-.042],[.101,-.034],[.123,.005],[.137,.097],[.126,.151],
    [.093,.171],[0,.175]],0xfff6e5,22,weave);
  for(const s of sides){
    m.ball([s*.049,.093,.126],[.014,.022,.009],cocoa,10);
    m.ball([s*.081,.066,.106],[.021,.012,.009],0xff998b,8);
    m.ball([s*.117,.011,.033],[.052,.036,.043],cream,10,weave,0xfffdf1);
  }
  m.tube(curve(7,u=>[.037*(u-.5),.072-.012*sin(u*PI),.138]),.004,cocoa,5);
  for(let i=0;i<4;i++){
    m.group([.079*sin(i*4),.17,.059*cos(i*3.9)],[0,i*.458,0],()=>{
      m.block(axis,[.041,.016,.018],i%2?vermilion:cinnamon);
    });
  }
}

export function steam(m:Form){
  // Vary the ribbon width along the curl. A single thin tube would read
  // as another handle at street distance.
  for(const s of sides){
    m.grid(1,m.low?11:19,(u,v)=>{
      const t=v*6.35+s*.4,r=.001+.021*sin(PI*v);
      return [[s*.046+.038*sin(t)+(u-.5)*r*1.55,.223*v+.023*(s+1),.015*cos(t)],u?0xfff4cd:0xfadcaf];
    },glow);
  }
}

export const dial:V=[-.027,.498,.098];
export function alarm(m:Form){
  wagon(m,jade);
  m.group(dial,axis,()=>{
    const face=0xffedae;
    m.tube(curve(23,u=>{
      const a=5.55*u-.728,r=.132-.089*u;
      return [.281+r*sin(a),-.093-r*cos(a),-.114];
    }),.027,violet,8,enamel);
    m.ball([.281+.043*sin(4.822),-.093-.043*cos(4.822),-.114],[.036,.035,.027],honey,9,brass);
    for(const s of sides){
      m.rod([.124*s,-.19,-.083],[.152*s,-.245,-.083],.032,honey,.044,9,brass);
      m.group([s*.14,.157,-.094],[0,0,-.31*s],()=>{
        const ear:Pair[]=[[-.103,-.023],[.085,-.026],[.048,.132],[.014,.157],[-.012,.158],[-.042,.128]];
        relief(m,axis,ear,.068,violet,enamel,.87);
        m.foil([0,0,.002],[[-.059,.014],[.045,.013],[.006,.12]],0xff9586);
        m.lathe([0,.107,-.007],[[.024,0],[.082,.016],[.087,.031],[.081,.083],[.049,.121],[0,.127]],honey,14,brass);
        m.ball([0,.123,.01],[.032,.036,.032],vermilion,10,enamel);
      });
    }
    turned(m,axis,[[0,-.212],[.161,-.211],[.222,-.157],[.239,-.083],[.234,-.021],[.211,.007],[0,.009]],violet,enamel,26);
    coin(m,[0,0,.022],.204,honey,brass,.036,26);
    coin(m,[0,0,.029],.181,face,enamel,.017,26);
    for(let i=0;i<12;i++){
      m.group(axis,[0,0,PI*i/6],()=>{
        m.block([0,.153,.034],[i%3?.009:.018,i%3?.02:.034,.008],i%3?cocoa:vermilion);
      });
    }
    for(const s of sides){
      m.tube(curve(6,u=>[s*(.033+.062*u),-.046-.018*sin(PI*u),.039]),.007,violet,6);
      m.ball([s*.102,-.073,.037],[.02,.011,.007],0xf88970,8);
      for(const q of sides){
        m.tube([[s*.184,-.045,.026],[s*.249,-.049+q*.015,.026],[s*.28,-.046+q*.029,.021]],.006,violet,5);
      }
    }
    m.rod([0,0,.046],[-.069,.062,.046],.016,violet,.012,8,enamel);
    m.ball([0,-.002,.073],[.022,.016,.013],vermilion,10,enamel);
  });
}
export function minute(m:Form){
  m.rod([0,-.021,0],[0,.122,0],.013,cocoa,.009,8,brass);
  m.foil([0,.108,.007],[[0,.035],[.02,-.009],[0,-.002],[-.02,-.009]],vermilion);
}
