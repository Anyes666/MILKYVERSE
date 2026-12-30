import {clamp, riverX, waterY, type Point, type Valley} from './world.ts';
import {riverLevel} from './riverside.ts';
import {channel, inlet} from './ridgeTerrain.ts';
import {Z} from './space.ts';
import {grain, paintBackdrop, paintBuildings, paintTrees} from './atlasPaintArt.ts';

export type PaperPoint = {x: number, y: number};
export type Projection = (p: Point) => PaperPoint;
type Brush = CanvasRenderingContext2D;

// The circular view samples a 50-unit radius, including at both ends of the valley.
export const bleed = 54;
export const detail = 2;
// Match a sample to roughly one pixel on the player's open atlas.
const pitch = 1.5;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const unit = (v: number) => clamp(v, 0, 1);

function wash(x: number, y: number) {
  const a = Math.floor(x), b = Math.floor(y);
  return mix(mix(grain(a,b),grain(a+1,b),x-a),mix(grain(a,b+1),grain(a+1,b+1),x-a),y-b);
}

// Ink under the tree crowns. Use the actual distribution, with a soft falloff
// so clearings and individual groves survive the reduction to a small screen.
function canopy(world: Valley, project: Projection, w: number, h: number) {
  const density = new Float32Array(w * h);
  for (const tree of world.data.props) {
    if (!tree.k.startsWith('Tree')) continue;
    const p = project(tree);
    const x = Math.round((p.x+bleed)/pitch), y = Math.round((p.y+bleed)/pitch);
    const r = Math.round(19/pitch);
    for (let j = Math.max(-r,-y); j <= Math.min(r,h-1-y); j++) {
      for (let i = Math.max(-r,-x); i <= Math.min(r,w-1-x); i++) {
        const weight = Math.max(0, 1 - (i*i + j*j)/(r*r));
        density[(y+j)*w+x+i] += weight * weight;
      }
    }
  }
  return density;
}

// Ellipses match the moss, exposed stone and wind plain in valleyGround.
function district(x: number, z: number) {
  const t = unit((1 - x*x - z*z) / .88);
  return t*t*(3 - 2*t);
}

export function atlasRelief(world: Valley, project: Projection, width: number, height: number) {
  const w = Math.ceil((width + 2*bleed)/pitch), h = Math.ceil((height + 2*bleed)/pitch);
  const tones = new Uint8ClampedArray(w*h*4), woods = canopy(world,project,w,h);
  const levels = new Float32Array(w*h);
  const grid = world.data.grid;
  const dx = (grid.nx - 1) * grid.step / width, dz = (grid.nz - 1) * grid.step / height;
  const eastings = Float64Array.from({length:w}, (_,i) => grid.x + ((i+.5)*pitch-bleed)*dx);
  const northings = Float64Array.from({length:h}, (_,j) => grid.z + (height+bleed-(j+.5)*pitch)*dz);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      levels[j*w+i] = world.ground(eastings[i], northings[j]);
    }
  }
  const end = Z(32) + 2;
  for (let j = 0; j < h; j++) {
    const y = j*pitch - bleed, z = northings[j];
    const stream = z < grid.z ? channel(grid.z-z) : riverX(z);
    const sky = unit((84-y)/100);
    const prev = Math.max(0,j-1)*w, next = Math.min(h-1,j+1)*w;
    for (let i = 0; i < w; i++) {
      const x = eastings[i], k = j*w+i;
      const level = levels[k];
      const east = levels[j*w+Math.min(w-1,i+1)] - levels[j*w+Math.max(0,i-1)];
      const south = levels[next+i] - levels[prev+i];
      const slope = Math.sqrt(east*east + south*south);
      const mist = wash(i*.031*pitch,j*.031*pitch), brush = wash(i*.14*pitch,j*.18*pitch);
      const fleck = (grain(i,j)-.5)*12 + (brush-.5)*9;
      const tint = (mist-.5)*14;
      const forest = unit(woods[k]*.173 + (brush-.5)*.21);
      const hill = unit((level + tint*.14 + 1)/11);
      const high = unit((level - 10 + tint*.16)/13 + slope*.096 + sky*.72);
      const rocky = unit((level-22)/14 + sky*.36);
      const shade = clamp((south + east*.72)*14, -40, 29);
      const interval = level > 11 ? 4 : 2;
      const contour = Math.abs(level - Math.round(level / interval)*interval);
      const line = unit(1-contour/(.012 + slope*.18)) * unit(slope*9);
      const light = tint + fleck + shade - line*24;
      const u = x + tint*1.8, v = z + (brush-.5)*8;
      const grove = district((u+170)/163,(v-241)/107);
      const wind = district((u-178)/161,(v-231)/183);
      const crag = district((u+177)/121,(v-99)/89);
      // Warm grass at the valley floor, a celadon forest belt, then blue-grey stone.
      let red = mix(mix(240,181,hill)-forest*61, 148,high);
      let green = mix(mix(220,209,hill)-forest*27, 183,high);
      let blue = mix(mix(151,139,hill)+forest*2, 177,high);
      red = mix(red,224,rocky) + light - grove*58 + wind*31 + crag*8;
      green = mix(green,222,rocky) + light - grove*13 - wind*4 - crag*24;
      blue = mix(blue,195,rocky) + light*.8 + grove*17 - wind*24 + crag*4;
      if (z <= end && Math.abs(x-stream) < 20) {
        // Follow the same shallows and dry fords as the 3D river mesh.
        const depth = z < grid.z ? (inlet(grid.z-z) - Math.abs(x-stream))*.52 :
          riverLevel(x,z,level)-level;
        if (depth > 0) {
          const deep = unit(.28 + depth*.65 - Math.abs(x-stream)*.085);
          const glint = fleck*.55 + 10*wash(i*.15,j*.045);
          red = mix(157,35,deep) + glint;
          green = mix(219,145,deep) + glint;
          blue = mix(202,170,deep) + glint;
        }
      }
      const k4 = k*4;
      tones[k4] = red; tones[k4+1] = green; tones[k4+2] = blue; tones[k4+3] = 255;
    }
  }
  return {tones,w,h,pitch};
}

function streams(g: Brush, world: Valley, project: Projection) {
  for (const {pool,outlet} of world.data.falls ?? []) {
    const p = project(pool);
    const rx = project({...pool,x:pool.x+pool.rx}).x-p.x, ry = p.y-project({...pool,z:pool.z+pool.rz}).y;
    g.beginPath();
    g.moveTo(p.x,p.y);
    for (const at of outlet) {
      const q = project(at);
      g.lineTo(q.x,q.y);
    }
    g.strokeStyle = '#548e86';
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = '#66c7cd';
    g.lineWidth = 2.6;
    g.stroke();
    g.beginPath();
    g.ellipse(p.x,p.y,rx,ry,0,0,2*Math.PI);
    g.fillStyle = '#4badb2';
    g.fill();
    g.strokeStyle = '#a9e5d6';
    g.lineWidth = 1.2;
    g.stroke();
    g.save();
    g.translate(p.x,p.y);
    g.scale(rx/8,ry/5);
    g.fillStyle = '#ecfcdf';
    g.fill(new Path2D('M-6 0Q-4-1-4-10L2-10Q1-5 4-1Q9 0 3 1L-3 1ZM-3 3Q0 2 4 3Q0 4-3 3'));
    g.fillStyle = '#80c6c3';
    g.fill(new Path2D('M-3-9L1-9L1-1L-1-7L-2-1Z'));
    g.restore();
  }
  const north = Z(32) + 2;
  for (let z = world.data.grid.z - 40; z < north; z += 3.5) {
    const d = world.data.grid.z-z;
    const x = (d>0 ? channel(d) : riverX(z)) + 4*(grain(z*2,10)-.5);
    if (d<=0 && world.ground(x,z) > waterY(z)-.08) continue;
    const p = project({x,z});
    const size = grain(z*2,84)*2.6;
    g.strokeStyle = '#e5ffecac';
    g.lineWidth = .85;
    g.beginPath();
    g.moveTo(p.x-size,p.y);
    g.quadraticCurveTo(p.x,p.y+1,p.x+size,p.y-.4);
    g.stroke();
  }
}

function roads(g: Brush, world: Valley, project: Projection) {
  const routes = new Path2D();
  for (const route of world.data.paths) {
    for (let i=0; i<route.length; i++) {
      const [x,z] = route[i];
      const p = project({x,z});
      if (!i) routes.moveTo(p.x,p.y);
      else routes.lineTo(p.x,p.y);
    }
  }
  for (const [size, color] of [[7,'#ffe59850'],[4.7,'#a27145bd'],[3.1,'#ffedba']] as const) {
    g.lineWidth = size;
    g.strokeStyle = color;
    g.stroke(routes);
  }
}

export function paintAtlas(world: Valley, project: Projection, width: number, height: number) {
  const {tones,w,h} = atlasRelief(world,project,width,height);
  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  base.getContext('2d')!.putImageData(new ImageData(tones,w,h),0,0);
  const paper = document.createElement('canvas');
  paper.width = (width+2*bleed) * detail;
  paper.height = (height+2*bleed) * detail;
  const g = paper.getContext('2d')!;
  g.scale(detail,detail);
  g.drawImage(base,0,0,base.width*pitch,base.height*pitch);
  g.translate(bleed,bleed);
  g.lineCap = g.lineJoin = 'round';
  paintBackdrop(g,world,project,width,height);
  paintTrees(g,world,project);
  streams(g,world,project);
  roads(g,world,project);
  paintBuildings(g,world,project);
  return paper;
}
