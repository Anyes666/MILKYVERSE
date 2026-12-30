import {tau} from '../base.ts';
import type {Mark} from './rules.ts';
import {facet,glow,ink,oval,thread,wash,type Pen} from './river.ts';

const line='#402741',gold='#ffe69f';
export function words(c:Pen,x:number,y:number,text:string,size:number,colour:string,serif=false){
  c.font=(serif?'bold '+size+'px "STKaiti","KaiTi",serif':'600 '+size+'px "Microsoft YaHei",sans-serif');
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=colour;
  c.fillText(text,x,y);
}
export function ring(c:Pen,x:number,y:number,r:number,colour:string,width:number,f=1){
  c.beginPath();c.arc(x,y,r,-tau/4,(f-.25)*tau);ink(c,colour,width);
}
function seal(c:Pen,x:number,y:number,r:number,icon:Mark|undefined){
  c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=line;
  switch(icon){
    case undefined:
      for(let i=-1;i<=1;i++){
        c.beginPath();c.moveTo(-.88,.45*i);
        c.bezierCurveTo(-.21,.45*i-.44,.21,.45*i+.44,.88,.45*i);ink(c,'#886982',.15);
      }
      break;
    case '花':
      for(let i=0;i<5;i++){
        oval(c,0,-.57,.35,.46,line);c.rotate(tau/5);
      }
      oval(c,0,0,.207,.207,'#fff3bc');
      break;
    case '月':
      c.beginPath();c.arc(0,0,.96,-1.57,.36,true);c.bezierCurveTo(-.15,.67,-.68,-.35,0,-.96);c.fill();
      facet(c,.5,-.43,.37,line);
      break;
    case '星':
      c.beginPath();
      for(let i=0;i<10;i++){
        const a=tau*i/10,d=i%2?.46:1.1;
        c.lineTo(Math.sin(a)*d,-Math.cos(a)*d);
      }
      c.closePath();c.fill();
      break;
    case '雨':
      c.beginPath();c.moveTo(0,-1.06);c.bezierCurveTo(-.12,-.69,-.74,-.27,-.74,.26);
      c.bezierCurveTo(-.74,1.24,.74,1.24,.74,.26);c.bezierCurveTo(.74,-.27,.12,-.69,0,-1.06);c.fill();
      oval(c,-.37,.37,.11,.17,'#fff5cb');
      break;
    case '雪':
      for(let i=0;i<6;i++){
        thread(c,0,0,0,-1,line,.16);
        for(const j of [-1,1])thread(c,0,-.43,.25*j,-.67,line,.15);
        c.rotate(tau/6);
      }
      break;
    case '心':
      c.beginPath();c.moveTo(0,.95);c.bezierCurveTo(-1.94,-.41,-.5,-1.37,0,-.5);
      c.bezierCurveTo(.5,-1.37,1.94,-.41,0,.95);c.fill();
      break;
  }
  c.restore();
}

export function lantern(c:Pen,x:number,y:number,r:number,colour:string,icon:Mark|undefined){
  glow(c,x,y,r*1.95,colour+'ba');
  oval(c,x,y+r*.78,r*1.37,r*.22,'#0819368c');
  oval(c,x,y,r*1.07,r*1.07,'#131937');
  ring(c,x,y,r,colour,r*.12);
  oval(c,x,y,r*.89,r*.89,wash(c,y-r,r*2,['#ffffff','#fffbe3',colour]));
  for(const sign of [-1,1]){
    facet(c,x+sign*r*1.05,y,r*.24,'#fffadf');
    thread(c,x+r*.35,y+r*sign,x-r*.35,y+r*sign,'#31243f',r*.14);
    thread(c,x+r*.32,y+r*sign,x-r*.32,y+r*sign,gold,r*.069);
  }
  seal(c,x,y,r*.66,icon);
}
export function moon(c:Pen,x:number,y:number,r:number,icon:Mark|undefined,different:boolean){
  glow(c,x,y,r*2.6,'#fff4c393');
  ring(c,x,y,r*1.15,'#fffad4b0',r*.025);
  oval(c,x,y,r,r,wash(c,y-r,r*2,['#fffef5','#fff4bf','#ffca83']));
  ring(c,x,y,r,gold,r*.034);
  for(const s of [-1,1]){
    thread(c,x+s*r*1.16,y,x+s*r*2.4,y,gold,r*.022);
    facet(c,x+s*r*1.32,y,r*.21,'#fff5b8');
    facet(c,x+s*r*1.74,y,r*.105,'#fff5b8');
  }
  seal(c,x,y-r*.04,r*.69,icon);
  const font=Math.max(12,r*.51),u=font*2.32,v=y+r*1.31;
  c.beginPath();c.moveTo(x-u,v);c.lineTo(x-u*.78,v-font*.78);c.lineTo(x+u*.78,v-font*.78);
  c.lineTo(x+u,v);c.lineTo(x+u*.78,v+font*.78);c.lineTo(x-u*.78,v+font*.78);c.closePath();
  c.fillStyle=different?'#82294a':'#153753';c.fill();ink(c,gold,1);
  words(c,x,v,different?'接异纹':'接同纹',font,'#fffbe4');
}

export function needle(c:Pen,x:number,y:number,r:number,armed:boolean,golden:boolean,phase:number,t:number){
  const lit=golden||armed;
  const pulse=(.5+.5*Math.sin(t*9));
  glow(c,x,y,r*1.85,lit?'#ffba4180':'#82ecff38');
  oval(c,x,y,r,r,'#0b1c36ce');
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const v=r*(1.16+(lit?.075*pulse:0));
    facet(c,x+v*Math.cos(a),y+v*Math.sin(a),r*(lit?.18:.1),lit?'#fff7cf':'#b8ddec');
  }
  ring(c,x,y,r,'#91bcdf78',r*.036);
  ring(c,x,y,r,lit?gold:'#e3fbff',r*.078,phase);
  if(golden)ring(c,x,y,r*(1+.15*pulse),'#ffea9cdc',r*.037);
  if(armed){
    ring(c,x,y,r*.77,gold,r*.07);
    facet(c,x,y,r*.5,gold);
  }
}
