import { Constants } from '@babylonjs/core/Engines/constants';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { footing } from '../sim/town';
import { type Body, type World, wrap } from '../sim/types';
import { Geo } from './geo';
import type { Look as Style } from './looks/look';
import { BONES, HERO, type Look, lookOf, person, pose, solve, strideFrame } from './models/people';
import { BONE_W } from './shaders';
import type { Shot } from './shot';

/** One sheet of photographs: how many people it can hold, how many squares across, and pixels to a square. */
export const SHEET = { rows: 64, across: 8, cell: 96 };

/** Everyone in town, as one mesh of solid figures and one of flat pictures. Moving somebody means writing a row of numbers. */
export class Actors {
  readonly solid: Mesh; readonly flat: Mesh; readonly bones: RawTexture;
  private data = new Float32Array(BONE_W * SHEET.rows * 4); private looks: Look[];

  constructor(scene: Scene, w: World) {
    this.looks = [...w.players.map(() => HERO), ...w.folk.map((f, i) => lookOf(f.trade, i))];
    const g = new Geo(); this.looks.forEach((l, i) => person(g, i, l)); this.solid = g.build('people', scene);
    const m = (this.flat = new Mesh('pictures', scene)), d = new VertexData(), pos: number[] = [], nor: number[] = [], idx: number[] = [], bone: number[] = [];
    this.looks.forEach((_, i) => { pos.push(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0); for (let k = 0; k < 4; k++) { nor.push(0, 0, 1); bone.push(0, i); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    d.positions = pos; d.normals = nor; d.indices = idx; d.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(scene.getEngine(), bone, 'bone', false, false, 2));
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
    this.bones = new RawTexture(this.data, BONE_W, SHEET.rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT);
  }

  /** `k` is how far we are between the last step and this one. */
  update(w: World, k: number, style: Style, s: Shot) {
    const all: Body[] = [...w.players, ...w.folk], turn = (Math.PI * 2) / style.ways;
    all.forEach((b, i) => {
      const x = b.px + (b.x - b.px) * k, z = b.pz + (b.z - b.pz) * k, face = b.pf + wrap(b.facing - b.pf) * k, l = this.looks[i], row = i * BONE_W * 4;
      solve(this.data, row, pose(b.speed, strideFrame(b.gone + i * 0.37, b.speed), Math.floor(w.tick / 5) + i * 37, l), l.tall);
      // Bodies face only so many ways, as if somebody had drawn each one. Flat pictures are chosen by where you see them from.
      const from = s.persp ? Math.atan2(x - s.eye[0], z - s.eye[2]) : style.yaw, rel = Math.round(wrap(face - from) / turn) * turn;
      const yaw = style.flat ? face : Math.round(face / turn) * turn, near = Math.hypot(x - s.eye[0], z - s.eye[2]) < s.far;
      this.data.set([x, footing(x, z), z, yaw, rel, near ? 1 : 0, 0, 0], row + BONES * 12);
    });
    this.bones.update(this.data);
  }
}
