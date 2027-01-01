/** What is behind the doors, as data. Every closed building has one room, and every room has a place of its own a long way north of the valley, where nothing else ever goes. So nothing in either town had to move to make space for them, and walls and furniture are as fixed as everything else. */
import { type Block, BUILDINGS, type Building, doorU, facing, isOpen, NORTH, roomAt, roomMid, SPOTS, spotOf } from './town';
import type { Act } from './types';

export type PieceKind = 'bar' | 'table' | 'round' | 'stool' | 'bench' | 'bed' | 'chest' | 'shelf' | 'hearth' | 'barrel' | 'desk' | 'altar' | 'pew' | 'candles' | 'tub' | 'rack' | 'crate' | 'sacks' | 'stairs' | 'bars' | 'wardrobe' | 'millstone' | 'bench2' | 'rug' | 'lamp' | 'safe' | 'vault' | 'ware';
/** Across and along the room, counted from the middle of the front wall: `u` to the right as you come in, `v` away from the door. `turn` is the way it looks, in quarter turns: 0 at the door, 1 right, 2 at the back wall, 3 left. */
export interface Piece { kind: PieceKind; u: number; v: number; turn: number; w: number; d: number; /** How high it is, if somebody could climb on it. */ h?: number; n: number }
export type Ware = 'lantern' | 'quiver' | 'arrows' | 'shot' | 'pouch' | 'lock';
/** Somewhere to be in a room, and where to walk to first if it is on top of something. */
export interface Station { x: number; z: number; nx: number; nz: number; face: number; act: Act; up: number }
export interface Hall {
  i: number; b: Building; /** The way you face coming in. */ yaw: number; w: number; d: number; h: number; x0: number; x1: number; z0: number; z1: number;
  /** Where the door is, across. And where you stand just inside it, just outside it, and where its neighbours do. */ door: number; way: P; sill: P; spot: number;
  pieces: Piece[]; posts: Station[]; beds: Station[]; /** Behind the counter, for whoever keeps the place. */ behind: Station | null;
  /** Where the counter is from the customer's side, the bed for hire, the bath, somebody's chest, and things on show. */
  counter: P | null; hire: P | null; bath: P | null; chest: P | null; wares: { x: number; z: number; what: Ware }[];
  /** Nobody has to knock. The rest are locked from ten until five. */ open: boolean;
}
type P = { x: number; z: number };

const Q = Math.PI / 2, WALLS = 2;
/** Too low to matter, or hung from the ceiling. */
const LOOSE = new Set<PieceKind>(['stool', 'bench', 'rug', 'lamp', 'vault', 'ware']);
const SIZES: Partial<Record<Building['kind'], [number, number, number]>> = {
  tavern: [16, 11, 3.5], inn: [13, 10, 3.3], lodging: [12, 9.5, 3.1], store: [10, 8.5, 3.1], gunsmith: [10, 8.5, 3.1], reeve: [11, 9.4, 3.2], watch: [11, 9.4, 3.2], chapel: [9, 14, 5.6], church: [9, 14, 5.6], assay: [9, 8, 3.1], guild: [14, 10, 4], bath: [9, 8, 3.1], cooper: [10, 8.5, 3.1], town: [8.6, 7.6, 3], farm: [9, 8, 3], mill: [9, 9, 3.6], cottage: [8, 7, 2.9],
};
const PUBLIC = ['tavern', 'inn', 'lodging', 'reeve', 'watch', 'chapel', 'church'];

/** One room being furnished. */
class Plan {
  pieces: Piece[] = []; posts: number[][] = []; acts: Act[] = []; beds: number[][] = []; behind: number[] | null = null; counter: number[] | null = null; hire: number[] | null = null; bath: number[] | null = null; chest: number[] | null = null; wares: [Ware, number, number][] = [];
  put(kind: PieceKind, u: number, v: number, turn: number, w: number, d: number, h?: number, n = 0) { this.pieces.push({ kind, u, v, turn, w, d, h, n }); return this; }
  /** Somewhere to stand or sit: `u`, `v`, which way to look, and what to do there. */
  at(u: number, v: number, turn: number, act: Act = 'none') { this.posts.push([u, v, turn]); this.acts.push(act); return this; }
  /** A bed with its head to the wall it looks away from. Somebody gets in from the side given. */
  bed(u: number, v: number, turn: number, side: number, hired = false) {
    this.put('bed', u, v, turn, 1.1, 2, 0.5, this.pieces.length); const along = turn % 2, near = along ? [u + (turn === 1 ? 1 : -1) * 1.45, v] : [u + side * 0.98, v - 0.3];
    if (hired) this.hire = near; else this.beds.push([u, v, turn, ...near]); return this;
  }
  /** A round table and two people at it. */
  pair(u: number, v: number, act: Act = 'sit') { this.put('round', u, v, 0, 1.1, 1.1, 0.8, this.pieces.length); for (const s of [-1, 1]) { this.put('stool', u + s * 0.98, v, 0, 0.4, 0.4); this.at(u + s * 0.98, v, s < 0 ? 1 : 3, act); } return this; }
  bar(u: number, v: number, w: number) { this.put('bar', u, v, 0, w, 0.7, 1.1); this.behind = [u, v + 0.95, 0]; this.counter = [u, v - 0.85]; return this; }
  box(u: number, v: number, turn: number, nu: number, nv: number) { this.put('chest', u, v, turn, 0.95, 0.55, 0.5); this.chest = [nu, nv]; return this; }
  ware(what: Ware, u: number, v: number, turn: number, nu: number, nv: number) { this.put('ware', u, v, turn, 0.8, 0.5, undefined, WARES.indexOf(what)); this.wares.push([what, nu, nv]); return this; }
}
export const WARES: Ware[] = ['lantern', 'quiver', 'arrows', 'shot', 'pouch', 'lock'];

function furnish(b: Building, i: number, w: number, d: number): Plan {
  const q = new Plan(), R = w / 2, m = i % 2 ? 1 : -1;
  switch (b.kind) {
    case 'tavern':
      q.bar(-2.5, 8.5, 7).put('shelf', -2.5, 10.78, 0, 7, 0.4).put('barrel', -6.6, 10.4, 0, 0.8, 0.8, 0.9).put('barrel', -7.4, 9.5, 0, 0.8, 0.8, 0.9).put('hearth', R - 0.35, 6, 3, 2, 0.7).put('stairs', 5.6, 10.3, 0, 3.6, 1.3).put('lamp', -2.5, 6, 0, 1, 1).put('lamp', 4, 4, 0, 1, 1).put('rug', 5.6, 6, 1, 2, 1.6);
      return q.pair(-5.4, 2.4).pair(-5.4, 5.2).pair(5.2, 2.2).pair(4.6, 7.4).at(-5.2, 7.7, 2, 'drink').at(0.2, 7.7, 2, 'drink');
    case 'inn':
      q.bar(-2.7, 7.4, 5).put('shelf', -2.7, 9.78, 0, 5, 0.4).put('barrel', -6, 9.4, 0, 0.8, 0.8, 0.9).put('hearth', R - 0.35, 5, 3, 1.9, 0.7).put('lamp', -1, 4.4, 0, 1, 1).put('rug', 4.5, 5, 1, 1.6, 1.4);
      return q.bed(5.6, 8.9, 0, -1, true).put('wardrobe', 3.1, 9.7, 0, 1.3, 0.55).pair(-4.3, 2.3).pair(3.8, 2.3).pair(-4.3, 4.9).at(-4.6, 6.6, 2, 'drink');
    case 'lodging':
      q.bed(-5.2, 8.4, 0, 1).bed(-2.5, 8.4, 0, 1).bed(0.2, 8.4, 0, 1).bed(5, 8.4, 0, -1, true).put('wardrobe', 2.7, 9.2, 0, 1.4, 0.55).put('hearth', R - 0.35, 4, 3, 1.9, 0.7).put('shelf', -R + 0.2, 4.4, 1, 2.6, 0.4).put('lamp', 0, 4.6, 0, 1, 1).put('rug', 2.4, 3.8, 0, 3.4, 2.2);
      return q.pair(2.4, 3.8).at(4.2, 5.6, 1).at(-4.6, 3.2, 3);
    case 'store':
      return q.bar(1.5, 5.9, 4.6).put('shelf', 1.3, 8.28, 0, 6.8, 0.4).bed(-4.3, 7.3, 0, 1).put('lamp', 0, 3.6, 0, 1, 1).put('crate', 4.4, 0.7, 0, 0.9, 0.9, 0.8).ware('lantern', -4.55, 2, 1, -3.7, 2).ware('quiver', -4.55, 4, 1, -3.7, 4).ware('arrows', 4.5, 2.3, 3, 3.7, 2.3).ware('shot', 4.5, 4, 3, 3.7, 4).at(-1.6, 4.3, 2).at(-2.6, 3, 3);
    case 'gunsmith':
      return q.bar(-1.5, 5.9, 4.6).put('rack', -1.5, 8.35, 0, 5.4, 0.3).bed(4.3, 7.3, 0, -1).put('bench2', -4.5, 3, 1, 2.4, 0.8, 0.9).put('lamp', 0, 3.6, 0, 1, 1).ware('pouch', 4.55, 2, 3, 3.7, 2).ware('shot', 4.55, 3.8, 3, 3.7, 3.8).ware('lock', -4.55, 4.9, 1, -3.7, 4.9).at(-3.6, 3, 3, 'swing').at(1.6, 4.2, 2);
    case 'reeve': case 'watch':
      q.put('desk', 0.4, 5.6, 0, 2, 0.8, 0.8); q.behind = [0.4, 6.6, 0]; q.counter = [0.4, 4.7];
      for (let k = 0; k < 4; k++) q.bed(-R + 1.02, 2 + k * 1.95, 1, 1);
      // A cell, with nobody in it just now.
      q.put('bars', R - 1.45, 6.3, 0, 2.9, 0.14).put('bars', R - 2.9, 7.85, 1, 3.1, 0.14).put('bench', R - 0.35, 8, 3, 1.8, 0.45).put('rack', R - 0.15, 3.6, 3, 2.6, 0.3).put('shelf', 0.2, d - 0.2, 0, 2.6, 0.4).put('lamp', 0.4, 4.6, 0, 1, 1);
      return q.at(R - 1, 3.6, 1).at(2.2, 2.2, 3, 'talk').at(-2.6, 5.4, 1);
    case 'chapel': case 'church':
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) q.put('pew', s * 2.35, 3.2 + k * 1.75, 2, 2.9, 0.5, 0.5);
      q.put('altar', 0, 12.3, 0, 2.2, 0.8, 1).put('candles', -1.9, 12.2, 0, 0.4, 0.4).put('candles', 1.9, 12.2, 0, 0.4, 0.4).put('rug', 0, 6.6, 0, 1.3, 10.6).put('lamp', 0, 5, 0, 1, 1);
      return q.bed(-3.7, 12.7, 0, 1).bed(3.7, 12.7, 0, -1).at(-0.7, 11.2, 2).at(0.9, 10.9, 2).at(-2.3, 4.2, 2);
    case 'assay':
      q.bar(0.4, 4.3, 5); q.posts.push(q.behind!); q.acts.push('none'); return q.put('vault', 0.6, d, 0, 1.5, 0.2).put('safe', 3.7, 7.5, 0, 0.9, 0.7, 1.1).put('shelf', R - 0.2, 5.2, 3, 1.8, 0.4).bed(-3.8, 6.9, 0, 1).put('lamp', 0, 3, 0, 1, 1).put('bench', -R + 0.35, 2, 1, 1.8, 0.45).at(1.6, 2.6, 2);
    case 'guild':
      q.put('table', 0, 5.4, 0, 5.2, 1.5, 0.8).put('hearth', -R + 0.35, 5.4, 1, 2.2, 0.7).put('desk', 5, 7.6, 0, 1.8, 0.8, 0.8).put('shelf', -3.6, d - 0.2, 0, 5, 0.4).put('vault', 1.6, d, 0, 1.6, 0.2).put('shelf', 5, d - 0.2, 0, 2.6, 0.4).put('lamp', -1.4, 5.4, 0, 1, 1).put('lamp', 1.6, 5.4, 0, 1, 1).put('rug', 0, 5.4, 0, 8, 4);
      for (const u of [-1.8, 0, 1.8]) { q.put('stool', u, 6.6, 0, 0.4, 0.4).put('stool', u, 4.2, 0, 0.4, 0.4); } return q.at(0, 6.55, 0, 'sit').at(5, 8.5, 0, 'none').at(-1.8, 6.55, 0, 'sit').at(1.8, 4.25, 2, 'sit');
    case 'bath':
      q.put('tub', -2.7, 5.2, 0, 1.9, 1.9, 0.75).put('tub', 2.7, 5.2, 0, 1.9, 1.9, 0.75).put('hearth', 0, d - 0.35, 0, 1.9, 0.7).put('bench', -R + 0.35, 2.2, 1, 1.8, 0.45).put('shelf', R - 0.2, 2.2, 3, 2, 0.4).put('lamp', 0, 3.4, 0, 1, 1); q.behind = [0, 6.2, 0]; q.bath = [2.7, 3.7];
      q.posts.push([-2.7, 5.2, 0, -2.7, 3.7]); q.acts.push('sit'); return q.at(-1, 2.4, 1);
    case 'cooper':
      return q.put('bench2', -2, d - 0.45, 0, 2.6, 0.8, 0.9).put('barrel', -4.4, 2, 0, 0.85, 0.85, 0.9).put('barrel', -4.4, 3, 0, 0.85, 0.85, 0.9).put('barrel', -4.4, 4, 0, 0.85, 0.85, 0.9).put('barrel', -4.3, 7.9, 0, 0.85, 0.85, 0.9).put('hearth', R - 0.35, 3.2, 3, 1.8, 0.7).put('lamp', 0, 4, 0, 1, 1).bed(4.3, 7.3, 0, -1).box(1.6, d - 0.35, 0, 1.6, 7).pair(-1.2, 3.2).at(-2, 7.1, 2, 'swing');
    case 'mill':
      return q.put('millstone', 0, 5, 0, 2.2, 2.2, 0.95).put('sacks', -3.6, 2, 0, 1.3, 1, 0.6).put('sacks', -3.6, 3.6, 0, 1.3, 1, 0.6).put('sacks', 3.6, 1.6, 0, 1.3, 1, 0.6).put('hearth', -R + 0.35, 6.6, 1, 1.7, 0.7).put('lamp', 0, 3, 0, 1, 1).bed(3.8, 7.9, 0, -1).box(0.6, d - 0.35, 0, 0.6, 7.6).at(-1.9, 5, 1).at(2.3, 3.4, 3);
    default: {
      // Homes. The hearth is at the back with a bed on either side of it, and the table and the chest change places.
      const named = b.kind === 'town' && !!b.name, B = d - 1.1, big = b.kind === 'farm';
      q.put('hearth', 0, d - 0.35, 0, 1.7, 0.7).bed(-R + 0.62, B, 0, 1).put('lamp', 0, 3.2, 0, 1, 1).put('rug', 0, 4.6, 0, 2.6, 1.7).put('shelf', m * (R - 0.2), big ? 5 : 4.3, m > 0 ? 3 : 1, 1.4, 0.4); if (!named) q.bed(R - 0.62, B, 0, -1); else q.put('wardrobe', R - 0.75, d - 0.3, 0, 1.3, 0.55);
      q.box(-m * (R - 0.33), 2.9, m > 0 ? 1 : 3, -m * (R - 1.2), 2.9); if (named) { q.bar(m * (R - 2), 3, 2.8); q.posts.push(q.behind!); q.acts.push('none'); } else q.pair(m * (R - 1.9), 2.3);
      if (big) q.put('sacks', -m * (R - 0.7), 1, 0, 1.2, 0.9, 0.6).put('barrel', m * (R - 0.5), 3.7, 0, 0.8, 0.8, 0.9);
      return q.at(0.7, d - 1.35, 2).at(named ? -m * 1 : -0.9, named ? 4.4 : 3.4, 0);
    }
  }
}

function build(b: Building, i: number): Hall | null {
  if (isOpen(b)) return null; const [w, d, h] = SIZES[b.kind] ?? SIZES.cottage!, mid = roomMid(i), yaw = b.face * Q + Math.PI, q = furnish(b, i, w, d), [fx, fz] = facing(b), sx = Math.round(Math.cos(yaw)), sz = -Math.round(Math.sin(yaw));
  const at = (u: number, v: number): P => ({ x: mid.x + sx * u - fx * (v - d / 2), z: mid.z + sz * u - fz * (v - d / 2) }), look = (turn: number) => yaw + [Math.PI, Q, 0, -Q][turn], spot = spotOf(`in${i}`), off = doorU(b, i), door = Math.max(-w / 2 + 1, Math.min(w / 2 - 1, -off));
  const pair = (p: number[] | null) => (p ? at(p[0], p[1]) : null), a = at(-w / 2, 0), c = at(w / 2, d);
  const stand = (p: number[], act: Act, up = 0): Station => { const o = at(p[0], p[1]), n = p.length > 3 ? at(p[3], p[4]) : o; return { ...o, nx: n.x, nz: n.z, face: look(p[2]), act, up }; };
  return {
    i, b, yaw, w, d, h, x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), z0: Math.min(a.z, c.z), z1: Math.max(a.z, c.z), door, way: at(door, 0.95), sill: { x: b.x + Math.round(Math.cos(b.face * Q)) * off + fx * (b.d / 2 + 0.75), z: b.z - Math.round(Math.sin(b.face * Q)) * off + fz * (b.d / 2 + 0.75) }, spot,
    pieces: q.pieces, posts: q.posts.map((p, k) => stand(p, q.acts[k])), beds: q.beds.map((p) => { const s = stand(p, 'sleep', 0.5), [x, z] = [Math.sin(s.face), Math.cos(s.face)]; return { ...s, x: s.x + x * 0.2, z: s.z + z * 0.2 }; }), behind: q.behind && stand(q.behind, 'none'),
    counter: pair(q.counter), hire: pair(q.hire), bath: pair(q.bath), chest: pair(q.chest), wares: q.wares.map(([what, u, v]) => ({ ...at(u, v), what })), open: PUBLIC.includes(b.kind),
  };
}
/** One for each building, in the same order, and null for the two kinds that stand open. */
export const HALLS: (Hall | null)[] = BUILDINGS.map(build);
const BY_SPOT = new Map(HALLS.flatMap((h) => (h ? [[h.spot, h] as const] : [])));
/** The room a point is in, or the one behind a door. */
export const hallAt = (q: P): Hall | null => (q.z < NORTH ? null : (HALLS[roomAt(q.x, q.z)] ?? null));
export const hallBy = (spot: number): Hall | null => BY_SPOT.get(spot) ?? null;
/** From across and along to where it really is. */
export function within(h: Hall, u: number, v: number): P { const [fx, fz] = facing(h.b), m = roomMid(h.i); return { x: m.x + Math.round(Math.cos(h.yaw)) * u - fx * (v - h.d / 2), z: m.z - Math.round(Math.sin(h.yaw)) * u - fz * (v - h.d / 2) }; }
export const inHall = (h: Hall, x: number, z: number) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;

/** Where somebody is as far as the street is concerned: at the door, if they are behind it. */
export function outside(q: P): P { const h = hallAt(q); return h ? SPOTS[h.spot] : q; }
/** How far apart two people are, if one of them may be indoors. A wall is worth a few metres. */
export function gap(a: P, b: P): number { if (a.z < NORTH && b.z < NORTH) return Math.hypot(a.x - b.x, a.z - b.z); if (a.z > NORTH && b.z > NORTH && roomAt(a.x, a.z) === roomAt(b.x, b.z)) return Math.hypot(a.x - b.x, a.z - b.z); const c = outside(a), d = outside(b); return 4 + Math.hypot(c.x - d.x, c.z - d.z); }

/** Walls, and everything in the way. */
export const FURNITURE: Block[] = HALLS.flatMap((h) => {
  if (!h) return []; const t = WALLS, { x0, x1, z0, z1 } = h;
  return [{ x0: x0 - t, x1: x0, z0: z0 - t, z1: z1 + t }, { x0: x1, x1: x1 + t, z0: z0 - t, z1: z1 + t }, { x0: x0 - t, x1: x1 + t, z0: z0 - t, z1: z0 }, { x0: x0 - t, x1: x1 + t, z0: z1, z1: z1 + t },
    ...h.pieces.filter((p) => !LOOSE.has(p.kind)).map((p): Block => { const c = within(h, p.u, p.v), flip = (p.turn + h.b.face) % 2, w = flip ? p.d : p.w, d = flip ? p.w : p.d; return { x0: c.x - w / 2, x1: c.x + w / 2, z0: c.z - d / 2, z1: c.z + d / 2, ...(p.h ? { h: p.h } : {}) }; })];
});
