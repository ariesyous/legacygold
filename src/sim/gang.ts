/** The riders: bandits with horses, who raid the towns and run people down on the road. There are always the same eight of them, waiting out of the world until they are wanted. */
import { DENS, fresh, RIDERS } from './bandits';
import { apart, clear, lying, open, shot, towards, walk } from './bodies';
import { HOLDUP, OUTLAWS, RAID, WHOLE_CREW } from './feel';
import { assail, mend } from './fight';
import { act, BODY, rouse } from './folk';
import { dismount, driveTo, horseOf, mount } from './horse';
import { eyes, FAR, gunplay, ride, round, saddled, stable, type Style } from './gunmen';
import { go } from './paths';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { fence, outOf, TOWNS } from './town';
import { type Bandit, type Horse, type Person, type Player, STEP, type World } from './types';

/** Whose their horses are, and the first of those. */
export const GANG = 690, STRING = 530;
export const gangHorses = (): Horse[] => Array.from({ length: WHOLE_CREW }, (_, i) => ({ id: STRING + i, name: "a bandit's horse", x: FAR, z: FAR, px: FAR, pz: FAR, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, owner: GANG, rider: 0, mode: 'wait', way: [], wayT: 0, hx: FAR, hz: FAR, hf: 0, coat: [3, 1, 4, 5, 2, 4, 1, 3][i] }));
const crew = (w: World) => w.bandits.filter((b) => b.camp === RIDERS);
/** Those in the world and on their feet, or in the saddle. */
export const riders = (w: World) => crew(w).filter((b) => !b.inside && !b.dead);
const armed = (b: Bandit) => (b.arm === 'pistol' || b.arm === 'long' ? OUTLAWS.gun[b.arm] : null);

/** Bring out so many of them at a place, in the saddle, and with something to do. */
export function sally(w: World, n: number, at: [number, number], face: { x: number; z: number }, mode: 'rob' | 'chase'): number {
  let sent = 0;
  for (const b of crew(w).filter((q) => q.inside).sort((p, q) => q.t - p.t || p.id - q.id)) {
    const h = w.horses.find((q) => q.owner === GANG && !q.rider && q.x > FAR / 2); if (sent >= n || !h) break;
    let [x, z] = at; for (let k = 0; k < 14 && w.bandits.some((q) => !q.inside && Math.hypot(q.x - x, q.z - z) < 2.3); k++) { const nx = at[0] + range(w, -6, 6), nz = at[1] + range(w, -6, 6); if (clear(nx, nz, 1)) { x = nx; z = nz; } }
    fresh(w, b, x, z); b.inside = false; b.mode = mode; b.modeT = 0; b.spot = sent; b.out = true; b.sack = b.hold = b.level = 0; b.cool = range(w, 1, 3); b.grit = 4; b.facing = b.pf = towards(b, face);
    stable(h); h.x = h.px = x; h.z = h.pz = z; h.facing = h.pf = b.facing; mount(w, b, h); w.events.pop(); sent++;
  }
  return sent;
}
/** Everybody gone at once. Only for when nobody could be looking. */
export function disband(w: World) {
  for (const b of crew(w)) { if (b.horse) dismount(w, b); b.inside = true; b.mode = 'live'; b.sack = b.hold = b.level = 0; }
  for (const h of w.horses) if (h.owner === GANG && !w.players.some((p) => p.id === h.rider)) stable(h); w.hunted = { who: 0, t: 0, lost: 0, x: 0, z: 0 };
}

const style = (w: World, b: Bandit): Style => { const g = armed(b); return { barrel: g, far: OUTLAWS.gun.pistol.far, show: OUTLAWS.gun.pistol.show, harm: OUTLAWS.harm, stays: false, down: g ? 15 : 7, x: w.hunted.x, z: w.hunted.z }; };
/** On foot, with whatever they have. */
export function fight(w: World, b: Bandit, p: Person, saw: boolean, x: number, z: number, pack: Bandit[]) {
  const d = apart(b, p), g = armed(b); if (g && gunplay(w, b, p, saw, g, OUTLAWS.harm, 15)) return; if (!g && (saw || b.act === 'strike') && assail(w, b, p, p.horse ? 2 : 1.95, OUTLAWS.harm, 0.4)) return;
  act(b, 'none'); if (saw) [x, z] = round(p, pack[0] ?? b, d, pack.indexOf(b), pack.length); go(w, b, x, z, 4.35, pack.length > 1 ? 0.5 : 1.1, 1);
}

/** Who is standing up to this one, near enough to matter. People who only run are left to it. */
function threat(w: World, b: Bandit, far: number): Person | null {
  const sore = b.calm < 4, near = (o: Person, r: number) => apart(o, b) < r && open(o.x, o.z, b.x, b.z);
  const you = w.players.filter((p) => !p.dead && !p.stocks && (sore ? near(p, far * 1.6) : near(p, p.out ? far : 4))), law = w.folk.filter((f) => f.mode === 'guard' && !f.dead && !f.inside && !lying(f) && near(f, Math.min(far, 14)));
  return [...you, ...law].sort((p, q) => apart(p, b) - apart(q, b))[0] ?? null;
}
/** At work in a town: one at each place with something in it, and the rest keeping people off. */
function rob(w: World, b: Bandit, h: Horse | undefined) {
  const R = w.raid; if (R.stage === 'none' || R.stage === 'out' || b.sack) { quitTown(w, b); return; }
  const m = R.marks[b.spot]?.left ? R.marks[b.spot] : undefined, busy = b.act === 'stoop', t = threat(w, b, busy ? 3 : m ? 6 : 26);
  if (t) { if (busy) act(b, 'none'); if (h) ride(w, b, h, t, true, style(w, b), () => {}); else fight(w, b, t, true, t.x, t.z, riders(w).filter((q) => !q.horse && !armed(q) && apart(q, t) < 14)); if (b.sayT <= 0 && nextRandom(w) < STEP / 8) say(w, b, line(w, 'bandit'), true); return; }
  b.level = 0;
  if (!m) { // Round and round, making a noise.
    const c = TOWNS[R.town], a = Math.floor(w.tick / 300 + b.id * 1.7) * 1.3, x = c.x + Math.sin(a) * 13, z = c.z + Math.cos(a) * 9; if (nextRandom(w) < STEP / 7) { note(w, 'bang', b, 1); if (b.sayT <= 0) say(w, b, line(w, 'raid'), true); }
    const j = R.marks.findIndex((q, i) => q.left > 0 && !riders(w).some((o) => o.mode === 'rob' && o.spot === i)); if (j >= 0) { b.spot = j; b.modeT = 0; }
    if (h) { driveTo(w, h, x, z, 6.5, 3); if (h.wayT > 5) { h.way = []; h.wayT = 0; } } else { act(b, 'none'); go(w, b, x, z, 3, 2); } return;
  }
  if (h) { if (driveTo(w, h, m.x, m.z, 9.2, 5) || h.wayT > 4) { dismount(w, b); rouse(b); b.out = true; b.modeT = 0; } return; }
  if (!busy) { act(b, 'none'); if (go(w, b, m.x, m.z, 4.4, 1.3)) { act(b, 'stoop'); note(w, 'thud', b, 0.7); } return; }
  walk(b, 0, 0, 0); m.work += STEP; if (Math.floor(m.work / 1.1) !== Math.floor((m.work - STEP) / 1.1)) note(w, 'clink', b);
  if (m.work >= RAID.fill) { b.sack = m.left; m.left = 0; act(b, 'none'); say(w, b, line(w, 'sack'), true); quitTown(w, b); }
}
function quitTown(_w: World, b: Bandit) { b.mode = 'flee'; b.modeT = 0; b.way = []; b.level = 0; if (b.act !== 'ride') act(b, 'none'); }
/** Off home, shooting over a shoulder, and gone once nobody can see. */
function leave(w: World, b: Bandit, h: Horse | undefined) {
  b.modeT += STEP; const p = w.players.reduce((m, q) => (apart(q, b) < apart(m, b) ? q : m)), d = apart(p, b), raid = w.raid.stage !== 'none', den = DENS[w.raid.den], hot = !p.dead && (p.out || b.calm < 6);
  if (outOf(b.x, b.z) > 74 && (d > 130 || (d > 48 && !shot(b, p)) || (b.modeT > 60 && d > 60) || (raid && w.raid.t > 120 && d > 42))) { if (b.sack) { w.raid.took += b.sack; b.sack = 0; } if (h) { dismount(w, b); stable(h); } b.inside = true; b.mode = 'live'; b.t = 0; return; }
  if (!h) { // Somebody's horse, if there is one, and otherwise boots.
    if (b.act === 'aim' || b.act === 'strike' || (hot && d < 9)) { fight(w, b, p, eyes(w, b, p), p.x, p.z, []); return; }
    const own = w.horses.filter((q) => q.owner === GANG && !q.rider && apart(q, b) < 50).sort((m, q) => apart(m, b) - apart(q, b))[0]; act(b, 'none'); if (own) { if (go(w, b, own.x, own.z, 4.7, 1.7, 2)) { mount(w, b, own); b.way = []; } return; }
  }
  let x = den.x, z = den.z; if (!raid) { const a = towards(p, b), q = { x: b.x + Math.sin(a) * 40, z: b.z + Math.cos(a) * 40 }; fence(q); x = q.x; z = q.z; }
  // Home, and followed there. That is far enough.
  if (raid && Math.hypot(b.x - x, b.z - z) < 13) { if (h) { dismount(w, b); rouse(b); } b.mode = 'chase'; b.modeT = 0; b.out = true; return; }
  if (h) { if (hot && d < 34) saddled(w, b, p, eyes(w, b, p), style(w, b)); driveTo(w, h, x, z, 9.7, 5); if (h.wayT > 5) { h.way = []; h.wayT = 0; } } else go(w, b, x, z, 4, 3, 3);
}
/** Hooves can be followed from much further off than boots. */
const spies = (w: World, b: Bandit, p: Player) => eyes(w, b, p) || (!b.inside && !lying(b) && !!p.horse && apart(b, p) < 62 && open(b.x, b.z, p.x, p.z));
/** After a player, for as long as they can be found. */
function pursue(w: World, b: Bandit, h: Horse | undefined) {
  const p = w.players.find((q) => q.id === w.hunted.who) ?? w.players.reduce((m, q) => (apart(q, b) < apart(m, b) ? q : m)); if (p.dead || p.stocks || (!w.hunted.who && apart(p, b) > 45)) { quitTown(w, b); return; }
  const saw = spies(w, b, p), at = w.hunted.who ? w.hunted : p; if (saw && b.sayT <= 0 && nextRandom(w) < STEP / 10) say(w, b, line(w, 'bandit'), true);
  if (h) { ride(w, b, h, p, saw, style(w, b), () => {}); return; }
  const own = w.horses.filter((q) => q.owner === GANG && !q.rider && apart(q, b) < 30).sort((m, q) => apart(m, b) - apart(q, b))[0];
  if (own && b.act !== 'aim' && b.act !== 'strike' && ((p.horse && apart(p, b) > 5) || apart(p, b) > 40)) { act(b, 'none'); if (go(w, b, own.x, own.z, 4.6, 1.7, 2)) { mount(w, b, own); b.modeT = 0; b.way = []; } return; }
  fight(w, b, p, saw, at.x, at.z, riders(w).filter((q) => q.mode === 'chase' && !q.horse && !armed(q)));
}
/** Set some of them on a player. */
export function hound(w: World, p: Player, at: [number, number], n: number): boolean {
  if (!sally(w, n, at, p, 'chase')) return false; w.hunted = { who: p.id, t: 0, lost: 0, x: p.x, z: p.z }; note(w, 'horn', { x: at[0], z: at[1] }, 2); note(w, 'note', p, 0, 'Riders! Behind you!'); return true;
}
function hunt(w: World) {
  const H = w.hunted; if (!H.who) return; const p = w.players.find((q) => q.id === H.who), out = riders(w).filter((b) => b.mode === 'chase'); H.t += STEP;
  if (p && (H.t < 5 || out.some((b) => spies(w, b, p)))) { H.x = p.x; H.z = p.z; H.lost = 0; } else H.lost += STEP;
  // One left on their own remembers something else they had to do. So does anybody near a town.
  if (p && out.length > 1 && !p.dead && !p.stocks && !w.cry.on && H.lost < HOLDUP.lost && H.t < HOLDUP.chase && outOf(p.x, p.z) > 72) return;
  if (p && !p.dead && out.length) { note(w, 'note', p, 0, H.lost >= HOLDUP.lost ? 'You have lost them' : 'They have had enough'); say(w, out[0], line(w, 'quit'), true); } for (const b of out) if (out.length > 1 || b.horse) quitTown(w, b); H.who = 0;
}
function one(w: World, b: Bandit) {
  if (b.inside) return; const h = horseOf(w, b.horse), near = Math.min(...w.players.map((p) => apart(p, b)));
  if (b.dead) { if (b.sack) { w.raid.saved += b.sack; b.sack = 0; } b.dead += STEP; if ((b.dead > 40 && near > 22) || b.dead > 150) { b.inside = true; b.t = 0; } return; }
  mend(b, BODY.bandit!); if (b.act === 'down') { if (b.stun <= 0) { b.grit = 3; act(b, 'none'); } return; } if (b.stun > 0) { b.level = 0; if (!h) walk(b, 0, 0, 0); return; }
  if (b.mode === 'rob') rob(w, b, h); else if (b.mode === 'chase') pursue(w, b, h); else leave(w, b, h);
}
export function gang(w: World) {
  hunt(w); for (const b of crew(w)) one(w, b); const busy = riders(w).length > 0;
  // Loose horses find their own way home, once nobody is looking.
  if (w.tick % 60 === 0) for (const h of w.horses) if (h.owner === GANG && !h.rider && h.x < FAR / 2 && !busy && w.players.every((p) => apart(p, h) > 55)) stable(h);
}
