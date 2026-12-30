import type {Place, Point, Valley} from './world.ts';
import type {Adventure} from './simulation.ts';
import {bleed, detail, paintAtlas} from './atlasPaint.ts';

const width = 660;
const height = 600;
const margin = 13;
const ink = '#253e37';
const vellum = '#f1e6c8';
const font = '"Microsoft YaHei", "PingFang SC", sans-serif';
import {icons} from './field/medallions.ts';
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
  {id: 'bell', label: '钟庭', symbol: 'bell'},
  {id: 'bakery', label: '面包房', symbol: 'bakery'}, {id: 'kiln', label: '蓝瓷窑', symbol: 'kiln'},
  {id: 'windmill', label: '风琴驿', symbol: 'windmill'}, {id: 'stargazer', label: '月相台', symbol: 'stargazer'},
  {id: 'mother', label: '奶花母树', symbol: 'mother'}, {id: 'inlet', label: '南湾', symbol: 'inlet'},
  {id: 'snow', label: '望雪台', symbol: 'snow'}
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
  g.lineWidth = 1.82;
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
function kindOf(site: Place): SymbolName {
  const stop = mainStops.find(p => p.id === site.id);
  if (stop) return stop.symbol;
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
  readonly world: Valley;
  private readonly landscape: HTMLCanvasElement;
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
    this.landscape = paintAtlas(world, p => this.project(p), width, height);
  }

  xy(x: number, z: number): [number, number] {
    return [(x - this.west) * this.xUnit, (this.north - z) * this.zUnit];
  }

  private project(site: Point): ScreenPoint {
    const [x, y] = this.xy(site.x, site.z);
    return {x, y};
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
    g.fillStyle = pin.active ? '#e7ad55' : pin.pinned ? '#754a3f' : pin.site.activity ? '#2d7280' : pin.site.seen ? '#31634f' : '#fff0c9';
    g.strokeStyle = pin.active ? '#744219' : pin.pinned || pin.site.seen ? vellum : '#726446';
    g.lineWidth = pin.active ? 2.7 : 1.7;
    if (pin.active || pin.pinned) {
      g.save();
      g.strokeStyle = '#fff9dc';
      g.lineWidth = 6;
      g.stroke();
      g.restore();
    }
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
        [x + span * .29, y - step - size / 2], [x - span * .29, y + step + size / 2],
        [x - span * .29, y - step - size / 2], [x + span * .29, y + step + size / 2],
        [x - span / 2 - step, y + size*.76], [x + span / 2 + step, y + size*.76],
        [x - span / 2 - step, y - size*.76], [x + span / 2 + step, y - size*.76]
      ];
      // At camp the family table, the starting point and the inlet are only
      // a few steps apart. Keep their pins fixed and lead priority text out.
      const nearby = options.length;
      if (pin.active || pin.pinned) {
        for (const reach of [29,48,70,94]) {
          for (const side of [1,-1]) {
            options.push([x+side*(reach+span*.5),y], [x+side*(reach+span*.5),y-reach*.55],
              [x+side*reach*.63,y-reach-size*.5], [x+side*reach*.63,y+reach+size*.5]);
          }
        }
      }
      for (const [index,[u,v]] of options.entries()) {
        const box = boxAt(u, v, span, size + 5);
        if (box.left < margin || box.right > width - margin || box.top < margin || box.bottom > height - margin ||
          blocked.some(other => overlaps(box, other))) continue;
        blocked.push(box);
        hit.label = box;
        if (index >= nearby) {
          const angle = Math.atan2(v-y,u-x);
          g.beginPath();
          g.moveTo(x+Math.cos(angle)*pin.radius,y+Math.sin(angle)*pin.radius);
          g.lineTo(u,v);
          g.strokeStyle = '#fff1cc';
          g.lineWidth = 4;
          g.stroke();
          g.strokeStyle = '#824422';
          g.lineWidth = 1.6;
          g.stroke();
        }
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = compact ? 7.8 : 5.7;
        g.strokeStyle = '#fff2ce';
        g.strokeText(words, u, v);
        g.fillStyle = pin.active ? '#783c16' : ink;
        g.fillText(words, u, v);
        break;
      }
    }
    return hits;
  }

  private player(g: CanvasRenderingContext2D, place: ScreenPoint, yaw: number, actor: Adventure['character'], small: boolean) {
    const r = small ? 15 : 12.5;
    g.save();
    g.translate(place.x, place.y);
    g.rotate(Math.atan2(this.xUnit * Math.sin(yaw), this.zUnit * Math.cos(yaw)));
    g.beginPath();
    g.moveTo(0, -r * 1.87);
    g.lineTo(-r * .54, -r * .66);
    g.lineTo(r * .54, -r * .66);
    g.closePath();
    g.fillStyle = '#ffbf51';
    g.strokeStyle = '#335d4f';
    g.lineWidth = 2.5;
    g.fill();
    g.stroke();
    g.restore();
    g.beginPath();
    g.arc(place.x, place.y, r, 0, Math.PI * 2);
    g.fillStyle = '#173f38';
    g.strokeStyle = '#fff7d6';
    g.lineWidth = small ? 3.4 : 2.5;
    g.fill();
    g.stroke();
    g.strokeStyle = '#fff4bf';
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
    g.save();
    g.lineJoin = 'round';
    g.strokeStyle = '#f2e5bfad';
    g.lineWidth = 15;
    g.strokeRect(0, 0, width, height);
    g.strokeStyle = '#7e5c36c4';
    g.lineWidth = 1.7;
    g.strokeRect(7, 7, width - 14, height - 14);
    g.strokeStyle = '#fff0c6d1';
    g.lineWidth = 1;
    g.strokeRect(10, 10, width - 20, height - 20);
    const clear = (x: number, y: number, r: number) => {
      const wash = g.createRadialGradient(x,y,r*.38,x,y,r);
      wash.addColorStop(0,'#fff0ccef');
      wash.addColorStop(1,'#faebc300');
      g.fillStyle = wash;
      g.fillRect(x-r,y-r,2*r,2*r);
    };
    clear(width-44,43,47);
    g.save();
    g.translate(width-44,51);
    g.strokeStyle = '#705239';
    g.lineWidth = 1.1;
    g.beginPath();
    g.arc(0,0,13.5,0,Math.PI*2);
    g.stroke();
    g.fillStyle = '#fff5d3';
    const compass = new Path2D('M0-18L4-4L19 0L4 4L0 18L-4 4L-19 0L-4-4Z');
    g.fill(compass);
    g.stroke(compass);
    g.fillStyle = '#b44532';
    g.fill(new Path2D('M0-18L4-4L0 1L-4-4Z'));
    g.fillStyle = ink;
    g.fill(new Path2D('M0 0L4 4L0 18ZM0 0L19 0L4-4ZM0 0L-19 0L-4 4Z'));
    g.font = `700 16px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('北', 0, -26);
    g.restore();
    const scale = 50 * this.xUnit;
    g.translate(32,height-25);
    g.save();
    g.scale(1.5,.66);
    clear(scale/3,-10,52);
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 1.4;
    g.fillStyle = '#fff5d3';
    g.fillRect(0,-2,scale,4);
    g.fillStyle = ink;
    g.fillRect(0,-2,scale/2,4);
    g.strokeRect(0,-2,scale,4);
    g.textAlign = 'center';
    g.font = `700 15px ${font}`;
    g.fillText('50 米', scale/2, -8);
    g.restore();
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
    g.drawImage(this.landscape, (bleed+origin.x-50)*detail, (bleed+origin.y-50)*detail,
      100*detail, 100*detail, hero.x-r, hero.y-r, 2*r, 2*r);
    const occupied = [hero];
    const goal = objective ? p(objective) : undefined;
    const goalDistance = goal ? Math.hypot(goal.x - hero.x, goal.y - hero.y) : 0;
    if (goal && goalDistance >= 16 && goalDistance <= r - 18) {
      // Keep the original arrival threshold. A close pin stops just outside
      // the enlarged family emblem while its bearing still points to the goal.
      if (goalDistance < 31) {
        goal.x = hero.x + (goal.x - hero.x) * 31 / goalDistance;
        goal.y = hero.y + (goal.y - hero.y) * 31 / goalDistance;
      }
      occupied.push(goal);
    }
    for (const stop of this.landmarks(sim, objective, true)) {
      if (stop.id === objective?.id) continue;
      const point = p(stop.site);
      if (Math.hypot(point.x - hero.x, point.y - hero.y) > r - 13 ||
        occupied.some(other => Math.hypot(point.x - other.x, point.y - other.y) < (other === hero ? 26 : 20))) continue;
      occupied.push(point);
      this.drawPin(g, {site: stop, point, anchor: point, active: false, pinned: stop.id === sim.target, radius: stop.small ? 7.1 : 9.5});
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
        g.moveTo(11, 0);
        g.lineTo(-10, -10);
        g.lineTo(-4, 0);
        g.lineTo(-10, 10);
        g.closePath();
        g.strokeStyle = '#fffadd';
        g.lineWidth = 5;
        g.stroke();
        g.fillStyle = '#ffba49';
        g.strokeStyle = '#623e27';
        g.lineWidth = 2.5;
        g.fill();
        g.stroke();
        g.restore();
      } else if (goalDistance >= 16) {
        this.drawPin(g, {
          site: {id: objective.id, site: objective, symbol: kindOf(objective), label: '', seen: true},
          point: goal, anchor: goal, active: true, pinned: false, radius: 10
        });
      } else {
        g.beginPath();
        g.arc(hero.x, hero.y, 21, 0, Math.PI * 2);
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
      if (canvas.width !== width*detail) canvas.width = width*detail;
      if (canvas.height !== height*detail) canvas.height = height*detail;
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
    g.save();
    g.scale(detail,detail);
    g.drawImage(this.landscape,bleed*detail,bleed*detail,width*detail,height*detail,0,0,width,height);
    this.frame(g);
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
    this.hits.set(canvas, this.labels(g, pins, hero, canvas.clientWidth < 330));
    for (const pin of pins) this.drawPin(g, pin);
    this.player(g, hero, sim.cameraYaw, sim.character, false);
    g.restore();
    return pins.some(pin => pin.site.activity);
  }

  locate(canvas:HTMLCanvasElement,site:Point,id?:string) {
    const found=id&&this.hits.get(canvas)?.find(hit=>hit.id===id);
    const p=found?found.point:this.project(site);
    return {x:p.x/width,y:p.y/height};
  }

  nominate(canvas: HTMLCanvasElement, clientX: number, clientY: number): string | null {
    const hits = this.hits.get(canvas);
    const rect = canvas.getBoundingClientRect();
    if (!hits || rect.width <= 0 || rect.height <= 0 ||
      clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const point = {
      x: (clientX - rect.left) * width / rect.width,
      y: (clientY - rect.top) * height / rect.height
    };
    const iconHit = hits.find(hit => Math.hypot(point.x - hit.point.x, point.y - hit.point.y) <= 10);
    if (iconHit) return iconHit.id;
    const byLabel = hits.find(hit => hit.label && pointIn(point, hit.label));
    if (byLabel) return byLabel.id;
    let nearest: string | null = null;
    let nearestDistance = Infinity;
    const touch = 12 * Math.max(width / rect.width, height / rect.height);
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
