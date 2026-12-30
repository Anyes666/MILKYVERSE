import {tau,type Art,type Canvas,type Mode,type Stage} from '../base.ts';
import {lanternInk} from './inside.ts';
import {create,position,type Loom,type Side} from './rules.ts';
import {facet,glow,ink,oval,panorama,thread,type Pen} from './river.ts';
import {lantern,moon,needle,ring,words} from './seals.ts';
export {lineIndex} from './rules.ts';

const silks=['#ff94b6','#70eeff'];
const sides=[0,1] as const;
const gold='#ffe39f';

function verse(c:Pen,g:Loom,w:number,H:number){
  const {current:f,top,last}=lanternInk(g);
  const {words:text,name,order}=f;
  // A short seal, then the fragment, aligned to the same ribbon in all
  // chapters. Even the widest sentence fits the 568-pixel touch viewport.
  const size=Math.min(31,Math.max(14,H*.047),w*.936/(text.length+name.length+4.35));
  const x=(w-size*(text.length+name.length+3.82))*.5,y=H*.051;
  const colour=[gold,'#9df2ef','#ffb4d3'][f.step];
  const edge=x+size*(3.8+name.length);
  c.save();
  for(let j=0;j<3;j++)facet(c,x+(.31+.53*j)*size,y,size*(j===f.step?.23:.125),j<=f.step?colour:'#6d8797');
  words(c,x+(2.21+name.length*.5)*size,y,name,size*.889,colour);
  thread(c,edge-size*.93,y-size*.34,edge-size*.93,y+size*.34,colour+'bc',size*.075);
  for(let j=0;j<text.length;j++){
    const rank=order[j],u=edge+j*size;
    if(rank<=top){
      const fresh=rank>last&&g.burst&&(g.ticks-g.burst.time)<31;
      if(fresh)glow(c,u,y,size*1.13,colour+'70');
      words(c,u,y,text[j],size*.96,fresh?colour:'#fffff4',true);
    }else if(rank!==order[j-1]){
      thread(c,u-size*.33,y+size*.24,u+size*.33,y+size*.24,rank===top+1?colour:'#bbd9f0aa',size*.078);
      if(rank===top+1)facet(c,u,y-size*.1,size*.2,colour);
    }
  }
  c.restore();
}

function board(c:Pen,g:Loom,w:number,H:number,low:boolean){
  const t=g.ticks/60,s=Math.min(w/1.66,H),r=Math.max(15,s*.062);
  const cx=w/2,spread=Math.min(w*.264,s*.58);
  const river=g.ripple,segments=river.gates.length;
  const row=(u:number)=>H*(.38+.48*u);
  const shore=(side:Side,u:number)=>cx+(side?1:-1)*spread*(.75+.25*u);
  const gateProgress=(gate:number,q:number)=>(q+gate)/segments;
  function point(side:Side,gate:number,q:number){
    const u=gateProgress(gate,q),n=position(river,gate,side,q);
    const x=cx+n*spread*(.75+.25*u);
    // Separate the lanterns at the overpass. Both offsets vanish at each hit.
    const lift=river.gates[gate].cross?Math.sin(Math.PI*q)**2:0;
    const y=row(u)+(side?1:-1)*r*1.13*lift;
    return {x,y};
  }
  // Fireflies, petals and skimming ripples. Derive every movement from sim time.
  for(let i=0;i<(low?19:46);i++){
    const rain=g.leg.chapter===2,snow=g.leg.chapter===10;
    const x=w*((i*.618034+.012*Math.sin(.77*t+i)+1)%1);
    const lift=g.leg.station===7;
    const phase=(i*.83+(rain?(lift?.52:.76):snow?.089:.013)*t)%1;
    const y=H*(.09+(lift?1-phase:phase)*.86);
    if(rain)thread(c,x,y,x-r*.1,y+r*(lift?-.31:.44),lift?'#fff2a796':'#b6e4f280',r*.033);
    else if(snow)oval(c,x,y,r*.073,r*.073,'#e9effcc6');
    else if(i%5===0)oval(c,x,y,r*.13,r*.054,'#ffb7cfa6');
    else facet(c,x,y,r*(.038+.043*(1+Math.sin(t*2+i))),'#fff4b1d0');
  }
  for(const side of sides){
    const root=shore(side,0);
    for(let i=0;i<2;i++){
      c.beginPath();c.ellipse(root,row(0),r*(.8+i*.45),r*(.15+i*.12),0,0,tau);
      ink(c,silks[side]+'ac',r*.032);
    }
    for(let j=0;j<segments;j++){
      c.save();
      c.globalAlpha=j===g.knot?1:j>g.knot?.48:.23;
      const shade=silks[side];
      c.beginPath();
      for(let k=0;k<=48;k++){
        const p=point(side,j,k/48);c.lineTo(p.x,p.y);
      }
      ink(c,'#0b193b79',r*.66);
      ink(c,shade+'28',r*.54);
      ink(c,shade+'66',r*.22);
      ink(c,shade,r*.086);
      c.setLineDash([r*.15,r*.8]);c.lineDashOffset=-t*r;
      ink(c,'#fff9e1',r*.074);
      c.setLineDash([]);
      if(!low)for(const sign of [-1,1]){
        c.beginPath();
        for(let k=0;k<=48;k++){
          const q=k/48,p=point(side,j,q);
          const twist=sign*r*(.18+.16*Math.sin(q*12-t*3))*Math.sin(Math.PI*q);
          c.lineTo(p.x+twist,p.y+twist*.45);
        }
        ink(c,shade+'ae',r*.027);
      }
      c.restore();
    }
  }
  const u=g.mid?.5:1,y=row(u),font=Math.max(13,s*.038);
  for(const side of sides){
    const x=shore(side,u),a=g.armed===side||(g.rescue&&side===g.destination);
    if(g.mid)ring(c,shore(side,1),row(1),r,'#fff9d29c',r*.05);
    needle(c,x,y,r*1.27,a,g.golden,g.phase,t);
    const key=x+(side?1:-1)*r*2.39;
    oval(c,key,y,font*.93,font*.93,a?gold:'#071530cf');
    ring(c,key,y,font*.93,a||g.golden?gold:'#def4ffb7',font*.069);
    words(c,key,y,side?'D':'A',font,a?'#432a3b':'#fff6e0');
  }
  moon(c,cx,H*.192,r*1.42,g.covered==='moon'?undefined:river.moon,g.target.different);
  verse(c,g,w,H);
  for(const side of sides){
    const p=point(side,g.knot,g.phase);
    const wake=1+(t*.82)%1;
    c.beginPath();c.ellipse(p.x,p.y+r*.78,r*wake,r*.27*wake,0,0,tau);
    ink(c,silks[side]+'ae',r*.04);
    lantern(c,p.x,p.y,r,silks[side],g.covered==='lamps'?undefined:river.lamps[side]);
  }
  // A missed pickup stays where it arrived. A new tap is always actionable.
  if(g.phase===1&&g.status==='playing'){
    const n=Math.max(13,s*.038),str=g.rescue?(g.destination?'点右边补接  →':'←  点左边补接'):'点左边或右边补接';
    const ey=y;
    c.lineWidth=4;c.strokeStyle='#10223b';c.font='600 '+n+'px "Microsoft YaHei",sans-serif';
    c.strokeText(str,cx,ey);words(c,cx,ey,str,n,gold);
  }
  const b=g.burst;
  if(b){
    const q=(g.ticks-b.time)/47;
    if(q<1){
      const u=b.mid?.5:1,x=shore(b.side,u),y=row(u);
      c.save();c.globalAlpha=1-q*q;
      ring(c,x,y,r*(1.15+q*1.64),'#fff0aba8',r*.06);
      for(let i=0;i<(low?9:17);i++){
        const a=tau*i/17,d=r*(1+q*(1.2+i%4*.43));
        facet(c,x+Math.cos(a)*d,y+Math.sin(a)*d,r*.14,i%2?gold:'#fff8de');
      }
      const msg=b.perfect?'合拍':'接住了';
      const text=msg+' · '+lanternInk(g).letter;
      const v=y-r*(1.46+q*1.32),n=Math.max(14,s*.046);
      c.font='600 '+n+'px "Microsoft YaHei",sans-serif';c.lineWidth=n*.23;c.strokeStyle='#121934';
      c.strokeText(text,x,v);words(c,x,v,text,n,b.perfect?gold:'#e5fbff');
      c.restore();
    }
  }
}

function paint(g:Loom,{theme,low}:Stage):Art{
  let background:HTMLCanvasElement|undefined,key='';
  return {
    draw(_delta:number,{ctx:c,w,h,top,bottom}:Canvas){
      const H=h-top-bottom;
      if(H<=0||w<=0)return;
      const ratio=Math.min(low?1:1.5,Math.sqrt(2500000/(w*h)),Math.max(1,c.canvas.width/w));
      const id=[w,h,top,H,ratio].join('/');
      if(!background||key!==id){
        background??=document.createElement('canvas');
        background.width=Math.ceil(w*ratio);background.height=Math.ceil(h*ratio);
        const d=background.getContext('2d')!;
        d.scale(ratio,ratio);panorama(d,w,h,top,H,theme,g.leg.seed);
        key=id;
      }
      c.save();c.drawImage(background,0,0,w,h);
      c.translate(0,top);c.lineCap='round';c.lineJoin='round';
      board(c,g,w,H,low);
      c.restore();
    },
    dispose(){if(background){background.width=0;background=undefined;}}
  };
}
export const mode={dimension:2,create,paint} satisfies Mode<Loom>;
