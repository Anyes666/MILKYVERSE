import {random,tau,type Theme} from '../base.ts';

export type Pen=CanvasRenderingContext2D;
export type Pigment=string|CanvasGradient;
export function oval(c:Pen,x:number,y:number,rx:number,ry:number,fill:Pigment){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=fill;c.fill();
}
export function glow(c:Pen,x:number,y:number,r:number,colour:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,colour);g.addColorStop(1,colour.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
export function ink(c:Pen,colour:Pigment,width:number){
  c.strokeStyle=colour;c.lineWidth=width;c.stroke();
}
export function thread(c:Pen,x:number,y:number,u:number,v:number,colour:Pigment,width:number){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);ink(c,colour,width);
}
export function facet(c:Pen,x:number,y:number,r:number,colour:string){
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.48,y);c.lineTo(x,y+r);c.lineTo(x-r*.48,y);
  c.closePath();c.fillStyle=colour;c.fill();
}
export function wash(c:Pen,y:number,depth:number,palette:string[]){
  const g=c.createLinearGradient(0,y,0,y+depth);
  palette.forEach((p,i)=>g.addColorStop(i/(palette.length-1),p));
  c.fillStyle=g;return g;
}

function lotus(c:Pen,x:number,y:number,r:number,petal:string){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.ellipse(0,.13,1.35,.32,0,0,tau);
  ink(c,'#94d7fc70',.025);
  oval(c,0,.11,1.02,.28,wash(c,-.16,.57,['#4bafaa','#265368','#172740']));
  for(let i=-2;i<=2;i++)thread(c,0,.054,i*.28,.32-.024*i*i,'#172c4977',.028);
  glow(c,0,-.37,1.35,petal+'69');
  for(const angle of [0,-.68,.68,-1.07,1.07,-.28,.28]){
    c.save();c.rotate(angle);
    const d=Math.abs(angle)<.4&&angle!==0?.67:1;
    c.scale(d,d);
    c.beginPath();c.moveTo(0,.12);
    c.bezierCurveTo(-.32,-.17,-.226,-.46,0,-.94);
    c.bezierCurveTo(.17,-.59,.37,-.28,0,.12);
    c.fillStyle=wash(c,-.93,1.06,['#fff6ce',petal,'#9b567e']);c.fill();
    ink(c,'#ffe7cc96',.019);c.restore();
  }
  oval(c,0,.09,.35,.071,'#ffeda3');c.restore();
}

// A painted panorama, rebuilt only on resize. Keep the middle of the river
// dark and quiet for the two moving threads and for reading the seals.
export function panorama(c:Pen,w:number,h:number,top:number,H:number,t:Theme,seed:number){
  const rand=random(seed),water=top+H*.31,floor=h-water;
  const size=Math.min(w/1.85,H),px=Math.max(.7,size/540);
  c.lineCap='round';
  wash(c,0,water,['#0b112f',t.top,t.horizon]);
  c.fillRect(0,0,w,water+1);
  glow(c,w/2,water,size*.43,t.horizon+'bc');
  for(let i=0;i<130;i++){
    const x=rand()*w,y=rand()*water;
    if(i%9===0)facet(c,x,y,px*(1+rand()*2),'#fffbd5');
    else oval(c,x,y,px*.65,px*.65,'#fffae395');
  }
  // Receding ridges cut the silhouette of the town against the last light.
  for(let layer=0;layer<3;layer++){
    c.beginPath();c.moveTo(0,water);
    const phase=rand()*tau;
    for(let i=0;i<=132;i++){
      const n=i/132;
      const height=(.18+.54*Math.abs(n-.5)+.14*Math.sin(n*17+phase)+.07*Math.cos(47*n)+rand()*.045);
      c.lineTo(n*w,water-size*height*(.32-layer*.09));
    }
    c.lineTo(w,water);c.fillStyle=[t.ink+'40',t.ink+'70','#14213fac'][layer];c.fill();
  }
  wash(c,water,floor,[t.water,'#173957','#14243f','#0c122d']);
  c.fillRect(0,water,w,floor);
  const reflected=c.createLinearGradient(0,water,0,h);
  reflected.addColorStop(0,t.horizon+'88');reflected.addColorStop(1,t.horizon+'00');
  for(let i=0;i<360;i++){
    const d=rand(),x=w/2+(rand()-rand())*(.018+.16*d)*w;
    oval(c,x,water+d*floor,px+rand()*size*.04,px*(.3+.8*d),reflected);
  }
  for(let i=0;i<440;i++){
    const d=rand();
    oval(c,rand()*w,water+floor*d,size*(.004+.045*rand()),px*(.15+.57*d),i%3?t.mist+'30':t.ink+'50');
  }
  for(const sign of [1,-1]){
    c.save();
    if(sign===-1){c.translate(w,0);c.scale(-1,1);}
    for(let i=0;i<23;i++){
      const u=i/23,x=(1-u)*w*.435,y=water+u*u*u*H*.18;
      const s=size*(.018+u*.056)*(.74+.67*rand());
      const wall=i%3?'#18213d':t.ink;
      // Quay, small houses, raised eaves and their broken reflections.
      oval(c,x,y,s*1.35,s*.18,wall);
      if(rand()<.28)continue;
      const floors=(t.land==='keep'&&i%3===0)?3:(i%5===2?2:1);
      for(let j=0;j<floors;j++){
        const n=s*(1-j*.13),roof=y-(j+1)*s*.47;
        c.fillStyle=wall;c.fillRect(x-n*.49,roof,n*.98,s*.51);
        for(let k=-1;k<=1;k++){
          c.fillStyle=rand()>.39?t.gold:'#e79773';
          c.fillRect(x+n*(k*.26-.063),roof+.11*s,.124*n,.19*s);
        }
        c.beginPath();c.moveTo(x-n*.74,roof-n*.065);
        c.quadraticCurveTo(x-n*.45,roof+.04*n,x,roof-.38*n);
        c.quadraticCurveTo(x+n*.43,roof+.04*n,x+n*.74,roof-.065*n);
        c.lineTo(x+n*.48,roof+.065*n);c.lineTo(x-n*.48,roof+.065*n);c.closePath();
        c.fillStyle='#101933';c.fill();
        thread(c,x-.39*n,roof-.097*n,x,roof-.38*n,t.petal+'70',px*.6);
      }
      glow(c,x,y-.2*s,s*.45,t.gold+'70');
      for(let j=0;j<12;j++){
        const z=rand();
        oval(c,x+(rand()-.5)*s,y+s*(z*1.47+.13),s*(.04+.19*rand()),px*.56,z>.5?'#ffcd8766':'#ffecaaa1');
      }
    }
    // Blossom sprays and pendant lamps frame both thumb zones.
    c.save();c.translate(0,top);c.scale(size,size);
    c.beginPath();c.moveTo(-.03,.39);c.bezierCurveTo(.056,.28,.016,.085,.233,.005);
    c.bezierCurveTo(.003,.05,.018,.21,-.06,.21);c.fillStyle='#131831';c.fill();
    for(let n=0;n<8;n++){
      const x=rand()*.23,y=.175-x*.63+rand()*.052;
      thread(c,.01,.18,x,y,'#161a36',.003);
      for(let k=0;k<27;k++){
        const b=x+(rand()-.5)*.11,d=y+(rand()-.5)*.078;
        oval(c,b,d,.003+rand()*.014,.003+rand()*.007,[t.ink,'#634365',t.petal+'c0',t.petal][k%4]);
      }
    }
    for(const [x,y,r] of [[.085,.275,.033],[.181,.171,.019]]){
      thread(c,x,-.4,x,y+r*2.8,'#f9c483',.0016);
      glow(c,x,y,r*2.8,'#ff8864a8');
      oval(c,x,y,r,r*1.17,wash(c,y-r,r*2,['#ec6653','#ffe499','#fc775d']));
      for(const k of [-1,1]){
        thread(c,x-r*.57,y+k*r,x+r*.57,y+k*r,'#51243a',r*.25);
        oval(c,x+k*r*.49,y,r*.066,r*.93,'#ac3f4242');
      }
      facet(c,x,y+r*1.8,r*.38,'#ffdf81');
    }
    c.restore();c.restore();
  }
  // Fade only behind the line of dialogue and the edge controls.
  wash(c,top-size*.1,size*.23,['#09152df2','#0c1836db','#10193700']);
  c.fillRect(0,0,w,top+size*.13);
  const shade=c.createLinearGradient(0,0,w,0);
  for(const [p,a] of [[0,'83'],[.2,'00'],[.8,'00'],[1,'83']] as const)shade.addColorStop(p,'#10152c'+a);
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  for(const sign of [1,-1]){
    c.save();
    if(sign===-1){c.translate(w,0);c.scale(-1,1);}
    const s=Math.min(size,w*.45);
    for(let i=0;i<11;i++){
      const x=rand()*s*.205,y=top+H*(.83+.21*rand()),r=s*(.024+.05*rand());
      oval(c,x,y,r,r*.27,'#0d1830');
      oval(c,x,y-r*.08,r,r*.26,wash(c,y-r*.34,r*.52,['#376175','#142e43']));
    }
    lotus(c,s*.176,top+H*(sign===1?.96:.925),s*.043,t.petal);
    lotus(c,s*.065,top+H*(sign===1?.91:.985),s*.08,t.petal);
    c.restore();
  }
}
