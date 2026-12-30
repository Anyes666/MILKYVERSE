import {characters,type CharacterId} from './characters.ts';
import {random,tau} from './voyage/base.ts';
import {glow,wash,type Pen,type Pigment} from './voyage/loom/river.ts';

// Night ink under the lettering, reflected light behind the performer.
const water:Record<CharacterId,[string,string]>={
  frog:['#0c3049','#13cbbf'],mouse:['#153339','#4eb282'],egg:['#442b3a','#ed873e'],
  aban:['#261e4e','#ad81ff'],ember:['#491833','#fa4836'],brook:['#112657','#1084ed'],
  gale:['#0c3443','#20caa0'],moss:['#1a382f','#95c534'],volt:['#30174b','#a643e9'],
  frost:['#1a355b','#62cbf4'],dune:['#422337','#da8226'],luna:['#1b1848','#6555e5'],
  sunny:['#113558','#14a6f0'],eve:['#482541','#ec9a70'],verna:['#220e3b','#9130d7'],
  peach:['#541e49','#fc7196'],aster:['#131e4e','#3d52f4'],shiori:['#452342','#ed683b'],
  mio:['#0e303c','#109c91'],milu:['#293729','#96b649'],serenna:['#1b294e','#6caacc']
};
const cream='#fff7d8',gold='#ffda8b';

function brush(c:Pen,d:string,fill:Pigment|null,stroke?:Pigment,width=3){
  const path=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(path);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path);}
}
function glint(c:Pen,x:number,y:number,size:number,color:Pigment=cream){
  c.save();c.translate(x,y);c.scale(size,size);
  brush(c,'M0 -1 Q.07 -.1 .68 0 Q.07 .08 0 1 Q-.08 .1 -.68 0 Q-.08 -.09 0 -1',color);
  c.restore();
}
function ring(c:Pen,x:number,y:number,rx:number,ry:number,colour:string,width:number,angle=0){
  const path=new Path2D();
  path.ellipse(x,y,rx,ry,angle,0,tau);c.strokeStyle=colour;c.lineWidth=width;c.stroke(path);
}
// Path2D keeps the caller's current path intact across save / restore.
function oval(c:Pen,x:number,y:number,rx:number,ry:number,fill:Pigment){
  const path=new Path2D();
  path.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=fill;c.fill(path);
}

// A small gilt illustration on the title and its larger, faint reflection.
function emblem(c:Pen,id:CharacterId,x:number,y:number,scale:number){
  const [ink,bright]=water[id],light=characters[id].color;
  c.save();c.translate(x,y);c.scale(scale,scale);
  const foil=wash(c,-40,80,[cream,gold,'#f6a74e']);
  const enamel=wash(c,-35,65,[cream,light,bright]);
  function draw(d:string,fill:Pigment|null=null,line?:Pigment,w=4){
    brush(c,d,fill,line,w);
  }
  switch(id){
    case 'frog':
      for(let i=0;i<3;i++)ring(c,0,17,48-14*i,19-6*i,i===1?light:gold,4);
      draw('M0 -42 C-3 -31 -19 -17 -16 -6 C-13 14 15 11 16 -6 C17 -19 3 -30 0 -42',enamel,cream);
      draw('M-8 -11 Q-11 -6 -5 -3',null,cream);
      break;
    case 'mouse':
      draw('M-58 4 Q-33 -3 -18 -2 M-51 20 L-18 14',null,light,5);
      c.rotate(-.24);
      draw('M-25 -22 H42 V23 H-25 Z',foil,cream);
      draw('M-22 -20 L8 4 39 -20 M-22 20 L-3 -3 M39 20 L19 -3',null,ink);
      oval(c,8,4,9,9,'#ee5a3b');glint(c,8,4,7);
      break;
    case 'egg':
      draw('M-47 29 Q-15 18 7 22 L36 33 Z M-38 15 L-53 2 -38 -1 -29 10 Z M33 -7 L37 -26 51 -16 45 -4 Z',foil);
      draw('M-19 13 L-26 -12 -7 -35 14 -31 25 -7 16 16 Z',enamel,cream);
      draw('M-25 -12 L-5 -7 14 -29 M-5 -7 L-2 15',null,ink);
      draw('M-31 -19 L-49 -28 -38 -38 Z M31 17 L44 6 52 15 Z',light);
      break;
    case 'aban':
      draw('M-44 13 L-9 -39 36 17 Z',bright,cream);
      draw('M-29 -17 L43 -9 9 39 Z',enamel,gold);
      draw('M-29 -17 L2 3 43 -9 M2 3 L9 37',null,ink);
      glint(c,28,-19,21);
      break;
    case 'ember':
      for(const [u,v,s] of [[-33,-12,.63],[34,-20,.55],[0,3,1]]){
        c.save();c.translate(u,v);c.scale(s,s);
        draw('M0 -29 V-40 M0 22 V39 M-11 -26 H11 M-10 26 H10',null,gold,6);
        oval(c,0,0,21,21,enamel);ring(c,0,0,21,21,cream,3);
        draw('M0 11 Q-16 7 0 -14 Q15 7 0 11',cream);
        c.restore();
      }
      break;
    case 'brook':
      draw('M-48 1 Q-10 -9 43 -24 L23 15 H-28 Z',foil);
      draw('M-53 28 C-19 16 -13 -39 21 -40 Q42 -41 43 -22 C29 -33 17 -22 23 -9 Q13 -15 8 -6 Q9 13 50 16 Q27 41 -5 25 Q-17 40 -53 28',enamel,cream);
      draw('M-13 28 Q6 17 3 4 M5 26 Q16 31 32 25',null,ink,3);
      break;
    case 'gale':
      draw('M-42 37 C-11 9 -44 -31 44 -42 Q40 -12 18 -1 L34 -6 Q18 18 -4 17 L6 20 Q-13 27 -23 23 Z',enamel,cream);
      draw('M-36 33 Q-2 -7 29 -27',null,ink);
      draw('M-49 24 Q-17 42 28 21',null,gold,3);
      break;
    case 'moss':
      draw('M0 5 Q-31 14 -47 -26 Q-5 -32 0 5 M1 0 Q-1 -39 44 -39 Q41 1 1 0',enamel,cream);
      draw('M-31 -17 Q1 -5 0 20 Q-2 -10 30 -28',null,ink);
      draw('M0 -1 V23 M-46 30 Q-12 14 0 27 Q19 19 43 31',null,gold,5);
      break;
    case 'volt':
      ring(c,-10,4,39,21,light,5,-.7);
      ring(c,8,-2,41,21,gold,4,.72);
      draw('M4 -39 L-18 6 -1 5 -11 40 19 -7 5 -6 19 -39 Z',cream);
      glint(c,37,-17,14);
      break;
    case 'frost':
      for(let i=0;i<6;i++){
        draw('M0 0 L-7 -29 0 -45 7 -29 Z',enamel);
        draw('M-12 -32 L0 -17 12 -32',null,cream);
        c.rotate(tau/6);
      }
      oval(c,0,0,9,9,gold);
      break;
    case 'dune':
      draw('M-50 24 L-29 -24 -12 -13 -4 18 19 -38 47 22 Z',foil,cream);
      draw('M-28 -22 L-26 8 -44 21 -6 19 Z M19 -31 L19 7 2 17 38 19 Z',bright);
      draw('M-11 -31 L-3 -41 3 -31 -1 -18 Z M-52 -9 L-47 -20 -42 -14 Z M28 -22 L42 -27 41 -11 Z',light);
      draw('M-35 37 Q-15 29 36 29',null,gold);
      break;
    case 'luna':
      draw('M19 -38 C-40 -47 -23 40 36 12 C10 69 -67 23 -33 -24 Q-10 -49 19 -38',foil,cream);
      glint(c,16,-10,26,light);glint(c,37,-29,10);
      break;
    case 'sunny':
      c.rotate(.23);
      draw('M0 -41 V24 C0 41 21 41 21 27 M-47 -24 L-54 -9 M38 -32 L33 -23',null,gold,5);
      draw('M-44 2 C-33 -49 33 -49 44 2 Q29 -10 15 2 Q0 -10 -15 2 Q-30 -10 -44 2',enamel,cream);
      draw('M-15 -2 Q-13 -24 0 -31 Q13 -24 15 -2',null,ink);
      break;
    case 'eve':
      ring(c,0,0,38,38,gold,3);
      for(let i=0;i<8;i++){
        draw('M0 -5 Q-15 -16 0 -31 Q15 -16 0 -5',i%2?enamel:foil);
        draw('M0 -35 V-41',null,cream,3);
        c.rotate(tau/8);
      }
      draw('M-13 -20 L0 0 26 -20',null,ink,6);
      oval(c,0,0,6,6,cream);glint(c,30,-25,12);
      break;
    case 'verna':
      draw('M-41 -6 L-16 7 -1 -17 15 7 41 -6 28 26 Q3 19 -28 26 Z',foil);
      draw('M-26 34 Q0 27 26 34',null,cream,4);
      glint(c,0,9,13,ink);
      for(const s of [-1,1]){
        glint(c,19*s,-25,18,light);glint(c,42*s,-20,10);
      }
      break;
    case 'peach':
      draw('M-49 16 C-14 -52 43 -26 27 6 C12 36 -21 14 -6 -3 C9 -20 17 42 50 14',null,light,6);
      draw('M-38 35 L32 -37 Q50 -45 39 -27 Z',foil,cream,2);
      draw('M31 -26 L38 -34',null,ink,3);
      break;
    case 'aster':
      ring(c,0,0,33,33,light,4);
      for(let i=0;i<4;i++){
        draw('M0 -46 V-26 M-17 -31 L-13 -23',null,gold);
        c.rotate(tau/4);
      }
      c.rotate(.56);glint(c,0,0,34);oval(c,0,0,5,5,bright);
      break;
    case 'shiori':
      c.rotate(.12);
      draw('M-42 -27 H42 V27 H-42 Z',enamel,cream);
      draw('M-42 -27 L0 5 42 -27 M-40 26 L-12 -6 M40 26 L12 -6',null,ink);
      oval(c,0,3,19,19,'#c62e4e');ring(c,0,3,19,19,gold,3);
      draw('M0 15 C-22 -3 -6 -12 0 -4 C6 -12 22 -3 0 15',cream);
      break;
    case 'mio':
      draw('M-46 32 C-24 -3 21 2 19 -40 L25 -40 C36 4 -5 13 -13 32 Z',foil);
      draw('M27 -40 C39 7 5 2 13 32 H48 C33 1 44 -7 27 -40',enamel);
      draw('M-41 21 H39 M-19 6 H36 M3 -9 H34',null,cream,4);
      glint(c,23,-34,17);
      break;
    case 'milu':
      draw('M-42 -4 Q-12 12 -7 31 Q-39 34 -42 -4 M42 -4 Q12 12 7 31 Q39 34 42 -4',enamel,cream);
      draw('M-42 14 Q-32 32 -11 35 M42 14 Q32 32 11 35',null,gold,6);
      draw('M0 -47 C-7 -33 -24 -25 -17 -8 C-10 11 19 4 18 -12 Q17 -29 0 -47',foil);
      glint(c,0,-15,18);
      break;
    case 'serenna':
      draw('M0 12 Q-4 -27 -48 -38 L-34 -15 -47 -20 Q-35 6 -16 7 L-25 11 Z',enamel,cream);
      draw('M4 11 Q9 -26 50 -36 L34 -14 45 -16 Q40 0 25 2 L33 6 Z',enamel,cream);
      draw('M-39 39 Q-12 22 0 -4 Q6 21 37 39 Q12 35 0 23 Q-14 37 -39 39',foil);
      glint(c,0,-23,19,gold);
      break;
  }
  c.restore();
}

function reflection(c:Pen,id:CharacterId){
  const [ink,bright]=water[id],light=characters[id].color;
  const rand=random(parseInt(light.slice(1),16));
  const washAcross=c.createLinearGradient(50,0,530,0);
  washAcross.addColorStop(0,ink);washAcross.addColorStop(.46,bright);washAcross.addColorStop(1,ink);
  c.fillStyle=washAcross;c.fillRect(0,0,1024,320);
  glow(c,258,184,259,light);
  glow(c,686,159,374,'#0b1031c9');
  glow(c,979,-48,302,bright+'70');
  glow(c,782,356,220,bright+'4f');
  // A broken wake around the shoulders, with flying spray on either bank.
  ring(c,259,171,194,191,gold+'88',2);
  ring(c,259,171,183,184,cream+'55',6);
  brush(c,'M63 215 C39 21 250 -108 401 27 C260 -76 62 8 63 215 M458 136 Q452 35 339 -18 Q452 53 458 136',cream+'b3');
  brush(c,'M439 82 Q478 199 381 305 Q487 219 439 82 M16 163 C42 76 89 41 153 11 Q44 86 16 163',light+'c5');
  c.save();c.globalAlpha=.27;
  emblem(c,id,28,129,2.15);
  c.restore();
  for(let i=0;i<110;i++){
    const x=rand()*1024,y=rand()*320;
    if(x>485&&x<914&&y>55&&y<235)continue;
    const r=.8+2.6*rand()**3;
    oval(c,x,y,r,r,i%3?cream+'9a':light+'99');
  }
  // Fast, tapering strokes above the water, curling into the lower edge.
  brush(c,'M-10 12 C142 251 397 296 620 234 Q893 322 1030 82 L1030 330 H-10',wash(c,61,248,[light+'cc',bright+'a1',ink]));
  brush(c,'M-10 78 Q38 194 216 257 C106 222 27 197 -10 108 M-10 124 Q56 223 158 236 Q59 210 -10 124',cream+'db');
  brush(c,'M-10 144 C163 323 312 230 546 268 C687 290 867 295 1032 174 V336 H-10',wash(c,141,178,[bright,light+'ae',ink+'ed']));
  brush(c,'M-10 147 C111 258 186 257 388 252 C159 267 71 246 -10 147 M632 278 C857 320 964 211 1080 138 Q920 304 632 278',gold);
  brush(c,'M-8 223 C165 352 384 151 675 272 Q392 196 250 345 H-8 M880 330 C956 281 936 193 1040 89 V330',ink+'9e');
  brush(c,'M-10 221 C105 312 355 179 524 233 Q408 204 207 251 Q42 285 -10 221 M795 286 Q975 258 1037 145 Q960 272 795 286',light);
  brush(c,'M-10 201 C89 328 314 166 544 263 M-10 278 Q115 237 232 279 M384 19 Q524 67 713 -4 M962 217 Q996 167 1046 140',null,gold,2);
  brush(c,'M-10 299 Q88 221 226 280 Q82 236 -10 316 M340 -7 Q443 49 616 18 Q473 40 418 -7 M783 9 Q894 56 1046 3 V-10 Z',bright+'8a');
  for(let i=0;i<72;i++){
    const x=rand()*1024,y=272+rand()*52;
    oval(c,x,y,2+rand()**3*36,.5+rand()*1.4,i%3?cream+'64':light+'67');
  }
  for(const [x,y,s] of [[61,191,25],[37,166,9],[109,46,16],[469,153,13],[424,239,21],[454,224,8],[926,121,18],[968,77,11],[871,257,13]]){
    glow(c,x,y,s*2.3,gold+'50');glint(c,x,y,s);
  }
}

function lettering(c:Pen,id:CharacterId){
  const {name,burst,color}=characters[id];
  const short=id==='mouse'?'阿鼠':name;
  c.save();
  c.translate(487,103);c.rotate(-.045);
  glow(c,51,-5,75,color+'52');
  emblem(c,id,51,-5,1);
  const serif='"STKaiti","KaiTi","Kaiti SC","Noto Serif SC","Songti SC","SimSun",serif';
  c.textAlign='left';c.textBaseline='middle';c.lineJoin='round';
  c.font='64px '+serif;
  const end=118+c.measureText(short).width;
  c.lineWidth=2.2;c.strokeStyle='#ffcf77';c.strokeText(short,115,0);
  c.fillStyle=wash(c,-28,53,['#fff4bb',gold,'#ffcd78']);c.fillText(short,115,0);
  brush(c,'M'+(end+12)+' 2 L'+(end+42)+' -1 L425 2 L'+(end+42)+' 5 Z',gold);
  glint(c,404,2,14);glint(c,426,2,6);
  // Preserve the tall brush strokes for eight-character moves on narrow screens.
  const size=burst.length<6?100:burst.length<8?88:76;
  c.font=size+'px '+serif;
  const fit=Math.min(1.09,431/c.measureText(burst).width);
  c.save();c.translate(1,100);c.transform(fit,0,-.065,1,0,0);
  c.lineWidth=11;c.strokeStyle='#090f2fb0';c.strokeText(burst,0,4);
  c.lineWidth=3.4;c.strokeStyle=cream;c.strokeText(burst,0,0);
  c.fillStyle=wash(c,-41,80,['#ffffff','#fffef5','#ffebbe']);c.fillText(burst,0,0);
  c.restore();
  c.translate(0,9);
  brush(c,'M-38 167 Q84 135 373 152 Q274 152 156 162 L200 157 Q26 165 -38 167',gold);
  brush(c,'M3 175 Q137 151 377 162 M146 173 Q304 156 436 165',null,color+'b0',2);
  glint(c,365,153,14);
  c.restore();
}

/** Static 1024 × 320 layer. The live camera supplies the figure at (265,138). */
export function paintBurstPaper(c:CanvasRenderingContext2D,id:CharacterId):void{
  c.save();
  try{
    c.resetTransform();c.globalAlpha=1;c.globalCompositeOperation='source-over';
    c.lineCap='round';c.lineJoin='round';c.setLineDash([]);
    reflection(c,id);
    lettering(c,id);
  }finally{
    c.restore();
  }
}
