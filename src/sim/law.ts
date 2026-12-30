/** What the law sends after you. The more you kill, the more of them come, and the price on your head stays when they have gone. */
import { ahead, apart, clear, lying, open, sees, shot, sight, towards, turnTo, walk } from './bodies';
import { hush, takeUp } from './crime';
import { LAWMEN, NOTED, PRICE_OF, TIDINGS, WANTED } from './feel';
import { assail, loose, mend, morning, snipe, WHOLE, wound } from './fight';
import { act, homeOf, rouse, somebody } from './folk';
import { dismount, drive, driveTo, horseOf, mount } from './horse';
import { go } from './paths';
import { nextRandom, pick, range } from './rng';
import { line, note, say } from './say';
import { BUILDINGS, doorstep, fence, footing, inside, offRoad, outOf, TOWNS, wading } from './town';
import { run as hound } from './wild';
import { type Arm, clamp, type Deer, type Folk, type Horse, type Officer, type Player, STEP, type Trade, type World, wrap } from './types';

export const LAW = 900, KENNEL = 950, STUD = 520;
type Sent = 'posse' | 'hunter' | 'rider';
/** More of each than are ever out at once, so that whoever takes a dead man's place has a face of his own. */
const KIT: [Sent, Arm][] = [
  ['posse', 'sword'], ['posse', 'bow'], ['posse', 'sword'], ['posse', 'bow'], ['posse', 'sword'], ['posse', 'sword'], ['posse', 'bow'], ['posse', 'sword'],
  ['hunter', 'long'], ['hunter', 'pistol'], ['hunter', 'long'], ['hunter', 'pistol'], ['hunter', 'pistol'], ['hunter', 'long'], ['hunter', 'pistol'], ['hunter', 'long'],
  ...Array.from({ length: 10 }, (): [Sent, Arm] => ['rider', 'pistol']),
];
const NAMES: Record<Sent, string[]> = {
  posse: ['Deputy Marl', 'Deputy Hask', 'Deputy Winnow', 'Deputy Coe', 'Deputy Farrow', 'Deputy Loom', 'Deputy Sedge', 'Deputy Birch'],
  hunter: ['Silas Rope', 'Mercy Vane', 'Old Tallow', 'The Widow Crake', 'Jonas Bell', 'Cold Harriet', 'Patience Grubb', 'Dutch Willem'],
  rider: ["King's rider"],
};
/** Out of the world, where nothing is drawn. */
const FAR = 9999;
/** The reeve's own door and the watch house, where a price is paid or served. */
const HOUSES = [BUILDINGS[1], BUILDINGS[24]];
export const DOORS = HOUSES.map(doorstep);
export const isLaw = (t: Trade) => t === 'reeve' || t === 'posse' || t === 'hunter' || t === 'rider';
const away = (o: { inside: boolean; dead: number }) => o.inside || o.dead > 0;

export function makeLaw(w: World) {
  KIT.forEach(([kind, arm], i) => w.law.push({ ...somebody(w, LAW + i, NAMES[kind][i % NAMES[kind].length], kind, true, i), arm, inside: true, there: false, hold: 0, level: 0, x: FAR, z: FAR, px: FAR, pz: FAR }));
  for (let i = 0; i < 8; i++) w.horses.push({ id: STUD + i, name: 'a lawman\'s horse', x: FAR, z: FAR, px: FAR, pz: FAR, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, owner: LAW, rider: 0, mode: 'wait', way: [], wayT: 0, hx: FAR, hz: FAR, hf: 0, coat: [1, 4, 2, 5, 3, 1, 5, 2][i] });
  for (let i = 0; i < 2; i++) w.dogs.push({ id: KENNEL + i, x: FAR, z: FAR, px: FAR, pz: FAR, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, hp: 0, dead: 0, back: 0, mode: 'graze', modeT: 0, hx: FAR, hz: FAR, gx: 0, gz: 0, stag: i > 0 });
}
const kennel = (d: Deer) => { d.x = d.px = d.z = d.pz = FAR; d.hp = d.dead = d.speed = 0; d.mode = 'graze'; };
export const loosed = (d: Deer) => d.x < FAR / 2;
function stable(h: Horse) { h.x = h.px = h.hx; h.z = h.pz = h.hz; h.speed = h.up = h.vy = 0; h.rider = 0; h.way = []; h.wayT = 0; }
/** Everybody goes home at once. Only for when nobody could be looking. */
export function recall(w: World) {
  for (const o of w.law) { if (o.horse) dismount(w, o); o.inside = true; o.mode = 'live'; o.hold = o.level = 0; }
  for (const h of w.horses) if (h.owner === LAW && !w.players.some((p) => p.id === h.rider)) stable(h); w.dogs.forEach(kennel);
}

/** How many seals. It never drops while they are still after you. */
export function seals(w: World): number {
  const c = w.cry; return c.on ? Math.max(c.blood ? 2 : 1, c.level) : 0;
}
export const cold = (w: World) => WANTED.cold[seals(w)];
/** Officers know what to look for, and see half as far again. Dogs do not need to see. */
export const spots = (w: World, o: Folk, p: Player) => !o.inside && !o.horse ? sees(w, o, p, 2) || eyes(w, o, p) : eyes(w, o, p);
const eyes = (w: World, o: Folk, p: Player) => !o.inside && !lying(o) && apart(o, p) < sight(w, p) * 1.5 && (apart(o, p) < 6 || ahead(o, p, 2)) && open(o.x, o.z, p.x, p.z);
export const sniffs = (w: World, p: Player) => w.dogs.some((d) => loosed(d) && !d.dead && apart(d, p) < 14);

/** Somewhere to come from: out of sight if there is anywhere, on a road if there is one. */
function from(w: World, x: number, z: number, near: number, far: number, way?: number): [number, number] | null {
  let best: [number, number] | null = null, top = -1e9;
  for (let i = 0; i < 18; i++) {
    const a = way === undefined ? range(w, 0, 6.283) : way + range(w, -0.7, 0.7), r = range(w, near, far), q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (!inside(q.x, q.z, 6) || !clear(q.x, q.z, 1.3) || wading(q.x, q.z)) continue;
    const close = Math.min(...w.players.map((p) => apart(p, q))); if (close < 38) continue;
    const score = (w.players.some((p) => shot(q, p)) ? 0 : 60) + Math.min(close, 90) * 0.4 - Math.max(0, offRoad(q.x, q.z)) * 2 + nextRandom(w) * 8; if (score > top) { top = score; best = [q.x, q.z]; }
  }
  return best;
}
/** One more of them, on a horse if there is one to be had. */
function send(w: World, kind: Sent, at: [number, number], p: { x: number; z: number }, hold = 0): Officer | null {
  const o = w.law.filter((q) => q.trade === kind && (q.inside || (q.dead > 15 && w.players.every((m) => apart(m, q) > 30)))).sort((a, b) => +b.inside - +a.inside || a.back - b.back)[0]; if (!o) return null; const i = o.id - LAW, h = w.horses.find((q) => q.owner === LAW && !q.rider && q.x > FAR / 2);
  let [x, z] = at; for (let k = 0; k < 12 && w.law.some((q) => !q.inside && Math.hypot(q.x - x, q.z - z) < 2.2); k++) { const nx = at[0] + range(w, -5, 5), nz = at[1] + range(w, -5, 5); if (clear(nx, nz, 1)) { x = nx; z = nz; } }
  const name = kind === 'rider' ? NAMES.rider[0] : pick(w, NAMES[kind].filter((n) => !w.law.some((q) => q !== o && !q.inside && q.name === n)));
  Object.assign(o, somebody(w, o.id, name, kind, true, i)); o.arm = KIT[i][1]; o.hp = LAWMEN[kind].hp; o.grit = 5; o.out = true; o.there = o.inside = false; o.mode = 'chase'; o.modeT = 0; o.hold = hold; o.level = 0; o.back = w.tick; o.cool = range(w, 0.4, 2); o.pocket = Math.floor(range(w, 4, 12));
  o.x = o.px = o.sx = x; o.z = o.pz = o.sz = z; o.facing = o.pf = towards(o, p); o.jx = p.x; o.jz = p.z;
  if (h) { stable(h); h.x = h.px = x; h.z = h.pz = z; h.facing = h.pf = o.facing; mount(w, o, h); w.events.pop(); } return o;
}
/** A piece of road some way ahead of somebody who is in a hurry. */
function across_(w: World, p: Player): [number, number, number] | null {
  let best: [number, number, number] | null = null, top = 0;
  for (let i = 0; i < 40; i++) {
    const a = p.facing + range(w, -0.6, 0.6), r = range(w, 62, 95), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, off = offRoad(x, z); if (off > -0.4 || !inside(x, z, 8) || !clear(x, z, 1.2)) continue;
    const s = 3 - Math.abs(wrap(a - p.facing)) * 3 - off * 0.3; if (s > top) { top = s; best = [x, z, Math.atan2(p.x - x, p.z - z)]; }
  } return best;
}
const out = (w: World) => w.law.filter((o) => !away(o) && o.mode === 'chase');
/** Everybody who is after you, of whatever kind. */
export const after = (w: World) => out(w).length + w.dogs.filter((d) => loosed(d) && !d.dead).length + w.folk.filter((f) => f.trade === 'reeve' && f.mode === 'chase' && !f.dead).length;

/** Who ought to be out, and who is. */
function muster(w: World) {
  const c = w.cry, p = w.players.find((q) => q.id === c.who); if (!c.on || !p || p.dead || p.stocks) return;
  let n = seals(w); c.rise = Math.max(0, c.rise - STEP); if (n > 1 && n < 5 && c.kills >= WANTED.kills[n + 1] && c.rise <= 0) n++;
  if (n > c.level) { c.level = n; if (n > 2) c.rise = WANTED.rise; note(w, 'wanted', p, n); if (n > 2) c.next = Math.min(c.next || 99, WANTED.first); if (n > 4) { for (const q of p.news) p.price[q.to] += q.pence; p.news = []; } }
  // Those who came for less are told to leave it to the ones who come for more.
  if (n > 3) { for (const o of out(w)) if (o.trade === 'posse' || (n > 4 && o.trade === 'hunter')) { o.mode = 'flee'; o.modeT = 0; o.act = o.horse ? 'ride' : 'none'; } if (n > 4) for (const d of w.dogs) if (loosed(d)) d.mode = 'graze'; }
  if (n < 3 || (c.next -= STEP) > 0) return; c.next = WANTED.again;
  // Somebody on the road at full tilt will find a line of them across it. Those left behind know a shorter way round.
  const line_ = n === 5 && (p.horse || p.speed > 4) && c.lost < 4 ? across_(w, p) : null;
  if (line_) for (const o of out(w)) if (o.trade === 'rider' && apart(o, p) > 45 && !shot(o, p)) { const h = horseOf(w, o.horse); if (h) { dismount(w, o); stable(h); } o.inside = true; o.mode = 'live'; }
  const kinds: Sent[] = ['rider', 'hunter', 'posse'], now = out(w), fresh = !w.law.some((o) => o.trade === kinds[5 - n] && !o.inside); let room = WANTED.most - after(w), few = fresh || line_ ? 99 : WANTED.few, sent = 0;
  for (const kind of kinds) {
    let need = WANTED[kind][n] - now.filter((o) => o.trade === kind).length; if (need <= 0) continue;
    const at = from(w, c.lost > 3 ? c.x : p.x, c.lost > 3 ? c.z : p.z, 62, 112); let across = 0;
    while (need-- > 0 && room > 0 && few > 0) {
      let where = at, hold = 0; if (line_ && kind === 'rider' && across < 4) { const [x, z, a] = line_, k = (across - 1.5) * 2.7; where = [x + Math.cos(a) * k, z - Math.sin(a) * k]; if (clear(where[0], where[1], 0.8)) hold = 26; else where = at; across++; }
      if (!where || !send(w, kind, where, p, hold)) break; room--; few--; sent++;
    }
  }
  const pack = WANTED.dogs[n] - w.dogs.filter(loosed).length, h = out(w).find((o) => o.trade === 'hunter'); if (pack > 0 && h && fresh) for (const d of w.dogs) if (!loosed(d)) { d.hp = LAWMEN.dog.hp; d.dead = 0; d.x = d.px = h.x + range(w, -2, 2); d.z = d.pz = h.z + range(w, -2, 2); d.facing = d.pf = h.facing; d.mode = 'bolt'; d.modeT = 1; }
  if (sent) note(w, 'horn', out(w)[out(w).length - 1] ?? p, n);
}

/** A shot from anybody the law has armed. It is shown first, like a blow. */
function fire(w: World, o: Officer, p: Player) {
  const g = LAWMEN.gun[o.arm === 'long' ? 'long' : 'pistol'], d = apart(o, p), v = 80, t = d / v, x = p.x + Math.sin(p.facing) * p.speed * t, z = p.z + Math.cos(p.facing) * p.speed * t, off = g.off + p.speed * 0.006 + (o.horse ? 0.03 : 0);
  const tall = (p.horse ? 2 : 1.1) + p.up - (o.horse ? 2.35 : 1.45); loose(w, o, Math.atan2(x - o.x, z - o.z) + range(w, -off, off), Math.atan2(tall + lift(o, p), d) + range(w, -off, off) * 0.7, v, g.harm, { push: 0.4, stun: 0.14 });
  note(w, 'bang', o, o.arm === 'long' ? 2 : 1); o.cool = range(w, g.wait[0], g.wait[1]);
}
const lift = (o: Officer, p: Player) => height(p) - height(o);
const height = (b: { x: number; z: number }) => footing(b.x, b.z);
/** Walk off, or ride off, and be gone once nobody is looking. */
function leave(w: World, o: Officer) {
  const p = w.players.reduce((m, q) => (apart(q, o) < apart(m, o) ? q : m)), d = apart(p, o), h = horseOf(w, o.horse); o.modeT += STEP; o.out = false;
  if (d > 150 || (d > 46 && !shot(o, p)) || (o.modeT > 45 && d > 60)) { if (h) { dismount(w, o); stable(h); } o.inside = true; o.mode = 'live'; return; }
  const a = towards(p, o), q = { x: o.x + Math.sin(a) * 30, z: o.z + Math.cos(a) * 30 }; fence(q); const { x, z } = q; if (h) { driveTo(w, h, x, z, 6, 3); } else { act(o, 'none'); go(w, o, x, z, 3, 2, 8); }
}
/** Look about near where you were last seen, a little wider each time. */
function cast(w: World, o: Officer) { const c = w.cry, far = 8 + c.lost * 0.7; for (let i = 0; i < 6; i++) { const a = range(w, 0, 6.283), r = range(w, 4, far), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (clear(x, z, 0.9) && inside(x, z, 3)) { o.jx = x; o.jz = z; o.modeT = 7; o.way = []; return; } } }

function ride(w: World, o: Officer, h: Horse, p: Player, saw: boolean) {
  const d = apart(o, p), c = w.cry, gun = o.arm !== 'sword' && o.arm !== 'bow', stays = o.trade === 'rider' && o.id % 2 === 0;
  if (o.level > 0) { o.level -= STEP; if (o.level <= 0) { o.level = 0; if (saw && d < 40) fire(w, o, p); } }
  else if (gun && saw && o.cool <= 0 && d > 5 && d < LAWMEN.gun.pistol.far && (p.horse || stays || o.hold > 0) && shot(o, p)) { o.level = LAWMEN.gun.pistol.show; note(w, 'glint', o); }
  if (saw && d < 2.7 && o.cool <= 0 && o.level <= 0) { o.cool = range(w, 1.7, 2.6); note(w, 'slash', o); if (!(p.up > 0.9)) wound(w, p, o, LAWMEN[o.trade as Sent].harm, 0.3, 0.12); }
  if (o.hold > 0) { o.hold -= STEP; drive(w, h, 0, 0, 0); if (d < 15 || (d < 60 && !ahead(p, o, 1.9))) o.hold = 0; else { h.facing = wrap(h.facing + clamp(wrap(towards(h, p) + Math.PI / 2 - h.facing), -STEP, STEP)); return; } }
  if (!p.horse && saw && !stays && d < (o.trade === 'hunter' ? 22 : 8)) { drive(w, h, 0, 0, 0); if (h.speed < 3) { dismount(w, o); rouse(o); o.out = true; o.modeT = 0; } return; }
  if (h.wayT > 4) { dismount(w, o); rouse(o); return; }
  if (saw) {
    // On foot you cannot be ridden alongside, so they go by, turn, and come again.
    if (!p.horse && o.modeT > 0) { o.modeT -= STEP; if (driveTo(w, h, o.jx, o.jz, 9, 2)) o.modeT = 0; return; }
    if (!p.horse && d < 2.6) { const a = h.facing + range(w, -0.5, 0.5); o.modeT = 2; o.jx = o.x + Math.sin(a) * 15; o.jz = o.z + Math.cos(a) * 15; if (!clear(o.jx, o.jz, 1)) o.modeT = 0; h.way = []; return; }
    // Each keeps to a side of his own, so that they do not all ride in one line.
    const side = p.horse ? ((o.id % 4) - 1.5) * 1.5 : 0, lead = Math.min(1, d * 0.05) * p.speed, x = p.x + Math.sin(p.facing) * lead + Math.cos(p.facing) * side, z = p.z + Math.cos(p.facing) * lead - Math.sin(p.facing) * side;
    driveTo(w, h, d > 4 ? x : p.x, d > 4 ? z : p.z, p.horse ? 10 : 8.4, 1.4); return;
  }
  if (o.modeT > 0) { o.modeT -= STEP; if (driveTo(w, h, o.jx, o.jz, 6, 2.5)) o.modeT = 0; } else if (driveTo(w, h, c.x, c.z, 9.4, 5)) cast(w, o);
}
function onFoot(w: World, o: Officer, p: Player, saw: boolean) {
  const d = apart(o, p), c = w.cry, own = w.horses.filter((h) => h.owner === LAW && !h.rider && apart(h, o) < 30).sort((a, b) => apart(a, o) - apart(b, o))[0], gun = o.arm === 'long' || o.arm === 'pistol';
  // Nobody chases a horse on foot.
  if (own && o.act !== 'aim' && o.act !== 'strike' && ((p.horse && d > 5) || d > 42 || c.lost > 6)) { act(o, 'none'); if (go(w, o, own.x, own.z, 4.6, 1.7, 2)) { mount(w, o, own); o.modeT = 0; o.way = []; } return; }
  if (gun && o.act === 'aim') {
    const g = LAWMEN.gun[o.arm as 'long']; walk(o, 0, 0, 0); turnTo(o, towards(o, p), 6); if (o.t >= g.show - 0.34 && o.t - STEP < g.show - 0.34) note(w, 'glint', o); if (o.t < g.show) return;
    if (saw && shot(o, p)) fire(w, o, p); else o.cool = 0.5; act(o, 'none'); return;
  }
  if (gun && saw && d < 3 && assail(w, o, p, 1.9, 1.6, 0.6)) return;
  if (o.act === 'strike' && assail(w, o, p, 1.95, LAWMEN[o.trade as Sent].harm, 0.4)) return;
  if (gun && saw && d < LAWMEN.gun[o.arm as 'long'].far && shot(o, p)) {
    if (o.cool <= 0) { act(o, 'aim'); o.t = 0; return; } act(o, 'none'); turnTo(o, towards(o, p), 6);
    if (d < 8) { const a = towards(p, o); walk(o, Math.sin(a), Math.cos(a), 2.6); } else if (d > 18) go(w, o, p.x, p.z, 3.4, 2, 2); else { const a = towards(p, o) + (o.id % 2 ? 1.57 : -1.57); walk(o, Math.sin(a), Math.cos(a), 1.1); } return;
  }
  if (o.arm === 'bow' && d > 3.2) { if (o.act === 'aim' || (saw && d < 22 && shot(o, p))) { if (snipe(w, o, p)) return; act(o, 'none'); walk(o, 0, 0, 0); turnTo(o, towards(o, p), 6); return; } } else if (saw && !gun && assail(w, o, p, p.horse ? 2 : 1.95, LAWMEN[o.trade as Sent].harm, 0.4)) return;
  act(o, 'none'); let x = c.x, z = c.z;
  if (saw) { const pack = out(w).filter((q) => !q.horse && q.arm === 'sword'), n = pack.length, k = pack.indexOf(o); x = p.x; z = p.z; if (n > 1 && k >= 0 && d < 12) { const a = towards(p, pack[0]) + (k / n) * 6.283, r = Math.min(1.5, d * 0.5); if (clear(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.4)) { x += Math.sin(a) * r; z += Math.cos(a) * r; } } o.modeT = 0; go(w, o, x, z, 4.4, n > 1 ? 0.5 : 1.1, 1); return; }
  if (o.modeT > 0) { o.modeT -= STEP; if (go(w, o, o.jx, o.jz, 3, 1, 1.5)) o.modeT = 0; } else if (go(w, o, x, z, 4.3, 1.5, 2.5)) cast(w, o);
}
function one(w: World, o: Officer) {
  if (o.inside) return;
  if (o.dead) { o.dead += STEP; const near = Math.min(...w.players.map((p) => apart(p, o))); if ((o.dead > 45 && near > 30) || o.dead > 150) { o.inside = true; o.back = w.tick; } return; }
  mend(o, LAWMEN[o.trade as Sent].hp); if (o.act === 'down') { if (o.stun <= 0) { o.grit = 4; act(o, 'none'); } return; } if (o.stun > 0) { o.level = 0; if (!o.horse) walk(o, 0, 0, 0); return; }
  const c = w.cry, p = w.players.find((q) => q.id === c.who); if (!c.on || !p || p.dead) { if (o.mode === 'chase') { o.mode = 'flee'; o.modeT = 0; o.hold = 0; if (nextRandom(w) < 0.4) say(w, o, line(w, 'quit')); if (o.act !== 'ride') act(o, 'none'); } leave(w, o); return; }
  if (o.mode !== 'chase') { leave(w, o); return; } // Sent home, and glad of it.
  const saw = c.lost < 1.2 && spots(w, o, p); if (saw && o.sayT <= 0 && nextRandom(w) < STEP / 11) say(w, o, line(w, o.trade as Sent), true);
  const h = horseOf(w, o.horse); if (h) ride(w, o, h, p, saw); else onFoot(w, o, p, saw);
}
/** Dogs follow their noses. They cannot reach a rider, and say so. */
function dog(w: World, d: Deer) {
  if (!loosed(d)) return; const c = w.cry, D = LAWMEN.dog;
  if (d.dead) { d.dead += STEP; if ((d.dead > 60 && w.players.every((p) => apart(p, d) > 40)) || !c.on) { if (d.dead > 20 && w.players.every((p) => apart(p, d) > 30)) kennel(d); } return; }
  const p = w.players.find((q) => q.id === c.who); d.modeT -= STEP;
  if (!c.on || !p || p.dead || d.mode === 'graze') { const q = w.players[0], a = towards(q, d); hound(d, d.x + Math.sin(a) * 9, d.z + Math.cos(a) * 9, 5); if (apart(q, d) > 48) kennel(d); return; }
  const near = apart(d, p), smell = near < 45; if (nextRandom(w) < STEP / 2.4) note(w, 'bark', d);
  if (near < 1.5 && !p.horse && p.up < 0.6) { d.speed = 0; turnTo(d, towards(d, p), 9); if (d.modeT <= 0) { d.modeT = D.wait; note(w, 'bite', d); wound(w, p, { id: d.id, x: d.x, z: d.z, name: 'a hunting dog' }, D.harm, 0.1, 0.1); } return; }
  const tx = smell ? p.x : c.x, tz = smell ? p.z : c.z; if (near > (p.horse ? 4 : 1.3)) hound(d, tx, tz, D.pace); else d.speed = Math.max(0, d.speed - STEP * 14);
}

/** The road is no safer than the town, for somebody worth the ride. */
function roads(w: World) {
  if (w.hunt > 0) w.hunt -= STEP; if (w.cry.on || w.hunt > 0 || nextRandom(w) > STEP / 30) return;
  const p = w.players.find((q) => !q.dead && !q.stocks && worth(q) > NOTED.hunted && outOf(q.x, q.z) > 95); if (!p || w.bandits.some((b) => b.mode === 'chase' && !b.dead && apart(b, p) < 60)) return;
  const at = from(w, p.x, p.z, 48, 80, p.facing); if (!at) return; w.hunt = 330; const n = 2 + Math.floor(nextRandom(w) * 1.7); let got = 0; for (let i = 0; i < n; i++) if (send(w, 'hunter', at, p)) got++; if (!got) return;
  raise(w, p, 1, 0, p.price[1] > p.price[0] ? 1 : 0); note(w, 'horn', { x: at[0], z: at[1] }, 2); note(w, 'note', p, 0, 'Bounty hunters!');
}
export const worth = (p: Player) => Math.max(...p.price);
/** Start it off without anybody having to shout. */
function raise(w: World, p: Player, blood: number, kills: number, town: number) { const c = w.cry; c.on = true; c.town = town; c.who = p.id; c.t = c.lost = 0; c.x = p.x; c.z = p.z; c.blood = blood; c.kills = kills; c.heat = Math.max(c.heat, 2); c.level = c.next = c.owed = c.rise = 0; }
/** A man of the law who has seen the poster. */
function faces(w: World) {
  for (const p of w.players) {
    if (w.cry.on || p.dead || p.stocks || worth(p) < NOTED.face || (!p.out && DOORS.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 8))) { p.stared = 0; continue; }
    const f = w.folk.find((q) => q.trade === 'reeve' && p.price[homeOf(q)] >= NOTED.face && !q.dead && !q.inside && q.stun <= 0 && apart(q, p) < 11 && sees(w, q, p)); p.stared = f ? p.stared + STEP * (apart(f, p) < 5 ? 1.6 : 0.8) : Math.max(0, p.stared - STEP * 0.5);
    if (f && p.stared > 0.5 && p.stared - STEP * 1.6 <= 0.5) { note(w, 'note', p, 0, 'That one is trying to place your face'); }
    if (!f || p.stared < 2.6) continue; p.stared = 0; raise(w, p, 1, p.price[homeOf(f)] >= NOTED.feared ? WANTED.kills[3] : 0, homeOf(f)); w.cry.on = false; takeUp(w, f); f.knows = true; say(w, f, line(w, 'known'), true);
  }
}

/** Put it on the price, or hold it until somebody lives to shout about it. */
export function charge(w: World, p: Player, pence: number) { if (w.cry.on) owe(w, p, pence); else w.cry.owed += pence; }
/** On the price here at once, and in the other town when the news gets there. The king's riders bring it with them. */
export function owe(w: World, p: Player, pence: number) {
  if (!pence) return; const t = w.cry.town, to = 1 - t; p.price[t] += pence; if (w.cry.level > 4) { p.price[to] += pence; return; }
  const same = p.news.find((q) => q.to === to && q.left > TIDINGS - 60); if (same) same.pence += pence; else p.news.push({ to, pence, left: TIDINGS });
}
/** Square with one town. Nobody rides out with old news, but what the other town has already heard it goes on knowing. */
export function settled(p: Player, town: number) { p.price[town] = 0; p.news = p.news.filter((q) => q.to === town); }
export function tidings(w: World, p: Player, secs: number) {
  if (!p.news.length) return; for (const q of p.news) q.left -= secs;
  for (const q of p.news) if (q.left <= 0) { p.price[q.to] += q.pence; note(w, 'note', p, 0, `They have heard about you in ${TOWNS[q.to].name}`); } p.news = p.news.filter((q) => q.left > 0);
}
export const victim = (t: Trade) => PRICE_OF[t === 'rider' ? 'rider' : isLaw(t) ? 'law' : 'folk'];

/** What can be done at either door. */
export function amends(w: World, p: Player): Player['offer'] {
  const t = DOORS.findIndex(([x, z]) => Math.hypot(p.x - x, p.z - z) < 1.8); if (w.cry.on || t < 0 || !p.price[t]) return null; const n = p.price[t];
  return p.purse >= n ? { use: 'amends', to: t, text: `Pay the ${n} pence on your head` } : { use: 'serve', to: t, text: `Hand yourself in for the ${n} pence on your head` };
}
export const days = (price: number) => clamp(1 + Math.floor(price / 50), 1, 3);
/** A cell, and as many mornings as it takes. It squares everything with that town, and it empties your purse. */
export function jail(w: World, p: Player, what: string, town = w.cry.town) {
  const lost = p.purse, n = days(p.price[town]), door = DOORS[town]; if (p.horse) dismount(w, p); hush(w, 'caught'); w.events.pop(); for (let i = 0; i < n; i++) morning(w, false);
  p.purse = 0; settled(p, town); p.x = p.px = door[0]; p.z = p.pz = door[1]; p.facing = p.pf = (HOUSES[town].face * Math.PI) / 2; p.speed = p.held = p.hold = p.stun = p.slip = p.stared = p.up = p.vy = p.vx = p.vz = p.pull = p.load = p.roll = p.hip = p.want = 0; p.out = p.aim = false; p.hp = WHOLE; p.grit = 5; act(p, 'none');
  note(w, 'jailed', p, lost, `${what}. ${n === 1 ? 'A night' : `${n} nights`} in the cell`);
}

export function law(w: World) { for (const p of w.players) tidings(w, p, STEP); muster(w); for (const o of w.law) one(w, o); for (const d of w.dogs) dog(w, d); roads(w); faces(w); }
