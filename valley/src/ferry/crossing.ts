import type {StarId} from '../characters.ts';
import {isGuest,type Drop} from '../starBook.ts';
import {rainCast} from '../starTales.ts';
import {paperSeal} from '../paperSeals.ts';
import {norm,ease,ramp,star,gleam,tau,folded,letter,type Ink} from './paper.ts';
import {lake,dice,frac,prepareLake} from './lake.ts';

export const voyageSeconds=3.64;
export type Reply=Drop|'sunny';
export const hasLetter=(d:Reply):d is StarId=>d==='sunny'||isGuest(d);
export function fire(d:Reply){
  return hasLetter(d)?'#ffcb54':d==='gold'?'#ef98fc':'#88eaff';
}
function arc(c:Ink,x:number,y:number,w:number,h:number,line:number,color:string){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.lineWidth=Math.max(.75,line);c.strokeStyle=color;c.stroke();
}
function falling(c:Ink,w:number,h:number,shore:number,t:number,d:Reply,j:number,total:number){
  const rich=hasLetter(d),tone=fire(d);
  const hit=total===1?2.16:1.424+1.025*j/(total-1);
  const time=t-hit;
  if(time<-.62||time>.85)return;
  // Striking the lake in order, one meteor for each ticket actually used.
  // Odd and even streaks fan out on opposite sides of the folded paper.
  const side=j%2?-1:1;
  const radius=(j%2?j-1:j)/2;
  const pos=(total===1?0:side*(.097+.077*radius));
  const px=w*(.5+pos),py=shore+(.027+.087*dice(j+7))*h;
  const height=Math.min(h,w*.91),large=rich?1.68:1;
  if(time<=.008){
    const a=ramp((time+.62)/.34),progress=norm(1+time/.62);
    const at=(u:number):[number,number]=>[px+side*(u-1)*height*.27,py+(u-1)*h*.752-.194*h*Math.sin(u*Math.PI)];
    const [x,y]=at(progress);
    c.save();c.globalAlpha=a;c.globalCompositeOperation='lighter';
    const from=at(Math.max(0,progress-.38));
    const shade=c.createLinearGradient(...from,x+1,y+1);
    shade.addColorStop(0,tone+'00');shade.addColorStop(1,tone+'de');
    c.lineCap='round';c.beginPath();c.moveTo(...from);
    for(let i=1;i<=8;i++)c.lineTo(...at(progress-Math.min(progress,.38)*(1-i/8)));
    c.lineWidth=height*.0028*large;c.strokeStyle=shade;c.stroke();
    for(let i=0;i<19;i++){
      const [dx,dy]=at(progress-.32*dice(i+371));
      const q=height*.003*large*(1+dice(i+7));
      star(c,dx+q*7*(dice(i*5+2)-.5),dy,q*.63,q,tone+'c9');
    }
    gleam(c,x,y,height*.063*large,tone);
    star(c,x,y,height*.023*large,height*.036*large,'#ffffe9');
    c.restore();
    return;
  }
  const clear=1-ramp((time-.13)/.69),power=ease(time/.74);
  c.save();c.globalAlpha=clear;
  for(let i=1;i<=3;i++){
    const r=height*large*(.016+.084*power)*i/3;
    arc(c,px,py,r,r*.132,height*.002,tone);
  }
  gleam(c,px,py,height*.11*large,tone);
  for(let k=0;k<9;k++){
    const dx=(dice(j*9+k+1)-.5)*height*.17*power;
    const dy=(.48+.51*dice(j*10+k+32))*height*.103*(1+Number(rich)*.5)*Math.sin(norm(time/.62)*Math.PI);
    const r=height*.005*large;
    star(c,px+dx,py-dy,r*.65,r,tone);
  }
  c.restore();
}
function drops(c:Ink,x:number,y:number,s:number,t:number){
  const u=t-1.014;
  if(u<=0||u>1)return;
  c.save();c.globalAlpha=1-ramp((u-.27)/.68);
  for(let i=0;i<96;i++){
    const speed=dice(i+34),age=u/(.31+speed*.62);
    if(age>=1)continue;
    const flip=i%2?-1:1,r=s*(.003+.028*dice(i+89)**4);
    const ax=x+flip*s*(.62+.42*dice(i+100)+age*(.98*dice(i+9)+.58));
    const ay=y-s*(.11+.69*speed)*4*age*(1-age)+s*.134*Math.sin(i*7);
    c.beginPath();c.ellipse(ax,ay,r,r*(1.19+.96*Math.abs(.5-age)),-flip*(.44+age*2.13),0,tau);
    c.fillStyle=i%5?'#baf6ffcc':'#ffe59fbf';c.fill();
    c.beginPath();c.ellipse(ax,ay-r*.48,r*.58,r*.91,-flip*.49,0,tau);c.fillStyle='#fff';c.fill();
  }
  c.restore();
}
function wake(c:Ink,x:number,y:number,s:number,t:number){
  c.save();
  c.fillStyle='#101d52cc';c.beginPath();c.ellipse(x,y,s*1.21,s*.127,0,0,tau);c.fill();
  const down=t-1.008;
  if(down>=0){
    for(let i=0;i<5;i++){
      const m=frac(down*.84+i*.2);
      c.globalAlpha=.73*(1-m);
      const r=s*(.66+1.91*ease(m));
      arc(c,x-down*s*.17,y+s*.14*m,r,r*.17,s*.009,'#bcf7ff');
      arc(c,x-down*s*.17,y+s*.14*m,r*.946,r*.157,s*.005,'#fffce5');
    }
    const travel=ramp((t-1.06)/1.49);
    for(let j=0;j<78;j++){
      const u=frac(dice(j)*4+t*.59),sign=j%2?-1:1;
      const tail=s*(1+5*travel);
      const start=x+sign*s*.78-u*tail;
      const level=y+u*tail*(sign*.016+.121)-s*.05+Math.cos(u*19.7)*s*.06;
      c.globalAlpha=(1-u)*(.4+.57*dice(j+5));
      c.fillStyle=j%6?'#b5ebff':'#ffe58b';
      c.fillRect(start,level,s*(.026+.093*dice(j+11)),s*.011);
    }
  }
  c.restore();
}

function answer(c:Ink,seal:HTMLCanvasElement,w:number,h:number,t:number,tone:string,mark:boolean,tip:number[]){
  if(t<2.40)return;
  const a=norm((t-2.40)/.67),u=ease(a);
  const size=Math.min(h,w*.82),r=size*(.015+.186*u+.642*ramp((t-3.19)/.56));
  const x=tip[0]*(1-u)+w*.5*u,y=tip[1]*(1-u)+h*.456*u-Math.sin(a*Math.PI)*size*.132;
  c.save();c.globalAlpha=ramp((t-2.4)/.39)*.71;c.fillStyle='#09092d';c.fillRect(0,0,w,h);c.restore();
  gleam(c,x,y,r*3.53,tone);
  c.save();c.translate(x,y);
  for(let i=0;i<46;i++){
    const angle=t*.13+i*tau/46;
    const length=1.3+(i%3===0?2.38:1.54)*dice(i+52)*ramp(a/.83);
    c.save();c.rotate(angle);
    const hue=c.createLinearGradient(0,r*.31,0,r*length);
    hue.addColorStop(0,tone+'aa');hue.addColorStop(1,tone+'00');c.fillStyle=hue;
    c.beginPath();c.moveTo(0,r*.78);c.lineTo(-r*.12,length*r);c.lineTo(r*.14,length*r);c.fill();c.restore();
  }
  c.save();c.rotate(-.93+.91*u+.48*(t-2.92));
  for(const spread of [1,1.061,1.25,1.29])arc(c,0,0,r*spread,r*spread,r*.007,spread===1.25?tone:'#ffeca780');
  for(let j=0;j<36;j++){
    const a=j*tau/36;
    star(c,r*1.062*Math.sin(a),r*1.062*Math.cos(a),r*(j%3?.012:.047),r*(j%3?.012:.074),'#ffeca9');
  }
  c.restore();
  const turn=ramp(a/.84)*tau;
  c.scale(Math.cos(turn),1);
  if(mark)c.drawImage(seal,-1.064*r,-1.064*r,r*2.128,r*2.128);
  else{
    gleam(c,0,0,r*1.5,tone);
    c.rotate(.16);c.lineCap='round';
    for(let i=-5;i<=5;i++){
      c.strokeStyle=i%2?tone:'#fff7df';c.lineWidth=r*.046;
      c.beginPath();c.moveTo(-r*.32,r*(i*.077+.076));c.lineTo(r*.32,r*(i*.077-.076));c.stroke();
    }
    for(const d of [-1,1]){
      c.lineWidth=.14*r;c.strokeStyle='#ffe8ad';
      c.beginPath();c.moveTo(-r*.44,d*.53*r);c.lineTo(r*.44,d*.53*r);c.stroke();
    }
    star(c,.34*r,.127*r,.18*r,.264*r,'#fff');
  }
  c.restore();
  const burst=ease((t-3.18)/.53);
  if(burst>0){
    c.save();c.globalAlpha=burst;
    gleam(c,x,y,h*2.28*burst,'#fff5b9');
    star(c,x,y,w*1.82*burst,h*2.35*burst,'#fffbde');c.restore();
  }
  const white=ramp((t-3.435)/.20);
  if(white>0){
    c.save();c.globalAlpha=white;c.fillStyle='#fff8e8';c.fillRect(0,0,w,h);c.restore();
  }
}



/** Paint the same ticket at arbitrary times for real-time play and frame
 * checks. No state, RNG or draw is queried here. */
export function crossing(canvas:HTMLCanvasElement,focus:StarId,items:readonly Reply[]){
  prepareLake();
  const c=canvas.getContext('2d',{alpha:false});
  const sky=document.createElement('canvas').getContext('2d',{alpha:false});
  const mirror=document.createElement('canvas').getContext('2d');
  // Let launchBoat switch to the CSS performance before scheduling a frame.
  if(!c||!sky||!mirror)throw new Error('纸船画布不可用');
  const delivered=items.find(hasLetter),hue=delivered?rainCast[delivered].colour:fire(items.includes('gold')?'gold':'silk');
  const seal=paperSeal(focus,496),answerSeal=delivered&&delivered!==focus?paperSeal(delivered,468):seal;
  const accent=rainCast[focus].colour;
  return (t:number)=>{
    const width=canvas.clientWidth||900,height=canvas.clientHeight||500;
    const factor=Math.min(devicePixelRatio||1,2.36,Math.sqrt(1670400/(width*height)));
    const w=Math.max(8,Math.round(width*factor)),h=Math.max(8,Math.round(height*factor));
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
    }
    if(sky.canvas.width!==w||sky.canvas.height!==Math.ceil(h*.575)){
      sky.canvas.width=w;sky.canvas.height=Math.ceil(h*.575);
    }
    const size=Math.min(w*.99,h);
    const box=Math.ceil(size*1.11);
    if(mirror.canvas.width!==box){
      mirror.canvas.width=box;mirror.canvas.height=Math.ceil(box*.53);
    }
    const y=lake(c,sky,w,h,t);
    for(const [i,item] of items.entries())falling(c,w,h,y,t,item,i,items.length);
    const start=ramp((t-.484)/.54),sail=ramp((t-1.01)/1.95);
    const dip=t<=1.01?0:Math.exp(-(t-1.01)*2.35)*Math.sin((t-1.01)*12.8)*size*.041;
    const bx=w*.5+size*(-.132*start+.252*sail);
    const by=h*(.465+.324*start-.136*sail)+dip;
    const unit=(.288-.129*sail)*size;
    const yaw=-.064-.363*start+.956*sail;
    const roll=.055-.087*start+dip/size*1.55+.055*sail;
    const tilt=.26+.143*start-.145*sail;
    const drop=ramp((t-.43)/.31);
    c.save();c.globalAlpha=1-ramp((t-.33)/.69);
    const dusk=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.hypot(w,h)*.5);
    dusk.addColorStop(0,'#819bd46e');dusk.addColorStop(.57,'#0e1836bc');dusk.addColorStop(1,'#070f2ce6');
    c.fillStyle=dusk;c.fillRect(0,0,w,h);
    c.restore();
    if(t<.589){
      const scale=size*(.392+.06*ease(t/.362));
      c.save();c.globalAlpha=1-ramp((t-.494)/.095);
      gleam(c,bx,by,scale*1.86,accent);
      letter(c,seal,bx,by,scale,t,accent);
      c.restore();
    }
    if(drop>0){
      const dissolve=ramp((t-.497)/.132)*(1-ramp((t-2.695)/.64));
      const spin=tilt+(1-drop)*1.27;
      c.save();c.globalAlpha=dissolve*ramp((t-.656)/.4);
      const surface=h*(.789-.136*sail);
      if(t>.65){
        wake(c,bx,surface,unit,t);
        // View the underside from below the waterline. Its enamel and gold
        // dissolve into short reflected fragments as the hull rolls past.
        mirror.clearRect(0,0,box,box);
        const base=box*.422+surface-by;
        folded(mirror,seal,box*.5,base,unit,t,yaw,-spin,-roll,accent);
        const step=Math.max(2,Math.round(box/254));
        for(let j=-step*6;j<box*.4;j+=step){
          const v=j/box;
          const surge=Math.sin(j*7.5+t*3.8)*Math.sin(j*.477-t*1.84);
          const dx=(.008+.107*v)*box*surge;
          c.globalAlpha=dissolve*(1-ramp((v+.022)/.395))*(.28+.13*surge);
          c.drawImage(mirror.canvas,0,box*.422-j-step,box,step,bx-box*.5+dx,surface+j*.82,box,step*.82+.7);
        }
      }
      c.restore();
      c.save();c.globalAlpha=dissolve;
      gleam(c,bx,by-unit*.39,unit*1.88,hue);
      const tip=folded(c,seal,bx,by,unit,t,yaw,spin,roll,accent);
      drops(c,bx,surface,unit,t);
      c.restore();
      const light=1-ramp(Math.abs(t-.536)/.235);
      if(light>0){
        c.save();c.globalAlpha=light;
        gleam(c,bx,by,size*.698,'#fff7c1');
        star(c,bx,by,size*1.15,size*.175,'#fffdf2');c.restore();
      }
      answer(c,answerSeal,w,h,t,hue,!!delivered,tip);
    }
  };
}

