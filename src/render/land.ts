import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { BLOCKS, BUILDINGS, CREEK, creekZ, footprint, ground, noise, offRoad, PROPS, WATER } from '../sim/town';
import { clamp, smooth } from '../sim/types';

export const SPAN = 330;
const still = (m: Mesh) => { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; return m; };

/** The ground as one sheet, a square a metre in town and coarser toward the rim. */
export function makeLand(scene: Scene): Mesh {
  const line: number[] = []; for (let v = -SPAN / 2; v <= SPAN / 2 + 0.01; v += Math.abs(v + 0.01) < 84 ? 1 : 2.5) line.push(v);
  const n = line.length, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx: number[] = [], e = 0.5;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = line[i], z = line[j], k = (j * n + i) * 3, dx = ground(x - e, z) - ground(x + e, z), dz = ground(x, z - e) - ground(x, z + e), l = Math.hypot(dx, 2 * e, dz);
    pos.set([x, ground(x, z), z], k); nor.set([dx / l, (2 * e) / l, dz / l], k);
    if (i < n - 1 && j < n - 1) { const a = j * n + i; idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  }
  const m = new Mesh('land', scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.indices = new Uint32Array(idx); d.applyToMesh(m); return still(m);
}

export function makeCreek(scene: Scene): Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], cols = [-1.45, -0.8, 0, 0.8, 1.45];
  let r = 0;
  for (let x = -SPAN / 2; x <= SPAN / 2; x += 2, r++) for (const c of cols) { pos.push(x, WATER, creekZ(x) + c * CREEK * 0.82); nor.push(0, 1, 0); col.push(Math.abs(c) > 1 ? 1 : Math.abs(c) * 0.55, 0, 0, 1); }
  for (let j = 0; j < r - 1; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i, b = a + 5; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const m = new Mesh('creek', scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.colors = col; d.indices = idx; d.applyToMesh(m); return still(m);
}

/** What the ground is made of, painted from above: how trodden, how stony, how much of a hollow, and how near the creek. */
export function makeSplat(scene: Scene): RawTexture {
  const n = 512, data = new Uint8Array(n * n * 4), foot = BUILDINGS.map(footprint), busy = PROPS.filter((p) => ['stall', 'well', 'brazier', 'tent', 'sluice', 'trough', 'hitch', 'cart', 'mine', 'spoil'].includes(p.kind));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * SPAN, z = ((j + 0.5) / n - 0.5) * SPAN, off = offRoad(x, z);
    let worn = 1 - smooth(-1.2, 2.2, off), stony = 0;
    for (const b of foot) { const d = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); worn = Math.max(worn, 0.72 * (1 - smooth(0.5, 3.2, d))); }
    for (const p of busy) worn = Math.max(worn, (p.kind === 'spoil' ? 0.5 : 0.78) * (1 - smooth(1.2, 4.6, Math.hypot(p.x - x, p.z - z))));
    for (const b of BLOCKS.slice(BUILDINGS.length, BUILDINGS.length + 3)) { const d = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); stony = Math.max(stony, 1 - smooth(0, 7, d)); }
    stony = Math.max(stony, smooth(0.68, 0.8, noise(x * 0.045 + 40, z * 0.045)) * 0.7 * smooth(60, 90, Math.hypot(x, z)));
    const bank = 1 - smooth(CREEK - 0.2, CREEK + 2.4, Math.abs(z - creekZ(x)));
    // Two cart ruts down the middle of every road hold water the longest.
    const hollow = clamp(0.35 + 0.5 * noise(x * 0.16, z * 0.16) + 0.25 * (1 - smooth(-6, -1.5, off)), 0, 1);
    data.set([worn * 255, stony * 255, hollow * 255, bank * 255], (j * n + i) * 4);
  }
  const t = RawTexture.CreateRGBATexture(data, n, n, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return t;
}
