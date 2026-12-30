import type {Valley} from './world.ts';
import type {Projection} from './atlasPaint.ts';

type Brush = CanvasRenderingContext2D;
const outlines = new Map<string,Path2D>();
const ink = '#705238', cream = '#fff1bf', cedar = '#3b6958';

export function grain(x: number, y: number) {
  let n = Math.imul(x + 331, 374761393) ^ Math.imul(y + 113, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n >>> 16) / 65535;
}

function art(g: Brush, d: string, paint: string, pen = '', width = 1) {
  let shape = outlines.get(d);
  if (!shape) {
    shape = new Path2D(d);
    outlines.set(d,shape);
  }
  if (paint) {
    g.fillStyle = paint;
    g.fill(shape);
  }
  if (pen) {
    g.strokeStyle = pen;
    g.lineWidth = width;
    g.stroke(shape);
  }
}

function oval(g: Brush, x: number, y: number, rx: number, ry: number, paint: string) {
  g.beginPath();
  g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  g.fillStyle = paint;
  g.fill();
}

function peak(g: Brush, x: number, y: number, w: number, h: number, snow: boolean) {
  g.save();
  g.translate(x,y);
  g.scale(w/40,h/33);
  art(g,'M-42 0L-27-11L-19-13L-14-20L-10-21L-2-32L9-22L13-16L17-17L27-7L39 1Q19-2 6 1L-8-1Z',
    snow ? '#a8c4bf' : '#a9ae82',snow ? '#587b77' : '#72795f',1.1);
  art(g,'M-2-32L9-22L13-16L17-17L27-7L39 1L21-3L17-9L18-4L11-6L8-13L8-9L2-13L5-6L-5-11L0-18L-3-17L0-23Z',
    snow ? '#678d94' : '#718c75');
  art(g,'M-36-4L-23-11L-17-11L-10-18L-12-13L-21-6L-13-8L-18-3ZM-8-6L-4-9L-5-5L-2-2Z',
    snow ? '#d2ded0' : '#ced196');
  if (snow) art(g,'M-21-12L-14-20L-10-21L-2-32L9-22L14-15L8-19L5-16L2-24L-1-19L-4-21L-8-14L-8-18L-15-13L-13-16Z','#fff8df');
  art(g,'M-27-5L-20-9M-16-4L-10-10M-12-3L-7-8M5-14L9-7M23-5L29-2M-39 2L-24 1M-21 3H-11M15 2H35',
    '',snow ? '#486e728c' : '#55654e8c',.9);
  g.restore();
}

// Silhouettes of the decorative peaks around the playable
// terrain. Keep them at the rim, away from the playable roads and crossings.
export function paintBackdrop(g: Brush, world: Valley, project: Projection, width: number, height: number) {
  const points = world.data.props.filter(p=>p.k.startsWith('Spire')).map(project);
  const painted: typeof points = [];
  for (const {x,y} of points.sort((a,b)=>a.y-b.y)) {
    if (painted.some(p=>(p.x-x)**2+(p.y-y)**2<27**2)) continue;
    painted.push({x,y});
    const cold = y<95;
    const tall = 18+grain(x,y)*28;
    if (y<15) {
      const end = Math.abs(x-width*.5)<80 ? -3 : 20+grain(y,x)*20;
      peak(g,x,end,26+tall*.35,tall,true);
    } else if (y<height-50 || Math.abs(x-width*.5)>80) {
      const u = x>width*.5 ? Math.min(width+5,x) : Math.max(-4,x);
      peak(g,u,y,16+tall*.23,tall*.74,cold);
    }
  }
}

function tree(g: Brush, conifer: boolean, autumn: boolean, tone: number) {
  oval(g,1,0,5,1.6,'#3f654448');
  art(g,'M-.6 0L-.8-7L.7-6L.6 0Z','#745c40');
  if (conifer) {
    art(g,'M.1-16L-3.2-10L-2-10L-4.6-6L-3-6L-5-3Q0-1 5-3L3-6H4L2-10H3Z',
      tone>.5?'#428270':'#629162','#335c50',.78);
    art(g,'M0-15L-3-10L-1-10L-4-6L-.6-7L-4-3L.2-4L-.6-5L1-9L0-8Z','#b6ce84');
    art(g,'M-4-6Q-1-5 1-6M-3-10Q0-9 1-10','',cedar,.66);
  } else {
    art(g,'M-4-3C-8-4-7-9-4-10C-4-15 3-15 4-10Q8-9 6-5C5-2 2-2 0-3Q-2-1-4-3Z',
      autumn?'#d89250':tone>.51?'#6b9d59':'#488766',autumn?'#995c39':'#415f45',.83);
    art(g,'M-6-6Q-6-9-3-9Q-3-14 1-13Q4-12 3-10Q0-11 0-8Q-3-9-3-5Z',
      autumn?'#ffdd76':tone>.51?'#c1d369':'#94bd75');
    art(g,'M-3-6L0-3L2-5M0-3V-8','',autumn?'#a86d42':cedar,.86);
  }
}

export function paintTrees(g: Brush, world: Valley, project: Projection) {
  // Thin overdraw in dense stands while keeping clusters of unequal heights.
  const crowns = new Set<number>();
  const trees = [];
  for (const p of world.data.props) {
    const {x,y} = project(p);
    const tone = grain(x,y);
    if (p.k.startsWith('Flowers') && tone>.83) {
      const petal = p.z>338 ? '#f299b3' : p.x>82 ? '#fff097' :
        p.x< -75 ? (p.z>188?'#c3a5fd':'#80b7dd') : '#ed8761';
      oval(g,x,y,1.3,1.1,petal);
      oval(g,x+2.8,y-1.7,1,1,petal);
      oval(g,x+3.5,y+.8,.8,.7,'#fbf5b5');
    }
    if (p.k.startsWith('Meadow') && tone>.90) {
      g.save();
      g.translate(x,y);
      art(g,'M-3 0L-5-3L-2-2ZM-1 0L-2-5L0-3ZM1 0L4-4L4-2Z',p.x>82?'#aa7f3a77':'#6b8c4970');
      g.restore();
    }
    const grove = p.x< -80 && p.z>188 && p.z<330;
    if (!p.k.startsWith('Tree') || tone < (grove ? .53 : p.x>82 ? .76 : .7)) continue;
    const sector = Math.floor(x/11)+Math.floor(y/10)*1024;
    if (crowns.has(sector)) continue;
    crowns.add(sector);
    trees.push({x,y,tone});
  }
  g.globalAlpha = .83;
  for (const {x,y,tone} of trees.sort((a,b)=>a.y-b.y)) {
    g.save();
    const size = .54+grain(y,x)*.58;
    g.translate(x,y);
    g.scale(size,size);
    tree(g,y<110 || grain(x,72)>.67, tone>(x>449 ? .89 : .965),grain(y,11));
    g.restore();
  }
  g.globalAlpha = 1;
}

function cottage(g: Brush, mill: boolean) {
  art(g,'M-9 0V-11L-2-18L9-11V-1L3 1Z','#ffda91',ink,1.3);
  art(g,'M3-10H9V-1L3 1Z','#bd7d53');
  art(g,'M-12-8L-4-18L6-19L13-10L3-9L-4-16Z','#cd5c39',ink,1.4);
  art(g,'M-11-9L-4-18L6-19M-1-15L4-10','',cream,1.1);
  art(g,'M-6 0V-5Q-4-9-2-5V0M4-7H7V-4H4Z',ink);
  oval(g,-4,-11,1.6,1.6,ink);
  if (mill) {
    oval(g,7,-5,7,7,ink);
    oval(g,7,-5,5,5,'#e7b760');
    art(g,'M7-10V0M2-5H12M3-9L11-1M3-1L11-9','',ink,1.4);
  }
}

function landmark(g: Brush, kind: string) {
  switch (kind) {
    case 'Hanging':
      art(g,'M-10-4L-9-19L-5-24L9-24L13-19L10-3L5 1H-6Z','#728377','#485d59',1.3);
      art(g,'M-9-19L-4-16L-5-2L-10-6ZM0-17L3-3L5-1L7-17Z','#a5b49b');
      art(g,'M-11-20L-3-24L9-23L13-19L7-15L-7-16Z','#447e78','#35575a',1.2);
      oval(g,1,-20,8,2.4,'#ffdc8a');
      oval(g,1,-20,5,1.5,'#28665d');
      art(g,'M-12-21L-12-32L0-29L-12-25','#cc694d',ink,1.3);
      break;
    case 'LoafHall':
      art(g,'M-12 0V-18H-8V-10H10V0Z','#d79251',ink);
      art(g,'M-14-9Q-15-17-7-18Q-1-24 5-19Q13-19 14-8Z','#e0783d',ink,1.5);
      art(g,'M-9-12L-5-17M-2-12L2-18M5-12L8-16','',cream,2.4);
      art(g,'M-5 0V-4Q0-12 5-4V0Z',ink);
      break;
    case 'BlueKiln':
      art(g,'M3-5L5-27H11L12-4M-14-3L-13-12Q-12-19-7-20V-24H0V-20Q7-18 8-10L9 0H-14Z','#508498','#3c5260',1.5);
      art(g,'M-10-12Q-8-18-4-18Q-6-12-4-11Z','#a8dcd3');
      art(g,'M-14-10Q-1-7 8-10M4-24H11M-8-23H0','',cream,2);
      art(g,'M-8 0V-4Q-3-12 2-4V0Z','#ec9d4c',ink,1.5);
      break;
    case 'GaleOrgan':
      art(g,'M-10 0L-7-20H6L11 0Z','#f4d58d',ink,1.6);
      art(g,'M-10-18L0-28L10-18Z','#367e73',cedar,1.6);
      for (let i=0; i<4; i++) {
        g.save();
        g.translate(0,-17);
        g.rotate(i*Math.PI/2+.56);
        art(g,'M0 0V-19H5L4-5L0-4Z',cream,ink,1.2);
        art(g,'M.4-13H4.2M0-9H4.3','',ink,.9);
        g.restore();
      }
      oval(g,0,-17,2.4,2.4,ink);
      break;
    case 'MoonDome':
      art(g,'M-13 0V-11H13V0L7 2H-9Z','#e3b472',ink,1.6);
      art(g,'M-15-11Q-13-24 0-25Q12-25 15-11Z','#486c89','#385068',1.5);
      art(g,'M-8-12Q-8-23 0-25Q6-22 7-13M-14-10H14M0-27V-33','',cream,1.5);
      art(g,'M-2-36Q-3-29 5-31C0-23-10-31-2-36Z','#ffe374',ink,1);
      art(g,'M-10-3V-6M-4-2V-6M3-2V-6M10-3V-6','',ink,2.8);
      break;
    case 'MilkTree':
      art(g,'M-8 0Q-1-6-5-12L-15-20L-9-20L-2-15L0-22L4-13L12-19L9-12L4-6L8 1Z','#a77447',ink,1.4);
      art(g,'M-16-13C-25-13-22-26-15-25Q-15-34-6-32C-1-41 11-35 10-30Q20-31 19-22C26-15 12-9 7-15Q1-10-4-17Q-10-10-16-13Z','#eb9c89','#906149',1.2);
      art(g,'M-18-20Q-18-24-13-24Q-14-30-6-30Q-1-37 6-31L1-28Q-5-29-5-23Q-10-25-11-19Z','#ffe4be');
      for (const [x,y] of [[-13,-18],[-4,-27],[6,-20],[13,-24],[0,-32]]) oval(g,x,y,2,2,cream);
      break;
    case 'BellFrame':
      art(g,'M-12 0V-20H12V0M-16-18H16','',ink,4);
      art(g,'M-16-20H16M-12-14V-3M12-15V-3','',cream,1);
      art(g,'M-9-6Q-6-7-6-13Q0-22 6-13Q6-7 9-6Q1-3-9-6Z','#d88a37',ink,1.4);
      art(g,'M-7-7H7M-3-10V-13','',cream,1.6);
      break;
    case 'SnowLook':
      oval(g,0,0,12,4,'#6a7765');
      oval(g,0,-1,11,3,'#eacf84');
      art(g,'M-11-2V-13M11-2V-13M-8-4Q0-8 8-4','',ink,1.3);
      for (const x of [-11,11]) {
        oval(g,x,-11,3,4,'#b34f37');
        oval(g,x,-11,1.8,2.6,'#ffce61');
      }
      break;
    default: cottage(g,kind==='MillHouse');
  }
}

const sizes = new Map([
  ['SupperHouse',.68], ['MillHouse',1], ['LoafHall',.8], ['BlueKiln',1],
  ['GaleOrgan',1], ['MoonDome',1], ['MilkTree',1.04], ['BellFrame',.81], ['SnowLook',.93]
]);

export function paintBuildings(g: Brush, world: Valley, project: Projection) {
  for (const plateau of world.data.platforms) {
    const {x,y} = project(plateau);
    g.save();
    g.translate(x,y);
    const size = plateau.id==='wall' ? .71 : .89;
    g.scale(size,size);
    landmark(g,'Hanging');
    g.restore();
  }
  const village = [...world.data.props,...(world.data.village ?? [])].filter(p=>sizes.has(p.k));
  for (const p of village.sort((a,b)=>b.z-a.z)) {
    const {x,y} = project(p), scale = sizes.get(p.k)!;
    g.save();
    g.translate(x,y);
    g.scale(scale,scale);
    oval(g,2,0,15,3.7,'#574c334d');
    landmark(g,p.k);
    g.restore();
  }
}
