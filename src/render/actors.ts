import { Constants } from '@babylonjs/core/Engines/constants';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { hallAt } from '../sim/halls';
import { footing, SPOTS } from '../sim/town';
import { type Body, type Folk, type Person, type Player, type World, wrap } from '../sim/types';
import { Geo } from './geo';
import type { Look as Style } from './looks/look';
import { beat, DEER_TALL, deer, deerPose, dog, DOG_TALL, gait, horse, HORSE_JOINTS, horsePose, SEAT } from './models/horse';
import { actPose, BONES, hero, type Look, lookOf, person, pose, solve, strideFrame } from './models/people';
import { BONE_W } from './shaders';
import type { Shot } from './shot';

/** One sheet of photographs: how many bodies it can hold, how many squares across, and pixels to a square. */
export const SHEET = { rows: 190, across: 14, cell: 128 };
/** Below the ground, where nothing is drawn. */
const AWAY = -60;

/** Everyone in town and every horse, as one mesh of solid figures and one of flat pictures. Moving somebody means writing a row of numbers. */
export class Actors {
  readonly solid: Mesh; readonly flat: Mesh; readonly bones: RawTexture;
  private data = new Float32Array(BONE_W * SHEET.rows * 4); private looks: Look[] = []; private key = '';
  /** Every triangle of every body, where each body's begin, and which bodies are being drawn. */
  private every = new Uint32Array(0); private starts: number[] = []; private shown = new Uint8Array(SHEET.rows); private drawn = '';

  /** Build every body, in the order of the rows they will be moved by. */
  private bodies(w: World) {
    this.key = this.who(w); this.looks = [...w.players.map((p) => hero(p.look)), ...[...w.folk, ...w.bandits, ...w.law].map((f) => lookOf(f.trade, f.look, f.arm))];
    const g = new Geo(), n = this.looks.length, m = n + w.horses.length, o = m + w.deer.length, begin = () => this.starts.push(g.idx.length); this.starts = []; this.drawn = '';
    this.looks.forEach((l, i) => { begin(); person(g, i, l); }); w.horses.forEach((h, i) => { begin(); horse(g, n + i, h.coat); }); w.deer.forEach((d, i) => { begin(); deer(g, m + i, d.stag, i); }); w.dogs.forEach((d, i) => { begin(); dog(g, o + i, i); }); begin(); this.every = Uint32Array.from(g.idx); return g.build('people', this.scene);
  }
  /** Most bodies are indoors, across the river or not yet sent for. Leave those out of the mesh, so that no pass has to look at them. */
  private thin() {
    const now = this.shown.join(''); if (now === this.drawn) return; this.drawn = now; const list = new Uint32Array(this.every.length); let n = 0;
    for (let i = 0; i + 1 < this.starts.length; i++) if (this.shown[i]) { list.set(this.every.subarray(this.starts[i], this.starts[i + 1]), n); n += this.starts[i + 1] - this.starts[i]; }
    // A mesh of nothing at all upsets the engine, so there is always one triangle, with no size.
    const v = n ? list.slice(0, n) : new Uint32Array(3); this.solid.geometry!.updateIndices(v, 0);
  }
  private who(w: World) { let s = ''; for (const l of [w.players, w.folk, w.bandits, w.law]) for (const p of l) s += p.look + ','; for (const h of w.horses) s += h.coat; return s; }

  /** One flat picture for each of them. */
  private cards(w: World) {
    const m = this.flat, d = new VertexData(), pos: number[] = [], nor: number[] = [], idx: number[] = [], bone: number[] = [];
    for (let i = 0; i < this.looks.length + w.horses.length + w.deer.length + w.dogs.length; i++) { pos.push(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0); for (let k = 0; k < 4; k++) { nor.push(0, 0, 1); bone.push(0, i); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    d.positions = pos; d.normals = nor; d.indices = idx; d.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(this.scene.getEngine(), bone, 'bone', false, false, 2));
  }
  constructor(private scene: Scene, w: World) {
    this.solid = this.bodies(w);
    const m = (this.flat = new Mesh('pictures', scene)); this.cards(w);
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
    this.bones = new RawTexture(this.data, BONE_W, SHEET.rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT);
  }

  /** `k` is how far we are between the last step and this one. */
  update(w: World, k: number, style: Style, s: Shot) {
    // Somebody new has come to town. The mesh stays, because half the renderer knows it by name, but its shape is built again.
    if (this.who(w) !== this.key) { const m = this.bodies(w); m.geometry!.applyToMesh(this.solid); m.dispose(); this.cards(w); }
    const people: Person[] = [...w.players, ...w.folk, ...w.bandits, ...w.law], n = people.length, here = hallAt(w.players[0]);
    const put = (i: number, b: Body, ways: number, picture: number, shown: boolean, y = 0) => {
      const bed = (b as Partial<Person>).act === 'sleep' ? 0.82 : 0, x = b.px + (b.x - b.px) * k - Math.sin(b.facing) * bed, z = b.pz + (b.z - b.pz) * k - Math.cos(b.facing) * bed, face = b.pf + wrap(b.facing - b.pf) * k, turn = (Math.PI * 2) / ways;
      // Bodies face only so many ways, as if somebody had drawn each one. Flat pictures are chosen by where you see them from.
      const from = s.persp ? Math.atan2(x - s.eye[0], z - s.eye[2]) : style.yaw, rel = Math.round(wrap(face - from) / turn) * turn;
      y += Math.max(0, b.up - b.vy * (1 - k) / 60); const near = shown && hallAt(b) === here && Math.hypot(x - s.eye[0], z - s.eye[2]) < Math.min(240, s.far * 0.7); this.shown[i] = near ? 1 : 0;
      this.data.set([x, near ? footing(x, z) + y : AWAY, z, style.flat ? face : Math.round(face / turn) * turn, rel, near ? 1 : 0, picture, near && picture === i ? 1 : 0], i * BONE_W * 4 + BONES * 12);
    };
    people.forEach((b, i) => {
      const l = this.looks[i], up = pose(b.speed, strideFrame(b.gone + i * 0.37, b.speed), Math.floor(w.tick / 5) + i * 37, l), under = b.horse ? w.horses.findIndex((h) => h.id === b.horse) : -1, f = b as Partial<Folk>, y = b as Partial<Player>, extra = { arm: b.arm, out: b.out, swing: y.swing, cut: y.cut, bow: !!y.pull, aim: !!y.aim || !!y.hip, kick: y.kick, load: y.load, twist: wrap((y.ay ?? 0) - b.facing), pitch: y.ap, air: b.vy && !b.horse ? Math.sign(b.vy) : 0, masked: !!y.masked, loot: !!y.sack?.length };
      if (under >= 0) {
        const h = w.horses[under], g = gait(h.speed), at = beat(h.gone, h.speed), q = horsePose(h.speed, at, 0, true, h.vy / 4), p = actPose('ride', b.t, { r: new Array<number>(BONES * 3).fill(0), y: 0, z: 0 }, l, i, g === 'gallop' ? 0.17 : g === 'trot' ? 0.04 : 0, extra);
        // Sit where the saddle is, and rise to the trot.
        p.y = SEAT.y / l.tall - 0.87 + q.y + (g === 'trot' ? Math.abs(Math.cos(at * Math.PI * 2)) * 0.05 : 0); p.z = SEAT.z; solve(this.data, i * BONE_W * 4, p, l.tall); put(i, h, 16, n + under, true); return;
      }
      solve(this.data, i * BONE_W * 4, actPose(b.act, b.t, up, l, i, 0, extra), l.tall);
      put(i, b, style.ways, i, !f.inside, f.there && b.act === 'sit' && SPOTS[f.spot!].seat ? 0 : b.act === 'stocks' ? 0.1 : 0);
    });
    w.horses.forEach((h, i) => { solve(this.data, (n + i) * BONE_W * 4, horsePose(h.speed, beat(h.gone, h.speed), Math.floor(w.tick / 5) + i * 53, !!h.rider, h.vy / 4), 1, HORSE_JOINTS); put(n + i, h, 16, n + i, true); });
    const m = n + w.horses.length, me = w.players[0]; w.deer.forEach((d, i) => { solve(this.data, (m + i) * BONE_W * 4, deerPose(d.speed, beat(d.gone * 1.3, d.speed), Math.floor(w.tick / 5) + i * 31, d.dead, d.mode === 'graze' && Math.hypot(d.x - me.x, d.z - me.z) < 30), DEER_TALL, HORSE_JOINTS); put(m + i, d, 16, m + i, !d.dead || d.back > 0); });
    const o = m + w.deer.length; w.dogs.forEach((d, i) => { solve(this.data, (o + i) * BONE_W * 4, deerPose(d.speed, beat(d.gone * 1.9, d.speed * 1.2), Math.floor(w.tick / 5) + i * 31, d.dead, true), DOG_TALL, HORSE_JOINTS); put(o + i, d, 16, o + i, d.x < 5000); });
    this.bones.update(this.data); this.thin();
  }
}
