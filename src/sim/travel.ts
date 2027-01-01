/** Those who are always between one town and the other: a carter by the bridge, and two riders by the ford. */
import { apart } from './bodies';
import { ARCH } from './east';
import { act } from './folk';
import { drive, driveTo, horseOf, mount } from './horse';
import { go } from './paths';
import { nextRandom, range } from './rng';
import { chatter, say } from './say';
import { outOf, SPOTS, spotOf } from './town';
import { type Folk, type Horse, STEP, type World } from './types';

/** Where each road ends, by town. */
const ENDS = [spotOf('road0'), spotOf('road1')];
export const travels = (f: { trade: Folk['trade'] }) => f.trade === 'carter' || f.trade === 'courier';
const late = (hour: number) => hour >= 21 || hour < 6;
const own = (w: World, f: Folk) => w.horses.find((h) => h.owner === f.id);
/** Each stops a little apart from the others. */
const berth = (f: Folk) => ((f.id % 3) - 1) * 3.6;

/** Back where the day starts, and in the saddle. False if somebody else is in it. */
export function saddle(w: World, f: Folk): boolean {
  const h = own(w, f); if (!h || (h.rider && h.rider !== f.id)) return false;
  h.x = h.px = h.hx; h.z = h.pz = h.hz; h.facing = h.pf = h.hf; h.speed = 0; f.spot = ENDS[h.hx > 220 ? 1 : 0]; f.there = true; f.inside = late(w.sky.hour); f.mode = 'live'; f.modeT = range(w, 4, 50); f.way = []; f.stuck = f.chatT = 0;
  f.x = f.px = f.sx = h.x; f.z = f.pz = f.sz = h.z; f.facing = f.pf = h.facing; act(f, 'none'); if (!f.inside) { mount(w, f, h); w.events.pop(); } return true;
}
/** Where to make for next. The carter will not wet the wheels, so it is the bridge or nothing. */
function mark(f: Folk, h: Horse): [number, number, boolean] {
  const s = SPOTS[f.spot], east = s.x > 220; if (f.trade === 'carter' && (east ? h.x < ARCH.x + 6 : h.x > ARCH.x - 6)) return [ARCH.x + (east ? 9 : -9), ARCH.z, false]; return [s.x + berth(f), s.z, true];
}
/** Somebody with a fast horse and a reason. Or, with `easy`, somebody who has not been given one yet. */
export function bolt(w: World, f: Folk, easy = false) {
  if (!easy) { f.wary = Math.max(f.wary, 20); if (f.there) { f.spot = f.spot === ENDS[0] ? ENDS[1] : ENDS[0]; f.there = false; const h = horseOf(w, f.horse); if (h) h.way = []; } } travel(w, f);
}
export function travel(w: World, f: Folk) {
  const h = horseOf(w, f.horse), night = late(w.sky.hour);
  if (f.inside) { if (!night) { const q = own(w, f); if (q && !q.rider && apart(q, f) < 12) { f.inside = false; mount(w, f, q); w.events.pop(); } else f.inside = false; } return; }
  if (!h) { // Thrown, or robbed. The horse if it is near, and otherwise the long walk.
    const q = own(w, f); if (q && !q.rider && apart(q, f) < 60) { if (go(w, f, q.x, q.z, 3, 1.7, 2)) { mount(w, f, q); f.way = []; } return; }
    const s = SPOTS[f.spot]; f.there = go(w, f, s.x + berth(f), s.z, 1.8, 1.2); act(f, 'none'); return;
  }
  if (w.holdup.who === f.id && w.holdup.stage !== 'none') { drive(w, h, 0, 0, 0); return; }
  if (f.there) {
    drive(w, h, 0, 0, 0); if (f.sayT <= 0 && nextRandom(w) < STEP / 16) say(w, f, chatter(w, f));
    if (night) { if (w.players.every((p) => apart(p, f) > 45)) { h.rider = 0; f.horse = 0; f.inside = true; act(f, 'none'); } return; }
    if ((f.modeT -= STEP) <= 0) { f.spot = f.spot === ENDS[0] ? ENDS[1] : ENDS[0]; f.there = false; h.way = []; } return;
  }
  const [x, z, last] = mark(f, h), slow = outOf(h.x, h.z) < 72, pace = f.trade === 'carter' ? (slow ? 2.6 : 3.5) : f.mode === 'yield' && f.stage ? 9.5 : slow ? 3.8 : f.wary > 0 ? 9.5 : 7;
  if (driveTo(w, h, x, z, pace, last ? 2 : 3.5) && last) { f.there = true; f.modeT = range(w, 40, 75); }
  if (h.wayT > 5) { h.way = []; h.wayT = 0; }
}
