/** Going indoors: doors, who is in, what they do there, and what can be had. The rooms themselves are in `halls.ts`. */
import { aloft, apart, clear, lying, towards, turnTo } from './bodies';
import { wrong } from './crime';
import { facing as duelling } from './duel';
import { BREAK, ROOM } from './feel';
import { pouch, room, WHOLE } from './fight';
import { act, rouse } from './folk';
import { gap, type Hall, hallAt, HALLS, outside, type Station, type Ware, within } from './halls';
import { late, LOCKS } from './heist';
import { GOODS, turned } from './loot';
import { go } from './paths';
import { nextRandom, pick, range } from './rng';
import { brawl } from './rob';
import { chatter, line, note, say } from './say';
import { facing, NORTH } from './town';
import { PRICE } from './trade';
import { type Folk, type InputFrame, type Player, STEP, type World, wrap } from './types';

/** Seconds until there is anything worth taking in each of them again. */
export const makeChests = () => HALLS.map(() => 0);
/** Somebody has been at the lock tonight, and it has not been mended. */
const forced = (w: World, h: Hall) => { const k = LOCKS.findIndex((l) => l.i === h.i); return k >= 0 && w.locks[k] > BREAK.again - ROOM.forced; };
export const locked = (w: World, h: Hall) => !h.open && late(w.sky.hour) && !forced(w, h);
/** The door somebody is standing at, from outside. */
const doorBy = (p: { x: number; z: number }, r: number) => (p.z > NORTH ? null : HALLS.find((h) => h && Math.hypot(h.sill.x - p.x, h.sill.z - p.z) < r) ?? null);
const free = (w: World, p: Player) => !p.horse && !p.dead && !p.stocks && p.stun <= 0 && p.held <= 0 && p.roll <= 0 && !p.mark && !aloft(p) && p.act !== 'load' && p.act !== 'pick' && !duelling(w, p) && !(w.holdup.stage === 'ask' && w.holdup.who === p.id);

/** To the other side of the wall. `h` is where they are going, or null for the street. */
function cross(o: { id: number; x: number; z: number; px: number; pz: number; facing: number; pf: number; up: number; vy: number }, from: Hall | null, h: Hall | null) {
  const at = h ?? from!, yaw = h ? at.yaw : at.yaw + Math.PI, k = o.id > 99 ? ((o.id % 5) - 2) * 0.13 : 0, q = h ? within(h, h.door + k, 0.95) : { x: at.sill.x + Math.cos(at.yaw) * k, z: at.sill.z - Math.sin(at.yaw) * k };
  o.x = o.px = q.x; o.z = o.pz = q.z; o.facing = o.pf = wrap(yaw); o.up = o.vy = 0;
}
/** A player goes through. Whoever was right behind knows where they went. */
export function through(w: World, p: Player, h: Hall | null, turn: boolean) {
  const c = w.cry, from = hallAt(p), chased = c.who === p.id && c.lost < ROOM.near; cross(p, from, h); p.door = p.work = 0; if (p.act !== 'none') act(p, 'none'); if (chased) { c.x = p.x; c.z = p.z; } if (h) fill(w, h); note(w, 'door', p, turn ? 1 : 0, h ? 'in' : 'out');
}
/** Anybody else, on the way to somewhere on the other side of a door. True while that is what they are doing. */
export function doorway(w: World, f: Folk, tx: number, tz: number, pace: number): boolean {
  const a = hallAt(f), b = hallAt({ x: tx, z: tz }); if (a === b) return false;
  const q = a ? a.way : b!.sill; if (Math.hypot(q.x - f.x, q.z - f.z) > 0.75) { go(w, f, q.x, q.z, pace, 0.6); return true; }
  // There is only room for so many.
  if (!a && f.mode === 'chase' && [...w.folk, ...w.law].filter((o) => !o.inside && !o.dead && o.mode === 'chase' && hallAt(o) === b).length >= ROOM.most) { f.speed = 0; turnTo(f, b!.yaw); return true; }
  cross(f, a, a ? null : b); f.way = []; f.stuck = 0; f.sx = f.x; f.sz = f.z; if (w.players.some((p) => gap(p, f) < 14)) note(w, 'door', f, 0); return true;
}
/** Walking at a door opens it. */
export function push(w: World, p: Player, f: InputFrame): boolean {
  const l = Math.hypot(f.mx, f.mz); if (l < 0.3 || !free(w, p) || p.aim) return false; const h = hallAt(p), q = h ?? doorBy(p, 1.3); if (!q) return false;
  const [nx, nz] = facing(q.b), on = (f.mx * nx + f.mz * nz) / l, at = h ? q.way : q.sill, side = Math.abs((p.x - at.x) * nz + (p.z - at.z) * nx); if (side > 0.72) return false;
  const off = (p.x - at.x) * nx + (p.z - at.z) * nz; // How far out past the spot by the door.
  if (h ? on < 0.6 || off < 0.45 : on > -0.6 || off > -0.25 || locked(w, q)) return false; through(w, p, h ? null : q, false); return true;
}
/** What the Use button would do at a door. */
export function door(w: World, p: Player): Player['offer'] {
  if (!free(w, p)) return null; const h = hallAt(p); if (h) return apart(p, h.way) < 1.15 && Math.abs(wrap(p.facing - h.yaw)) > 1.3 ? { use: 'leave', to: h.i, text: 'Go out' } : null;
  const q = doorBy(p, 1.25); if (!q || Math.abs(wrap(p.facing - q.yaw)) > 1.2) return null; return locked(w, q) ? { use: 'info', to: 0, text: 'Locked until morning' } : { use: 'enter', to: q.i, text: q.b.name ? `Go in: ${q.b.name}` : 'Go in' };
}

// ---- Who is in, and where they are.
const BED = 100, DESK = 200, EXTRA = 300, EXTRAS = new Map<Hall, Station[]>();
/** Anywhere else there is room to stand, for a busy evening. */
function extras(h: Hall): Station[] {
  let l = EXTRAS.get(h); if (l) return l; l = []; const busy = [...h.posts, ...h.wares, h.way, h.counter, h.hire, h.bath, h.chest].filter((q) => !!q);
  for (let v = 2; v < h.d - 0.8; v += 1.1) for (let u = -h.w / 2 + 0.9; u < h.w / 2 - 0.8; u += 1.1) { const q = within(h, u, v); if (clear(q.x, q.z, 0.45) && busy.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > 0.95)) l.push({ ...q, nx: q.x, nz: q.z, face: h.yaw + Math.PI + u * 0.2, act: 'none', up: 0 }); }
  EXTRAS.set(h, l); return l;
}
const station = (h: Hall, n: number): Station => (n >= EXTRA ? extras(h)[n - EXTRA] : n >= DESK ? h.behind! : n >= BED ? h.beds[n - BED] : h.posts[n]) ?? { ...h.way, nx: h.way.x, nz: h.way.z, face: h.yaw, act: 'none', up: 0 };
export const bedtime = (hour: number) => hour >= 21.5 || hour < 5.5;
/** Seven people only ever work indoors. */
export const isKeeper = (f: { trade: Folk['trade'] }) => f.trade === 'keeper';
function choose(w: World, h: Hall, f: Folk): number {
  const taken = new Set(w.folk.filter((o) => o !== f && !o.dead && o.spot === h.spot && o.post >= 0).map((o) => o.post)), tired = bedtime(w.sky.hour) && f.wary <= 0;
  if (tired) { const k = h.beds.findIndex((_, i) => !taken.has(BED + i)); if (k >= 0 && !(isKeeper(f) && h.open)) return BED + k; }
  if (isKeeper(f) && h.behind && !taken.has(DESK)) return DESK;
  const k = h.posts.findIndex((_, i) => !taken.has((i + f.id) % h.posts.length)); if (k >= 0) return (k + f.id) % h.posts.length;
  const more = extras(h).findIndex((_, i) => !taken.has(EXTRA + i)); return EXTRA + Math.max(0, more);
}
const sit = (f: Folk, s: Station) => { f.x = s.x; f.z = s.z; f.up = s.up; f.speed = 0; f.facing = s.face; act(f, s.act); };
/** Everybody who was in all along. */
export function fill(w: World, h: Hall) { for (const f of w.folk) if (f.inside && f.there && !f.dead && f.spot === h.spot) { f.inside = false; f.post = -1; f.post = choose(w, h, f); sit(f, station(h, f.post)); f.px = f.sx = f.x; f.pz = f.sz = f.z; f.pf = f.facing; } }
/** Nobody is looking, so there is no need for them to be anywhere in particular. */
function tuck(w: World, h: Hall) { for (const f of w.folk) if (!f.inside && !f.dead && f.there && f.mode === 'live' && f.spot === h.spot && hallAt(f) === h) { const s = outside(f); f.x = f.px = s.x; f.z = f.pz = s.z; f.up = 0; f.post = -1; f.inside = true; f.chatT = 0; act(f, 'none'); } }

/** Loud enough to wake somebody in the same room. */
const LOUD = new Set(['bang', 'blast', 'shout', 'thud', 'fall', 'steel', 'bell', 'tocsin', 'coin']);
function stir(w: World, h: Hall, f: Folk, p: Player) {
  const d = apart(p, f), loud = w.events.some((e) => LOUD.has(e.kind) && (e.kind !== 'coin' || d < 2) && hallAt(e) === h && e.who !== f.id) || (p.speed > 3.3 && nextRandom(w) < STEP * ROOM.boots) || (p.speed > 0.4 && d < 1.7 && nextRandom(w) < STEP * ROOM.creak); if (!loud) return;
  const s = station(h, f.post); rouse(f); f.there = true; f.x = s.nx; f.z = s.nz; f.wary = Math.max(f.wary, 60); f.post = -1; f.post = choose(w, h, f); note(w, 'note', p, 0, `${f.name} is awake!`);
  if (!h.open && late(w.sky.hour)) { f.facing = towards(f, p); wrong(w, p, 'break', 2, 4, 0, f.id); if (f.bold && f.trade !== 'reeve' && !w.folk.some((o) => o !== f && o.mode === 'stand')) { f.hear = 0; brawl(w, p, f); } }
}
/** Somebody who is where they meant to be, and is being watched. */
export function indoors(w: World, f: Folk) {
  const h = hallAt(f)!, p = w.players.find((q) => !q.dead && hallAt(q) === h); if (!p) return; const tired = bedtime(w.sky.hour) && f.wary <= 0;
  if (f.post < 0 || (f.act !== 'sleep' && tired && f.post < BED && w.tick % 60 === f.id % 60)) f.post = choose(w, h, f);
  if (f.act === 'sleep') { if (tired) { stir(w, h, f, p); return; } const s = station(h, f.post); f.x = s.nx; f.z = s.nz; f.up = 0; act(f, 'none'); f.post = -1; f.post = choose(w, h, f); }
  const s = station(h, f.post); if (Math.hypot(f.x - s.x, f.z - s.z) > 0.06) { act(f, 'none'); if (go(w, f, s.nx, s.nz, 1.5, s.nx === s.x && s.nz === s.z ? 0.2 : 0.45)) sit(f, s); return; }
  f.speed = 0; const d = apart(f, p);
  // After hours you are told once.
  if (!h.open && late(w.sky.hour) && !f.knows && !w.cry.on && f.hear <= 0 && Math.abs(wrap(towards(f, p) - f.facing)) < 1.9) { if (f.wary <= 0) { f.wary = ROOM.patience; say(w, f, line(w, 'late')); } else if (f.wary < ROOM.patience * 0.4) { wrong(w, p, 'break', 2, 0, 0, f.id); return; } }
  act(f, s.act); if (isKeeper(f) && f.post === DESK && d < 3.4) turnTo(f, towards(f, p), 5); else turnTo(f, s.face, 5);
  if (s.act === 'swing' && Math.floor(f.t / 1.2 - 0.45) !== Math.floor((f.t - STEP) / 1.2 - 0.45)) note(w, 'thud', { ...f, id: f.id }, 0.2);
  if (f.sayT <= 0 && nextRandom(w) < STEP / 16) { const o = w.folk.find((q) => q !== f && !q.inside && !lying(q) && q.mode === 'live' && hallAt(q) === h && apart(q, f) < 2.4); if (o && o.sayT <= 0) say(w, f, chatter(w, f)); }
}
/** Time passes for the chests, and people come and go. */
export function rooms(w: World) {
  const on = new Set(w.players.filter((p) => !p.dead).map(hallAt)); for (let i = 0; i < w.chests.length; i++) if (w.chests[i] > 0) w.chests[i] = Math.max(0, w.chests[i] - STEP);
  for (const h of on) if (h) for (const f of w.folk) if (f.inside && f.there && !f.dead && f.spot === h.spot) { f.inside = false; cross(f, null, h); f.way = []; f.stuck = 0; f.sx = f.x; f.sz = f.z; f.post = -1; f.post = choose(w, h, f); note(w, 'door', f, 0); }
  if (w.tick % 10) return; const left = new Set(w.folk.filter((f) => !f.inside && f.there).map(hallAt)); for (const h of left) if (h && !on.has(h)) tuck(w, h);
}

// ---- What can be had.
const NAMES: Record<Ware, string> = { lantern: 'the lantern', quiver: 'the bigger quiver', arrows: '6 arrows', shot: '8 shot', pouch: 'the bigger shot pouch', lock: 'the quicker lock' };
const wants = (p: Player, k: Ware) => (k === 'arrows' ? p.arrows < room(p) : k === 'shot' ? p.shot < pouch(p) : !p.kit[k]);
/** Whoever is minding the place, and awake. */
const minder = (w: World, h: Hall) => w.folk.find((f) => isKeeper(f) && f.spot === h.spot && !f.inside && !lying(f) && f.mode === 'live') ?? null;
const by = (p: Player, q: { x: number; z: number } | null, r = 1.1) => !!q && apart(p, q) < r;
export function inside(w: World, p: Player): Player['offer'] {
  const h = hallAt(p); if (!h) return null; const m = minder(w, h);
  const k = h.wares.find((q) => by(p, q, 0.95)); if (k) {
    const shy = m && !w.cry.on ? turned(w, p, m.id) : null; if (shy) return shy; if (!wants(p, k.what)) return null;
    if (!m) return w.chests[h.i] > 0 ? null : { use: 'swipe', to: h.wares.indexOf(k), text: `Take ${NAMES[k.what]}`, bad: true }; if (w.cry.on) return null;
    const cost = k.what === 'arrows' || k.what === 'shot' ? 4 : PRICE[k.what], to = k.what === 'arrows' || k.what === 'shot' ? m.id : { lantern: 1, quiver: 2, pouch: 6, lock: 7 }[k.what], what = NAMES[k.what].replace('the', 'a');
    return p.purse < cost ? { use: 'info', to: 0, text: `${what.replace(/^./, (c) => c.toUpperCase())}, ${cost} pence` } : { use: k.what === 'arrows' ? 'buy' : k.what === 'shot' ? 'balls' : 'ware', to, text: `Buy ${what}, ${cost} pence` };
  }
  if (by(p, h.bath, 1.2) && !w.cry.on) { if (p.masked) return { use: 'info', to: 0, text: 'Nobody bathes in a mask' }; return p.purse < PRICE.bath ? { use: 'info', to: 0, text: 'A hot bath is a penny' } : { use: 'bath', to: 0, text: 'A hot bath, 1 penny' }; }
  if (by(p, h.chest, 1)) return w.chests[h.i] > 0 ? { use: 'info', to: 0, text: 'Nothing left worth taking' } : { use: 'chest', to: h.i, text: 'Search the chest', bad: true };
  return null;
}
/** The Use button, for anything to do with a room. True if it was. */
export function using(w: World, p: Player): boolean {
  const o = p.offer!, h = hallAt(p);
  switch (o.use) {
    case 'enter': through(w, p, HALLS[o.to], true); return true;
    case 'leave': through(w, p, null, true); return true;
    case 'bath': p.purse -= PRICE.bath; p.hp = WHOLE; p.grit = 5; act(p, 'stoop'); p.stun = 1.2; note(w, 'splash', p, 1); note(w, 'coin', p, 1, 'Clean, warm and good as new'); return true;
    case 'chest': {
      const pence = Math.floor(range(w, ROOM.chest[0], ROOM.chest[1] + 1)), got = [`${pence} pence`]; w.chests[o.to] = ROOM.again; p.purse += pence; act(p, 'stoop'); p.stun = 0.8;
      if (p.sack.length < BREAK.room && nextRandom(w) < ROOM.good) { const g = { kind: pick(w, [0, 1, 3, 4, 9, 11]), town: +(h!.b.x > 220) }; p.sack.push(g); got.push(GOODS[g.kind][0]); } note(w, 'coin', p, 2, got.join(' and ')); seen(w, p, h!); return true;
    }
    case 'swipe': { const k = h?.wares[o.to]; if (!k) return true; w.chests[h!.i] = ROOM.shelves; if (k.what === 'arrows') p.arrows = Math.min(room(p), p.arrows + 6); else if (k.what === 'shot') p.shot = Math.min(pouch(p), p.shot + 8); else p.kit[k.what] = true; act(p, 'stoop'); p.stun = 0.5; note(w, 'coin', p, 1, `You have ${NAMES[k.what]}`); seen(w, p, h!); return true; }
    default: return false;
  }
}
/** In a room, whoever is awake saw that. */
function seen(w: World, p: Player, h: Hall) { const l = w.folk.filter((f) => !f.inside && !lying(f) && f.stun <= 0 && hallAt(f) === h); if (l.length) wrong(w, p, 'thief', 2, 0, 0, l[0].id); }
