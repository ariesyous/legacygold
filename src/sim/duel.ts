/** Every other day somebody with a pistol waits in one of the squares until the middle of the afternoon, for anybody who fancies it. */
import { DUEL, fresh } from './bandits';
import { apart, lying, sees, shot, towards, turnTo, walk } from './bodies';
import { DUELS, GUNS, OUTLAWS, SLOW } from './feel';
import { mend, sheathe } from './fight';
import { act, live, rouse } from './folk';
import { fire, gunplay } from './gunmen';
import { go } from './paths';
import { calm } from './raid';
import { company } from './company';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { TOWNS, townOf } from './town';
import { type Bandit, type Duel, type InputFrame, type Player, STEP, type World } from './types';

export const noDuel = (day = 0): Duel => ({ stage: 'none', town: 0, who: 0, stake: 0, t: 0, bell: 0, ready: 0, shots: 0, walk: 0, day });
/** Where they wait, which way they look, and how far off you stand. Clear ground, in front of everybody. */
export const GROUNDS = [{ x: -7, z: 0, a: Math.PI / 2 }, { x: 435, z: -2, a: 0 }], PACES = 13;
export const stranger = (w: World) => w.bandits.find((b) => b.camp === DUEL)!;
/** You are standing in the street with your hand near your belt. */
export const facing = (w: World, p?: Player) => (w.duel.stage === 'stand' || w.duel.stage === 'draw') && (!p || w.duel.who === p.id);
const pence = (n: number) => (n === 1 ? '1 penny' : `${n} pence`);

/** Nothing more to do here. They go for a walk, and are not seen again. */
function leave(w: World) { const b = stranger(w), q = w.players.find((o) => o.id === w.duel.who); if (q && facing(w)) q.warned = Math.max(q.warned, 14); /* Time to put it away before anybody complains. */ w.duel = noDuel(w.duel.day); w.arrows = w.arrows.filter((a) => a.by !== b.id); if (b.dead || b.inside) return; b.mode = 'flee'; b.modeT = 60; b.out = false; b.way = []; act(b, 'none'); }
export function challenge(w: World, p: Player): Player['offer'] {
  const D = w.duel, b = stranger(w); if (D.stage !== 'wait' || w.cry.on || p.horse || lying(b) || b.mode !== 'live' || apart(p, b) > 2.2) return null;
  return p.purse >= D.stake ? { use: 'duel', to: b.id, text: `Duel ${b.name} for ${pence(D.stake)}` } : { use: 'info', to: b.id, text: `${b.name} will not draw for less than ${pence(D.stake)}` };
}
export function accept(w: World, p: Player) {
  for (const f of w.folk) if (f.mode === 'nag') live(f);
  const D = w.duel, g = GROUNDS[D.town], b = stranger(w); D.stage = 'stand'; D.who = p.id; D.t = D.walk = D.shots = 0; D.bell = range(w, DUELS.bell[0], DUELS.bell[1]);
  b.x = b.px = g.x; b.z = b.pz = g.z; b.facing = b.pf = g.a; p.x = p.px = g.x + Math.sin(g.a) * PACES; p.z = p.pz = g.z + Math.cos(g.a) * PACES; p.facing = p.pf = g.a > 0 ? g.a - Math.PI : Math.PI;
  p.speed = p.up = p.vy = p.vx = p.vz = p.pull = p.load = p.hip = p.want = p.roll = p.held = 0; p.out = false; p.arm = 'pistol'; p.loaded.pistol = GUNS.pistol.holds; act(p, 'none'); note(w, 'duel', p, 0, pence(D.stake));
}
/** What the player may do. Before the bell, nothing. After it, only what a hand can do. Null if that is all for this step. */
export function paces(w: World, p: Player, f: InputFrame): InputFrame | null {
  const D = w.duel, b = stranger(w); p.offer = null; p.speed = 0;
  if (D.stage === 'stand') {
    const early = D.t > DUELS.grace && (f.fire || f.draw || f.hit || f.pick !== undefined || (f.aim && !p.aim)); p.aim = !!f.aim; act(p, 'none');
    if (early) { p.purse -= D.stake; note(w, 'duel', p, 3, `Too soon. ${pence(D.stake)} gone`); say(w, b, line(w, 'early'), true); leave(w); return null; }
    D.walk = Math.hypot(f.mx, f.mz) > 0.5 && D.t > DUELS.grace ? D.walk + STEP : 0; if (D.walk > 0.7) { note(w, 'duel', p, 4, 'You walk away'); say(w, b, line(w, 'coward'), true); leave(w); } return null;
  }
  if (!p.out) { if (f.aim || f.fire || f.draw || f.hit || f.pick !== undefined) { p.arm = 'pistol'; sheathe(w, p, true); p.cool = DUELS.draw; } return { mx: 0, mz: 0, run: false, yaw: f.yaw, pitch: f.pitch }; }
  return { mx: 0, mz: 0, run: false, yaw: f.yaw, pitch: f.pitch, aim: f.aim, fire: f.fire, reload: f.reload, seek: f.seek };
}
/** Hit, and it hurts, and that is all. Nobody dies of losing. */
export function beaten(w: World, p: Player) {
  const D = w.duel; p.hp = 1; p.calm = 0; p.purse -= D.stake; p.out = p.aim = false; act(p, 'down'); p.t = 0; p.stun = 3.4; note(w, 'cut', p, 3, ''); note(w, 'duel', p, 2, `${pence(D.stake)} gone, and most of your blood`); say(w, stranger(w), line(w, 'won'), true); leave(w);
}
function begin(w: World) {
  const D = w.duel; if (w.tick % 60 || w.day % 2 || D.day === w.day || w.sky.hour < DUELS.from || w.sky.hour > DUELS.from + 2.5 || !calm(w)) return; const p = w.players[Math.floor(nextRandom(w) * w.players.length)], here = townOf(p.x, p.z), first = nextRandom(w) < 0.65 ? here : 1 - here, b = stranger(w);
  if (!b.inside) return; for (const town of [first, 1 - first]) { const g = GROUNDS[town]; if (w.players.some((q) => apart(q, g) < 26 || (apart(q, g) < 90 && shot(q, g)))) continue;
    fresh(w, b, g.x, g.z); b.facing = b.pf = g.a; w.duel = { ...noDuel(w.day), stage: 'wait', town, stake: Math.round(range(w, DUELS.stake[0], DUELS.stake[1])) }; for (const q of w.players) note(w, 'note', q, 0, `${b.name} wants a duel, in the square at ${TOWNS[town].name}`); return; }
}
function away(w: World, b: Bandit) {
  const p = w.players.filter((q) => !q.dead).sort((x, y) => apart(x, b) - apart(y, b))[0], d = p ? apart(p, b) : 999; b.modeT -= STEP; if (d > 60 || b.modeT <= 0 || (d > 14 && !shot(p, b))) { b.inside = true; b.mode = 'live'; return; }
  const c = TOWNS[townOf(b.x, b.z)], way = townOf(b.x, b.z) ? -1 : 1; go(w, b, c.x + way * 78, c.z, 2.2, 3); // Out by the road between the towns.
}
/** Somebody did not wait to be asked. */
function brawl(w: World, b: Bandit) {
  const p = w.players.filter((q) => !q.dead).sort((x, y) => apart(x, b) - apart(y, b))[0], saw = !!p && sees(w, b, p, 2.4); if (saw) { b.jx = p.x; b.jz = p.z; b.modeT = 0; } else b.modeT += STEP;
  if (!p || b.modeT > 9) { b.mode = 'flee'; b.modeT = 60; act(b, 'none'); return; } b.out = true; if (gunplay(w, b, p, saw, OUTLAWS.gun.pistol, OUTLAWS.harm, 12)) return; act(b, 'none'); go(w, b, b.jx, b.jz, 4, 1.2, 1);
}
/** Nobody wants to be between them. */
function room(w: World) {
  const g = GROUNDS[w.duel.town], sx = Math.sin(g.a), cz = Math.cos(g.a); for (const f of w.folk) {
    if (f.dead || f.inside || f.horse || lying(f) || f.stun > 0 || f.mode === 'dodge') continue; const dx = f.x - g.x, dz = f.z - g.z, on = dx * sx + dz * cz, side = dx * cz - dz * sx; if (on < -4 || on > PACES + 7 || Math.abs(side) > 2.6) continue;
    const s = side < 0 ? -1 : 1; rouse(f); f.mode = 'dodge'; f.modeT = 0.4; f.jx = cz * s; f.jz = -sx * s;
  }
}
export function duel(w: World) {
  const D = w.duel, b = stranger(w); if (!b) return;
  if (b.dead) {
    if (facing(w)) { const p = w.players.find((q) => q.id === D.who)!; p.purse += D.stake; p.cool = 1; p.want = 0; w.arrows = w.arrows.filter((a) => a.by !== p.id); /* A second shot is not meant for whoever is standing behind. */ note(w, 'duel', p, 1, `${pence(D.stake)} won, fair and square`); } if (D.stage !== 'none') leave(w);
    b.dead += STEP; if (!b.inside && ((b.dead > 40 && w.players.every((p) => apart(p, b) > 20)) || b.dead > 150)) b.inside = true; return;
  }
  if (b.inside) { if (D.stage === 'none') begin(w); return; } mend(b, DUELS.hp); if (b.stun > 0) { walk(b, 0, 0, 0); return; } if (b.act === 'down') act(b, 'none');
  if (b.mode === 'chase') { if (D.stage !== 'none') w.duel = noDuel(D.day); brawl(w, b); return; } if (b.mode === 'flee') { away(w, b); return; } if (D.stage === 'none') { leave(w); return; }
  const g = GROUNDS[D.town], p = w.players.find((q) => q.id === D.who); D.t += STEP;
  if (D.stage === 'wait') {
    if (w.sky.hour > DUELS.until || w.raid.stage !== 'none' || (w.cry.on && w.cry.town === D.town)) { leave(w); return; } const q = w.players.find((o) => !o.dead && apart(o, b) < 9);
    if (Math.hypot(b.x - g.x, b.z - g.z) > 1.6) go(w, b, g.x, g.z, 1.6, 0.4); else { walk(b, 0, 0, 0); turnTo(b, q ? towards(b, q) : g.a, 4); act(b, b.sayT > 0 ? 'talk' : 'none'); } if (q && b.sayT <= 0 && nextRandom(w) < STEP / 5) say(w, b, line(w, 'duel'), true); return;
  }
  if (!p || p.dead || w.cry.on || p.stocks) { leave(w); return; } b.x = g.x; b.z = g.z; b.facing = g.a; b.speed = 0; b.act === 'aim' || act(b, 'none');
  // Everybody else stands back. The two of them stand still.
  room(w);
  p.x = g.x + Math.sin(g.a) * PACES; p.z = g.z + Math.cos(g.a) * PACES;
  if (D.stage === 'stand') { if (D.t < D.bell) return; D.stage = 'draw'; D.t = 0; const k = (D.stake - DUELS.stake[0]) / (DUELS.stake[1] - DUELS.stake[0]); D.ready = DUELS.quick[0] + (DUELS.quick[1] - DUELS.quick[0]) * k + range(w, -0.08, 0.08); if (company(w)) D.ready /= SLOW.duel; /* The world cannot slow down for one of two people, so the other hand does. */ note(w, 'duel', p, 5, 'Draw!'); return; }
  if (D.t > D.ready - 0.6 && b.act !== 'aim') { b.out = true; act(b, 'aim'); b.t = 0; note(w, 'steel', b); } if (D.t >= D.ready - 0.3 && D.t - STEP < D.ready - 0.3) note(w, 'glint', b);
  if (D.t >= D.ready) { fire(w, b, p, DUELS.gun); D.shots++; D.ready = D.t + (D.shots % 2 ? 0.6 : 2.4); }
  if (D.t > 15) { note(w, 'duel', p, 4, 'Nobody is hit. Honour is satisfied'); say(w, b, line(w, 'tied'), true); leave(w); }
}
