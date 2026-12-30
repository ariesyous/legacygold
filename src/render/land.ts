import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { LAKE, POND, SHAFT } from '../sim/country';
import { BREADTH, EAST, FORK, HOLES, riverX, SLOUGH } from '../sim/east';
import { BUILDINGS, CREEK, creekZ, footprint, ground, MINE, noise, offRoad, outOf, PLACES, PROPS, shore, WATER } from '../sim/town';
import { clamp, smooth } from '../sim/types';

/** The square of ground that is drawn, from its south-west corner. */
export const AREA = { x0: -330, z0: -330, w: 1045, d: 660 };
const still = (m: Mesh) => { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; return m; };

/** A piece of the valley, and the circle it fits in, so that whoever draws it can leave it out. */
export interface Tile { mesh: Mesh; x: number; z: number; r: number }
const WIDE = 55, ACROSS = AREA.w / WIDE, DOWN = AREA.d / WIDE;
/** The ground in tiles: a square a metre in town, finer round the places people go, and coarse where nobody does. Each tile has a hem hanging down, so that no gap shows between two of them. */
export function makeLand(scene: Scene): Tile[] {
  const out: Tile[] = [], e = 0.5;
  for (let b = 0; b < DOWN; b++) for (let a = 0; a < ACROSS; a++) {
    const x0 = AREA.x0 + a * WIDE, z0 = AREA.z0 + b * WIDE, cx = x0 + WIDE / 2, cz = z0 + WIDE / 2, far = outOf(cx, cz), bank = cx > EAST ? Math.abs(cx - riverX(cz)) : 99, near = Math.min(...PLACES.map((p) => Math.hypot(p.x - cx, p.z - cz)), Math.hypot(LAKE.x - cx, LAKE.z - cz));
    const cuts = far < 95 ? (cx > EAST ? 40 : 55) : near < 48 ? 40 : bank < 42 ? 34 : far < 190 ? 24 : 16, step = WIDE / cuts, n = cuts + 3, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx: number[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = clamp(i - 1, 0, cuts), v = clamp(j - 1, 0, cuts), hem = i === 0 || j === 0 || i === n - 1 || j === n - 1, x = x0 + u * step, z = z0 + v * step, k = (j * n + i) * 3, dx = ground(x - e, z) - ground(x + e, z), dz = ground(x, z - e) - ground(x, z + e), l = Math.hypot(dx, 2 * e, dz);
      pos.set([x, ground(x, z) - (hem ? 2.5 : 0), z], k); nor.set([dx / l, (2 * e) / l, dz / l], k);
      if (i < n - 1 && j < n - 1) { const q = j * n + i; idx.push(q, q + 1, q + n + 1, q, q + n + 1, q + n); }
    }
    const m = new Mesh(`land${a},${b}`, scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.indices = idx; d.applyToMesh(m); out.push({ mesh: still(m), x: cx, z: cz, r: WIDE * 0.71 });
  }
  return out;
}

/** The creek, the lake it stops in, and the water in the old shaft, all as one sheet. */
export function makeWater(scene: Scene): Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], cols = [-1.45, -0.8, 0, 0.8, 1.45], put = (x: number, y: number, z: number, edge: number, south = 0) => { pos.push(x, y, z); nor.push(0, 1, 0); col.push(edge, south, 0, 1); };
  let r = 0;
  for (let x = AREA.x0; x <= FORK + 2; x += 2, r++) for (const c of cols) put(x, WATER, creekZ(x) + c * CREEK * 0.82, Math.abs(c) > 1 ? 1 : Math.abs(c) * 0.55);
  for (let j = 0; j < r - 1; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i, b = a + 5; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const from = pos.length / 3; let q = 0;
  for (let z = AREA.z0; z <= AREA.z0 + AREA.d; z += 3, q++) for (const c of cols) put(riverX(z) + c * BREADTH * 0.86, WATER + 0.01, z, Math.abs(c) > 1 ? 1 : Math.abs(c) * 0.6, 1);
  for (let j = 0; j < q - 1; j++) for (let i = 0; i < 4; i++) { const a = from + j * 5 + i, b = a + 5; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const round = (x: number, y: number, z: number, rx: number, rz: number) => {
    const at = pos.length / 3, n = 40, rings = [0.3, 0.6, 0.86, 1, 1.16]; put(x, y, z, 0);
    for (const k of rings) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; put(x + Math.sin(a) * rx * k, y, z + Math.cos(a) * rz * k, k > 1 ? 0.9 : k > 0.9 ? 0.7 : k * 0.5); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(at, at + 1 + i, at + 1 + j); for (let k = 0; k < rings.length - 1; k++) { const a = at + 1 + k * n; idx.push(a + i, a + n + i, a + n + j, a + i, a + n + j, a + j); } }
  };
  round(SLOUGH.x, WATER + 0.02, SLOUGH.z, SLOUGH.rx, SLOUGH.rz); round(LAKE.x, WATER + 0.015, LAKE.z, LAKE.rx, LAKE.rz); round(POND.x, PLACES.find((p) => p.id === 'shaft')!.y + WATER, POND.z, POND.r, POND.r);
  const m = new Mesh('creek', scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.colors = col; d.indices = idx; d.applyToMesh(m); return still(m);
}

/** What the ground is made of, painted from above: how trodden, how stony, how much of a hollow, and how near the water. */
export function makeSplat(scene: Scene): RawTexture {
  const m = 1024, n = Math.round((m * AREA.w) / AREA.d), k = m / AREA.d, data = new Uint8Array(n * m * 4), worn = new Float32Array(n * m), stony = new Float32Array(n * m), mx = (i: number) => (i + 0.5) / k + AREA.x0, mz = (j: number) => (j + 0.5) / k + AREA.z0, px = (v: number) => Math.round((v - AREA.x0) * k), pz = (v: number) => Math.round((v - AREA.z0) * k);
  // Each thing marks the ground round itself, and nothing further off.
  const box = (b: { x0: number; x1: number; z0: number; z1: number }, far: number, to: Float32Array, f: (d: number) => number) => {
    for (let j = Math.max(0, pz(b.z0 - far) - 1); j <= Math.min(m - 1, pz(b.z1 + far)); j++) for (let i = Math.max(0, px(b.x0 - far) - 1); i <= Math.min(n - 1, px(b.x1 + far)); i++) { const x = mx(i), z = mz(j); to[j * n + i] = Math.max(to[j * n + i], f(Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)))); }
  };
  const spot = (p: { x: number; z: number }) => ({ x0: p.x, x1: p.x, z0: p.z, z1: p.z });
  for (const b of BUILDINGS) box(footprint(b), 3.2, worn, (d) => 0.72 * (1 - smooth(0.5, 3.2, d)));
  for (const p of PROPS) if (['stall', 'well', 'brazier', 'tent', 'sluice', 'trough', 'hitch', 'cart', 'mine', 'spoil', 'altar', 'chest', 'tower', 'cross', 'gibbet', 'scarecrow'].includes(p.kind)) box(spot(p), 4.6, worn, (d) => (p.kind === 'spoil' ? 0.5 : 0.78) * (1 - smooth(1.2, 4.6, d))); else if (p.kind === 'ruin' || p.kind === 'pillar' || p.kind === 'menhir') box(spot(p), 4.2, stony, (d) => 0.62 * (1 - smooth(1, 4.2, d)));
  for (const p of PROPS) if (p.kind === 'rows') box({ x0: p.x - 2.6, x1: p.x + 2.6, z0: p.z - 2.2, z1: p.z + 2.2 }, 1.6, worn, (d) => 0.6 * (1 - smooth(0.6, 1.6, d)));
  const fort = PLACES.find((p) => p.id === 'fort')!; box(spot(fort), 16, worn, (d) => 0.6 * (1 - smooth(9, 16, d)));
  for (const q of [MINE, SHAFT, ...HOLES]) for (const s of [-1, 1]) box({ x0: q.x + s * 4.25 - 2.75, x1: q.x + s * 4.25 + 2.75, z0: q.z - 0.5, z1: q.z + 7 }, 7, stony, (d) => 1 - smooth(0, 7, d));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const x = mx(i), z = mz(j), at = j * n + i, off = offRoad(x, z), wild = smooth(60, 90, outOf(x, z));
    if (wild > 0) stony[at] = Math.max(stony[at], smooth(0.68, 0.8, noise(x * 0.045 + 40, z * 0.045)) * 0.7 * wild);
    const bank = 1 - smooth(CREEK - 0.2, CREEK + 2.4, shore(x, z));
    // Two cart ruts down the middle of every road hold water the longest.
    const hollow = clamp(0.35 + 0.5 * noise(x * 0.16, z * 0.16) + 0.25 * (1 - smooth(-6, -1.5, off)), 0, 1);
    data[at * 4] = Math.max(worn[at], 1 - smooth(-1.2, 2.2, off)) * 255; data[at * 4 + 1] = stony[at] * 255; data[at * 4 + 2] = hollow * 255; data[at * 4 + 3] = bank * 255;
  }
  const t = RawTexture.CreateRGBATexture(data, n, m, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return t;
}
