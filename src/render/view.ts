import '@babylonjs/core/Engines/Extensions/engine.multiRender';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Engine } from '@babylonjs/core/Engines/engine';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { MultiRenderTarget } from '@babylonjs/core/Materials/Textures/multiRenderTarget';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { CLAIM } from '../sim/country';
import { EAST, SLOUGH, TOLL, WALL } from '../sim/east';
import { BUILDINGS, footing, footprint, ground, PLACES, PROPS, ROCKS } from '../sim/town';
import { GUNS } from '../sim/feel';
import { type Hall, hallAt } from '../sim/halls';
import { clamp, type Ev, type World, wrap } from '../sim/types';
import { Actors, SHEET } from './actors';
import { gather, Grass, makeForest, PLATE, type Stand } from './forest';
import { makePuffs } from './puffs';
import { Sparks } from './sparks';
import { lampAt, lampLit, Things } from './things';
import { Geo, type Mark } from './geo';
import { makeLand, makeSplat, makeWater, AREA, type Tile } from './land';
import { FLAMES, type Light, lightAt, roomLight } from './light';
import { angled } from './looks/angled';
import { behind } from './looks/behind';
import { diorama } from './looks/diorama';
import type { Look } from './looks/look';
import { feed, material, type Value, wire } from './materials';
import { building, ramparts } from './models/buildings';
import { claim, prop } from './models/props';
import { furnishings, shell } from './models/rooms';
import { paletteTable } from './palette';
import { BLUR, BRIGHT, COMPOSE, GRADE, LAMPS, PRESENT } from './shaders';
import { Shot } from './shot';
import { makeTextures } from './textures';

export const LOOKS: Look[] = [behind, angled, diorama];
const HALF = Constants.TEXTURETYPE_HALF_FLOAT, BYTE = Constants.TEXTURETYPE_UNSIGNED_BYTE, HARD = Constants.TEXTURE_NEAREST_SAMPLINGMODE, SOFT = Constants.TEXTURE_BILINEAR_SAMPLINGMODE;
const PLATE_TILT = 0.28;
/** Each building and what hangs over from it, for when the camera backs into one. */
const WALLED = BUILDINGS.map((b) => { const f = footprint(b), m = 1; return { x0: f.x0 - m, z0: f.z0 - m, x1: f.x1 + m, z1: f.z1 + m }; });

/** One whole-picture step. */
class Pass {
  anchor: [number, number] = [0, 0];
  private wrap: EffectWrapper; private bind: (e: Effect) => void = () => {};
  constructor(engine: Engine, name: string, fragment: string, uniforms: string[], samplers: string[]) {
    this.wrap = new EffectWrapper({ engine, name, fragmentShader: fragment, uniformNames: ['res', 'anchor', ...uniforms], samplerNames: samplers });
    this.wrap.onApplyObservable.add(() => this.bind(this.wrap.effect));
  }
  run(r: EffectRenderer, to: RenderTargetTexture | null, size: [number, number], textures: Record<string, BaseTexture>, values: Record<string, Value>) {
    this.bind = (e) => {
      e.setFloat2('res', size[0], size[1]); e.setFloat2('anchor', this.anchor[0], this.anchor[1]);
      for (const k in textures) e.setTexture(k, textures[k]);
      for (const k in values) { const v = values[k]; if (typeof v === 'number') e.setFloat(k, v); else if ('m' in v) e.setMatrix(k, v); else if (v.length === 2) e.setFloat2(k, v[0], v[1]); else if (v.length === 3) e.setFloat3(k, v[0], v[1], v[2]); else e.setFloat4(k, v[0], v[1], v[2], v[3]); }
    };
    if (this.wrap.effect.isReady()) r.render(this.wrap, to);
  }
}

export interface Settings { look: number; /** Screen pixels to one of ours, or 0 to choose by screen size. */ size: number; /** 0 to 1, times what the look asks for. */ palette: number }

export class View {
  readonly engine: Engine; readonly shot = new Shot(); private sun = new Shot();
  settings: Settings = { look: 0, size: 0, palette: 1 };
  private scene: Scene; private actors: Actors; private things: Things; /** Set by whoever wants the picture to jump, in metres. It dies away by itself. */ shake = 0; /** The same for being thrown upward by a gun, in radians. */ kick = 0; /** How far to come in when aiming, and whether the camera is turned by hand. */ zoom = { near: 2.9, view: 0.07 }; hand = false; private sparks: Sparks; private forest: Stand[];
  private everything: ShaderMaterial[] = [];
  private shade: RenderTargetTexture; private photos: MultiRenderTarget; private plates: MultiRenderTarget; private photoMat: ShaderMaterial;
  private main: MultiRenderTarget | null = null; private lit!: RenderTargetTexture; private done!: RenderTargetTexture; private glow: RenderTargetTexture[] = []; private soft: RenderTargetTexture[] = [];
  private draw: EffectRenderer; private passes: Record<'compose' | 'bright' | 'blur' | 'grade' | 'present', Pass>; private table: RawTexture;
  private flames: Mark[] = []; private solidOnly: Mesh[] = []; private flatOnly: Mesh[] = []; private both: Mesh[] = []; private dome: Mesh; private casters: Mesh[] = []; private land: Tile[]; private out: Tile[] = []; private plot: Tile[] = []; private home: Mark[] = []; private grass: Grass; private solid!: ShaderMaterial; /** Rooms, each made the first time somebody goes in. */ private rooms = new Map<number, { walls: Mesh[]; solid: Mesh; marks: Mark[] }>(); private last = [1e9, 0];
  private w = 0; private h = 0; private scale = 1; private made = '';
  /** Turning the world to match the camera is somebody else's job; they read this. */
  get look() { return LOOKS[this.settings.look]; }
  get picture() { return { w: this.w - 2, h: this.h - 2, scale: this.scale }; }

  constructor(readonly canvas: HTMLCanvasElement, world: World) {
    const e = (this.engine = new Engine(canvas, false, { preserveDrawingBuffer: true, stencil: false, powerPreference: 'high-performance', adaptToDeviceRatio: true }, true));
    const s = (this.scene = new Scene(e)); s.autoClear = true; s.clearColor = new Color4(0, 0, 0, 1); s.skipPointerMovePicking = true; s.skipFrustumClipping = true;
    // Babylon would otherwise listen for the mouse as well, and swallow every press before the game hears of it.
    s.detachControl();
    // Babylon wants a camera. Ours are worked out by hand, so this one sees nothing.
    const cam = new FreeCamera('none', new Vector3(0, 0, -1), s); cam.inputs.clear(); cam.layerMask = 0;
    const eye = new FreeCamera('all', new Vector3(0, 0, -1), s); eye.inputs.clear(); eye.layerMask = 0xffffffff; s.activeCamera = cam;

    const tiles = makeTextures(s), mat = (name: string, shader = name, two = false) => { const m = material(s, name, shader, two); this.everything.push(m); return m; };
    const solid = (this.solid = mat('solid')), leafy = mat('leafy', 'solid', true), figure = mat('figure'), sprite = mat('sprite', 'sprite', true), land = mat('land'), creek = mat('creek', 'creek', true), sky = mat('sky', 'sky', true), puff = mat('puff', 'puff', true);
    const shade = mat('shade', 'shade', true), figshade = mat('figshade', 'figshade', true); this.photoMat = mat('photo');

    // The town.
    // Tollmere, and whatever lies about between the farms, are lots of their own as well.
    const sites = [...PLACES.map((p) => ({ x: p.x, z: p.z, r: 36 })), { x: TOLL.x, z: TOLL.z, r: 64 }, { x: SLOUGH.x, z: SLOUGH.z, r: 46 }, { x: 440, z: 10, r: 200 }], n = PLACES.length;
    const town = new Geo(), things = new Geo(), wild = sites.map(() => new Geo()), near = (q: { x: number; z: number; kind?: string }) => { const i = PLACES.findIndex((p) => Math.hypot(p.x - q.x, p.z - q.z) < 34 && (p.id !== 'gibbet' || q.x < 390) && (p.id !== 'slough' || q.kind !== 'reed')); return i >= 0 ? i : q.x < EAST ? -1 : Math.hypot(q.x - TOLL.x, q.z - TOLL.z) < 60 ? n : q.kind === 'reed' ? n + 1 : n + 2; };
    BUILDINGS.forEach((b, i) => { const k = near(b); if (k < 0) building(town, b, i); else wild[k].place(0, ground(b.x, b.z), 0, 0, (g) => building(g, b, i)); }); for (const p of [...PROPS, ...ROCKS]) prop(wild[near(p)] ?? things, p); wild[n].place(0, TOLL.y, 0, 0, ramparts);
    const houses = town.build('houses', s), props = things.build('props', s); houses.material = props.material = solid;
    // Each far place is a mesh of its own, so that it costs nothing until you are on the way there.
    this.out = wild.map((g, i) => { const m = g.build('place' + i, s); m.material = solid; return { mesh: m, ...sites[i] }; });
    // The plot by the creek has three ways of looking, and only one of them is ever shown.
    this.plot = [0, 1, 2].map((n) => { const g = new Geo(); g.place(CLAIM.x, ground(CLAIM.x, CLAIM.z), CLAIM.z, Math.PI, (q) => claim(q, n)); const m = g.build('plot' + n, s); m.material = solid; if (n === 2) this.home = g.marks.map((q) => ({ ...q, k: 0.6 })); return { mesh: m, x: CLAIM.x, z: CLAIM.z, r: 6 }; });
    this.flames = [...town.marks, ...things.marks, ...wild.flatMap((g) => g.marks)];
    this.land = makeLand(s); const water = makeWater(s); this.grass = new Grass(s); for (const t of this.land) t.mesh.material = land; water.material = creek; this.grass.mesh.material = leafy;
    this.forest = makeForest(s); this.actors = new Actors(s, world); this.actors.solid.material = figure; this.actors.flat.material = sprite; this.things = new Things(s, solid);
    const dome = new Geo().ball(0, 0, 0, 1, 1, 1, { c: 0xffffff }, { n: 12 }).build('dome', s); dome.material = sky; sky.disableDepthWrite = true; this.dome = dome;
    const puffs = makePuffs(s, this.flames); puffs.material = puff; this.sparks = new Sparks(s); this.sparks.mesh.material = mat('spark', 'spark', true);

    const target = (name: string, size: number) => new RenderTargetTexture(name, size, s, { type: BYTE, samplingMode: HARD, generateDepthBuffer: true, generateMipMaps: false });
    const multi = (name: string, w: number, h: number, type: number, clear: () => void) => { const m = new MultiRenderTarget(name, { width: w, height: h }, 2, s, { types: [type, type], samplingModes: [HARD, HARD], generateDepthBuffer: true, generateMipMaps: false, doNotChangeAspectRatio: true }); m.onClearObservable.add(clear); m.activeCamera = eye; return m; };
    const wipe = () => e.clear(new Color4(0, 0, 0, 0), true, true);

    // Trees have their picture taken once.
    this.plates = multi('plates', PLATE.w, PLATE.h, BYTE, wipe); const sheet: [number, number, number, number] = [PLATE.w, PLATE.h, 0, PLATE.per];
    const plateMats = this.forest.map((f, i) => {
      f.solid.material = leafy; const flat = mat('stand' + i, 'standee', true), plate = mat('plate' + i, 'plate', true);
      for (const m of [flat, plate]) feed([m], { sheet, cell: f.cell, tilt: PLATE_TILT }); wire([flat], { look: this.plates.textures[0], shape: this.plates.textures[1] }); f.flat.material = flat; return plate;
    });
    this.takePlates(plateMats);

    // People are photographed afresh every frame, which costs almost nothing and means any new movement is free.
    const side = SHEET.across * SHEET.cell; this.photos = multi('photos', side, side, BYTE, wipe); this.photos.renderList = [this.actors.solid]; this.photos.setMaterialForRendering(this.actors.solid, this.photoMat);
    wire([sprite], { look: this.photos.textures[0], shape: this.photos.textures[1] });

    this.shade = target('shade', 2048); this.shade.activeCamera = eye; this.shade.onClearObservable.add(() => e.clear(new Color4(1, 1, 1, 1), true, true));
    const trees = this.forest.map((f) => f.solid); this.casters = [houses, props, ...this.things.meshes, this.actors.solid];
    this.shade.setMaterialForRendering([houses, props, ...[...this.out, ...this.plot].map((t) => t.mesh), ...trees, ...this.things.meshes], shade); this.shade.setMaterialForRendering(this.actors.solid, figshade);
    this.both = [water, houses, props, ...this.things.meshes, puffs, this.sparks.mesh]; this.solidOnly = [this.actors.solid]; this.flatOnly = [...this.forest.map((f) => f.flat), this.actors.flat];

    wire(this.everything, { tiles, splat: makeSplat(s), sunMap: this.shade, bones: this.actors.bones });
    feed(this.everything, { span: [AREA.x0, AREA.z0, AREA.w, AREA.d], paved: [WALL.x0 - 14, WALL.z0 - 1, WALL.x1 + 10, WALL.z1 + 1] });
    this.draw = new EffectRenderer(e); this.table = paletteTable(s);
    this.passes = {
      compose: new Pass(e, 'compose', COMPOSE, ['sunVP', 'eye', 'right', 'up', 'fwd', 'half_', 'persp', 'fogCol', 'topCol', 'sunCol', 'sunDir', 'edges', 'shafts', 'time'], ['pic', 'geo', 'sunMap']),
      bright: new Pass(e, 'bright', BRIGHT, [], ['pic']), blur: new Pass(e, 'blur', BLUR, ['way'], ['pic']),
      grade: new Pass(e, 'grade', GRADE, ['bloom', 'palette', 'dither', 'rain', 'time', 'scroll', 'fogCol', 'lift', 'expose'], ['pic', 'glow', 'table']),
      present: new Pass(e, 'present', PRESENT, ['screen', 'zoom', 'nudge', 'margin', 'blurry', 'focal', 'vignette'], ['pic', 'geo', 'soft']),
    };
    window.addEventListener('resize', () => e.resize());
  }

  private takePlates(mats: ShaderMaterial[]) {
    // Each tree is drawn once, without its copies, by lending the camera a second mesh that shares its shape.
    const shots = this.forest.map((f, i) => { const m = f.solid.clone('plate' + i)!; m.makeGeometryUnique(); m.thinInstanceCount = 0; m.material = mats[i]; m.alwaysSelectAsActiveMesh = true; return m; });
    this.plates.renderList = shots; this.plates.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.plates.onAfterRenderObservable.addOnce(() => setTimeout(() => shots.forEach((m) => m.dispose()), 0));
  }

  /** Make the small pictures again whenever the window, the look or the pixel size changes. */
  private fit() {
    const e = this.engine, W = e.getRenderWidth(true), H = e.getRenderHeight(true), L = this.look;
    const scale = this.settings.size || Math.max(1, Math.round(Math.sqrt(W * H) / L.grain)), w = Math.ceil(W / scale) + 2, h = Math.ceil(H / scale) + 2, key = `${w}x${h}`;
    this.scale = scale; this.w = w; this.h = h; if (key === this.made) return; this.made = key;
    const s = this.scene; this.main?.dispose(); for (const t of [this.lit, this.done, ...this.glow, ...this.soft]) t?.dispose();
    const m = (this.main = new MultiRenderTarget('main', { width: w, height: h }, 2, s, { types: [HALF, HALF], samplingModes: [HARD, HARD], generateDepthBuffer: true, generateMipMaps: false, doNotChangeAspectRatio: true }));
    m.activeCamera = this.shade.activeCamera; m.onClearObservable.add(() => e.clear(new Color4(0, 0, 0, 0), true, true));
    const t = (n: string, k: number, type: number, sampling: number) => { const q = new RenderTargetTexture(n, { width: Math.max(1, Math.ceil(w / k)), height: Math.max(1, Math.ceil(h / k)) }, s, { type, samplingMode: sampling, generateDepthBuffer: false, generateMipMaps: false }); q.wrapU = q.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return q; };
    this.lit = t('lit', 1, HALF, HARD); this.done = t('done', 1, BYTE, HARD); this.glow = [t('glow0', 4, HALF, SOFT), t('glow1', 4, HALF, SOFT)]; this.soft = [t('soft0', 2, BYTE, SOFT), t('soft1', 2, BYTE, SOFT)];
    for (const q of [...m.textures]) q.wrapU = q.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  }

  /** Hand the sixteen flames nearest you to the shaders. */
  private lamps(x: number, z: number, l: Light, time: number, extra: Mark[], from = this.flames) {
    const near = [...from, ...extra].filter((f) => f.kind === 'lamp').map((f) => ({ f, d: Math.hypot(f.x - x, f.z - z) })).sort((a, b) => a.d - b.d).slice(0, LAMPS);
    const at: number[] = [], col: number[] = [], on = clamp(l.night * 1.15 + l.dull * 0.4, 0, 1);
    for (let i = 0; i < LAMPS; i++) {
      const n = near[i]; if (!n) { at.push(0, -99, 0, 0.01); col.push(0, 0, 0); continue; }
      const q = FLAMES[n.f.n], beat = Math.floor(time * 10), k = (n.f.n >= 2 ? Math.max(0.3, on) : on) * (1 + q.flutter * (Math.sin(beat * 1.9 + n.f.x * 3) + Math.sin(beat * 3.1 + n.f.z)) * 0.6) * (i > LAMPS - 4 ? 0.7 : 1) * (n.f.k ?? 1);
      at.push(n.f.x, n.f.y, n.f.z, q.reach); col.push(q.c[0] * k, q.c[1] * k, q.c[2] * k);
    }
    for (const m of this.everything) { m.setArray4('lampP', at); m.setArray3('lampC', col); }
  }

  /** Something to see has happened. */
  happen(e: Ev, w: World) { this.sparks.happen(e, w); }

  /** Where a shot has to be pointed to land where the middle of the picture is. */
  aim(w: World): { yaw: number; pitch: number } {
    const me = w.players[0], s = this.shot, from = footing(me.x, me.z) + me.up + (me.horse ? 2.35 : 1.45), list = [...(w.feud ? w.players.slice(1) : []), ...w.folk, ...w.bandits, ...w.law].filter((f) => !(f as { inside?: boolean }).inside && !f.dead); const gun = me.out && (me.arm === 'pistol' || me.arm === 'long') ? GUNS[me.arm] : null; let d = Math.hypot(s.eye[0] - me.x, s.eye[2] - me.z) + 0.9, x = 0, y = 0, z = 0;
    for (; d < (gun ? 95 : 60); d += 0.2) { x = s.eye[0] + s.fwd[0] * d; y = s.eye[1] + s.fwd[1] * d; z = s.eye[2] + s.fwd[2] * d; if (y < footing(x, z) + 0.05 || list.some((f) => Math.hypot(f.x - x, f.z - z) < 0.32 && y < footing(f.x, f.z) + (f.horse ? 2.9 : 1.9))) break; }
    // A gun is good enough to hit what it points at. With a bow the hand makes up for about half of the drop, and the rest is up to you.
    const flat = Math.hypot(x - me.x, z - me.z) || 1; return { yaw: Math.atan2(x - me.x, z - me.z), pitch: Math.atan2(y - from + (gun ? 1.5 * (flat / gun.speed) ** 2 : 2.4 * (flat / 44) ** 2), flat) };
  }

  private room(h: Hall) {
    let r = this.rooms.get(h.i); if (r) return r;
    const make = (n: string, f: (g: Geo) => void) => { const g = new Geo().place((h.x0 + h.x1) / 2, 0, (h.z0 + h.z1) / 2, h.yaw, f), m = g.build(n + h.i, this.scene); m.material = this.solid; return { m, marks: g.marks }; }, parts = [0, 1, 2, 3, 4].map((n) => make(`wall${n}-`, (g) => shell(g, h, n))), b = make('room', (g) => furnishings(g, h));
    r = { walls: parts.map((q) => q.m), solid: b.m, marks: [...parts, b].flatMap((q) => q.marks) }; this.shade.setMaterialForRendering(r.solid, this.everything.find((m) => m.name === 'shade')); this.rooms.set(h.i, r); return r;
  }

  /** Draw one frame. `k` is how far we are between two steps, and `time` only drives things that flicker and sway. */
  render(w: World, k: number, time: number, dt: number, turn: { x: number; y: number; quarter: number }, gone = dt) {
    this.fit();
    const L = this.look, F = L.finish, me = w.players[0], s = this.shot, x = me.px + (me.x - me.px) * k, z = me.pz + (me.z - me.pz) * k, y = footing(x, z), hop = Math.max(0, me.up - me.vy * (1 - k) / 60), hall = hallAt(me), out = lightAt(w.sky), l = hall ? roomLight(out) : out, room = hall && this.room(hall);
    const { nx, ny, ax, ay } = L.frame({ x, y: y + hop * 0.6, z, facing: me.pf + wrap(me.facing - me.pf) * k, turnX: turn.x, turnY: turn.y, quarter: turn.quarter, moving: me.speed > 0.4, ride: me.horse ? clamp((me.speed - 4) / 6.5, 0, 1) : -1, front: me.stocks > 0, aim: me.aim || me.pull > 0, zoom: this.zoom, hand: this.hand, kick: this.kick, shake: this.shake, room: hall, dt, w: this.w, h: this.h }, s); s.settle();
    this.actors.update(w, k, L, s); this.things.update(w, k, time); this.sparks.update(gone, w); this.kick *= Math.exp(-dt * 7); this.shake *= Math.exp(-dt * 9); if (this.shake < 0.004) this.shake = 0;

    // The sun looks at the ground in front of the camera, and only ever moves by whole pixels of its own picture.
    const u = this.sun, R = hall ? Math.hypot(hall.w, hall.d) / 2 + 1 : L.reach, ahead = s.persp && !hall ? R * 0.55 : 0; u.fwd = [-l.sunDir[0], -l.sunDir[1], -l.sunDir[2]]; const q = Math.hypot(u.fwd[0], u.fwd[2]) || 1; u.right = [u.fwd[2] / q, 0, -u.fwd[0] / q];
    u.up = [u.fwd[1] * u.right[2], u.fwd[2] * u.right[0] - u.fwd[0] * u.right[2], -u.fwd[1] * u.right[0]]; u.hx = u.hy = R; u.near = 1; u.far = 260;
    const c = hall ? [(hall.x0 + hall.x1) / 2, 0, (hall.z0 + hall.z1) / 2] : [x + Math.sin(L.yaw) * ahead, y, z + Math.cos(L.yaw) * ahead], px = (R * 2) / 2048, a = Math.round((c[0] * u.right[0] + c[2] * u.right[2]) / px) * px, b = Math.round((c[0] * u.up[0] + c[1] * u.up[1] + c[2] * u.up[2]) / px) * px, d = c[0] * u.fwd[0] + c[1] * u.fwd[1] + c[2] * u.fwd[2] - 130;
    u.eye = [0, 1, 2].map((i) => u.right[i] * a + u.up[i] * b + u.fwd[i] * d) as [number, number, number]; u.settle();

    const chest = s.project([x, y + 1, z]);
    const behind = hall || !s.persp ? undefined : WALLED.find((b) => s.eye[0] > b.x0 && s.eye[0] < b.x1 && s.eye[2] > b.z0 && s.eye[2] < b.z1);
    feed(this.everything, {
      hollow: behind ? [behind.x0, behind.z0, behind.x1, behind.z1] : [1, 1, -1, -1], VP: s.m, sunVP: u.m, eye: s.eye, fwd: s.fwd, right: s.right, up: s.up, focus: [x, y, z], persp: s.persp ? 1 : 0, sunDir: l.sunDir, sunCol: l.sunCol, skyCol: l.skyCol, dirtCol: l.dirtCol, fogCol: l.fogCol, topCol: l.topCol, fogP: l.fogP,
      // Seen from above, a room is a doll's house with the lid off.
      roofed: hall ? (s.eye[1] > hall.h - 0.15 ? Math.min(2.6, hall.h - 0.4) : 99) : 0, time, gust: l.gust, wet: hall ? 0 : w.sky.wet, rain: hall ? 0 : w.sky.rain, night: l.night, dull: l.dull, feet: y, anchor: [ax, ay], peek: [(chest.x * 0.5 + 0.5) * this.w, (chest.y * 0.5 + 0.5) * this.h, chest.d, (L.flat ? 0.2 : 0.24) * Math.min(this.w, this.h)],
    });
    // The sun's own drawing uses its own point of view, and so does each photograph.
    const own = this.everything.filter((m) => m.name === 'shade' || m.name === 'figshade'); feed(own, { VP: u.m });
    const people = this.everything.filter((m) => m.name === 'photo' || m.name === 'sprite'); feed(people, { sheet: [SHEET.cell, L.density, SHEET.across, 0], tilt: L.tilt });
    this.lamps(x, z, l, time, [...w.players.filter(lampLit(w)).map((p): Mark => ({ kind: 'lamp', ...lampAt(p), n: 0, k: 0.55 })), ...(w.claim.stage === 2 ? this.home : []), ...this.sparks.lamps], room ? room.marks.map((m): Mark => (m.kind === 'window' ? { ...m, kind: 'lamp', n: 5, k: (1 - out.night) * (1 - out.dull * 0.4) * 0.62 } : { ...m, k: (m.n === 2 ? 0.62 : 0.34) + out.night * 0.16 })) : undefined);

    // The valley is large, so only what is round here, or in front of the camera, is handed over at all.
    if (!hall) this.grass.update(x, z, Math.hypot(this.last[0] - x, this.last[1] - z) > 60); if (!hall && Math.hypot(this.last[0] - x, this.last[1] - z) > 12) { this.last = [x, z]; gather(this.forest, x, z); }
    const shown = (t: Tile) => { const dx = t.x - s.eye[0], dz = t.z - s.eye[2], d = dx * s.fwd[0] + dz * s.fwd[2], side = Math.abs(dx * s.right[0] + dz * s.right[2]); return s.persp ? d > -t.r && Math.hypot(dx, dz) < s.far + t.r && side < s.hx * Math.max(0, d) * 1.08 + t.r * Math.hypot(1, s.hx) : side < s.hx + t.r && Math.abs(d) < s.far + t.r; };
    const all = [...this.out, this.plot[w.claim.stage]], round = all.filter((t) => Math.hypot(t.x - x, t.z - z) < 114 + t.r).map((t) => t.mesh), wood = this.forest.filter((f) => f.near > 0).map((f) => f.solid);
    this.shade.renderList = [...this.casters, ...round, ...wood];
    this.main!.renderList = [...(s.persp ? [this.dome] : []), ...this.land.filter(shown).map((t) => t.mesh), ...all.filter(shown).map((t) => t.mesh), ...this.both, ...(this.grass.count ? [this.grass.mesh] : []), ...(L.flat ? this.flatOnly : [...this.solidOnly, ...wood])];
    if (room) { this.shade.renderList = [room.solid, ...this.things.meshes, this.actors.solid]; 
      // A wall you are on the wrong side of is not there.
      const ex = s.eye[0] - (hall!.x0 + hall!.x1) / 2, ez = s.eye[2] - (hall!.z0 + hall!.z1) / 2, v = ex * Math.sin(hall!.yaw) + ez * Math.cos(hall!.yaw), q = ex * Math.cos(hall!.yaw) - ez * Math.sin(hall!.yaw), W = hall!.w / 2, D = hall!.d / 2, in_ = [v > -D, q > -W, v < D, q < W, true];
      this.main!.renderList = [...room.walls.filter((_, i) => in_[i]), room.solid, ...this.things.meshes, this.sparks.mesh, ...(L.flat ? [this.actors.flat] : this.solidOnly)]; }
    this.scene.customRenderTargets = [this.plates, this.shade, ...(L.flat ? [this.photos] : []), this.main!];
    this.scene.render();

    for (const p of Object.values(this.passes)) p.anchor = [ax, ay];
    const size: [number, number] = [this.w, this.h], P = this.passes, r = this.draw, [pic, geo] = this.main!.textures;
    P.compose.run(r, this.lit, size, { pic, geo, sunMap: this.shade }, { sunVP: u.m, eye: s.eye, right: s.right, up: s.up, fwd: s.fwd, half_: [s.hx, s.hy], persp: s.persp ? 1 : 0, fogCol: l.fogCol, topCol: l.topCol, sunCol: l.sunCol, sunDir: l.sunDir, edges: F.edges, shafts: hall ? 0 : F.shafts * (1 - l.night * 0.6), time });
    const small: [number, number] = [Math.ceil(this.w / 4), Math.ceil(this.h / 4)];
    P.bright.run(r, this.glow[0], size, { pic: this.lit }, {});
    for (const t of [1, 1.8]) { P.blur.run(r, this.glow[1], small, { pic: this.glow[0] }, { way: [t / small[0], 0] }); P.blur.run(r, this.glow[0], small, { pic: this.glow[1] }, { way: [0, t / small[1]] }); }
    const scroll = s.persp ? [L.yaw * this.w * 0.8, 0] : [x * s.right[0] * 24 + z * s.right[2] * 24, y * 24 + (x * s.up[0] + z * s.up[2]) * 24];
    P.grade.run(r, this.done, size, { pic: this.lit, glow: this.glow[0], table: this.table }, { bloom: F.bloom * (hall ? 0.7 : 1 - l.night * 0.55), palette: F.palette * this.settings.palette, dither: F.dither * (0.4 + 0.6 * this.settings.palette), rain: hall ? 0 : w.sky.rain, time, scroll: [Math.round(scroll[0]), Math.round(scroll[1])], fogCol: l.fogCol, lift: l.lift, expose: l.expose });
    if (F.blur) { const half: [number, number] = [Math.ceil(this.w / 2), Math.ceil(this.h / 2)], step = this.h / 640; P.blur.run(r, this.soft[1], half, { pic: this.done }, { way: [step / half[0], 0] }); P.blur.run(r, this.soft[0], half, { pic: this.soft[1] }, { way: [0, step / half[1]] }); P.blur.run(r, this.soft[1], half, { pic: this.soft[0] }, { way: [(step * 2) / half[0], 0] }); P.blur.run(r, this.soft[0], half, { pic: this.soft[1] }, { way: [0, (step * 2) / half[1]] }); }
    const W = this.engine.getRenderWidth(true), H = this.engine.getRenderHeight(true);
    P.present.run(r, null, size, { pic: this.done, geo, soft: this.soft[0] }, { screen: [W, H], zoom: this.scale, nudge: [nx, ny], margin: [(this.w - W / this.scale) / 2, (this.h - H / this.scale) / 2], blurry: F.blur, focal: chest.d, vignette: F.vignette });
  }
}
