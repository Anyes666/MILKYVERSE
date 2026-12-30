// One small sculpt per species. Y is up. Lengths are in units of the flower's
// height or the stone's long radius, before fitting the instance to the slope.
const {sin,cos,PI}=Math,tau=2*PI;
class Sculpt {
 positions:number[]=[];
 colors:number[]=[];
 detail:number[]=[];
 indices:number[]=[];
 point(x:number,y:number,z:number,ink:number,light=1,tint=0,flex=0,nx=0,nz=0){
   this.colors.push((ink>>16)*light/255,((ink>>8)&255)*light/255,(ink&255)*light/255,tint);
   this.detail.push(nx,nz,flex);
   return this.positions.push(x,y,z)/3-1;
 }
 quad(a:number,b:number,c:number,d:number){this.indices.push(a,b,c,b,d,c);}
 // Join two successive closed rings.
 band(first:number,n:number){
   for(let k=0;k<n;k++){
     const a=first+k,b=first+(k+1)%n;
     this.quad(a,b,a+n,b+n);
   }
 }
}

// Two silhouettes. A worn flagstone has a narrow bevel and a slightly
// tilted face. River pebbles rise in three rounder, irregular arcs.
function stone(round:boolean){
 const m=new Sculpt(),n=round?10:7;
 const rings=round?[[1,-.29,.46],[1,.12,.75],[.82,.42,.94],[.53,.57,1.08]]:
   [[1,-.19,.43],[1,.071,.71],[.85,.17,.99]];
 for(let j=0;j<rings.length;j++){
   const [radius,height,value]=rings[j];
   for(let i=0;i<n;i++){
     const a=i*tau/n+.081*sin(i*23),u=cos(a),v=sin(a);
     const r=radius*(1+(round?.067:.14)*sin(4.71*i+2));
     const h=height+r*(round?.07:.054)*sin(a+.82);
     m.point(u*r,h,v*r*(round?.78:.61),0xffffff,value+.044*cos(3*a),1,0,u*r,v*r);
   }
   if(j)m.band((j-1)*n,n);
 }
 const center=m.point(.12,round?.635:.213,-.046,0xfff9ee,1.12,1);
 for(let i=0;i<n;i++)m.indices.push(center,center-n+i,center-n+(i+1)%n);
 return m;
}

// Fold a leaf over a raised central rib. The two sides have different
// values so even edge-on leaves catch the light as the camera turns.
function leaf(m:Sculpt,x:number,y:number,z:number,a:number,len:number,rise:number,width:number,
              tip:number,bend:number,tint=0){
 const u=cos(a),v=sin(a),flex=y>0?y*.55:0;
 const k=m.point(x,y,z,0x24593e,.8,0,flex);
 for(let i=1;i<3;i++){
   const f=i===1?.36:.72,r=width*(i===1?1:.73),h=y+rise*f+bend*sin(f*PI);
   for(let s=-1;s<=1;s++){
     const middle=s===0,ink=i===1?(middle?0x84ad51:0x418048):tip;
     m.point(x+u*len*f-v*s*r,h+(middle?.35*r:0),z+v*len*f+u*s*r,ink,
       middle?1.1:.87+s*.083,i===1?0:tint,flex+f*f*rise*.92,s*v*.38,-s*u*.38);
   }
 }
 m.point(x+u*len,y+rise,z+v*len,tip,1.12,tint,flex+rise);
 m.indices.push(k,k+1,k+2,k,k+2,k+3,k+4,k+5,k+7,k+5,k+6,k+7);
 m.quad(k+1,k+2,k+4,k+5);m.quad(k+2,k+3,k+5,k+6);
}

function stalk(m:Sculpt,x:number,z:number,h:number,r:number){
 for(let j=0;j<3;j++){
   const f=j/2;
   for(let i=0;i<3;i++){
     const a=tau*i/3,s=r*(1-.5*f);
     m.point(x*f*f+cos(a)*s,h*f-(j===0?.075:0),z*f*f+sin(a)*s,
       j===2?0x99b85a:0x478348,j===0?.55:1,0,h*f*f,cos(a),sin(a));
   }
   if(j)m.band(m.positions.length/3-6,3);
 }
}

function blossom(slender:boolean){
 const m=new Sculpt(),x=slender?-.16:.18,z=.082;
 stalk(m,x,z,1,.023);
 for(let j=0;j<5;j++){
   const f=j<3?0:.19+(j-3)*.24;
   leaf(m,x*f*f,f-.013,z*f*f,j*2.4,.34-f*.32,.22+j*.029,.075-f*.06,0xa2c956,.113);
 }
 const n=slender?9:5;
 for(let i=0;i<n;i++){
   const a=tau*i/n+.3,u=cos(a),v=sin(a);
   const radius=(slender?.27:.304)+.023*sin(i*1.43);
   const tilt=.32*v+.16*u+.08*sin(3*a);
   // The lobes fan out from a deep throat, curl up on both sides and
   // finish in two high shoulders with a small notch between them.
   const k=m.point(x,1,z,0xf59a60,.79,.73,1);
   for(let j=1;j<=3;j++){
     const f=j===1?.39:j===2?.81:1;
     const width=(slender?.079:.172)*(j===1?.54:j===2?1:.58);
     const h=1+tilt*f*radius+(slender?.022*sin(f*PI):.10*f);
     for(let s=-1;s<=1;s++){
       const r=f*radius-(j===3&&!s?.017:0);
       m.point(x+r*u-s*v*width,h+Math.abs(s)*width*.24,z+r*v+s*u*width,
         j===1?0xffd9bc:0xfffaed,.95+j*.05-s*.044,j===3?.71:1,1,u*.48,v*.48);
     }
   }
   m.indices.push(k,k+1,k+2,k,k+2,k+3);
   for(let j=k+1;j<=k+5;j++)if(j!==k+3)m.quad(j,j+1,j+3,j+4);
 }
 const heart=m.point(x,1.107,z,0xffed8d,1.15,0,1);
 const cup=m.point(x,.976,z,0x7a8844,.82,0,1);
 for(let i=0;i<10;i++){
   const a=i*tau/10;
   m.point(x+.085*cos(a),1.053+.012*sin(i*4),z+.085*sin(a),i%2?0xf6a52a:0xe67d26,1,0,1);
   const k=cup+1+i,next=cup+1+(i+1)%10;
   m.indices.push(heart,k,next,cup,next,k);
 }
 return m;
}

function grass(plume:boolean){
 const m=new Sculpt();
 for(let j=0;j<(plume?11:7);j++){
   const height=(plume?.46:.68)+.25*cos(j*1.68);
   leaf(m,0,-.07,0,j*2.4,.28+.21*sin(j*3.61),height,plume?.035:.064,0xfff8de,.14,1);
 }
 if(plume){
   // Alternating grains along one bowed stem, bright awns on the outer edge.
   stalk(m,.11,.03,.77,.014);
   for(let i=0;i<=9;i++){
     const f=i/9,a=i*2.4,u=cos(a),v=sin(a),x=.11+.123*f,z=.03,h=.77+.22*f;
     const len=.108-.074*f;
     const k=m.point(x,h,z,0xb88642,1,0,.77+f*.3);
     m.point(x+u*len*.46-v*.028+.034,h+.073,z+v*len*.46+u*.028,0xffe3ac,1,.35,.84+f*.3);
     m.point(x+u*len*.46+v*.028+.034,h+.068,z+v*len*.46-u*.028,0xf7ba63,1,.45,.84+f*.3);
     m.point(x+u*len+.077,h+.14,z+v*len,0xfff6d8,1.1,0,.91+f*.3);
     m.quad(k,k+1,k+2,k+3);
     m.point(x,h,z+.013,0xf5c973,1,0,.77+f*.3);
     if(i)m.quad(k-5,k-1,k,k+4);
   }
 }
 return m;
}

function fern(){
 const m=new Sculpt();
 for(let i=0;i<6;i++){
   const a=i*2.4,u=cos(a),v=sin(a),len=.7+.26*cos(i*4.19),up=.45+.17*sin(i*4.19);
   let prev=-1;
   for(let j=0;j<=7;j++){
     const f=j/7,x=u*f*len,z=v*f*len,y=-.049+up*f+.37*sin(f*2.68),r=.019-.012*f;
     const k=m.point(x-v*r,y,z+u*r,0x518049,.74+f*.49,0,f*.57);
     m.point(x+v*r,y,z-u*r,0xa4c060,.64+f*.47,0,f*.57);
     if(j)m.quad(prev,prev+1,k,k+1);
     prev=k;
     if(j===0)continue;
     for(const s of [-1,1]){
       const l=(.049+.154*sin(f*2.99))*len*s,t=.16-.033*f;
       const q=m.point(x,y,z,0x285d42,.82+f*.39,0,f*.57);
       m.point(x-v*l*.62+u*.034,y+.063,z+u*l*.62+v*.034,0xc8ef8e,.95,.68,f*.6);
       m.point(x-v*l*.62+u*t*.78,y+.044,z+u*l*.62+v*t*.78,0xffffff,.82,1,f*.6);
       m.point(x-v*l+u*t,y+.052,z+u*l+v*t,0xffffff,1.09,.9,f*.65);
       m.quad(q,q+1,q+2,q+3);
     }
   }
 }
 return m;
}

function mushroom(){
 const m=new Sculpt(),n=10;
 // Cream gills, rolled golden lip, umber underpainting, apricot cap.
 const rings=[[.176,-.14,0x594436],[.135,.45,0xf9db99],[.48,.45,0xa06443],
   [.526,.53,0xffe8b2],[.48,.66,0xffc681],[.316,.90,0xffffff]];
 for(let j=0;j<rings.length;j++){
   const [r,h,c]=rings[j];
   for(let i=0;i<n;i++){
     const a=tau*i/n,u=cos(a),v=sin(a),w=r*(1+.07*sin(a*3));
     m.point(u*w+h*.126,h+w*.17*v,v*w,c,j===2&&i%2?.72:1,j>3?1:0,0,u,v);
   }
   if(j)m.band((j-1)*n,n);
 }
 const cap=m.point(.126,1,0,0xffedce,1.2,.7);
 for(let i=0;i<n;i++)m.indices.push(cap,cap-n+i,cap-n+(i+1)%n);
 return m;
}

function moss(){
 const m=new Sculpt();
 // A pincushion colony, with a few copper spore stalks above the scallops.
 for(let j=0;j<5;j++){
   const a=2.4*j,r=.548-.059*j,x=j?.55*cos(a):0,z=j?.46*sin(a):0;
   const k=m.point(x,r*.76,z,0xf7ffae,1.15,.76);
   for(let i=0;i<6;i++){
     const u=cos(i*tau/6+a),v=sin(i*tau/6+a);
     m.point(x+u*r*.81,r*(.38+.095*(i%2)),z+v*r*.81,0xffffff,1,1,0,u,v);
     m.point(x+u*r,-.17,z+v*r,0x34503a,.78,0);
     const b=k+1+2*i,c=k+1+2*((i+1)%6);
     m.indices.push(k,b,c);m.quad(b,c,b+1,c+1);
   }
   if(j>2)continue;
   const tip=.71+.095*j;
   const b=m.point(x-.032,r*.48,z,0x677039);
   m.point(x+.032,r*.48,z,0x86a041);
   m.point(x+.062,tip,z+.071,0xc68937);
   m.point(x+.15,tip+.025,z+.105,0xfdc75e);
   m.point(x+.134,tip+.161,z+.12,0xffdc72);
   m.quad(b,b+1,b+2,b+3);m.indices.push(b+2,b+3,b+4);
 }
 return m;
}

function petal(){
 const m=new Sculpt();
 m.point(-.8,.10,0,0xffd1b8,.83,1);
 for(let j=0;j<3;j++){
   const r=j===0?.33:j===1?.62:.39;
   for(let i=-1;i<=1;i++)m.point(j*.56-.29,.073+.14*i*i+.042*j,j===2?i*r+.08:i*r,
     0xfff5e6,1+.06*i,j===2?.57:1);
 }
 m.indices.push(0,1,2,0,2,3);
 for(const k of [1,2,4,5])m.quad(k,k+1,k+3,k+4);
 return m;
}

export function habitatModels(){
 return {slate:stone(false),pebble:stone(true),grass:grass(false),plume:grass(true),
   rose:blossom(false),star:blossom(true),fern:fern(),cap:mushroom(),moss:moss(),petal:petal()};
}
export type Species=keyof ReturnType<typeof habitatModels>;
