import {Color3} from '@babylonjs/core/Maths/math.color';
import {Quaternion, Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {fishKinds, type Fishing, type Species} from './fishing.ts';

const css = `
.echo-angling{position:absolute;z-index:2;left:50%;bottom:max(30px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(400px,55vw);padding:12px 14px;color:#fff3d5;background:#233e37f2;border:1px solid #c7a872;border-radius:11px;box-shadow:0 6px 24px #17292065;pointer-events:auto;text-shadow:none;font:14px/1.35 "Microsoft YaHei",system-ui,sans-serif}
.echo-angling strong,.echo-angling small{display:block}.echo-angling small{color:#efe0b0;font-size:12px}.echo-angling strong{margin:2px 0 3px;font-size:17px}.echo-angling .angling-title{letter-spacing:.12em}.echo-angling .angling-actions{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:8px}
.echo-angling button{min-height:42px;border:1px solid #bea776;border-radius:6px;padding:4px 12px;font-weight:700;touch-action:none}.echo-angling button:first-child{background:#e5bb71;color:#382916}.echo-angling button[data-held=true]{background:#fbdf9b}.echo-angling button:focus-visible{outline:2px solid #f9e8a3;outline-offset:2px}
.echo-angling[data-phase=bite] strong{color:#ffe09b}.echo-angling[data-phase=bite] .angling-actions button:first-child{background:#ffe3a0}.echo-angling[data-rush=true] strong{color:#ffccad}
.echo-angling .angling-reel{display:grid;grid-template-columns:65px minmax(0,1fr);gap:4px 7px;align-items:center;margin:7px 0 4px;font-size:12px}
.echo-angling .angling-track{position:relative;height:8px;border-radius:6px;background:#e3bd8a35}.echo-angling .angling-track:first-of-type::before{content:"";position:absolute;left:19%;width:53%;height:100%;background:#9ab88485;border-radius:6px}
.echo-angling .angling-track i{position:absolute;z-index:1;top:-3px;width:4px;height:14px;border-radius:3px;background:#ffe4a2;transform:translateX(-50%);box-shadow:0 0 0 1px #202d26}
.echo-angling .angling-track b{display:block;height:100%;border-radius:6px;background:#d7b077}
body.echo-fishing #keyhelp{visibility:hidden}
@media(max-height:570px){.echo-angling{bottom:max(13px,env(safe-area-inset-bottom));width:min(336px,50vw);padding:7px 10px;font-size:12px}.echo-angling strong{font-size:15px}.echo-angling .angling-actions{margin-top:5px}.echo-angling button{min-height:44px}.echo-angling .angling-reel{margin-top:4px}}
`;

function proceduralFish(view: ValleyView, species: Species, material: StandardMaterial) {
  const palette = fishKinds[species];
  const skin = Color3.FromHexString(palette.color);
  const tail = Color3.FromHexString(palette.tail);
  const belly = Color3.FromHexString(species === 1 ? '#f1ba81' : '#d1d7a5');
  const dark = Color3.FromHexString('#253b38');
  const shine = Color3.FromHexString('#fff9dd');
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number, color: Color3) => {
    const index = positions.length / 3;
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b, 1);
    return index;
  };
  const ellipse = (x: number, y: number, z: number, length: number, tall: number, broad: number,
    paint: (ring: number, angle: number) => Color3, rings = 10, sides = 12) => {
    const first = positions.length / 3;
    for (let i = 0; i <= rings; i++) {
      const section = i / rings;
      const round = Math.max(.016, Math.sin(section * Math.PI) ** .78);
      for (let j = 0; j < sides; j++) {
        const angle = j / sides * 2 * Math.PI;
        add(x + (section * 2 - 1) * length, y + Math.cos(angle) * (1 + .11 * section) * tall * round,
          z + Math.sin(angle) * broad * round, paint(section, angle));
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
      const a = first + i * sides + j;
      const b = first + i * sides + (j + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  };
  const length = [ .91, .74, 1.15 ][species];
  const tall = [ .34, .42, .25 ][species];
  const broad = [ .24, .31, .20 ][species];
  ellipse(0, 0, 0, length, tall, broad, (section, angle) => {
    let color = Color3.Lerp(skin, belly, Math.max(0, -Math.cos(angle)) ** .75);
    if (species === 2 && section > .23 && section < .71 && Math.sin(section * 54 + Math.cos(angle) * 2) > .58) {
      color = Color3.Lerp(color, tail, .42);
    }
    return color;
  });
  const sail = (points: [number, number, number][]) => {
    const start = positions.length / 3;
    points.forEach(([x, y, z], i) => add(x, y, z, i % 2 ? tail : skin));
    for (let i = 1; i < points.length - 1; i++) indices.push(start, start + i, start + i + 1);
  };
  const tailY = [.31, .45, .33][species];
  const tailEnd = -length - [.35, .39, .54][species];
  sail([[-length + .10, 0, 0], [tailEnd + .085, tailY, 0], [tailEnd, tailY * .66, 0],
    [tailEnd + (species === 1 ? -.005 : .24), 0, .05], [tailEnd, -tailY * .68, 0],
    [tailEnd + .09, -tailY, 0]]);
  sail([[.25, tall * .94, 0], [-.27, tall * 1.57, .015], [-.54, tall * 1.35, .02], [-.62, tall * .69, 0]]);
  for (const side of [-1, 1]) {
    sail([[.23, -.10, side * broad * .93], [-.29, -.28, side * broad * 1.51], [-.16, -.04, side * broad * 1.15]]);
    ellipse(length * .64, tall * .30, side * broad * .83, .096, .090, .053, () => dark, 5, 8);
    ellipse(length * .672, tall * .39, side * broad, .027, .025, .014, () => shine, 4, 6);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals, {useRightHandedSystem: true});
  const mesh = new Mesh(palette.name, view.scene);
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  data.normals = normals;
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.setEnabled(false);
  return mesh;
}

class FishingHUD {
  private fishing: Fishing | undefined;
  private pointer: number | null = null;
  private readonly panel = document.createElement('section');
  private readonly stylesheet = document.createElement('style');
  private readonly title: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly detail: HTMLElement;
  private readonly bars: HTMLElement;
  private readonly tension: HTMLElement;
  private readonly needle: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly grip: HTMLButtonElement;
  private readonly exit: HTMLButtonElement;
  private readonly events = new AbortController();

  constructor() {
    this.stylesheet.textContent = css;
    document.head.append(this.stylesheet);
    this.panel.className = 'echo-angling';
    this.panel.hidden = true;
    this.panel.setAttribute('aria-label', '听漂钓鱼');
    this.panel.innerHTML = `
      <small class="angling-title"></small><strong role="status" aria-live="polite"></strong><small class="angling-detail"></small>
      <div class="angling-reel" hidden>
        <span>鱼线张力</span><div class="angling-track" role="meter" aria-label="鱼线张力" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        <span>收线进度</span><div class="angling-track" role="progressbar" aria-label="收线进度" aria-valuemin="0" aria-valuemax="100"><b></b></div>
      </div>
      <div class="angling-actions"><button type="button">收线</button><button type="button">收竿</button></div>`;
    const by = <T extends HTMLElement = HTMLElement>(query: string) => this.panel.querySelector<T>(query)!;
    this.title = by('.angling-title');
    this.prompt = by('strong');
    this.detail = by('.angling-detail');
    this.bars = by('.angling-reel');
    this.tension = by('[role="meter"]');
    this.needle = by('.angling-track i');
    this.progress = by('.angling-track b');
    this.grip = by<HTMLButtonElement>('button:first-child');
    this.exit = by<HTMLButtonElement>('button:last-child');
    this.grip.onpointerdown = event => {
      if (this.pointer !== null || event.button !== 0) return;
      event.preventDefault();
      this.pointer = event.pointerId;
      this.grip.setPointerCapture(event.pointerId);
      this.hold(true);
    };
    const released = (event: PointerEvent) => {
      if (this.pointer !== event.pointerId) return;
      this.pointer = null;
      this.hold(false);
    };
    this.grip.onpointerup = this.grip.onpointercancel = this.grip.onlostpointercapture = released;
    const key = (event: KeyboardEvent, held: boolean) => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      this.hold(held);
    };
    this.grip.onkeydown = event => key(event, true);
    this.grip.onkeyup = event => key(event, false);
    this.grip.onclick = event => { if (!event.detail) { this.hold(true); this.hold(false); } };
    this.grip.onblur = () => this.hold(false);
    this.exit.onclick = () => { this.fishing?.cancel(); this.show(undefined); };
    const stop = () => { this.pointer = null; this.hold(false); };
    window.addEventListener('blur', stop, {signal: this.events.signal});
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, {signal: this.events.signal});
    (document.getElementById('hud') ?? document.body).append(this.panel);
  }

  private hold(on: boolean) {
    this.grip.dataset.held = String(on);
    this.fishing?.setGrip(on);
  }

  show(fishing: Fishing | undefined) {
    if (this.fishing !== fishing) {
      this.hold(false);
      this.fishing = fishing;
      this.pointer = null;
    }
    const active = !!fishing?.site;
    if (this.panel.hidden === active) {
      this.panel.hidden = !active;
      document.body.classList.toggle('echo-fishing', active);
    }
    if (!active || !fishing) return;
    this.panel.dataset.phase = fishing.phase;
    this.panel.dataset.rush = String(fishing.rush);
    const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
    text(this.title, '听漂钓鱼 · ' + fishing.site!.title);
    text(this.prompt, fishing.instruction);
    const result = fishing.result;
    let detail = document.body.classList.contains('touch') ? '短按或按住按钮 · 松手放线' : 'F 短拉 · 按住 J 收线，松手放线 · 空格收竿';
    if (result?.species !== undefined) {
      const best = fishing.records.largest?.[result.species] ?? 0;
      const stock = fishing.records.fish ?? 0;
      if (result.saved === undefined) detail = '正在记录渔获…';
      else if (result.saved) detail = (result.best ? '新纪录！ ' : '') + `该鱼种最大 ${best} 克 · 鱼篓 ${stock} 尾`;
      else detail = '可再试一次';
    } else if (fishing.phase === 'result') detail = '鱼还在这一带 · 可以立即再试';
    text(this.detail, detail);
    text(this.grip, fishing.phase === 'reel' ? '收线（可按住）' : fishing.phase === 'result' ? '再钓一局' : '提竿');
    const reeling = fishing.phase === 'reel';
    this.bars.hidden = !reeling;
    this.grip.disabled = result?.species !== undefined && result.saved === undefined;
    if (reeling) {
      const tension = Math.round(fishing.tension * 100);
      const progress = Math.round(fishing.progress * 100);
      this.needle.style.left = tension + '%';
      this.progress.style.width = progress + '%';
      this.tension.setAttribute('aria-valuenow', String(Math.round(tension / 5) * 5));
      this.progress.parentElement!.setAttribute('aria-valuenow', String(Math.round(progress / 5) * 5));
    }
  }

  dispose() {
    this.hold(false);
    this.events.abort();
    this.panel.remove();
    this.stylesheet.remove();
    document.body.classList.remove('echo-fishing');
  }
}

export class AnglingView {
  private readonly view: ValleyView;
  private readonly hud: FishingHUD | null;
  private readonly rod: Mesh[];
  private readonly line: Mesh[];
  private readonly rings: Mesh[];
  private readonly float: Mesh;
  private readonly floatCap: Mesh;
  private readonly fish: Mesh[];
  private readonly equipment: Mesh[];
  private readonly markers: Mesh[] = [];
  private readonly points = Array.from({length: 5}, () => Vector3.Zero());
  private readonly bob = Vector3.Zero();
  private readonly droop = Vector3.Zero();
  private readonly direction = Vector3.Zero();
  private readonly cam = Vector3.Zero();
  private readonly focus = Vector3.Zero();
  private readonly sideCamera = Vector3.Zero();
  private readonly sideTarget = Vector3.Zero();
  private blend = 0;
  private clock = 0;

  constructor(view: ValleyView) {
    this.view = view;
    this.hud = typeof document === 'undefined' ? null : new FishingHUD();
    const pole = (name: string, diameter: number, color: string) => {
      const mesh = MeshBuilder.CreateCylinder(name, {height: 1, diameter, tessellation: 8}, view.scene);
      mesh.material = view.flat(color);
      mesh.rotationQuaternion = Quaternion.Identity();
      return mesh;
    };
    this.rod = [
      pole('鱼竿 · 木握把', .098, '#694336'), pole('鱼竿 · 竹节', .060, '#ce9d54'),
      pole('鱼竿 · 上节', .041, '#e6ba69'), pole('鱼竿 · 软梢', .027, '#a7794b')
    ];
    this.line = [pole('鱼线 · 上段', .014, '#dcead2'), pole('鱼线 · 下段', .014, '#dcead2')];
    this.float = MeshBuilder.CreateSphere('白肚浮漂', {diameter: .25, segments: 8}, view.scene);
    this.float.material = view.flat('#fff2c8');
    this.float.scaling.set(.8, 1.2, .8);
    this.floatCap = MeshBuilder.CreateCylinder('朱红漂尾', {height: .30, diameter: .09, tessellation: 8}, view.scene);
    this.floatCap.material = view.flat('#e27654');
    const halo = new StandardMaterial('浮漂水纹', view.scene);
    halo.disableLighting = true;
    halo.emissiveColor = Color3.FromHexString('#e6f1c8');
    halo.alpha = .72;
    halo.disableDepthWrite = true;
    this.rings = Array.from({length: 2}, (_, i) => {
      const mesh = MeshBuilder.CreateTorus(`浮漂水纹 ${i + 1}`, {diameter: 1, thickness: .035, tessellation: 24}, view.scene);
      mesh.material = halo;
      return mesh;
    });
    const fishMaterial = new StandardMaterial('新鲜河鱼', view.scene);
    fishMaterial.backFaceCulling = false;
    fishMaterial.emissiveColor = new Color3(.12, .11, .08);
    fishMaterial.specularColor = new Color3(.26, .25, .24);
    this.fish = ([0, 1, 2] as const).map(species => proceduralFish(view, species, fishMaterial));
    this.equipment = [...this.rod, ...this.line, ...this.rings, this.float, this.floatCap, ...this.fish];
    for (const mesh of this.equipment) {
      mesh.isPickable = false;
      mesh.setEnabled(false);
    }
    view.scene.onDisposeObservable.addOnce(() => this.hud?.dispose());
  }

  private beam(mesh: Mesh, a: Vector3, b: Vector3) {
    b.subtractToRef(a, this.direction);
    const distance = this.direction.length();
    this.direction.scaleInPlace(1 / Math.max(.001, distance));
    Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, this.direction, mesh.rotationQuaternion!);
    Vector3.CenterToRef(a, b, mesh.position);
    mesh.scaling.y = Math.max(.002, distance);
  }

  private paintMarkers(fishing: Fishing, g: Adventure) {
    for (const [i, spot] of fishing.places.entries()) {
      if (!this.markers[i]) {
        const marker = MeshBuilder.CreateTorus('浅水钓点 · ' + spot.title,
          {diameter: 1.27, thickness: .035, tessellation: 24}, this.view.scene);
        marker.isPickable = false;
        marker.material = this.rings[0].material;
        marker.position.set(spot.cast.x, spot.cast.y + .027, -spot.cast.z);
        this.markers.push(marker);
      }
      const marker = this.markers[i];
      const close = Math.hypot(g.hero.x - spot.x, g.hero.z - spot.z) < 13;
      marker.setEnabled(close && fishing.site !== spot);
      marker.visibility = .40 + .21 * Math.sin(this.clock * 2.3 + i);
    }
  }

  private composition(fishing: Fishing | undefined, dt: number) {
    const camera = this.view.camera;
    const p = fishing?.site;
    if (p) {
      const east = p.x + 4.2;
      const south = p.z - 3.8;
      const high = Math.max(p.y + 3.1, this.view.world.ground(east, south) + 1.9);
      this.sideCamera.set(east, high, -south);
      this.sideTarget.set(p.x + (p.cast.x - p.x) * .44, p.cast.y + .78, -p.z);
    }
    this.blend += ((p ? 1 : 0) - this.blend) * (1 - Math.exp(-dt * (p ? 7.2 : 5.5)));
    if (this.blend < .005) return;
    Vector3.LerpToRef(camera.position, this.sideCamera, this.blend, this.cam);
    Vector3.LerpToRef(camera.getTarget(), this.sideTarget, this.blend, this.focus);
    camera.position.copyFrom(this.cam);
    camera.setTarget(this.focus);
  }

  private animate(g: Adventure, fishing: Fishing) {
    const site = fishing.site!;
    const h = g.hero;
    const t = fishing.elapsed;
    const pull = fishing.phase === 'reel' ? fishing.tension : .21;
    const casting = fishing.phase === 'cast' ? Math.min(1, fishing.age / .61) : 1;
    const sling = fishing.phase === 'cast' ? Math.sin(casting * Math.PI) : 0;
    const dip = fishing.phase === 'bite' ? -.23 - .07 * Math.sin(fishing.age * 19) :
      fishing.falseBite ? -.048 * Math.abs(Math.sin(t * 34)) : 0;
    const recovered = fishing.phase === 'reel' ? fishing.progress * .52 : 0;
    const goalX = site.cast.x + (site.x - site.cast.x) * recovered;
    const [grip, gripEnd, middle, bend, tip] = this.points;
    grip.set(h.x + .08, h.y + 1.02, -h.z + .47);
    gripEnd.set(h.x - .46, h.y + 1.16, -h.z + .33);
    middle.set(h.x - .97, h.y + 1.61 + sling * .45, -h.z + .26);
    bend.set(h.x - 1.55, h.y + 1.85 + sling * .59 - pull * .23, -h.z + .09);
    tip.set(h.x - 2.10, h.y + 1.99 + sling * .52 - pull * .53, -h.z - .09);
    this.rod.forEach((mesh, i) => this.beam(mesh, this.points[i], this.points[i + 1]));
    this.bob.set(tip.x + (goalX - tip.x) * casting,
      tip.y + (site.cast.y + .048 + Math.sin(t * 7.2) * .034 + dip - tip.y) * casting + sling * 1.16,
      -site.cast.z + Math.sin(t * 4.8) * fishing.progress * .27);
    Vector3.CenterToRef(tip, this.bob, this.droop);
    this.droop.y -= (.39 - .32 * pull) * casting;
    this.beam(this.line[0], tip, this.droop);
    this.beam(this.line[1], this.droop, this.bob);
    this.float.position.copyFrom(this.bob);
    this.floatCap.position.copyFrom(this.bob);
    this.floatCap.position.y += .15;
    this.floatCap.rotation.z = Math.sin(t * 6.4) * .16 + dip * 1.1;
    const outcome = fishing.result;
    const landed = typeof outcome?.species === 'number';
    for (const mesh of this.equipment) {
      if (mesh !== this.rings[0] && mesh !== this.rings[1] && !this.fish.includes(mesh)) mesh.setEnabled(!landed);
    }
    for (const [i, ring] of this.rings.entries()) {
      const wave = Math.max(0, fishing.ripple - i * .24);
      ring.setEnabled(wave > .01 && casting >= 1);
      ring.position.set(this.bob.x, site.cast.y + .032, this.bob.z);
      ring.scaling.setAll(.27 + (1 - wave) * (i ? 2.65 : 2.13));
      ring.visibility = wave * (i ? .60 : .84);
    }
    for (const [i, mesh] of this.fish.entries()) {
      mesh.setEnabled(landed && i === outcome!.species);
      if (!mesh.isEnabled()) continue;
      const reveal = Math.min(1, fishing.age / .42);
      mesh.position.set(h.x - 1.20, h.y + 1.17 + Math.sin(reveal * Math.PI) * .57 + .09 * Math.sin(t * 4.6), -h.z + .33);
      mesh.rotation.set(Math.sin(t * 2.1) * .17, .36 + t * .93, Math.sin(t * 4.3) * .20);
      mesh.scaling.setAll((.38 + Math.min(1000, outcome!.weight ?? 0) / 2800) * Math.max(.08, reveal));
    }
  }

  update(g: Adventure, dt: number) {
    const adventure: Adventure & {fishing?: Fishing} = g;
    const fishing = adventure.fishing;
    this.clock += dt;
    if (fishing) this.paintMarkers(fishing, g);
    this.hud?.show(fishing?.active ? fishing : undefined);
    this.composition(fishing, dt);
    if (fishing?.site) this.animate(g, fishing);
    else for (const mesh of this.equipment) if (mesh.isEnabled()) mesh.setEnabled(false);
  }
}
