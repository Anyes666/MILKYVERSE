import type {Clay,Vec,XY} from './recipe.ts';
import {Sculpture} from './geometry.ts';

const tau=2*Math.PI,ink='#132648',lapis='#225583',deep='#123053',teal='#218589',
  sea='#29a8b6',surf='#6bddd3',gold='#f8b548',pale='#ffe298',brass='#a6562b',
  warm='#fff1bc',milk='#fff7df',tile='#d64c43',oak='#8f4232',berry='#892e45';
const flat:Vec=[Math.PI/2,0,0],turn:Vec=[0,0,0];
export const track=1.624;
function band(c:Clay,dye:string,h:number,r:number,w:number){
  c.hoop(dye,[0,h,0],r,w,flat);
}
function around(c:Clay,theta:number,radius:number,y:number,build:()=>void){
  c.nest([radius*Math.sin(theta),y,radius*Math.cos(theta)],[0,theta,0],build);
}
function waves(c:Clay,count:number,r:number,h:number,amp:number,size:number,dye:string){
  c.pipe(dye,Array.from({length:count*10},(_,k)=>{
    const a=k*tau/(count*10);
    return [r*Math.sin(a),h+amp*(Math.sin(count*a)*.85+Math.sin(count*2*a)*.15),r*Math.cos(a)];
  }),size,true,false);
}
function plate(c:Clay,rows:readonly number[],chapter:number,compact:boolean){
  const placed=rows.some(Boolean);
  const district=chapter%3===0?tile:chapter%3===1?sea:'#8b84ce';
  const panel=placed?district:lapis;
  const arch:XY[]=[[-.297,-.154],[-.297,.011],[-.234,.087],[-.086,.093],[0,.154],[.086,.093],[.234,.087],[.297,.011],[.297,-.154]];
  c.foil(placed?gold:'#416693',[0,-.017,0],arch,.051);
  c.foil(panel,[0,-.025,.020],arch.map(([u,v])=>[u*.934,v*.88]),.038);
  if(!compact){
    c.orb(placed?warm:teal,[0,.065,.043],[.074,.074,.021]);
    c.block(placed?brass:deep,[0,-.133,.037],[.49,.031,.022],.008);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.124,dye=rows[i]===1?warm:rows[i]===2?'#b4fff1':ink;
    if(!compact)c.block(deep,[x,-.042,.043],[.102,.146,.023],.011);
    c.block(dye,[x,-.042,.058],[.079,.117,.022],compact?0:.011);
    if(rows[i]&&!compact)c.block(rows[i]===1?gold:surf,[x,-.048,.071],[.086,.019,.008],.001);
  }
}
// A porcelain foot, two concentric rails and the four windows under every eave.
export function stationBowl(answers:readonly number[],compact=false){
  const c=new Sculpture(compact);
  c.lathe(ink,turn,[[0,-1.01],[.81,-1.01],[.91,-.978],[.93,-.884],[.87,-.83],[.79,-.79],[0,-.79]]);
  band(c,gold,-.967,.918,.023);band(c,brass,-.843,.884,.02);
  c.lathe(lapis,turn,[[0,-.88],[.72,-.88],[.945,-.754],[1.16,-.635],[1.37,-.425],[1.52,-.184],[1.55,-.072],[1.51,-.002],[1.41,.006],[1.35,-.105],[0,-.105]]);
  band(c,teal,-.629,1.17,.04);band(c,gold,-.59,1.208,.024);
  if(!compact){
    waves(c,18,1.06,-.70,.022,.015,pale);
    for(let i=0;i<24;i++)around(c,(i+.5)*tau/24,1.204,-.615,()=>{
      c.foil(pale,turn,[[0,-.075],[.029,.008],[0,.068],[-.029,.008]],.038,[.56,0,0]);
    });
  }
  for(let i=0;i<12;i++){
    // The face of each arch follows the curve of the bowl.
    const reply=answers.slice(4*i,4*i+4);
    around(c,i*tau/12,1.429,-.344,()=>c.nest(turn,[.44,0,0],()=>plate(c,reply,i,compact)));
  }
  c.lathe(deep,turn,[[0,-.19],[1.43,-.19],[1.745,-.16],[1.79,-.09],[1.756,-.025],[1.43,.031],[0,-.038]]);
  band(c,gold,-.134,1.776,.027);band(c,pale,-.048,1.775,.016);
  if(!compact){
    for(let k=0;k<60;k++)around(c,k*tau/60,track,-.008,()=>c.block(oak,turn,[.082,.033,.29],0));
  }
  for(const r of [track-.086,track+.086])band(c,gold,.015,r,.021);
  band(c,sea,.023,1.45,.049);band(c,pale,.059,1.42,.019);
  c.lathe(teal,turn,[[0,-.041],[1.37,-.041],[1.42,.018],[1.29,.032],[0,.032]]);
  band(c,surf,.036,1.157,.008);
  c.lathe(sea,turn,[[0,.017],[.974,.017],[1.03,.038],[.92,.043],[0,.043]]);
  band(c,pale,.044,.849,.012);band(c,surf,.053,.704,.017);
  if(!compact){
    for(let j=0;j<3;j++){
      around(c,j*2.1+.712,1.25,.044,()=>{
        for(let i=-2;i<=2;i++){
          const t=i*.086;
          c.orb(i===0?warm:surf,[Math.sin(t)*1.25,0,1.25*(Math.cos(t)-1)],[.083,.018,.029],[0,t,0]);
        }
      });
    }
    // Almost invisible under a keepsake until the platform is turned.
    c.hoop(milk,[-.046,.044,.016],.224,.014,flat);
    c.hoop(teal,[.056,.058,-.014],.204,.017,flat);
  }
  return c;
}
function wheels(c:Clay,x:number,compact:boolean){
  for(const s of [-1,1]){
    const z=s*.119;
    c.post(ink,[x,.113,z-.028],[x,.113,z+.028],.086);
    c.post(gold,[x,.113,z+s*.024],[x,.113,z+s*.037],.061);
    if(!compact){
      c.hoop(brass,[x,.113,z+s*.042],.053,.009);
      c.orb(berry,[x,.113,z+s*.042],[.057,.057,.018]);
    }
  }
}
function panes(c:Clay,x:number,wide:boolean){
  for(const s of [-1,1]){
    const z=s*.138;
    for(const k of wide?[-1,0,1]:[0]){
      const u=x+k*.122;
      c.block(pale,[u,.355,z],[wide?.094:.149,.106,.021],.012);
      c.block(milk,[u-.007,.37,z*1.052],[wide?.042:.094,.041,.015],.01);
      c.block(brass,[u,.297,z*1.038],[wide?.108:.169,.017,.026],.003);
    }
  }
}
export function engineCar(compact=false){
  const c=new Sculpture(compact);
  c.block(berry,[0,.171,0],[.7,.065,.313],.022);
  c.block(gold,[0,.197,0],[.674,.027,.315],.009);
  for(const x of [-.201,.02,.228])wheels(c,x,compact);
  c.post(tile,[-.067,.309,0],[.279,.309,0],.119);
  for(const x of [.023,.236])c.post(gold,[x,.309,0],[x+.027,.309,0],.127);
  c.block(tile,[-.176,.338,0],[.266,.268,.27],.03);
  c.block(oak,[-.177,.456,0],[.34,.074,.364],.036);
  c.block(gold,[-.177,.498,0],[.318,.029,.321],.014);
  c.orb(tile,[-.177,.511,0],[.293,.077,.307]);
  c.block(berry,[.338,.208,0],[.13,.095,.332],.026,[0,0,-.27]);
  c.orb(pale,[.30,.33,0],[.101,.207,.195]);
  c.orb(warm,[.338,.332,0],[.077,.127,.125]);
  c.post(ink,[.185,.402,0],[.185,.533,0],.051,.072);
  c.post(gold,[.185,.527,0],[.185,.565,0],.074);
  c.post(ink,[.185,.557,0],[.185,.568,0],.051);
  panes(c,-.176,false);
  for(const z of [-.125,.125])c.star(pale,[.135,.309,z],.069,.027);
  return c;
}
export function passengerCar(compact=false){
  const c=new Sculpture(compact);
  c.block(deep,[0,.158,0],[.7,.049,.253],.02);
  for(const x of [-.157,.157])wheels(c,x,compact);
  c.block(gold,[0,.209,0],[.524,.039,.292],.015);
  c.block(teal,[0,.322,0],[.499,.231,.269],.022);
  c.block(milk,[0,.43,0],[.57,.048,.308],.018);
  c.orb(tile,[0,.459,0],[.589,.123,.362]);
  panes(c,0,true);
  for(const s of [-1,1])c.block(surf,[.067,.39,s*.16],[.103,.014,.016],.003,[0,0,.28]);
  return c;
}
