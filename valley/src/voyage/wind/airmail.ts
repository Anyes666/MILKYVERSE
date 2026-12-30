import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {limit,type Canvas,type Point} from '../base.ts';
import {deputy} from '../trail/deputy.ts';
import {Batch,ink,lamp,silk,surf} from './brush.ts';
import type {Wind} from './rules.ts';

function paper(mat:ShaderMaterial){
  const b=new Batch();
  b.block(0,0,.01,.68,.468,.065,ink);
  b.block(0,0,-.008,.634,.414,.049,0xffd771);
  b.tri([-.31,-.2,-.04],[.31,-.2,-.04],[0,.076,-.051],silk,0xf2b352);
  b.tri([-.31,.2,-.044],[.31,.2,-.044],[0,-.075,-.064],0xfffcda,0xffe7aa);
  b.star(0,-.027,-.076,.135,0xe14445,5);
  b.star(0,-.026,-.098,.071,0xffba4a,5);
  for(const s of [-1,1]){
    b.tri([s*.28,.081,.058],[s*.68,.264,.13],[s*.318,-.047,.004],0xfbffff,surf);
    b.tri([s*.27,-.027,.032],[s*.579,.112,.08],[s*.29,-.115,.034],0xfff8d8,lamp);
  }
  return b.mesh('风信 · 晴空寄来水色',mat);
}

// Use the same stationmaster as in 寻迹. Trail ink stores a material key
// in UVs, wind uses vertex alpha. Reset it so the fur is not roof tile.
function postcat(mat:ShaderMaterial){
  const g=deputy();
  for(let i=3;i<g.colours.length;i+=4)g.colours[i]=0;
  return g.flush('小满 · 空中接力',mat);
}

export function airMail(a:Wind,mat:ShaderMaterial){
  const posts=[paper(mat),paper(mat)],flight=paper(mat);
  const cat=a.leg.party.some(c=>c.id==='aster')?postcat(mat):undefined;
  return {
    update(t:number,{x,y,z}:Point){
      const send=limit((a.ticks-a.shieldAt)/37),pop=limit((a.ticks-a.foldAt)/33);
      const swell=Math.sin(Math.PI*pop);
      for(let i=0;i<posts.length;i++){
        const post=posts[i];
        post.setEnabled(a.mail>i);
        if(a.mail<=i)continue;
        const k=.7+.18*swell-.09*i;
        post.scaling.setAll(k);
        post.position.set(x-.85-.61*i-a.vx*.034,y+1.92+.092*Math.sin(t*5.1-i)+.26*swell,-z+.55+i*.16);
        post.rotation.z=.14*Math.sin(t*4-i)-a.vx*.025;
        post.rotation.y=.22*Math.cos(t*4.1-i);
      }
      flight.setEnabled(send<1);
      if(send<1){
        const u=Math.sin(Math.PI*send);
        flight.scaling.setAll((.69+.92*u)*(1-send*send));
        flight.position.set(x-(.85+a.mail*.61)*(1-send),y+1.92+u*.3,-z+.55-3.2*send);
        flight.rotation.z=send*1.15;flight.rotation.x=-.47*u;
      }
      if(cat){
        cat.setEnabled(a.catReady||a.pounce>0);
        if(!cat.isEnabled())return;
        const p=a.pounce?1-a.pounce/56:1,k=Math.sin(p*Math.PI);
        const side=a.pounce?a.wingSide:1;
        const leap=.89+(2.32*side-.89)*k;
        cat.scaling.setAll((.49+.126*k)*(a.catReady?1:limit((1-p)*6)));
        cat.position.set(x+leap-a.vx*.028,y+1.77+.092*Math.sin(t*5.6)+.69*k,-z+.46-.65*k);
        cat.rotation.z=-.092-side*.48*k+.07*Math.cos(t*5.9);
        cat.rotation.y=.23*Math.cos(t*3.4)-.39*side*k;
      }
    },
    dispose(){for(const m of posts)m.dispose();flight.dispose();cat?.dispose();}
  };
}

// Only for ordinary rings. Relay lanterns have their own bearing and
// rescuing a relay is always the more urgent decision.
export function postmark({ctx,top,w,h}:Canvas,a:Wind){
  if(!a.mark||a.mark.kind==='relay')return;
  const scale=limit(h/680,.74,1.1);
  ctx.save();
  ctx.translate(10+scale*68,top+scale*21);ctx.scale(scale,scale);
  ctx.lineWidth=1.15;
  ctx.fillStyle='rgba(17,32,56,.86)';
  ctx.beginPath();ctx.roundRect(-68,-14,136,28,14);ctx.fill();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 14px "Microsoft YaHei", sans-serif';
  for(const s of [1,2]){
    const x=s===1?-48:-10;
    const c=s===1?'#ffe18f':'#8cfce5';
    ctx.beginPath();ctx.arc(x,0,10,0,Math.PI*2);
    ctx.strokeStyle=c;ctx.stroke();
    if(a.fold===s){ctx.fillStyle=c;ctx.fill();}
    ctx.fillStyle=a.fold===s?'#132641':c;ctx.fillText(s===1?'高':'低',x,.6);
  }
  ctx.fillStyle='#fff0c5';ctx.fillText('护 × '+a.mail,35,.6);
  if(w>400){
    ctx.fillStyle=a.letters?'#ffdf79':'#fbe6c6';ctx.fillText(a.letters?'★':'+',-29,0);
  }
  ctx.restore();
}
