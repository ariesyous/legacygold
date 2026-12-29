import { Constants } from '@babylonjs/core/Engines/constants';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { footing, SPOTS } from '../sim/town';
import { type Body, type Folk, type Person, type World, wrap } from '../sim/types';
import { Geo } from './geo';
import type { Look as Style } from './looks/look';
import { beat, gait, horse, HORSE_JOINTS, horsePose, SEAT } from './models/horse';
import { actPose, BONES, HERO, type Look, lookOf, person, pose, solve, strideFrame } from './models/people';
import { BONE_W } from './shaders';
import type { Shot } from './shot';

/** One sheet of photographs: how many bodies it can hold, how many squares across, and pixels to a square. */
export const SHEET = { rows: 64, across: 8, cell: 128 };
/** Below the ground, where nothing is drawn. */
const AWAY = -60;

/** Everyone in town and every horse, as one mesh of solid figures and one of flat pictures. Moving somebody means writing a row of numbers. */
export class Actors {
  readonly solid: Mesh; readonly flat: Mesh; readonly bones: RawTexture;
  private data = new Float32Array(BONE_W * SHEET.rows * 4); private looks: Look[];

  constructor(scene: Scene, w: World) {
    this.looks = [...w.players.map(() => HERO), ...w.folk.map((f, i) => lookOf(f.trade, i))];
    const g = new Geo(); this.looks.forEach((l, i) => person(g, i, l)); w.horses.forEach((h, i) => horse(g, this.looks.length + i, h.coat)); this.solid = g.build('people', scene);
    const m = (this.flat = new Mesh('pictures', scene)), d = new VertexData(), pos: number[] = [], nor: number[] = [], idx: number[] = [], bone: number[] = [];
    for (let i = 0; i < this.looks.length + w.horses.length; i++) { pos.push(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0); for (let k = 0; k < 4; k++) { nor.push(0, 0, 1); bone.push(0, i); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    d.positions = pos; d.normals = nor; d.indices = idx; d.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(scene.getEngine(), bone, 'bone', false, false, 2));
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
    this.bones = new RawTexture(this.data, BONE_W, SHEET.rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT);
  }

  /** `k` is how far we are between the last step and this one. */
  update(w: World, k: number, style: Style, s: Shot) {
    const people: Person[] = [...w.players, ...w.folk], n = people.length;
    const put = (i: number, b: Body, ways: number, picture: number, shown: boolean, y = 0) => {
      const x = b.px + (b.x - b.px) * k, z = b.pz + (b.z - b.pz) * k, face = b.pf + wrap(b.facing - b.pf) * k, turn = (Math.PI * 2) / ways;
      // Bodies face only so many ways, as if somebody had drawn each one. Flat pictures are chosen by where you see them from.
      const from = s.persp ? Math.atan2(x - s.eye[0], z - s.eye[2]) : style.yaw, rel = Math.round(wrap(face - from) / turn) * turn;
      const near = shown && Math.hypot(x - s.eye[0], z - s.eye[2]) < s.far * 0.7;
      this.data.set([x, near ? footing(x, z) + y : AWAY, z, style.flat ? face : Math.round(face / turn) * turn, rel, near ? 1 : 0, picture, near && picture === i ? 1 : 0], i * BONE_W * 4 + BONES * 12);
    };
    people.forEach((b, i) => {
      const l = this.looks[i], up = pose(b.speed, strideFrame(b.gone + i * 0.37, b.speed), Math.floor(w.tick / 5) + i * 37, l), under = b.horse ? w.horses.findIndex((h) => h.id === b.horse) : -1, f = b as Partial<Folk>;
      if (under >= 0) {
        const h = w.horses[under], g = gait(h.speed), at = beat(h.gone, h.speed), q = horsePose(h.speed, at, 0, true), p = actPose('ride', b.t, { r: new Array<number>(BONES * 3).fill(0), y: 0, z: 0 }, l, i, g === 'gallop' ? 0.17 : g === 'trot' ? 0.04 : 0);
        // Sit where the saddle is, and rise to the trot.
        p.y = SEAT.y / l.tall - 0.87 + q.y + (g === 'trot' ? Math.abs(Math.cos(at * Math.PI * 2)) * 0.05 : 0); p.z = SEAT.z; solve(this.data, i * BONE_W * 4, p, l.tall); put(i, h, 16, n + under, true); return;
      }
      solve(this.data, i * BONE_W * 4, actPose(b.act, b.t, up, l, i), l.tall);
      put(i, b, style.ways, i, !f.inside, f.there && b.act === 'sit' && SPOTS[f.spot!].seat ? 0 : b.act === 'stocks' ? 0.1 : 0);
    });
    w.horses.forEach((h, i) => { solve(this.data, (n + i) * BONE_W * 4, horsePose(h.speed, beat(h.gone, h.speed), Math.floor(w.tick / 5) + i * 53, !!h.rider), 1, HORSE_JOINTS); put(n + i, h, 16, n + i, true); });
    this.bones.update(this.data);
  }
}
