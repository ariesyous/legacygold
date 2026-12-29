import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Mesh as BMesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { BLOCKS, CREEK, creekZ, ground, noise, offRoad, PROPS, TREES, type TreeKind } from '../sim/town';
import { smooth } from '../sim/types';
import { Geo, Kind, rand } from './geo';
import { tree } from './models/trees';
import { T } from './textures';

const KINDS: TreeKind[] = ['pine', 'birch', 'oak', 'bush', 'dead'], EACH = 4;
export interface Stand { kind: TreeKind; solid: Mesh; flat: Mesh; cell: [number, number, number, number] }
/** The sheet the trees are photographed onto, and pixels to the metre on it. */
export const PLATE = { w: 2048, h: 1024, per: 24 };
const CELL: Record<TreeKind, [number, number]> = { pine: [190, 320], birch: [150, 250], oak: [230, 240], bush: [70, 60], dead: [110, 170] };

const place = (x: number, y: number, z: number, turn: number, k: number) => { const s = Math.sin(turn) * k, c = Math.cos(turn) * k; return [c, 0, -s, 0, 0, k, 0, 0, s, 0, c, 0, x, y, z, 1]; };
/** A square whose corners run from 0 to 1. The shader stands it up and turns it to the camera. */
export function square(name: string, scene: Scene): Mesh {
  const m = new BMesh(name, scene), d = new VertexData(); d.positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]; d.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; d.indices = [0, 1, 2, 0, 2, 3]; d.applyToMesh(m);
  m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; return m;
}

export function makeForest(scene: Scene): Stand[] {
  const out: Stand[] = []; let x = 0, y = 0, row = 0;
  for (const kind of KINDS) for (let n = 0; n < EACH; n++) {
    const [w, h] = CELL[kind]; if (x + w > PLATE.w) { x = 0; y += row; row = 0; } row = Math.max(row, h);
    const g = new Geo(); tree(g, kind, n);
    const solid = g.build(kind + n, scene), flat = square('flat-' + kind + n, scene), at = TREES.filter((t) => t.kind === kind && t.n === n);
    const spots = new Float32Array(at.flatMap((t) => place(t.x, ground(t.x, t.z) - 0.1, t.z, t.turn, t.size)));
    for (const m of [solid, flat]) m.thinInstanceSetBuffer('matrix', spots, 16, true);
    out.push({ kind, solid, flat, cell: [x, y, w, h] }); x += w;
  }
  return out;
}

/** Grass where nobody walks. Each tuft is two crossed sheets that take the colour of the ground they stand on. */
export function makeGrass(scene: Scene): Mesh {
  const g = new Geo(), up: [number, number, number] = [0, 1, 0];
  for (const a of [0.4, 1.97]) g.card([0, 0.26, 0], [Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36], [0, 0.28, 0], up, { c: 0x626640, t: T.tuft, k: Kind.grass });
  const m = g.build('grass', scene), spots: number[] = [];
  for (let i = 0; i < 30000 && spots.length < 11000 * 16; i++) {
    const a = rand(i) * Math.PI * 2, d = Math.sqrt(rand(i + 0.37)) * 128, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (noise(x * 0.11, z * 0.11) * 0.8 + noise(x * 0.5, z * 0.5) * 0.3 < 0.42 + rand(i + 0.7) * 0.2) continue;
    if (offRoad(x, z) < 1.6 || Math.abs(z - creekZ(x)) < CREEK + 0.6 || BLOCKS.some((b) => x > b.x0 - 0.7 && x < b.x1 + 0.7 && z > b.z0 - 0.7 && z < b.z1 + 0.7)) continue;
    if (PROPS.some((p) => ['tent', 'stall', 'spoil', 'gallows', 'brazier'].includes(p.kind) && Math.hypot(p.x - x, p.z - z) < 2.6)) continue;
    spots.push(...place(x, ground(x, z) - 0.03, z, rand(i + 0.11) * 6.28, 0.7 + rand(i + 0.23) * 0.6 + smooth(60, 100, d) * 0.3));
  }
  m.thinInstanceSetBuffer('matrix', new Float32Array(spots), 16, true);
  return m;
}
