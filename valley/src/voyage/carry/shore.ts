import {tau,type Theme} from '../base.ts';
import {Ink,brass,cedar,cream,hot,ink,lantern,mix,sea,shade,tint,wood,type V} from './studio.ts';

// Little bowls of light are tied to the boundary piles. Their broken
// reflections sit on the same rising surface as the mountain water.
export function waterLight(g:Ink,x:number,y:number,z:number,c:number){
  g.place(x,y,z);
  g.kind=17;
  g.lathe(0,0,0,[[-.09,.28,cedar],[.12,.427,wood],[.19,.449,brass],[.19,0,hot]],9);
  g.oval(0,.38,0,.231,.39,.205,0xffca51);
  g.oval(.067,.337,-.121,.154,.27,.129,cream,7);
  for(let i=0;i<7;i++){
    const at=(a:number,r:number,h:number):V=>[Math.cos(a*tau/7)*r,h,Math.sin(a*tau/7)*r];
    g.tri(at(i,.33,.121),at(i+1,.33,.121),at(i+.5,.542,.512),c,cream);
  }
  g.kind=21;
  for(let i=0;i<10;i++){
    const v=-.39-i*.148,u=.46-i*.029,dx=.154*Math.sin(i*2.61);
    g.quad([dx-u,.073,v],[dx+u,.073,v],[dx+u,.079,v-.073],[dx-u,.079,v-.073],i%2?brass:cream);
  }
  g.kind=1;g.weight=0;g.place();
}

function smoke(g:Ink,x:number,y:number,z:number,s:number){
  g.kind=20;
  for(let i=0;i<7;i++){
    const v=i/6,r=(.106+v*.179)*s;
    g.weight=v*s;
    g.oval(x+s*(.76*v+.124*Math.sin(i*1.44)),y+v*1.51*s,z+.188*v*s,r,.16*s,r*.85,
      mix(0xffeda4,0xd4e6e3,v),6);
  }
  g.kind=1;g.weight=0;
}

export function kitchen(g:Ink,x:number,y:number,z:number,field=false){
  g.place(x,y,z,field?.611:.93);
  g.lathe(0,0,0,[[field?-1.32:-6,2.94,ink],[-1.2,2.75,cedar],[.16,2.61,wood],[.24,2.72,brass],[.29,0,0xb8784f]],9,1.34);
  for(const k of [-1,1]){
    g.box(k*1.72,1.61,0,.17,3.147,.17,cedar);
    g.box(0,3.08,0,3.78,.166,.25,wood);
    g.quad([-1.994,3.413,0],[1.994,3.413,0],[2.15,2.89,k*1.39],[-2.15,2.89,k*1.39],0x2d7183,sea);
    for(let j=-3;j<=3;j++){
      g.kind=2;g.weight=.31;
      g.box(.572*j,2.69,1.37*k,.544,.42,.037,j%2?cream:hot);
      g.kind=1;g.weight=0;
    }
    lantern(g,k*1.68,2.16,-.84,.31,hot);
  }
  g.box(0,.643,-.534,3.219,.784,1.25,cedar);
  g.box(0,1.055,-.534,3.5,.14,1.4,0xefa245);
  for(let i=0;i<3;i++){
    const x=.663*i;
    g.lathe(x,1.12,-.586,[[0,.171,ink],[.28,.31,sea],[.323,.32,cream],[.328,0,brass]],9);
    g.beam([x+.077,1.37,-.56],[x+.22,1.74,-.51],.031,wood);
  }
  g.lathe(-.917,1.12,-.41,[[0,.427,ink],[.541,.527,sea],[.603,.534,cream],[.588,0,brass]],11);
  smoke(g,-.922,1.716,-.421,.65);
  for(const k of [-1,1])g.box(k, .488,-2.034,.941,.618,.42,wood);
  g.place();
}
export function hearth(g:Ink){
  g.box(-1.14,4.29,.839,.78,2.721,.711,0x94574b);
  g.box(-1.14,5.65,.839,.912,.192,.84,cedar);
  smoke(g,-1.14,5.79,.839,1.33);
}

export function cove(g:Ink,theme:Theme,rng:()=>number){
  const green=mix(tint(theme.grass),0x175049,.31),rock=mix(tint(theme.stone),ink,.29);
  for(let i=0;i<9;i++){
    const a=i*tau/9,x=3.94*Math.cos(a),z=5.89*Math.sin(a),r=.6+rng()*.76;
    g.kind=14;
    g.oval(x,-1.26,z,r,1.41+rng()*.67,r*1.46,shade(rock,.79+rng()*.35),6,.145);
    g.oval(x,.04,z,r*.84,.45,r*1.238,green,6,.11);
    for(let k=0;k<4;k++){
      const t=a+k*.731;
      g.spray([x,.23,z],[x+Math.cos(t)*.76,-.72,z+Math.sin(t)*.75],.32,t+1.57,green,shade(green,1.39),true);
    }
    g.kind=1;
    if(i%3===0){
      g.beam([x,.09,z],[x,1.641,z],.067,wood,.059,5);
      lantern(g,x,1.4,z,.296,tint(theme.petal));
    }
  }
}

// Tie festoons along the outside of the footway. Keep the centre line
// open even when the camera is positioned close to the rear carrier.
export function bunting(g:Ink,x:number,y:number,z:number,k:number){
  const tip=(u:number):V=>[x+u*1.19*k,y+2.84-2.92*u*(1-u),z+u*5.89];
  for(let i=0;i<8;i++){
    const a=tip(i/8),b=tip((i+1)/8);
    g.beam(a,b,.023,wood,.023,4);
    if(i%3===1)lantern(g,a[0],a[1]-.34,a[2],.248,i===1?hot:brass);
    else{
      g.kind=2;g.weight=.72;
      g.tri(a,b,[(a[0]+b[0])*.5,a[1]-.563,(a[2]+b[2])*.5],i%2?hot:sea,cream);
      g.kind=1;g.weight=0;
    }
  }
  for(const u of [0,1]){
    const p=tip(u);g.beam([p[0],y-2.1,p[2]],p,.096,cedar,.058);
  }
}

