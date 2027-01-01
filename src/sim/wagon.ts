/** The gold wagon: every third day, from one town to the other by the bridge, with four people paid to see that it gets there. They are officers like any other, so that killing them counts the same, but they belong to the road and not to the law. */
import { onto, sought } from './company';
import { apart, lying, shot, towards, walk } from './bodies';
import { ARCH } from './east';
import { WAGON } from './feel';
import { act, somebody } from './folk';
import { dismount, drive, driveTo, horseOf, mount } from './horse';
import { FAR, stable } from './gunmen';
import { charge, rise } from './law';
import { go } from './paths';
import { calm } from './raid';
import { line, note, say } from './say';
import { TOWNS } from './town';
import { type Arm, type Horse, type Officer, type Player, STEP, type Wagon, type World, wrap } from './types';

/** Their ids, and their horses'. The driver is the first of each. */
export const ESCORT = 930, TEAM = 540;
const CREW: [string, Arm][] = [['Barnaby Trudge', 'none'], ['Captain Orrin', 'pistol'], ['Guard Sible', 'sword'], ['Guard Petch', 'long'], ['Guard Moss', 'sword']];
/** From the middle of the horse to the middle of the cart. */
export const SHAFT = 3.1;
/** Where it waits outside each town, on the road to the bridge. */
const YARDS = [{ x: 86, z: 3, f: Math.PI / 2 }, { x: 361, z: 50, f: -0.73 }];
export const idleWagon = (): Wagon => ({ stage: 'none', from: 0, t: 0, left: 0, x: FAR, z: FAR, yaw: 0, nerve: 0, hot: 0, took: false, seen: false });
export const makeCrew = (w: World) => CREW.forEach(([name, arm], i) => {
  w.law.push({ ...somebody(w, ESCORT + i, name, i ? 'guard' : 'driver', i > 0, 40 + i), arm, inside: true, there: false, hold: 0, level: 0, x: FAR, z: FAR, px: FAR, pz: FAR });
  w.horses.push({ id: TEAM + i, name: i ? "a guard's horse" : 'the wagon horse', x: FAR, z: FAR, px: FAR, pz: FAR, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, owner: ESCORT, rider: 0, mode: 'wait', way: [], wayT: 0, hx: FAR, hz: FAR, hf: 0, coat: [2, 1, 4, 3, 5][i] });
});
const crew = (w: World) => w.law.filter((o) => o.id >= ESCORT && o.id < ESCORT + CREW.length);
const guards = (w: World) => crew(w).filter((o) => o.trade === 'guard' && !o.inside && !o.dead);
export const ours = (o: { trade: string }) => o.trade === 'guard' || o.trade === 'driver';
export const rolling = (w: World) => w.wagon.stage !== 'none' && w.wagon.stage !== 'due';

/** Is it today? Said in the morning, so that there is time to do something about it. */
export function posting(w: World) {
  if (w.day % WAGON.every !== WAGON.first || rolling(w)) return; const from = Math.floor(w.day / WAGON.every) % 2; w.wagon = { ...idleWagon(), stage: 'due', from };
  for (const p of w.players) note(w, 'note', p, 1, `The gold wagon leaves ${TOWNS[from].name} for ${TOWNS[1 - from].name} at ten`);
}
/** Gone, all of it, until next time. */
export function clearWagon(w: World) {
  for (const o of crew(w)) { if (o.horse) dismount(w, o); o.inside = true; o.mode = 'live'; o.hold = o.level = 0; } for (const h of w.horses) if (h.owner === ESCORT) { if (h.rider) { const p = w.players.find((q) => q.id === h.rider); if (p) continue; } stable(h); } w.wagon = idleWagon();
}
function begin(w: World) {
  const W = w.wagon, y = YARDS[W.from]; if (w.sky.hour < WAGON.hour || w.tick % 30) return; if (w.sky.hour > WAGON.late) { w.wagon = idleWagon(); return; }
  if (!calm(w) || w.players.some((p) => apart(p, y) < 48 || (apart(p, y) < 75 && shot(p, y)))) return; const sx = Math.sin(y.f), cz = Math.cos(y.f);
  crew(w).forEach((o, i) => {
    const h = w.horses.find((q) => q.id === TEAM + i)!; if (h.rider) return; const [on, side] = SLOT[i]; Object.assign(o, somebody(w, o.id, CREW[i][0], o.trade, i > 0, 40 + i)); o.arm = CREW[i][1]; o.hp = i ? WAGON.hp : 5; o.grit = 5; o.inside = o.there = false; o.mode = 'escort'; o.out = false; o.hold = o.level = 0; o.cool = 1; o.pocket = i ? 6 + i : 3;
    stable(h); h.x = h.px = y.x + sx * on + cz * side; h.z = h.pz = y.z + cz * on - sx * side; h.facing = h.pf = y.f; o.x = h.x; o.z = h.z; mount(w, o, h); w.events.pop();
  });
  Object.assign(W, { stage: 'road', t: 0, left: WAGON.grabs, x: y.x - sx * SHAFT, z: y.z - cz * SHAFT, yaw: y.f }); for (const p of w.players) note(w, 'note', p, 1, `The gold wagon is on the road to ${TOWNS[1 - W.from].name}`);
}
/** Where each of them rides: metres ahead of the wagon horse, and to the side. */
const SLOT: [number, number][] = [[0, 0], [7.5, 1.1], [10.5, -1.1], [-7.5, 1.1], [-10.5, -1.1]];

/** They have seen what you are about. */
export function alarm(w: World, p: Player) {
  const W = w.wagon, c = w.cry; if (!rolling(w) || p.dead) return; W.hot = WAGON.hot; const fresh = !c.on || !sought(w, p);
  if (fresh) { const masked = p.masked && !w.folk.some((f) => f.knew > 0 && f.knows); if (c.on) { onto(w, p); c.blood = Math.max(1, c.blood); c.x = p.x; c.z = p.z; c.lost = 0; } else rise(w, p, 1, 0, W.from); c.known = !masked; c.what = 'wagon'; charge(w, p, WAGON.price); }
  const l = guards(w).filter((o) => o.mode !== 'chase' && apart(o, W) < WAGON.leash); for (const o of l) { o.mode = 'chase'; o.modeT = 0; o.out = true; o.cool = 0.5 + (o.id % 3) * 0.5; } if (fresh && l[0]) { say(w, l[0], line(w, 'wagon'), true); note(w, 'note', p, 0, 'The guards are coming for you'); }
}
/** Somebody is pointing something at the gold, or has hold of it already. */
function wary(w: World) {
  const W = w.wagon, d = crew(w)[0];
  for (const p of w.players) {
    if (p.dead || p.stocks || apart(p, W) > WAGON.see) continue; const up = guards(w).filter((o) => !lying(o) && (Math.abs(wrap(towards(o, p) - o.facing)) < 1.7 || apart(o, p) < 20) && shot(o, p)); if (!up.length) continue;
    const at = [...guards(w), d, W as { x: number; z: number }].some((o) => Math.abs(wrap(towards(p, o) - p.ay)) < 0.3); if (p.act === 'load' || (p.out && p.aim && at)) { W.nerve -= STEP; if (p.act === 'load' || W.nerve < -WAGON.warn) { W.nerve = 0; alarm(w, p); } } else if (W.nerve < 0) W.nerve = Math.min(0, W.nerve + STEP);
  }
}
/** One of the guards, with nobody to chase. Called for each of them by the law. */
export function escort(w: World, o: Officer) {
  const W = w.wagon, h = horseOf(w, o.horse), i = o.id - ESCORT; if (!i) return; if (o.mode === 'chase') { o.mode = 'escort'; o.out = false; o.level = o.hold = 0; if (o.act !== 'ride') act(o, 'none'); }
  if (!rolling(w)) { if (w.players.every((p) => apart(p, o) > 60 || (apart(p, o) > 40 && !shot(p, o)))) { if (h) { dismount(w, o); stable(h); } o.inside = true; } else if (!h) walk(o, 0, 0, 0); else drive(w, h, 0, 0, 0); return; }
  const lead = w.horses.find((q) => q.id === TEAM)!, [on, side] = SLOT[i], back = on < 0, a = back ? W.yaw : lead.facing, x = (back ? W.x : lead.x) + Math.sin(a) * (back ? on + SHAFT : on) + Math.cos(a) * side, z = (back ? W.z : lead.z) + Math.cos(a) * (back ? on + SHAFT : on) - Math.sin(a) * side;
  if (!h) { const own = w.horses.filter((q) => q.owner === ESCORT && q.id !== TEAM && !q.rider && apart(q, o) < 60).sort((p, q) => apart(p, o) - apart(q, o))[0]; act(o, 'none'); if (own) { if (go(w, o, own.x, own.z, 4.4, 1.7, 2)) { mount(w, o, own); o.way = []; } } else go(w, o, x, z, 4, 2, 2); return; }
  const far = Math.hypot(x - h.x, z - h.z), ahead = Math.sin(lead.facing) * (h.x - x) + Math.cos(lead.facing) * (h.z - z) > 1; driveTo(w, h, x, z, ahead && far < 9 ? Math.max(1, lead.speed * 0.55) : Math.min(9, lead.speed + far * 0.7), lead.speed < 0.5 ? 2.5 : 1); if (h.wayT > 5) { h.way = []; h.wayT = 0; }
}
/** The one who only drives it. */
function drives(w: World, o: Officer, h: Horse) {
  const W = w.wagon, to = YARDS[1 - W.from], p = w.players.filter((q) => !q.dead).sort((a, b) => apart(a, o) - apart(b, o))[0], d = p ? apart(p, o) : 99, kept = guards(w).some((g) => !lying(g) && apart(g, o) < WAGON.close);
  if (W.hot > 0) W.hot -= STEP;
  if (!h || h.rider !== o.id) { // Off it, one way or another.
    if (o.stun > 0 || lying(o)) return; if (h && !h.rider && go(w, o, h.x, h.z, 4, 1.7, 2)) { mount(w, o, h); o.way = []; } return;
  }
  if (W.stage === 'held') { drive(w, h, 0, 0, 0); if (p && d < 30) { act(o, 'hands'); W.t = 0; } if ((W.t += STEP) > 12) { W.stage = 'road'; W.t = 60; W.nerve = 0; act(o, 'ride'); } return; }
  // Nobody has ever been paid enough to be shot for somebody else's gold.
  if (p && !kept && ((p.out && p.aim && d < 12 && Math.abs(wrap(towards(p, o) - p.ay)) < 0.35) || (d < 3.6 && p.out))) { W.nerve = Math.max(0, W.nerve) + STEP; if (W.nerve > WAGON.nerve) { W.stage = 'held'; W.t = 0; say(w, o, line(w, 'driver'), true); note(w, 'note', p, 0, 'The strongbox is on the back'); return; } } else if (W.nerve > 0) W.nerve = Math.max(0, W.nerve - STEP * 0.5);
  const east = to.x > 220, near = east ? h.x < ARCH.x + 4 : h.x > ARCH.x - 4, x = near ? ARCH.x + (east ? 9 : -9) : to.x, z = near ? ARCH.z : to.z, tail = guards(w).filter((g) => g.horse && g.mode === 'escort').some((g) => apart(g, W) > 16);
  if (driveTo(w, h, x, z, W.hot > 0 ? WAGON.bolt : tail ? 1.8 : WAGON.pace, near ? 3.5 : 3) && !near) { W.stage = 'done'; W.t = 0; } if (h.wayT > 5) { h.way = []; h.wayT = 0; }
}
/** The box on the back, once nobody is stopping you. */
export function crate(w: World, p: Player): Player['offer'] { const W = w.wagon; return rolling(w) && W.left && Math.hypot(p.x - W.x, p.z - W.z) < 2.6 && (W.stage === 'held' || crew(w)[0].dead > 0) ? { use: 'crate', to: 0, text: `Empty the strongbox, ${W.left} ${W.left === 1 ? 'bag' : 'bags'} left`, bad: true } : null; }
export function grab(w: World, p: Player): number { const W = w.wagon; W.left--; if (!W.took) { W.took = true; const c = w.cry; if (c.on && sought(w, p)) { onto(w, p); charge(w, p, WAGON.price); } } return WAGON.bag; }
export function wagon(w: World) {
  const W = w.wagon; if (W.stage === 'none') return; if (W.stage === 'due') { begin(w); return; } const o = crew(w)[0], h = w.horses.find((q) => q.id === TEAM)!;
  // The cart goes where it is pulled, and cuts the corners.
  const far = Math.hypot(h.x - W.x, h.z - W.z); if (far > SHAFT + 3 || h.x > FAR / 2) { if (h.x < FAR / 2) { W.x = h.x - Math.sin(h.facing) * SHAFT; W.z = h.z - Math.cos(h.facing) * SHAFT; } } else { W.yaw = Math.atan2(h.x - W.x, h.z - W.z); W.x = h.x - Math.sin(W.yaw) * SHAFT; W.z = h.z - Math.cos(W.yaw) * SHAFT; }
  if (!W.seen && w.players.some((p) => apart(p, W) < 95 && shot(p, W))) W.seen = true;
  wary(w); const lonely = w.players.every((p) => apart(p, W) > 120 || (apart(p, W) > 50 && !shot(p, W)));
  if (W.stage === 'done') { drive(w, h, 0, 0, 0); if ((W.t += STEP) > 4 && (lonely || (W.t > 90 && w.players.every((p) => apart(p, W) > 28)))) { if (!W.took) for (const p of w.players) note(w, 'note', p, 0, `The gold has reached ${TOWNS[1 - W.from].name}`); clearWagon(w); } return; }
  if (o.dead) { W.t += STEP; if (!w.horses.some((q) => q.owner === ESCORT && w.players.some((p) => p.id === q.rider)) && ((W.t > 90 && lonely) || W.t > 600)) clearWagon(w); return; }
  W.t += STEP; drives(w, o, h); if (W.t > WAGON.trip && lonely) { W.stage = 'done'; W.t = 0; }
}
export const headed = (w: World) => `The gold wagon, bound for ${TOWNS[1 - w.wagon.from].name}`;
