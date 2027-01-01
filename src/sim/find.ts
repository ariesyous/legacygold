/** What has been seen of the valley. The map starts blank, and belongs to the town, so it outlives whoever drew it. */
import { TOLL } from './east';
import { outside } from './halls';
import { note } from './say';
import { CAMPS, PLACES } from './town';
import type { World } from './types';

/** Rows of squares and columns of them, and metres to a square. Each row is a bit for each square: the first 32 columns in the first 32 numbers, and the far valley's in the next. */
export const CELLS = 32, COLS = 52, CELL = 18;
const SIGHT = 42, middle = (i: number) => (i + 0.5 - CELLS / 2) * CELL;
export const seen = (w: World, i: number, j: number) => i >= 0 && j >= 0 && i < COLS && j < CELLS && ((w.seen[j + (i >> 5) * CELLS] >>> (i & 31)) & 1) === 1;
export function look(w: World, x: number, z: number, far = SIGHT) { for (let j = 0; j < CELLS; j++) if (Math.abs(middle(j) - z) < far) for (let i = 0; i < COLS; i++) if (Math.hypot(middle(i) - x, middle(j) - z) < far) { const k = j + (i >> 5) * CELLS; w.seen[k] = (w.seen[k] | (1 << (i & 31))) >>> 0; } }
/** Everywhere with a name out of town. */
export const NAMED = [...PLACES.map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, r: p.flat + 5, word: p.word })), { id: TOLL.id, name: TOLL.name, x: TOLL.x, z: TOLL.z, r: 52, word: TOLL.word }, ...CAMPS.map((c, i) => ({ id: `camp${i}`, name: c.name, x: c.x, z: c.z, r: 15, word: 'You are not the first to find it' }))];
export function find(w: World) {
  if (w.tick % 15) return;
  for (const p of w.players) if (!p.dead && !p.stocks) { const q = outside(p); look(w, q.x, q.z); for (const s of NAMED) if (!w.found.includes(s.id) && Math.hypot(s.x - q.x, s.z - q.z) < s.r) { w.found.push(s.id); note(w, 'found', p, 1, `${s.name}|${s.word}`); } }
}
