/** Deer. They graze in small herds, hear you long before you are close, and do not wait to find out what you want. */
import { apart, clear, settle, turnTo } from './bodies';
import { GLADES } from './country';
import { EAST_GLADES } from './east';
import { range } from './rng';
import { NORTH } from './town';
import { note } from './say';
import { type Body, clamp, type Deer, STEP, type World, wrap } from './types';

export const DEER = 800, BOLT = 8.8;
const HERDS = [...GLADES, ...EAST_GLADES], FIRST = 10;
/** Which glade each of them belongs to. */
const herd = (i: number) => (i < FIRST ? i % GLADES.length : GLADES.length + ((i - FIRST) % EAST_GLADES.length));
function fresh(w: World, d: Deer, herd: number) {
  const [hx, hz] = HERDS[herd]; d.hx = hx; d.hz = hz; d.hp = 4; d.dead = d.back = d.speed = d.up = d.vy = 0; d.mode = 'graze'; d.modeT = range(w, 0, 6);
  for (let k = 0; k < 30; k++) { d.x = hx + range(w, -10, 10); d.z = hz + range(w, -10, 10); if (clear(d.x, d.z, 0.6)) break; }
  d.px = d.gx = d.x; d.pz = d.gz = d.z; d.facing = d.pf = range(w, -3, 3);
}
function add(w: World, a: number, b: number) { for (let i = a; i < b; i++) { const d: Deer = { id: DEER + i, x: 0, z: 0, px: 0, pz: 0, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, hp: 4, dead: 0, back: 0, mode: 'graze', modeT: 0, hx: 0, hz: 0, gx: 0, gz: 0, stag: i % 5 === 0 }; w.deer.push(d); fresh(w, d, herd(i)); } }
export const makeDeer = (w: World) => add(w, 0, FIRST), eastDeer = (w: World) => add(w, FIRST, FIRST + 8);

/** Something sharp has found one. */
export function strike(w: World, d: Deer, harm: number, by: number) {
  if (d.dead) return; d.hp -= harm; note(w, 'cut', d, harm, String(by)); if (d.hp > 0) { flee(d, 9); return; }
  d.dead = STEP; d.speed = 0; d.back = range(w, 420, 700); note(w, 'slain', d);
}
function flee(d: Deer, secs: number) { d.mode = 'bolt'; d.modeT = Math.max(d.modeT, secs); }
/** Go toward a place without running into a tree on the way there. */
export function run(d: Deer, tx: number, tz: number, pace: number) {
  let a = Math.atan2(tx - d.x, tz - d.z); const look = 1.5 + d.speed * 0.35;
  for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) if (clear(d.x + Math.sin(a + o) * look, d.z + Math.cos(a + o) * look, 0.5)) { a += o; break; }
  d.facing = wrap(d.facing + clamp(wrap(a - d.facing), -STEP * 5, STEP * 5)); d.speed += clamp(pace - d.speed, -STEP * 8, STEP * 11);
  const x = d.x, z = d.z; d.x += Math.sin(d.facing) * d.speed * STEP; d.z += Math.cos(d.facing) * d.speed * STEP; settle(d, 0.4); const went = Math.hypot(d.x - x, d.z - z); d.gone += went; if (went < d.speed * STEP * 0.3) d.speed *= 0.8;
}
function one(w: World, d: Deer) {
  if (d.dead) { d.dead += STEP; d.back -= STEP; if (d.dead > 400 && d.back <= 0 && w.players.every((p) => apart(p, d) > 90 && Math.hypot(p.x - d.hx, p.z - d.hz) > 90)) fresh(w, d, herd(d.id - DEER)); return; }
  let p: Body | null = null, near = 150; for (const q of w.players) if (!q.dead && q.z < NORTH && apart(q, d) < near) { near = apart(q, d); p = q; } if (!p) return;
  // Creeping up on them works, for a while. Hooves never do.
  const ears = p.speed > 6 ? 38 : p.speed > 3.2 ? 27 : p.speed > 0.3 ? 15 : 8;
  if (d.mode !== 'bolt' && (near < ears || w.arrows.some((a) => a.rest > 89.5 && Math.hypot(a.x - d.x, a.z - d.z) < 7))) { for (const o of w.deer) if (!o.dead && o.hx === d.hx && apart(o, d) < 25) flee(o, range(w, 3.5, 6)); }
  if (d.mode === 'bolt') { const a = Math.atan2(d.x - p.x, d.z - p.z); run(d, d.x + Math.sin(a) * 20 + (d.hx - d.x) * 0.12, d.z + Math.cos(a) * 20 + (d.hz - d.z) * 0.12, BOLT); if ((d.modeT -= STEP) <= 0 && near > 22) { d.mode = 'graze'; d.modeT = 2; d.gx = d.x; d.gz = d.z; } return; }
  d.modeT -= STEP;
  if (Math.hypot(d.gx - d.x, d.gz - d.z) > 0.8 && d.modeT > 0) { run(d, d.gx, d.gz, 1.1); return; }
  if (d.speed > 0) d.speed = Math.max(0, d.speed - STEP * 4); if (near < ears + 9) turnTo(d, Math.atan2(p.x - d.x, p.z - d.z), 3); // They look up first.
  if (d.modeT <= 0) { d.modeT = range(w, 5, 13); const a = range(w, 0, 6.28), r = range(w, 0, 11); d.gx = d.hx + Math.sin(a) * r; d.gz = d.hz + Math.cos(a) * r; if (!clear(d.gx, d.gz, 0.6)) { d.gx = d.x; d.gz = d.z; } }
}
/** A bang. They do not stay to see what it was. */
export function scare(w: World, x: number, z: number, r: number) { for (const d of w.deer) if (!d.dead && Math.hypot(d.x - x, d.z - z) < r) flee(d, range(w, 4, 7)); }
export function wild(w: World) { for (const d of w.deer) one(w, d); }
