/** Horses: heavy, quick, and slow to turn once they are going. */
import { apart, clear, settle } from './bodies';
import { gap, outside } from './halls';
import { plain, seek } from './paths';
import { note } from './say';
import { FAR_STANDS, footing, NORTH, STANDS, wading } from './town';
import { clamp, type Horse, type InputFrame, type Person, type Player, STEP, type World, wrap } from './types';

export const TROT = 4.2, GALLOP = 10.6;
export function makeHorses(you: number, reeves: number[]): Horse[] {
  const law = [...reeves];
  return STANDS.map((s, i) => ({ id: 500 + i, name: s.name, x: s.x, z: s.z, px: s.x, pz: s.z, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, owner: s.whose === 'you' ? you : s.whose === 'reeve' ? law.shift()! : 0, rider: 0, mode: 'wait' as const, way: [], wayT: 0, hx: s.x, hz: s.z, hf: 0, coat: s.coat }));
}
/** The one with a cart behind. */
export const CARTER = 505;
export const eastHorses = (): Horse[] => FAR_STANDS.map((s, i) => ({ id: CARTER + i, name: s.name, x: s.x, z: s.z, px: s.x, pz: s.z, facing: s.face, pf: s.face, speed: 0, gone: 0, up: 0, vy: 0, owner: s.whose < 0 ? 0 : 100 + s.whose, rider: 0, mode: 'wait', way: [], wayT: 0, hx: s.x, hz: s.z, hf: s.face, coat: s.coat }));
export const horseOf = (w: World, id: number) => w.horses.find((h) => h.id === id);

/** One step of a horse asked to go a certain way at a certain speed. It leans into turns, so going fast means turning wide. */
export function drive(w: World, h: Horse, dx: number, dz: number, want: number) {
  const l = Math.hypot(dx, dz), ask = l > 0.01 && want > 0; let top = 0;
  if (ask) {
    const off = wrap(Math.atan2(dx, dz) - h.facing); h.facing = wrap(h.facing + clamp(off, -STEP, STEP) * Math.min(Math.abs(off) * 6, 3.3 / (1 + h.speed * 0.17)));
    top = want * (Math.abs(off) > 1.9 ? 0.12 : Math.abs(off) > 0.9 ? 0.55 : 1) * (wading(h.x, h.z) ? 0.5 : 1);
    top *= 1 - clamp((footing(h.x + Math.sin(h.facing) * 1.5, h.z + Math.cos(h.facing) * 1.5) - footing(h.x, h.z)) * 0.45, -0.08, 0.55);
  }
  h.speed += clamp(top - h.speed, -STEP * (ask ? 9 : 5.5), STEP * (h.speed < TROT ? 6 : 4));
  if (h.speed < 0.02) { h.speed = Math.max(0, h.speed); return; }
  const x = h.x, z = h.z, sx = Math.sin(h.facing), cz = Math.cos(h.facing);
  h.x += sx * h.speed * STEP; h.z += cz * h.speed * STEP; settle(h, 0.5);
  // The head needs room as well.
  const nose = { x: h.x + sx * 0.95, z: h.z + cz * 0.95, up: h.up }, nx = nose.x, nz = nose.z; settle(nose, 0.34); h.x += nose.x - nx; h.z += nose.z - nz; settle(h, 0.5);
  const went = Math.hypot(h.x - x, h.z - z), was = h.gone; if (went < h.speed * STEP * 0.4) { if (h.speed > 5) note(w, 'thud', h, 0.6); h.speed = Math.min(h.speed, went / STEP + 0.6); }
  h.gone += went; const beat = h.speed > 6 ? 1.35 : h.speed > 2.6 ? 0.85 : 0.55; if (h.vy === 0 && Math.floor(h.gone / beat) !== Math.floor(was / beat)) note(w, wading(h.x, h.z) ? 'splash' : 'hoof', h, clamp(h.speed / GALLOP, 0.2, 1));
}
/** Take a horse to a place. True once it is there. */
export function driveTo(w: World, h: Horse, tx: number, tz: number, want: number, tol: number): boolean {
  if (tz > NORTH) { const q = outside({ x: tx, z: tz }); tx = q.x; tz = q.z; } // Horses wait at the door.
  if (Math.hypot(tx - h.x, tz - h.z) < tol) { drive(w, h, 0, 0, 0); h.wayT = 0; return true; }
  const end = h.way[h.way.length - 1];
  if (!end || Math.hypot(end[0] - tx, end[1] - tz) > 4) { if (plain(h.x, h.z, tx, tz, true)) h.way = [[tx, tz]]; else { const r = seek(h.x, h.z, tx, tz, true); if (r) h.way = r; else if (!end) { drive(w, h, 0, 0, 0); return false; } } }
  while (h.way.length > 1 && Math.hypot(h.way[0][0] - h.x, h.way[0][1] - h.z) < 1.2 + h.speed * 0.14) h.way.shift();
  const [gx, gz] = h.way[0], off = Math.abs(wrap(Math.atan2(gx - h.x, gz - h.z) - h.facing)), d = Math.hypot(gx - h.x, gz - h.z);
  if (h.way.length === 1 && d < 0.9) { drive(w, h, 0, 0, 0); return true; } // As near as a horse can get.
  drive(w, h, gx - h.x, gz - h.z, Math.min(want, off > 0.5 ? 2.4 : 99, 2 + d * (h.way.length > 1 ? 1.1 : 0.9)));
  h.wayT = h.speed < 0.7 ? h.wayT + STEP : Math.max(0, h.wayT - STEP * 2);
  if (h.wayT > 1.5 && h.wayT - STEP <= 1.5) h.way = [];
  return false;
}
/** The body in the saddle goes where the horse goes. */
export function carry(p: Person, h: Horse) { p.x = h.x; p.z = h.z; p.facing = h.facing; p.speed = h.speed; p.up = h.up; p.vy = h.vy; if (p.act !== 'ride') { p.act = 'ride'; p.t = 0; } }
export function mount(w: World, p: Person, h: Horse) { h.rider = p.id; h.mode = 'wait'; h.way = []; h.wayT = 0; p.horse = h.id; p.px = h.px; p.pz = h.pz; p.pf = h.pf; carry(p, h); note(w, 'neigh', h, 0.5); }
export function dismount(w: World, p: Person) {
  const h = horseOf(w, p.horse); p.horse = 0; p.up = p.vy = 0; p.act = 'none'; p.t = 0; p.speed = 0; if (!h) return; h.rider = 0; h.way = []; h.wayT = 0;
  // Down on the left, or on the right if there is a wall there.
  for (const s of [-1, 1]) { p.x = h.x + Math.cos(h.facing) * s * 1.05; p.z = h.z - Math.sin(h.facing) * s * 1.05; settle(p); if (apart(p, h) > 0.85) break; }
}
/** A rider with reins in hand. */
export function steer(w: World, h: Horse, f: InputFrame) { const l = Math.min(1, Math.hypot(f.mx, f.mz)); drive(w, h, f.mx, f.mz, l * (f.run ? GALLOP * (w.players.find((p) => p.id === h.rider && h.owner === p.id)?.kit.saddle ? 1.16 : 1) : TROT)); }
export function whistle(w: World, p: Player) {
  note(w, 'whistle', p); const h = w.horses.find((q) => q.owner === p.id), at = outside(p); if (!h || h.rider) return;
  // However far off she was left, she turns up. If nobody could see her set out, she has already done most of the way.
  if (gap(p, h) > 110) for (let i = 0; i < 24; i++) { const a = p.facing + Math.PI + (i % 2 ? 1 : -1) * i * 0.13, r = 75 - i, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; if (clear(x, z, 1.2) && !wading(x, z)) { h.x = h.px = x; h.z = h.pz = z; h.facing = h.pf = wrap(a + Math.PI); h.speed = 0; break; } }
  h.mode = 'come'; h.way = []; h.wayT = 0; note(w, 'neigh', h);
}
/** Horses with nobody on them. */
export function idle(w: World, h: Horse) {
  if (h.rider) return; const you = w.players.find((p) => p.id === h.owner);
  if (h.mode === 'come' && you) { const d = gap(h, you); if (driveTo(w, h, you.x, you.z, d > 18 ? 9 : d > 8 ? 4.6 : 2.2, 2.3) || h.wayT > 5) { h.mode = 'wait'; h.way = []; } return; }
  drive(w, h, 0, 0, 0); if (h.id >= 530) return; // The gang and the wagon see to their own.
  // Somebody else's horse finds its own way home once nobody is looking.
  if (!you && Math.hypot(h.x - h.hx, h.z - h.hz) > 4 && w.players.every((p) => apart(p, h) > 70 && Math.hypot(p.x - h.hx, p.z - h.hz) > 45)) { h.x = h.px = h.hx; h.z = h.pz = h.hz; h.facing = h.pf = h.hf; h.speed = 0; }
}
