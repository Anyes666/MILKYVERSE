import {clamp, riverX, waterY, type Place, type Point, type Valley} from './world.ts';
import type {Adventure} from './simulation.ts';
import {Z} from './space.ts';

const width = 660;
const height = 600;
const margin = 13;
const ink = '#30463b';
const vellum = '#f1e6c8';
const amber = '#bd722d';
const font = '"Microsoft YaHei", "PingFang SC", sans-serif';
const icons = {
  camp: 'M-8 6 0-7 8 6ZM-3 6 0 0 3 6',
  mouse: 'M-5-3A4 4 0 1 1-2-7M5-3A4 4 0 1 0 2-7M-7 1Q-6-5 0-5Q6-5 7 1Q7 6 0 7Q-7 6-7 1ZM-3 1h.1M3 1h.1M-1 4H1',
  stone: 'M0-8 6-4 7 4 0 8-7 4-6-4ZM0-8V8M-6-4 0-2 6-4',
  trees: 'M-3-8-9 2H3ZM-3 2V7M4-5 1 1H9L4-5M5 2V6',
  wind: 'M-8-3H3Q8-3 6-7Q4-9 2-6M-8 1H7Q11 1 8 5Q6 7 4 5M-6 5H1',
  bell: 'M-7 5H7Q4 2 4-2Q4-7 0-7Q-4-7-4-2Q-4 2-7 5ZM-1 8H1M0-9V-7',
  bridge: 'M-8 7V-7M8 7V-7M-8-5Q0 1 8-5M-8 4H8M-4-2V4M0 0V4M4-2V4',
  soup: 'M-7 1H7Q7 7 0 7Q-7 7-7 1ZM-4-2Q-1-4-4-6M1-2Q4-4 1-7',
  post: 'M-7-5H7V5H-7ZM-7-5 0 1 7-5',
  lookout: 'M-7 7-2-1 1 3 5-3 9 7ZM3-1V-8H8L6-6 8-4H3',
  bowl: 'M-8-2H8Q7 5 0 5Q-7 5-8-2ZM-4 7H4M0-5V-8M4-4 6-6',
  egg: 'M0-8C4-8 7-2 7 3Q7 8 0 8Q-7 8-7 3C-7-2-4-8 0-8ZM-6 2-2 0 0 3 3 1 6 2',
  aban: 'M-1-8A5.5 5.5 0 1 1-1 3A5.5 5.5 0 1 1-1-8ZM3 2 8 7M-3-4-1-6',
  frog: 'M-8-3A3 3 0 0 1-3-5H3A3 3 0 0 1 8-3L8 2Q8 7 0 7Q-8 7-8 2ZM-4-2H-3M3-2H4M-3 3Q0 5 3 3',
  ring: 'M0-7A7 7 0 1 1 0 7A7 7 0 1 1 0-7ZM0-3V3M-3 0H3',
  chest: 'M-7 0V-2Q-7-6 0-6Q7-6 7-2V6H-7ZM-7 0H7M-2-1H2V3H-2Z',
  flag: 'M-5 7V-8L7-5 2 0-5-2',
  way: 'M0-8 7 0 0 8-7 0ZM0-3V3',
  foe: 'M-7-1-4-6-2-2H2L4-6 7-1 6 5 0 8-6 5ZM-3 2H-2M2 2H3'
} as const;

type SymbolName = keyof typeof icons;
type ScreenPoint = {x: number; y: number};
type Box = {left: number; top: number; right: number; bottom: number};
type Landmark = {id: string; label: string; symbol: SymbolName; site: Point; seen: boolean; small?: boolean; fixed?: boolean; activity?: boolean};
type Pin = {site: Landmark; anchor: ScreenPoint; point: ScreenPoint; active: boolean; pinned: boolean; radius: number};
type MapHit = {id: string; point: ScreenPoint; radius: number; label?: Box};

const mainStops: readonly {id: string; label: string; symbol: SymbolName}[] = [
  {id: 'camp', label: '溪边营地', symbol: 'camp'}, {id: 'table', label: '第五只碗', symbol: 'bowl'},
  {id: 'mouse', label: '阿鼠', symbol: 'mouse'}, {id: 'startRun', label: '飞信接力', symbol: 'post'},
  {id: 'crag', label: '溪谷裂岩', symbol: 'stone'}, {id: 'market', label: '暖汤埠', symbol: 'soup'},
  {id: 'lookout', label: '瞭望台', symbol: 'lookout'}, {id: 'grove', label: '苔林', symbol: 'trees'},
  {id: 'bridge', label: '断桥', symbol: 'bridge'}, {id: 'wind', label: '风口', symbol: 'wind'},
  {id: 'bell', label: '钟庭', symbol: 'bell'}
];

const paths = new Map<SymbolName, Path2D>();
const glyph = (g: CanvasRenderingContext2D, name: SymbolName, x: number, y: number, size: number) => {
  let path = paths.get(name);
  if (!path) {
    path = new Path2D(icons[name]);
    paths.set(name, path);
  }
  g.save();
  g.translate(x, y);
  g.scale(size / 9, size / 9);
  g.lineWidth = 1.55;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(path);
  g.restore();
};

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const boxAt = (x: number, y: number, w: number, h: number): Box =>
  ({left: x - w * .5, top: y - h * .5, right: x + w * .5, bottom: y + h * .5});
const pointIn = (p: ScreenPoint, box: Box) =>
  p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const grain = (x: number, y: number) =>
  (((Math.imul(x + 331, 374761393) ^ Math.imul(y + 113, 668265263)) >>> 12) & 255) / 255;

function kindOf(site: Place): SymbolName {
  if (site.kind === 'recruit') {
    if (site.id === 'egg' || site.id === 'aban' || site.id === 'mouse') return site.id;
  }
  switch (site.kind) {
    case 'chest': return 'chest';
    case 'rest': case 'errand': return 'soup';
    case 'memory': return 'lookout';
    case 'spout': case 'voice': case 'table': case 'instrument': return 'bowl';
    case 'chime': case 'bell': return 'bell';
    case 'cache': return 'ring';
    case 'stone': return 'stone';
    case 'bridge': return 'bridge';
    case 'post': case 'office': return 'post';
    case 'launch': return 'wind';
    default: return site.id.startsWith('sky') ? 'ring' : site.id.startsWith('gate') ? 'post' : 'way';
  }
}

function strokeRoute(g: CanvasRenderingContext2D, points: readonly ScreenPoint[], outer: string, inner: string, size: number) {
  if (points.length < 2) return;
  const [first, ...rest] = points;
  g.beginPath();
  g.moveTo(first.x, first.y);
  for (const p of rest) g.lineTo(p.x, p.y);
  g.lineWidth = size + 2;
  g.strokeStyle = outer;
  g.stroke();
  g.lineWidth = size;
  g.strokeStyle = inner;
  g.stroke();
}

export class Cartography {
  readonly paper = document.createElement('canvas');
  readonly world: Valley;
  private readonly hits = new WeakMap<HTMLCanvasElement, MapHit[]>();
  private readonly west: number;
  private readonly north: number;
  private readonly xUnit: number;
  private readonly zUnit: number;

  constructor(world: Valley) {
    this.world = world;
    const grid = world.data.grid;
    this.west = grid.x;
    this.north = grid.z + (grid.nz - 1) * grid.step;
    this.xUnit = width / ((grid.nx - 1) * grid.step);
    this.zUnit = height / ((grid.nz - 1) * grid.step);
    this.paper.width = width;
    this.paper.height = height;
    this.paintPaper();
  }

  xy(x: number, z: number): [number, number] {
    return [(x - this.west) * this.xUnit, (this.north - z) * this.zUnit];
  }

  private project(site: Point): ScreenPoint {
    const [x, y] = this.xy(site.x, site.z);
    return {x, y};
  }

  private paintPaper() {
    const graph = this.paper.getContext('2d')!;
    const samples = document.createElement('canvas');
    const w = samples.width = width / 2;
    const h = samples.height = height / 2;
    const terrain = samples.getContext('2d')!;
    const image = terrain.createImageData(w, h);
    const elevation = new Float32Array(w * h);
    const forestSize = 22;
    const cols = Math.ceil(width / forestSize);
    const rows = Math.ceil(height / forestSize);
    const forest = new Uint16Array(cols * rows);
    const trees = new Map<number, {x: number; y: number; count: number}>();
    for (const tree of this.world.data.props) {
      if (!tree.k.startsWith('Tree')) continue;
      const p = this.project(tree);
      if (p.x < 6 || p.x > width - 6 || p.y < 6 || p.y > height - 6) continue;
      const key = Math.floor(p.y / forestSize) * cols + Math.floor(p.x / forestSize);
      forest[key]++;
      const growth = trees.get(key);
      if (growth) {
        growth.x += p.x;
        growth.y += p.y;
        growth.count++;
      } else trees.set(key, {...p, count: 1});
    }
    for (let j = 0; j < h; j++) {
      const z = this.north - j * 2 / this.zUnit;
      for (let i = 0; i < w; i++) elevation[j * w + i] = this.world.ground(this.west + 2 * i / this.xUnit, z);
    }
    const density = (x: number, y: number) => forest[clamp(y, 0, rows - 1) * cols + clamp(x, 0, cols - 1)];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        const level = elevation[k];
        const dx = elevation[j * w + Math.min(w - 1, i + 1)] - elevation[j * w + Math.max(0, i - 1)];
        const dy = elevation[Math.min(h - 1, j + 1) * w + i] - elevation[Math.max(0, j - 1) * w + i];
        const fx = 2 * i / forestSize - .5;
        const fy = 2 * j / forestSize - .5;
        const a = Math.floor(fx);
        const b = Math.floor(fy);
        const canopy = lerp(lerp(density(a, b), density(a + 1, b), fx - a),
          lerp(density(a, b + 1), density(a + 1, b + 1), fx - a), fy - b);
        const woods = clamp(canopy / 8.5, 0, 1);
        const ridge = clamp((level - 4) / 25, 0, 1);
        const sky = clamp((level - 29) / 16, 0, 1);
        const slope = Math.hypot(dx, dy);
        const contour = Math.round(level / 3);
        const line = slope > .052 ? 1 - clamp(Math.abs(level - contour * 3) / (.028 + slope * .26), 0, 1) : 0;
        const light = clamp((dy + dx * .64) * 13, -22, 16);
        const texture = (grain(i, j) - .5) * 5 + Math.sin(i * .19 + j * .22) * 1.25;
        const tone = light + texture - line * (contour % 4 === 0 ? 28 : 17);
        image.data[k * 4] = lerp(lerp(230, 199, ridge), 225, sky) - woods * 30 + tone;
        image.data[k * 4 + 1] = lerp(lerp(224, 186, ridge), 213, sky) - woods * 13 + tone;
        image.data[k * 4 + 2] = lerp(lerp(184, 149, ridge), 182, sky) - woods * 14 + tone;
        image.data[k * 4 + 3] = 255;
      }
    }
    terrain.putImageData(image, 0, 0);
    graph.drawImage(samples, 0, 0, width, height);
    graph.lineCap = 'round';
    graph.lineJoin = 'round';

    const keyPoints = mainStops.map(p => this.world.places.get(p.id)).filter((p): p is Place => !!p).map(p => this.project(p));
    for (const [key, tree] of trees) {
      if (tree.count < 2 || grain(key, 42) < .39) continue;
      const x = tree.x / tree.count;
      const y = tree.y / tree.count;
      if (keyPoints.some(p => Math.hypot(x - p.x, y - p.y) < 17)) continue;
      graph.strokeStyle = tree.count > 6 ? '#5d7862af' : '#6f8669a8';
      glyph(graph, 'trees', x, y, 5 + grain(key, 81) * 2.9);
    }
    for (const plateau of this.world.data.platforms) {
      const p = this.project(plateau);
      graph.strokeStyle = '#92794ea3';
      glyph(graph, 'lookout', p.x, p.y, 11);
    }

    const river: ScreenPoint[] = [];
    const flushRiver = () => {
      strokeRoute(graph, river, '#7f9f94', '#83b6ac', 8);
      if (river.length > 1) {
        graph.lineWidth = 1.1;
        graph.strokeStyle = '#c2dbc8';
        graph.stroke();
      }
      river.length = 0;
    };
    for (let z = this.world.data.grid.z; z <= Z(42); z += 1.4) {
      const x = riverX(z);
      if (this.world.ground(x, z) < waterY(z) + .08) river.push(this.project({x, z}));
      else flushRiver();
    }
    flushRiver();
    for (const fall of this.world.data.falls ?? []) {
      const p = this.project(fall.pool ?? fall);
      graph.fillStyle = '#88b5ab';
      graph.strokeStyle = '#668f86';
      graph.lineWidth = 1.25;
      graph.beginPath();
      graph.ellipse(p.x, p.y, fall.width * .83, fall.width * .48, 0, 0, Math.PI * 2);
      graph.fill();
      graph.stroke();
      strokeRoute(graph, (fall.outlet ?? []).map(a => this.project(a)), '#a3c3af', '#5e9f9c', 2);
      graph.strokeStyle = '#ebeed0';
      glyph(graph, 'wind', p.x, p.y, 4.7);
    }
    for (const route of this.world.data.paths) {
      strokeRoute(graph, route.map(([x, z]) => this.project({x, z})), '#978567a8', '#f0dfb3', 2.5);
    }
  }

  private landmarks(sim: Adventure, objective: Place | undefined, mini: boolean): Landmark[] {
    const known = new Set(sim.save.found);
    const visited = new Set(sim.save.supper?.rest ?? []);
    const knownCache = sim.save.supper?.memories ?? [];
    const hero = sim.hero;
    const places = this.world.places;
    const pins: Landmark[] = [];
    const ids = new Set<string>();
    const add = (value: Landmark) => {
      if (ids.has(value.id)) return;
      if (mini && Math.hypot(value.site.x - hero.x, value.site.z - hero.z) > 49) return;
      ids.add(value.id);
      pins.push(value);
    };
    for (const p of mainStops) {
      const site = p.id === 'bridge' ? this.world.data.bridge : places.get(p.id);
      if (!site) continue;
      add({
        ...p, site, fixed: true,
        label: p.id === 'bridge' && sim.save.groveBridge ? '吊桥' : p.label,
        seen: p.id === 'table' || known.has(p.id) || sim.save.stones.includes(p.id) ||
          p.id === 'mouse' && sim.party.state.unlocked.includes('mouse') ||
          p.id === 'bridge' && sim.save.groveBridge || known.has(this.world.zone(site).id)
      });
    }
    for (const id of visited) {
      const site = places.get(id);
      if (site) add({id, site, symbol: 'soup', label: '', small: true, fixed: true, seen: true});
    }
    for (const p of this.world.data.items) {
      const near = Math.hypot(p.x - hero.x, p.z - hero.z) < (mini ? 26 : 36);
      const discovered = near || !mini && known.has(this.world.zone(p).id);
      if (!discovered) continue;
      const cache = p.kind === 'cache' && !knownCache.includes(Number(p.id.slice(5)));
      const chest = p.kind === 'chest' && !sim.save.opened.includes(p.id);
      if (cache || chest) add({id: p.id, site: p, symbol: kindOf(p), label: '', small: true, seen: true});
    }
    const pinned = sim.target ? places.get(sim.target) : undefined;
    if (pinned) add({id: pinned.id, site: pinned, symbol: kindOf(pinned), label: pinned.title, seen: true, fixed: true});
    if (objective) add({
      id: objective.id, site: objective, symbol: kindOf(objective), label: objective.title,
      seen: true, fixed: places.has(objective.id)
    });
    return pins;
  }

  private arrange(points: Landmark[], project: (p: Point) => ScreenPoint, hero: ScreenPoint, objective?: string, target?: string): Pin[] {
    const order = (p: Landmark) => p.id === objective ? 0 : p.id === target ? 1 : p.activity ? 2 : p.small ? 4 : 3;
    const pins: Pin[] = [];
    for (const site of points.sort((a, b) => order(a) - order(b))) {
      const active = site.id === objective;
      const pinned = site.id === target;
      const radius = active || pinned ? 14 : site.activity ? 9 : site.small ? 7.5 : 11.5;
      const anchor = project(site.site);
      const options = [anchor];
      if (!site.small || active || pinned || site.activity) {
        for (const radius of [25, 42, 61]) {
          for (let k = 0; k < 8; k++) {
            const a = (k + .5) * Math.PI / 4;
            options.push({x: anchor.x + Math.cos(a) * radius, y: anchor.y + Math.sin(a) * radius});
          }
        }
      }
      const available = options.find(p => p.x >= margin + radius && p.x <= width - margin - radius &&
        p.y >= margin + radius && p.y <= height - margin - radius &&
        Math.hypot(p.x - hero.x, p.y - hero.y) >= radius + 13 &&
        pins.every(other => Math.hypot(p.x - other.point.x, p.y - other.point.y) >= radius + other.radius + 7));
      if (available) pins.push({site, anchor, point: available, active, pinned, radius});
    }
    return pins;
  }

  private drawPin(g: CanvasRenderingContext2D, pin: Pin) {
    const {x, y} = pin.point;
    if (pin.point !== pin.anchor) {
      g.beginPath();
      g.moveTo(pin.anchor.x, pin.anchor.y);
      g.lineTo(x, y);
      g.strokeStyle = pin.active ? '#98642d' : '#526551a9';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.beginPath();
    if (pin.active) {
      g.moveTo(x, y - pin.radius - 3);
      g.lineTo(x + pin.radius + 3, y);
      g.lineTo(x, y + pin.radius + 3);
      g.lineTo(x - pin.radius - 3, y);
      g.closePath();
    } else g.arc(x, y, pin.radius, 0, Math.PI * 2);
    g.fillStyle = pin.active ? '#e7ad55' : pin.pinned ? '#754a3f' : pin.site.activity ? '#2d7280' : pin.site.seen ? '#436a56' : '#e9d8ae';
    g.strokeStyle = pin.active ? '#744219' : pin.pinned || pin.site.seen ? vellum : '#7c7456';
    g.lineWidth = pin.active ? 2.7 : 1.7;
    g.fill();
    g.stroke();
    g.strokeStyle = !pin.active && (pin.pinned || pin.site.seen) ? '#fff0c6' : ink;
    glyph(g, pin.site.symbol, x, y, pin.radius * .64);
  }

  private labels(g: CanvasRenderingContext2D, pins: Pin[], hero: ScreenPoint, compact: boolean): MapHit[] {
    const blocked = [
      boxAt(hero.x, hero.y, 27, 30),
      boxAt(width - 40, 42, 54, 61),
      boxAt(92, height - 33, 146, 22),
      ...pins.map(p => boxAt(p.point.x, p.point.y, p.radius * 2 + 5, p.radius * 2 + 5))
    ];
    const hits: MapHit[] = [];
    for (const pin of pins) {
      const {x, y} = pin.point;
      const hit: MapHit = {id: pin.site.id, point: pin.point, radius: pin.radius + 7};
      if (pin.site.fixed || pin.site.small && pin.site.seen) hits.push(hit);
      if (!pin.site.label) continue;
      const size = pin.active || pin.pinned ? compact ? 29 : 21 : compact ? 24 : 19;
      g.font = `${pin.active ? 750 : 650} ${size}px ${font}`;
      const words = pin.site.label;
      const span = g.measureText(words).width + 9;
      const step = pin.radius + 8;
      const options = [
        [x + step + span / 2, y], [x - step - span / 2, y],
        [x, y - step - size / 2], [x, y + step + size / 2],
        [x + span * .29, y - step - size / 2], [x - span * .29, y + step + size / 2]
      ];
      for (const [u, v] of options) {
        const box = boxAt(u, v, span, size + 5);
        if (box.left < margin || box.right > width - margin || box.top < margin || box.bottom > height - margin ||
          blocked.some(other => overlaps(box, other))) continue;
        blocked.push(box);
        hit.label = box;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 5.4;
        g.strokeStyle = '#f4e7c3';
        g.strokeText(words, u, v);
        g.fillStyle = pin.active ? '#783c16' : ink;
        g.fillText(words, u, v);
        break;
      }
    }
    return hits;
  }

  private player(g: CanvasRenderingContext2D, place: ScreenPoint, yaw: number, actor: Adventure['character'], small: boolean) {
    const r = small ? 11.5 : 12.5;
    g.save();
    g.translate(place.x, place.y);
    g.rotate(Math.atan2(this.xUnit * Math.sin(yaw), this.zUnit * Math.cos(yaw)));
    g.beginPath();
    g.moveTo(0, -r * 1.78);
    g.lineTo(-r * .54, -r * .66);
    g.lineTo(r * .54, -r * .66);
    g.closePath();
    g.fillStyle = '#ffebad';
    g.strokeStyle = '#335d4f';
    g.lineWidth = 2.5;
    g.fill();
    g.stroke();
    g.restore();
    g.beginPath();
    g.arc(place.x, place.y, r, 0, Math.PI * 2);
    g.fillStyle = '#254d42';
    g.strokeStyle = '#ffefd2';
    g.lineWidth = 2.5;
    g.fill();
    g.stroke();
    g.strokeStyle = '#ffedba';
    glyph(g, actor, place.x, place.y, r * .74);
  }

  private enemies(g: CanvasRenderingContext2D, sim: Adventure, project: (p: Point) => ScreenPoint,
    hero: ScreenPoint, shown: readonly ScreenPoint[], mini: boolean) {
    const closest = sim.foes.filter(e => sim.targetable(e) && Math.abs(e.y - sim.hero.y) < 5.1)
      .map(e => ({e, distance: Math.hypot(e.x - sim.hero.x, e.z - sim.hero.z)}))
      .filter(r => r.distance < (mini ? 27 : 20)).sort((a, b) => a.distance - b.distance).slice(0, mini ? 5 : 3);
    const used = [...shown, hero];
    for (const {e} of closest) {
      const p = project(e);
      if (used.some(q => Math.hypot(p.x - q.x, p.y - q.y) < (mini ? 12 : 11))) continue;
      used.push(p);
      const danger = e.mode === 'tell' || e.mode === 'lunge';
      g.beginPath();
      g.arc(p.x, p.y, danger ? 8 : 6.5, 0, Math.PI * 2);
      g.fillStyle = danger ? '#9b463c' : '#79504a';
      g.strokeStyle = '#ffe7bf';
      g.lineWidth = 1.7;
      g.fill();
      g.stroke();
      if (mini || danger) glyph(g, 'foe', p.x, p.y, 4.6);
    }
  }

  private frame(g: CanvasRenderingContext2D) {
    g.strokeStyle = '#77694caa';
    g.lineWidth = 1.6;
    g.strokeRect(8, 8, width - 16, height - 16);
    g.strokeStyle = '#f2e5bfbd';
    g.lineWidth = 1;
    g.strokeRect(11, 11, width - 22, height - 22);
    const x = width - 42;
    const y = 51;
    g.strokeStyle = '#3c5849';
    g.fillStyle = ink;
    glyph(g, 'way', x, y, 13);
    g.beginPath();
    g.moveTo(x, y - 12);
    g.lineTo(x + 6, y);
    g.lineTo(x, y + 3);
    g.closePath();
    g.fill();
    g.font = `700 16px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('北', x, y - 24);
    const scale = 50 * this.xUnit;
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.beginPath();
    for (const p of [33, 33 + scale / 2, 33 + scale]) {
      g.moveTo(p, height - 29);
      g.lineTo(p, height - 23);
    }
    g.moveTo(33, height - 25);
    g.lineTo(33 + scale, height - 25);
    g.stroke();
    g.font = `650 14px ${font}`;
    g.fillText('50 米', 33 + scale / 2, height - 38);
  }

  private minimap(g: CanvasRenderingContext2D, canvas: HTMLCanvasElement, sim: Adventure, objective?: Place) {
    const w = canvas.width;
    const h = canvas.height;
    const r = Math.min(w, h) * .5;
    const hero = {x: w / 2, y: h / 2};
    const origin = this.project(sim.hero);
    const scale = r / 50;
    const p = (site: Point) => {
      const position = this.project(site);
      return {x: hero.x + (position.x - origin.x) * scale, y: hero.y + (position.y - origin.y) * scale};
    };
    g.save();
    g.beginPath();
    g.arc(hero.x, hero.y, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = vellum;
    g.fillRect(0, 0, w, h);
    const left = Math.max(0, origin.x - hero.x / scale);
    const top = Math.max(0, origin.y - hero.y / scale);
    const spanX = Math.min(width, origin.x + hero.x / scale) - left;
    const spanY = Math.min(height, origin.y + hero.y / scale) - top;
    if (spanX > 0 && spanY > 0) g.drawImage(this.paper, left, top, spanX, spanY,
      hero.x + (left - origin.x) * scale, hero.y + (top - origin.y) * scale, spanX * scale, spanY * scale);
    const occupied = [hero];
    const goal = objective ? p(objective) : undefined;
    const goalDistance = goal ? Math.hypot(goal.x - hero.x, goal.y - hero.y) : 0;
    if (goal && goalDistance >= 16 && goalDistance <= r - 18) occupied.push(goal);
    for (const stop of this.landmarks(sim, objective, true)) {
      if (stop.id === objective?.id) continue;
      const point = p(stop.site);
      if (Math.hypot(point.x - hero.x, point.y - hero.y) > r - 13 ||
        occupied.some(other => Math.hypot(point.x - other.x, point.y - other.y) < 18)) continue;
      occupied.push(point);
      this.drawPin(g, {site: stop, point, anchor: point, active: false, pinned: stop.id === sim.target, radius: stop.small ? 6.5 : 8.6});
    }
    this.enemies(g, sim, p, hero, occupied, true);
    if (goal && objective) {
      if (goalDistance > r - 18) {
        const angle = Math.atan2(goal.y - hero.y, goal.x - hero.x);
        const edge = r - 14;
        g.save();
        g.translate(hero.x + Math.cos(angle) * edge, hero.y + Math.sin(angle) * edge);
        g.rotate(angle);
        g.beginPath();
        g.moveTo(10, 0);
        g.lineTo(-8, -8);
        g.lineTo(-4, 0);
        g.lineTo(-8, 8);
        g.closePath();
        g.fillStyle = '#f6c371';
        g.strokeStyle = '#623e27';
        g.lineWidth = 2.5;
        g.fill();
        g.stroke();
        g.restore();
      } else if (goalDistance >= 16) {
        this.drawPin(g, {
          site: {id: objective.id, site: objective, symbol: kindOf(objective), label: '', seen: true},
          point: goal, anchor: goal, active: true, pinned: false, radius: 8.6
        });
      } else {
        g.beginPath();
        g.arc(hero.x, hero.y, 17, 0, Math.PI * 2);
        g.strokeStyle = '#b87632';
        g.lineWidth = 2.6;
        g.stroke();
      }
    }
    this.player(g, hero, sim.cameraYaw, sim.character, true);
    g.strokeStyle = '#3a544178';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(hero.x, hero.y, r - 1.2, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  draw(canvas: HTMLCanvasElement, sim: Adventure, mini = false, trail: readonly Point[] = [], activities: readonly string[] = []) {
    if (!mini) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const objective = sim.objective();
    if (mini) {
      this.hits.delete(canvas);
      this.minimap(g, canvas, sim, objective);
      return;
    }
    g.drawImage(this.paper, 0, 0);
    const project = (site: Point) => this.project(site);
    const hero = project(sim.hero);
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.setLineDash([2, 9]);
    strokeRoute(g, trail.map(project), '#fff4cb', '#9b5227', 4.8);
    g.restore();
    const landmarks = this.landmarks(sim, objective, false);
    for (const id of new Set(activities)) {
      const site = this.world.places.get(id);
      if (!site || id === objective?.id || id === sim.target) continue;
      const mark = landmarks.find(pin => pin.id === id);
      if (mark) mark.activity = true;
      else landmarks.push({id, site, label: '', symbol: kindOf(site), seen: true, small: true, fixed: true, activity: true});
    }
    const pins = this.arrange(landmarks, project, hero, objective?.id, sim.target ?? undefined);
    this.enemies(g, sim, project, hero, pins.map(pin => pin.point), false);
    for (const pin of pins) this.drawPin(g, pin);
    this.hits.set(canvas, this.labels(g, pins, hero, canvas.clientWidth < 330));
    this.player(g, hero, sim.cameraYaw, sim.character, false);
    this.frame(g);
    return pins.some(pin => pin.site.activity);
  }

  nominate(canvas: HTMLCanvasElement, clientX: number, clientY: number): string | null {
    const hits = this.hits.get(canvas);
    const rect = canvas.getBoundingClientRect();
    if (!hits || rect.width <= 0 || rect.height <= 0 ||
      clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const point = {
      x: (clientX - rect.left) * canvas.width / rect.width,
      y: (clientY - rect.top) * canvas.height / rect.height
    };
    const iconHit = hits.find(hit => Math.hypot(point.x - hit.point.x, point.y - hit.point.y) <= 10);
    if (iconHit) return iconHit.id;
    const byLabel = hits.find(hit => hit.label && pointIn(point, hit.label));
    if (byLabel) return byLabel.id;
    let nearest: string | null = null;
    let nearestDistance = Infinity;
    const touch = 12 * Math.max(canvas.width / rect.width, canvas.height / rect.height);
    for (const hit of hits) {
      const distance = Math.hypot(point.x - hit.point.x, point.y - hit.point.y);
      if (distance <= Math.max(hit.radius, Math.min(29, touch)) && distance < nearestDistance) {
        nearest = hit.id;
        nearestDistance = distance;
      }
    }
    return nearest;
  }
}
