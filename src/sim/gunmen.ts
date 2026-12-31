/** How anybody else fights with a gun or from a horse. The law and the gangs both do it this way, and differ only in their numbers. */
import { ahead, apart, clear, lying, open, shot, sight, towards, turnTo, walk } from './bodies';
import { assail, loose, wound } from './fight';
import { act, rouse } from './folk';
import { dismount, drive, driveTo } from './horse';
import { go } from './paths';
import { nextRandom, range } from './rng';
import { note } from './say';
import { footing, inside, offRoad, wading } from './town';
import { type Barrel, clamp, type Gunner, type Horse, type Person, STEP, type World, wrap } from './types';

/** Out of the world, where nothing is drawn. */
export const FAR = 9999;
/** What sort of rider: what they shoot and strike with, whether they stay in the saddle, how near somebody on foot has to be before they get down, how far to one side they keep, and where they think you are. */
export interface Style { barrel: Barrel | null; far: number; show: number; harm: number; stays: boolean; down: number; x: number; z: number }

export const eyes = (w: World, o: Person & { inside: boolean }, p: Person) => !o.inside && !lying(o) && apart(o, p) < sight(w, p) * 1.5 && (apart(o, p) < 6 || ahead(o, p, 2)) && open(o.x, o.z, p.x, p.z);
export function stable(h: Horse) { h.x = h.px = h.hx; h.z = h.pz = h.hz; h.speed = h.up = h.vy = 0; h.rider = 0; h.way = []; h.wayT = 0; }

/** Somewhere to come from: out of sight if there is anywhere, on a road if there is one. */
export function from(w: World, x: number, z: number, near: number, far: number, way?: number): [number, number] | null {
  let best: [number, number] | null = null, top = -1e9;
  for (let i = 0; i < 18; i++) {
    const a = way === undefined ? range(w, 0, 6.283) : way + range(w, -0.7, 0.7), r = range(w, near, far), q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (!inside(q.x, q.z, 6) || !clear(q.x, q.z, 1.3) || wading(q.x, q.z)) continue;
    const close = Math.min(...w.players.map((p) => apart(p, q))); if (close < 38) continue;
    const score = (w.players.some((p) => shot(q, p)) ? 0 : 60) + Math.min(close, 90) * 0.4 - Math.max(0, offRoad(q.x, q.z)) * 2 + nextRandom(w) * 8; if (score > top) { top = score; best = [q.x, q.z]; }
  }
  return best;
}

const height = (b: { x: number; z: number }) => footing(b.x, b.z);
/** A shot. It is shown first, like a blow. */
export function fire(w: World, o: Gunner, p: Person, g: Barrel) {
  const d = apart(o, p), v = 80, t = d / v, x = p.x + Math.sin(p.facing) * p.speed * t, z = p.z + Math.cos(p.facing) * p.speed * t, off = g.off + p.speed * (g.run ?? 0.006) + (o.horse ? 0.03 : 0);
  const tall = (p.horse ? 2 : 1.1) + p.up - (o.horse ? 2.35 : 1.45); loose(w, o, Math.atan2(x - o.x, z - o.z) + range(w, -off, off), Math.atan2(tall + height(p) - height(o), d) + range(w, -off, off) * 0.7, v, g.harm, { push: 0.4, stun: 0.14 });
  note(w, 'bang', o, o.arm === 'long' ? 2 : 1); o.cool = range(w, g.wait[0], g.wait[1]);
}

/** What can be done from the saddle without steering: a shot at a distance, and a blow in passing. */
export function saddled(w: World, o: Gunner, p: Person, saw: boolean, s: Style) {
  const d = apart(o, p);
  if (o.level > 0) { o.level -= STEP; if (o.level <= 0) { o.level = 0; if (saw && d < 40 && s.barrel) fire(w, o, p, s.barrel); } }
  else if (s.barrel && saw && o.cool <= 0 && d > 5 && d < s.far && (p.horse || s.stays || o.hold > 0) && shot(o, p)) { o.level = s.show; note(w, 'glint', o); }
  if (saw && d < 2.7 && o.cool <= 0 && o.level <= 0) { o.cool = range(w, 1.7, 2.6); note(w, 'slash', o); if (!(p.up > 0.9)) wound(w, p, o, s.harm, 0.3, 0.12); }
}
/** After somebody, on a horse. `lost` says where to look when they are out of sight. */
export function ride(w: World, o: Gunner, h: Horse, p: Person, saw: boolean, s: Style, lost: () => void) {
  const d = apart(o, p); saddled(w, o, p, saw, s);
  if (o.hold > 0) { o.hold -= STEP; drive(w, h, 0, 0, 0); if (d < 15 || (d < 60 && !ahead(p, o, 1.9))) o.hold = 0; else { h.facing = wrap(h.facing + clamp(wrap(towards(h, p) + Math.PI / 2 - h.facing), -STEP, STEP)); return; } }
  if (!p.horse && saw && !s.stays && d < s.down) { drive(w, h, 0, 0, 0); if (h.speed < 3) { dismount(w, o); rouse(o); o.out = true; o.modeT = 0; } return; }
  if (h.wayT > 4) { dismount(w, o); rouse(o); return; }
  if (saw) {
    // On foot you cannot be ridden alongside, so they go by, turn, and come again.
    if (!p.horse && o.modeT > 0) { o.modeT -= STEP; if (driveTo(w, h, o.jx, o.jz, 9, 2)) o.modeT = 0; return; }
    if (!p.horse && d < 2.6) { const a = h.facing + range(w, -0.5, 0.5); o.modeT = 2; o.jx = o.x + Math.sin(a) * 15; o.jz = o.z + Math.cos(a) * 15; if (!clear(o.jx, o.jz, 1)) o.modeT = 0; h.way = []; return; }
    // Each keeps to a side of his own, so that they do not all ride in one line.
    const side = p.horse ? ((o.id % 4) - 1.5) * 1.5 : 0, lead = Math.min(1, d * 0.05) * p.speed, x = p.x + Math.sin(p.facing) * lead + Math.cos(p.facing) * side, z = p.z + Math.cos(p.facing) * lead - Math.sin(p.facing) * side;
    driveTo(w, h, d > 4 ? x : p.x, d > 4 ? z : p.z, p.horse ? 10 : 8.4, 1.4); return;
  }
  if (o.modeT > 0) { o.modeT -= STEP; if (driveTo(w, h, o.jx, o.jz, 6, 2.5)) o.modeT = 0; } else if (driveTo(w, h, s.x, s.z, 9.4, 5)) lost();
}

/** On foot with a gun: stand, show it, fire, and move about in between. True while there is something to shoot at. `near` is as close as they come by choice, and `harm` is for the wrong end of it. */
export function gunplay(w: World, o: Gunner, p: Person, saw: boolean, g: Barrel, harm: number, near = 18): boolean {
  const d = apart(o, p);
  if (o.act === 'aim') {
    walk(o, 0, 0, 0); turnTo(o, towards(o, p), 6); if (o.t >= g.show - 0.34 && o.t - STEP < g.show - 0.34) note(w, 'glint', o); if (o.t < g.show) return true;
    if (saw && shot(o, p)) fire(w, o, p, g); else o.cool = 0.5; act(o, 'none'); return true;
  }
  if (saw && d < 3 && assail(w, o, p, 1.9, 1.6, 0.6)) return true;
  if (o.act === 'strike' && assail(w, o, p, 1.95, harm, 0.4)) return true;
  if (!saw || d >= g.far || !shot(o, p)) return false;
  if (o.cool <= 0) { act(o, 'aim'); o.t = 0; return true; } act(o, 'none'); turnTo(o, towards(o, p), 6);
  if (d < 8) { const a = towards(p, o); walk(o, Math.sin(a), Math.cos(a), 2.6); } else if (d > near) go(w, o, p.x, p.z, 3.4, 2, 2); else { const a = towards(p, o) + (o.id % 2 ? 1.57 : -1.57); walk(o, Math.sin(a), Math.cos(a), 1.1); } return true;
}
/** Several at once come from several sides, so that one swing cannot answer them all. Where the `k`th of `n` should stand. */
export function round(p: Person, first: Person, d: number, k: number, n: number): [number, number] {
  if (n > 1 && k >= 0 && d < 12) { const a = towards(p, first) + (k / n) * 6.283, r = Math.min(1.5, d * 0.5), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (clear(x, z, 0.4)) return [x, z]; } return [p.x, p.z];
}
