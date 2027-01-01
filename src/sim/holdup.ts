/** Stopped on the road: you, or somebody else. After dark they do not ask first. */
import { fresh, rally, ROAD } from './bandits';
import { apart, clear, dark, lying, shot, towards, turnTo, walk } from './bodies';
import { HOLDUP, TROUBLE } from './feel';
import { act } from './folk';
import { hound } from './gang';
import { from } from './gunmen';
import { calm } from './raid';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { CAMPS, NORTH, offRoad, outOf, PLACES } from './town';
import { travels } from './travel';
import { type Bandit, type Holdup, type Person, type Player, STEP, type World } from './types';

export const clearRoad = (): Holdup => ({ stage: 'none', who: 0, t: 0, x: 0, z: 0 });
const lonely = (q: { x: number; z: number }) => q.z < NORTH && outOf(q.x, q.z) > 80 && offRoad(q.x, q.z) < 9 && [...CAMPS, ...PLACES].every((c) => Math.hypot(c.x - q.x, c.z - q.z) > 42);
const ready = (w: World) => w.bandits.filter((b) => b.camp === ROAD && b.inside && !b.dead);
const those = (w: World) => w.bandits.filter((b) => b.camp === ROAD && !b.inside && !b.dead);
export const asked = (p: Player) => Math.min(p.purse, Math.max(HOLDUP.least, Math.ceil(p.purse * HOLDUP.share)));
const later = (w: World) => { w.trouble.road = range(w, TROUBLE.road[0], TROUBLE.road[1]); };

/** Put so many of them round a point. Those who will not fit stay at home. */
function stand(w: World, n: number, x: number, z: number, r: number, face: { x: number; z: number }, way = 0): Bandit[] {
  const out: Bandit[] = []; for (const b of ready(w).slice(0, n)) for (let k = 0; k < 24; k++) { const a = way + (out.length - (n - 1) / 2) * 1.2 + range(w, -0.3, 0.3) * (1 + k * 0.2), q = r + range(w, -0.4, 0.4) * (1 + k * 0.1), bx = x + Math.sin(a) * q, bz = z + Math.cos(a) * q; if (!clear(bx, bz, 0.5) || w.bandits.some((o) => !o.inside && Math.hypot(o.x - bx, o.z - bz) < 1)) continue; fresh(w, b, bx, bz); b.inside = false; b.facing = b.pf = towards(b, face); out.push(b); break; } return out;
}
function begin(w: World) {
  if (w.trouble.road > 0) { w.trouble.road -= STEP; return; } if (w.tick % 30 || !calm(w) || those(w).length || ready(w).length < 2) return;
  const p = w.players.find((q) => lonely(q)), n = nextRandom(w) < 0.5 ? 2 : 3; if (!p) return;
  if (dark(w.sky.hour) > 0.8) { // No talk, and no warning.
    if (nextRandom(w) > 1 / 28) return; const out = stand(w, n, p.x, p.z, 17, p, p.facing + range(w, -0.5, 0.5)); if (out.length) { later(w); rally(w, out[0], p); note(w, 'note', p, 0, 'Ambush!'); } return;
  }
  const f = w.folk.find((q) => travels(q) && !q.dead && q.horse && !q.inside && !q.there && lonely(q) && apart(q, p) > 50 && apart(q, p) < 130 && !shot(p, q));
  if (f) { const out = stand(w, n, f.x, f.z, 3.4, f, f.facing); if (out.length < 2) { out.forEach((b) => { b.inside = true; }); return; } w.holdup = { stage: 'stop', who: f.id, t: 0, x: f.x, z: f.z }; f.pocket = Math.max(f.pocket, 6); later(w); say(w, f, line(w, 'help'), true); note(w, 'note', p, 0, 'Somebody is being robbed, up the road'); return; }
  if (p.speed < 1.2 || nextRandom(w) > 0.12) return; const at = from(w, p.x, p.z, 42, 62, p.facing); if (!at || offRoad(at[0], at[1]) > 3 || !lonely({ x: at[0], z: at[1] })) return;
  const out = stand(w, n, at[0], at[1], 1.6, p, towards({ x: at[0], z: at[1] }, p) + Math.PI / 2); if (out.length < 2) { out.forEach((b) => { b.inside = true; }); return; } w.holdup = { stage: 'wait', who: p.id, t: 0, x: at[0], z: at[1] }; later(w);
}
/** Pay, and go on your way. */
export function yieldUp(w: World, p: Player) {
  const l = those(w), n = asked(p); p.purse -= n; if (l[0]) { l[0].pocket += n; say(w, l[0], line(w, n ? 'paid' : 'broke'), true); } note(w, 'coin', p, n ? 0.6 : 0, n ? `${n} pence handed over` : 'Nothing to take. They let you go'); depart(l); w.holdup = clearRoad();
}
function depart(l: Bandit[]) { for (const b of l) { b.mode = 'flee'; b.modeT = 16; b.way = []; act(b, 'none'); } }
/** You did not stop, so their friends come from behind. */
function after(w: World, p: Player, b: Bandit) { const at = from(w, p.x, p.z, 40, 66, towards(p, b)) ?? from(w, p.x, p.z, 40, 70); if (at) hound(w, p, at, HOLDUP.riders); }
export function holdup(w: World) {
  const H = w.holdup; if (H.stage === 'none') { begin(w); return; } H.t += STEP; const l = those(w), who: Person | undefined = [...w.players, ...w.folk].find((q) => q.id === H.who), roused = l.find((b) => b.mode === 'chase');
  if (!who || who.dead || w.cry.on) { depart(l); w.holdup = clearRoad(); return; }
  // Until it comes to blows they only stand there and look at whoever it is.
  for (const b of l) if (b.mode === 'live' && b.stun <= 0 && !lying(b)) { walk(b, 0, 0, 0); turnTo(b, towards(b, who), 5); b.out = true; act(b, b.sayT > 0 ? 'talk' : 'none'); }
  if (H.stage === 'thanks') {
    const f = w.folk.find((q) => q.id === H.who)!, p = w.players.filter((q) => !q.dead).sort((a, b) => apart(a, f) - apart(b, f))[0]; if (p && apart(p, f) < 6) { const n = Math.floor(range(w, HOLDUP.reward[0], HOLDUP.reward[1])); p.purse += n; say(w, f, line(w, 'thanks')); note(w, 'coin', p, 3, `${f.name} gives you ${n} pence`); w.holdup = clearRoad(); } else if (H.t > 45) w.holdup = clearRoad(); return;
  }
  if (H.stage === 'stop') {
    const f = w.folk.find((q) => q.id === H.who)!; if (!l.length) { H.stage = 'thanks'; H.t = 0; say(w, f, line(w, 'saved'), true); return; } if (l.every((b) => b.mode === 'flee')) { w.holdup = clearRoad(); return; }
    if (f.sayT <= 0 && nextRandom(w) < STEP / 5) say(w, f, line(w, 'help'), true); if (roused) { if (H.t > 160) { depart(l); w.holdup = clearRoad(); } return; }
    const p = w.players.find((q) => !q.dead && l.some((b) => apart(b, q) < 13)); if (p) { rally(w, l[0], p); return; }
    if (H.t > 80) { if (l[0]) l[0].pocket += f.pocket; f.pocket = 0; say(w, f, line(w, 'robbed'), true); depart(l); w.holdup = clearRoad(); } return;
  }
  const p = who as Player; if (roused || !l.length) { if (roused && p.horse && p.speed > 5) after(w, p, roused); w.holdup = clearRoad(); return; } const b = l.reduce((m, q) => (apart(q, p) < apart(m, p) ? q : m)), d = apart(b, p);
  if (H.stage === 'wait') { if (d < 17) { H.stage = 'ask'; H.t = 0; say(w, b, line(w, 'purse'), true); note(w, 'note', p, 0, 'They want your purse. Pay, fight or ride through'); return; } if (H.t > 90 || d > 115) { if (d > 40 && !shot(b, p) || d > 70) { l.forEach((q) => { q.inside = true; }); w.holdup = clearRoad(); w.trouble.road = 150; } } return; }
  if (p.out && p.aim) { rally(w, b, p); return; }
  if (d > 19) { // Past them, or away. On a horse, there are others who can ride.
    say(w, b, line(w, 'after'), true); if (p.horse) after(w, p, b); rally(w, b, p); return;
  }
  if (H.t > HOLDUP.ask) rally(w, b, p);
}
