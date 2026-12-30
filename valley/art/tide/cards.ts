// Small party busts and landscape headers. Brushes are shared with Starfall,
// figures come directly from the same travel rigs loaded by the player.
import {draw} from './screen.ts';
import {withSheet,paper,c,rect,oval,path,line,grad,layer,glow,glint,rand,tau,
  around,ridge,bough,clouds,stars,homes,leafDrift,flowers,wood,lantern} from '../starfall/postcards.ts';

const W=1088,H=392;
const cards={
  tide_hammer:{seed:1201,x:-.002,y:.918,span:.315,yaw:-7,wide:.56,y2:.842,angle:17,
    sky:['#5a5e8b','#ff9d69','#ffe5ac'],sea:'#903e48',hill:'#a35158',tint:'#ffca72'},
  tide_swift:{seed:1203,x:.018,y:.938,span:.293,yaw:7,wide:.56,y2:.882,angle:15,
    sky:['#137799','#71d8db','#fff7c7'],sea:'#388998',hill:'#487d8b',tint:'#fcffd4'},
  tide_petal:{seed:1205,x:0,y:.989,span:.282,yaw:9,wide:.54,y2:.924,angle:22,
    sky:['#624e88','#eb9db0','#fff2d1'],sea:'#795296',hill:'#864d81',tint:'#ffd8da'},
  tide_reel:{seed:1207,x:-.008,y:.928,span:.244,yaw:9,wide:.51,y2:.86,angle:13,
    sky:['#193260','#337eb2','#ffcab7'],sea:'#224872',hill:'#34547b',tint:'#89f4f4'}
};
type Id=keyof typeof cards;

function swallow(x:number,y:number,s:number,a:number){
  around(x,y,s,a,()=>{
    path('M-66 -6 L-5 -2 L47 -18 L63 -9 L43 -8 L2 14 L-58 22 L-31 6Z','#fedb98');
    path('M-2 8 L-54 -54 L25 -1 Z','#fffce8');
    path('M-2 8 L30 -2 L-23 54Z','#fff6cf');
    path('M-54 -54 L10 1 L-2 8Z M-23 54 L15 3 L30 -2Z','#cd824d');
    path('M-65 -6 L-3 -2 L-31 5Z','#fffdeb');
    oval(48,-13,1.6,1.6,'#7d5030');
  });
}
function copperStar(x:number,y:number,s:number,a:number){
  around(x,y,s,a,()=>{
    const d='M0 -35 L9 -10 34 -9 14 6 21 32 0 16 -21 32 -14 6 -34 -9 -9 -10Z';
    path(d,'#85383b',7);path(d,grad(-18,-35,16,29,'#fff5ac','#ffbc42','#d06b27'));
    path('M0 -35 L0 1 -34 -9 -9 -10Z M0 1 L21 32 14 6 34 -9Z','#ffdf71');
    oval(0,2,5,5,'#742f36');oval(-1,0,4,4,'#fff4a4');glint(-15,-9,6);
  });
}
function lotus(x:number,y:number,s:number){
  around(x,y,s,0,()=>{
    glow(0,0,89,'#ffb763d7');
    for(let i=0;i<7;i++){
      around(0,0,1,(i-3)*.45,()=>{
        path('M0 2 Q-28 -16 0 -56 Q28 -17 0 2',grad(0,0,0,-58,'#ff7861','#ffc4c0','#fff8dc'));
        path('M0 2 Q-9 -28 0 -56','#fbafb0',2);
      });
    }
    oval(0,0,34,6,'#fff6b4');glow(0,-13,39,'#fffc92cf');
  });
}
function scenery(id:Id){
  const p=cards[id];
  layer(2.1,()=>{
    rect(-25,-25,W+50,H+50,grad(0,0,0,270,...p.sky));
    if(id==='tide_reel'||id==='tide_petal')stars();
    clouds('#fffacf24',40);
    const sunX=id==='tide_petal'?465:id==='tide_reel'?168:325;
    const sunY=id==='tide_petal'?177:id==='tide_reel'?85:118;
    glow(sunX,sunY,213,'#ffefb2a8');oval(sunX,sunY,43,43,'#fffcda');
    ridge(217,59,p.hill,p.sky[2]);ridge(247,33,p.hill,p.sea,28);
    if(id==='tide_hammer'||id==='tide_petal'){
      for(let i=-60;i<1120;i+=61)homes(i,274+rand(-16,6),rand(.52,1.23));
    }
    if(id==='tide_reel'){
      path('M345 272 L356 115 H378 L390 272Z',grad(345,111,390,111,'#736b85','#d9c8a9','#263557'));
      path('M337 126 L367 89 L398 126Z','#18355a');
      rect(350,126,34,24,'#ffe093');
      for(const x of [350,362,373,382])line(x,125,x,154,'#233b54',3);
      for(const y of [151,154])line(338,y,395,y,'#203756',3);
      path('M367 139 L-17 77 L-17 168Z','#ffe6b94a');
      glow(367,139,65,'#ffcd79cf');
      for(let j=0;j<32;j++)oval(rand(288,489),rand(242,281),rand(11,42),rand(5,19),'#192e4b');
    }
    rect(-24,267,W+48,173,grad(0,265,0,417,p.hill,p.sea));
    for(let i=0;i<340;i++){
      const x=rand(-8,W),y=rand(267,H+20);
      oval(x,y,rand(5,47),rand(.23,1.5),Math.abs(x-325)<95?'#fff7b8a6':'#ffe7a633');
    }
    if(id==='tide_petal')bough(23,-36,1.08,-.03,['#54315f','#a34d73','#ed90a1','#ffd4c9']);
    if(id==='tide_hammer'){
      lantern(117,39,1.06);lantern(198,54,.58);lantern(1003,14,1.21);
    }
  });
  if(id==='tide_swift'){
    for(const [x,y,s,a] of [[162,104,.62,-.35],[255,74,.38,-.21],[356,170,1.26,-.15],[455,116,.48,.15]])
      swallow(x,y,s,a);
    leafDrift(['#faf0a0','#fffadd','#50d5b1']);
  }else if(id==='tide_petal'){
    for(const [x,y,s] of [[89,291,.36],[156,329,.75],[390,296,.59],[305,354,1.36],[493,341,.34]])lotus(x,y,s);
    leafDrift(['#fff0e4','#ff8cab','#ffa7cf']);
  }else if(id==='tide_hammer'){
    wood(324,80);
    for(const [x,y,s,a] of [[274,330,1.21,.31],[352,336,.95,-.62],[444,347,1.28,.17],[171,359,.78,.24]])
      copperStar(x,y,s,a);
    for(let i=0;i<67;i++){
      const x=rand(120,515),y=rand(93,349);
      line(x,y,x+3,y-6,'#ffe5a48f',1.6);glow(x,y,11,'#ff953f8a');
    }
  }else{
    // The line in front of the moon is slack, carrying a lacquer float.
    path('M-36 4 Q235 27 281 313','#f6c983',1.6);
    around(279,287,.9,-.08,()=>{
      line(0,-47,0,28,'#4b2432',4);
      oval(0,0,10,23,'#fff4b0');oval(0,-10,10,14,'#f36043');
      oval(0,23,45,3,'#d0ffffb0');glow(0,0,52,'#ff904573');
    });
    for(let i=0;i<62;i++){
      const x=rand(45,568),y=rand(72,H),r=rand(2,11);
      oval(x,y,r,r,'#64eff526');oval(x-.3*r,y-.4*r,r*.23,r*.14,'#f5ffffcc',-.36);
    }
  }
  glow(747,135,245,p.tint+'58');
}

async function bakeCards(ids:Id[]){
  const files:Record<string,string>={};
  const proof=paper(1056,ids.length*288);
  proof.fillStyle='#25344c';proof.fillRect(0,0,1056,proof.canvas.height);
  for(const [i,id] of ids.entries()){
    const s=cards[id];
    const base={id,base:'/game/',clip:'Idle',t:.145,x:s.x,smile:.23};
    const face=await draw({...base,width:896,height:896,span:s.span,level:s.y,yaw:s.yaw});
    const portrait=paper(384,384);
    portrait.drawImage(face,0,0,384,384);
    const pose=id==='tide_petal'?{clip:'JabL',t:.43,yaw:14,level:.901}:
      {clip:'Idle',t:.34,yaw:s.angle,level:s.y2};
    const figure=await draw({...base,width:1568,height:784,span:s.wide,...pose});
    const backdrop=withSheet(W,H,2,s.seed,()=>{
      scenery(id);
      c.save();c.shadowBlur=30;c.shadowColor='#35244d8a';
      c.drawImage(figure,343,0,784,H);c.restore();
      layer(3.,()=>{
        if(id!=='tide_hammer')flowers(-9,376,1.17,[s.tint,'#fff8bc','#ffa09a']);
        flowers(1096,381,.91,[s.tint,'#fff5a2','#ffa55d']);
      });
      for(let j=0;j<15;j++)glint(rand(41,549),rand(27,H),rand(1.,4.9),s.tint);
      const shade=c.createRadialGradient(588,173,173,592,174,622);
      shade.addColorStop(0,'#1a123300');shade.addColorStop(1,'#19113284');
      rect(0,0,W,H,shade);
    });
    const banner=paper(W,H);banner.drawImage(backdrop,0,0,W,H);
    for(const [type,image] of [['walk',banner.canvas],['portrait',portrait.canvas]] as const){
      const url=image.toDataURL('image/webp',.962);
      if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP encoding unavailable');
      files[type+'-'+id+'.webp']=url;
      const output=new Image();output.src=url;await output.decode();
      if(output.width!==image.width||output.height!==image.height)throw Error('Unexpected card size');
      proof.drawImage(output,type==='walk'?0:797,i*288,type==='walk'?783:256,type==='walk'?282:256);
    }
  }
  files['cards.png']=proof.canvas.toDataURL('image/png');
  return files;
}
Object.assign(window,{bakeCards});
