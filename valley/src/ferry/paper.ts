/** The letter, hinges, and origami hull share a pinhole camera. Paper is
 * double sided. Turning edge-on hides the cut between the two sets of folds. */
export type Ink=CanvasRenderingContext2D;
type Vertex=[number,number,number];
type XY=[number,number];
type Camera=(p:Vertex)=>XY;
export const tau=Math.PI*2;
export const norm=(v:number)=>Math.max(0,Math.min(1,v));
export function ramp(v:number){const s=norm(v);return s*s*(3-2*s);}
export function ease(v:number){return 1-(1-norm(v))**3;}
export function gleam(c:Ink,x:number,y:number,r:number,col:string){
  if(r<=.1)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const [n,o]of [[0,'cc'],[.11,'85'],[.32,'3a'],[.64,'13'],[1,'00']] as const)g.addColorStop(n,col+o);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function star(c:Ink,x:number,y:number,w:number,h:number,color:string){
  if(h<=0||w<=0)return;
  c.beginPath();c.moveTo(x,y-h);
  c.quadraticCurveTo(x+.035*w,y-.05*h,x+w,y);c.quadraticCurveTo(x+.051*w,y+.033*h,x,y+h);
  c.quadraticCurveTo(x-.035*w,y+.05*h,x-w,y);c.quadraticCurveTo(x-.049*w,y-.033*h,x,y-h);
  c.fillStyle=color;c.fill();
}
function camera(x:number,y:number,size:number,yaw:number,pitch:number,roll:number):Camera{
  const a=Math.cos(yaw),b=Math.sin(yaw),d=Math.cos(pitch),e=Math.sin(pitch);
  const h=Math.cos(roll),k=Math.sin(roll);
  return ([u,v,w])=>{
    const i=u*a+w*b,j=w*a-u*b;
    const z=j*d+v*e,f=size*6/(6-z),l=v*d-j*e;
    return [x+f*(i*h-l*k),y-f*(l*h+i*k)];
  };
}
const between=(a:Vertex,b:Vertex,u:number):Vertex=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
type Fill=string|CanvasGradient;
function artist(c:Ink,project:Camera,unit:number){
  const face=(fold:Vertex[],a:Fill,b?:string,rim='#fff7df88',thick=.004)=>{
    const xy=fold.map(project);
    c.beginPath();
    for(const [i,p] of xy.entries())if(!i)c.moveTo(...p);else c.lineTo(...p);
    c.closePath();
    if(b&&typeof a==='string'){
      const g=c.createLinearGradient(...xy[0],...xy[Math.min(xy.length-1,2)]);
      g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;
    }else c.fillStyle=a;
    c.fill();c.lineJoin='round';
    if(rim){c.strokeStyle=rim;c.lineWidth=Math.max(.68,thick*unit);c.stroke();}
  };
  const stroke=(path:Vertex[],col:string,width=.008)=>{
    const xy=path.map(project);
    c.beginPath();
    for(const [i,p] of xy.entries())if(!i)c.moveTo(...p);else c.lineTo(...p);
    c.strokeStyle=col;c.lineWidth=Math.max(.64,unit*width);c.lineJoin=c.lineCap='round';c.stroke();
  };
  return {face,stroke};
}
function badge(c:Ink,seal:HTMLCanvasElement,f:Camera,p:Vertex,r:number){
  const [x,y]=f(p),[xr,yr]=f([p[0]+r,p[1],p[2]]),[xb,yb]=f([p[0],p[1]-r,p[2]]);
  c.save();c.transform(xr-x,yr-y,xb-x,yb-y,x,y);c.drawImage(seal,-1,-1,2,2);c.restore();
}
export function letter(c:Ink,seal:HTMLCanvasElement,x:number,y:number,s:number,t:number,accent:string){
  const u=ramp((t-.11)/.47);
  const spin=.18*(1-u);
  const f=camera(x,y,s,spin,-.048-1.524*u,.126-.24*u);
  const {face,stroke}=artist(c,f,s);
  const left:Vertex=[-1,.55,0],right:Vertex=[1,.55,0];
  const low:Vertex=[-1,-.55,0],end:Vertex=[1,-.55,0];
  const pearl:Vertex=[0,.084,.011];
  face([left,right,end,low],'#fffce7','#e8cebc','#ad633b',.017);
  face([left,pearl,low],'#fff4e3','#ffdaa3');face([right,end,pearl],'#ffe5bf','#ffe2d4');
  face([low,pearl,end],'#fdf6d7','#ffebb9','#b07f577a');
  const light=accent+'94';
  for(const sign of [-1,1]){
    stroke([[sign*.93,.465,.017],[sign*.93,-.47,.017],[sign*.066,-.47,.017]],'#b98549',.009);
    stroke([[sign*.90,.42,.018],[sign*.90,-.43,.018],[sign*.096,-.43,.018]],'#e0b657',.004);
    for(let j=0;j<5;j++){
      const off=(j+1)*.09;
      const p:Vertex=[sign*(.86-off),-.38,.019];
      const a=.04+.021*Math.cos(j*2);
      face([p,[p[0]+a*sign,-.37,.02],[p[0]+a*1.28*sign,-.37+a,.02],[p[0]+a*.19*sign,-.35,.02]],
        j%2?'#d79e5f':light,undefined,'#d39f66',.003);
    }
    star(c,...f([sign*.83,-.339,.025]),.023*s,.042*s,'#ce985b');
  }
  const h=ramp((t-.24)/.28)*.21;
  const tip:Vertex=[0,.55-.75*Math.cos(h),.034+.75*Math.sin(h)];
  face([left,right,tip],'#fffef6','#ffe8c1','#c99860',.013);
  stroke([[-.86,.492,.04],[.86,.492,.04],between(tip,[0,.55,.041],.106),[-.86,.492,.04]],'#e4b060',.009);
  stroke([[-.77,.46,.05],[.77,.46,.05],between(tip,[0,.55,.06],.175),[-.77,.46,.05]],'#c18d49',.005);
  badge(c,seal,f,between(tip,[0,.55,.09],.22),.296);
}
export function folded(c:Ink,seal:HTMLCanvasElement,x:number,y:number,s:number,t:number,yaw:number,pitch:number,roll:number,accent:string){
  const open=ease((t-.535)/.48);
  const f=camera(x,y,s,yaw,pitch,roll);
  const {face,stroke}=artist(c,f,s);
  // Long triangles open outwards about a shared keel. In the folded state
  // the two flanks are almost coincident. Hold the edge length as they open.
  const phi=.035+open*.822;
  const half=.574*Math.sin(phi),crown=.574*Math.cos(phi);
  const front:Vertex=[0,crown,half],back:Vertex=[0,crown,-half];
  const heel:Vertex=[0,.036,0],L:Vertex=[-1.56,.51,0],R:Vertex=[1.56,.51,0];
  const A:Vertex=[-.892,0,0],B:Vertex=[.892,0,0];
  const nail:Vertex=[0,1.124+.088*(1-open),0],knot:Vertex=[0,.264,.279*open];
  face([back,R,B,heel],'#ffe9d3','#9a5770');
  face([back,heel,A,L],'#fff8cc','#bd7671');
  stroke([L,back,R],'#fffbd4',.013);
  // A folded ridge. The reflected light on the lee side picks up the seal.
  face([nail,A,knot],'#fffce1','#ffc487','#fff9e2');
  face([nail,knot,B],accent,'#fff4d8','#ffdf9d');
  stroke([nail,knot],'#fffef5',.013);
  for(const end of [A,B]){
    stroke([between(nail,end,.074),between(end,nail,.13)],'#b17b3e',.009);
    stroke([between(nail,end,.135),between(end,nail,.08)],'#ffffcf',.006);
  }
  const nearA:Vertex=[-.865,.048,half*.47],nearB:Vertex=[.865,.048,half*.47];
  face([A,nearA,nearB,B],'#bc7342','#ffbf62','#f4ab5b');
  face([front,nearA,L],'#fff7d8','#ffc682','#fff8dc');
  face([front,R,nearB],'#fff6dd','#f5ac63');
  face([front,nearB,nearA],'#fffbe8','#fbe09b');
  // Hand gilded gunwale, pleats, filigree and the maker's mark.
  for(const [tip,foot] of [[L,nearA],[R,nearB]]){
    const layer=(u:number,v:number)=>between(between(front,tip,u),foot,v);
    const strip=(from:number,to:number,colour:string)=>{
      face([layer(0,from),layer(1,from),layer(1,to),layer(0,to)],colour,undefined,'');
    };
    strip(.018,.129,'#b67837');
    strip(.023,.083,'#fbd379');
    strip(.151,.167,'#fdedd0');
    strip(.178,.199,'#ae6344');
    stroke([tip,foot],'#e49849',.012);
    stroke([front,foot],'#f5b85b',.01);
    stroke([layer(.016,0),layer(.016,1)],'#fffde7',.007);
    for(let j=0;j<8;j++){
      const u=.115+j*.108;
      const path=[layer(u-.033,.32),layer(u,.249),layer(u+.033,.32),layer(u,.42)];
      face(path,'#bb753c',undefined,'#ffefd0',.004);
      if(j%3===2)stroke([layer(u,.445),layer(u,.61)],'#e1974f',.006);
    }
    const end=between(foot,front,.14);
    stroke([end,between(heel,front,.196)],'#cd8449',.014);
    stroke([between(foot,front,.223),between(heel,front,.251)],'#ebad4a',.006);
    const stripEnd=between(foot,front,.327);
    for(let k=0;k<4;k++){
      const p=between(stripEnd,between(heel,front,.39),k*.185+.125);
      star(c,...f(p),.022*s,.031*s,'#d79541');
    }
  }
  const pin=between(front,knot,.49);
  pin[1]=.442;pin[2]=half+.049;
  stroke([L,front,R],'#fffbe3',.015);
  badge(c,seal,f,pin,.213);
  if(t>1&&t<2.73){
    const moving=ramp((t-1.52)/.57);
    const [x0,y0]=f(between(nail,R,moving));
    gleam(c,x0,y0,.258*s,'#ffce64');star(c,x0,y0,.115*s,.164*s,'#fffee7');
  }
  return f(nail);
}
