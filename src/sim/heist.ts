/** Getting in where you were not asked: a lock after dark, and the two strongrooms. Nobody goes inside. What there is to take is just behind the door. */
import { apart, lying, settle, towards, turnTo, walk } from './bodies';
import { sought } from './company';
import { named, shove, spread, takeUp, wrong } from './crime';
import { BREAK, HEIST } from './feel';
import { act, homeOf, rouse } from './folk';
import { GOODS, isFence } from './loot';
import { brawl } from './rob';
import { charge, rise } from './law';
import { HALLS } from './halls';
import { nextRandom, pick, range } from './rng';
import { line, note, say } from './say';
import { BUILDINGS, type BuildingKind, facing, SPOTS, spotOf, townOf } from './town';
import { type Folk, type InputFrame, type Player, STEP, type Vault, type World } from './types';
import { scare } from './wild';

/** What is behind each sort of door: pence, and things to sell. A door that is not here has nothing behind it, or the law, or beds to let at all hours. */
const BEHIND: Partial<Record<BuildingKind, [number, number, number[]]>> = {
  store: [6, 12, [7, 11, 4]], cottage: [2, 6, [3, 11, 10]], cooper: [4, 8, [5, 3]], bath: [4, 8, [0, 10]], tavern: [7, 13, [5, 1]],
  gunsmith: [8, 14, [8, 4]], town: [3, 8, [1, 4, 9]], farm: [2, 6, [3, 11]],
};
/** Every door that can be worked, by building. */
export const LOCKS = BUILDINGS.map((b, i) => ({ i, x: SPOTS[spotOf(`in${i}`)].x, z: SPOTS[spotOf(`in${i}`)].z, kind: b.kind, name: b.name })).filter((l) => BEHIND[l.kind]);
export const makeLocks = () => LOCKS.map(() => 0);
export const late = (hour: number) => hour >= 22 || hour < 5;
const near = (w: World, p: Player) => (late(w.sky.hour) ? LOCKS.findIndex((l) => !HALLS[l.i]?.open && Math.hypot(l.x - p.x, l.z - p.z) < 1.7) : -1);

/** The Use button, at somebody's door in the middle of the night. */
export function picking(w: World, p: Player): Player['offer'] {
  if (w.cry.on && sought(w, p)) return null; const i = near(w, p); if (i < 0) return null;
  return w.locks[i] > 0 ? null : { use: 'lock', to: i, text: p.door === i + 1 ? 'Keep working the lock' : 'Work the lock', bad: true };
}
export function begin(w: World, p: Player) {
  const i = p.offer!.to; if (p.door === i + 1) return; p.door = i + 1; p.work = 0; p.noise = Math.max(p.noise, p.loud); p.told = false; if (p.loud > 0.3) note(w, 'note', p, 0, 'They will have heard you coming');
}
/** Whoever sleeps here. */
const asleep = (w: World, i: number) => w.folk.filter((f) => !f.dead && f.inside && !f.horse && f.spot === spotOf(`in${LOCKS[i].i}`));
function wake(w: World, p: Player, i: number): boolean {
  const l = asleep(w, i), f = l.length ? pick(w, l) : null; if (!f) return false; f.inside = false; f.there = false; rouse(f); p.door = 0; p.work = 0; note(w, 'thud', f, 1);
  // Half a step clear of each other, so that nobody appears inside anybody.
  const a = towards(p, f); f.x = f.px = p.x + Math.sin(a) * 1.3; f.z = f.pz = p.z + Math.cos(a) * 1.3; settle(f); f.facing = f.pf = towards(f, p);
  note(w, 'note', p, 0, `${f.name} is awake!`); wrong(w, p, 'break', 2, 6, 0, f.id); if (f.bold) { f.hear = 0; brawl(w, p, f); } return true;
}
/** Working away at it, for as long as the button is down. True while that is all they are doing. */
export function burgle(w: World, p: Player, f: InputFrame): boolean {
  // How much noise you came with, and how long it hangs about.
  p.loud = Math.max(0, p.loud - STEP * BREAK.fade, p.speed > 5 ? BREAK.hooves : p.speed > 3.2 ? BREAK.boots : 0);
  const i = p.door - 1, l = LOCKS[i], busy = !!l && !!f.using && p.offer?.use === 'lock' && p.offer.to === i && !p.horse;
  if (!busy) { p.noise = Math.max(0, p.noise - STEP * BREAK.hush); if (p.act === 'pick') act(p, 'none'); if (l && (Math.hypot(l.x - p.x, l.z - p.z) > 2.4 || p.offer?.use !== 'lock')) { p.door = 0; p.work = 0; } return false; }
  act(p, 'pick'); walk(p, 0, 0, 0); const b = BUILDINGS[l.i], [x, z] = facing(b); turnTo(p, Math.atan2(-x, -z), 10);
  const was = p.work; p.work += STEP; p.noise = Math.min(1, p.noise + STEP * BREAK.rate); if (Math.floor(p.work / 0.7) !== Math.floor(was / 0.7)) { note(w, 'click', p, 0.5 + p.noise); }
  // Anybody passing can see perfectly well what this is.
  if (!p.told && w.tick % 30 === 0 && w.folk.some((q) => !q.inside && !lying(q) && !isFence(q) && apart(q, p) < 30 && looks(w, q, p))) { p.told = true; wrong(w, p, 'break', 2, 0); if (w.cry.who) { p.door = 0; return true; } }
  if (Math.floor(p.work) !== Math.floor(was) && nextRandom(w) < Math.max(0, p.noise - BREAK.deaf) * BREAK.wake && wake(w, p, i)) return true;
  if (p.work < BREAK.secs) return true;
  const [lo, hi, kinds] = BEHIND[l.kind]!, pence = Math.floor(range(w, lo, hi + 1)), n = nextRandom(w) < BREAK.two ? 2 : 1, town = townOf(l.x, l.z), got: string[] = [`${pence} pence`]; p.purse += pence; p.door = 0; p.work = 0; w.locks[i] = BREAK.again; act(p, 'stoop'); p.stun = 0.5;
  for (let k = 0; k < n && p.sack.length < BREAK.room; k++) { const g = { kind: pick(w, kinds), town }; p.sack.push(g); got.push(GOODS[g.kind][0]); } note(w, 'coin', p, 2, got.join(', ').replace(/, ([^,]*)$/, ' and $1'));
  if (!w.fenced) { w.fenced = true; note(w, 'note', p, 1, 'No honest shop will buy these. Your map shows who might'); } return true;
}
const looks = (w: World, q: Folk, p: Player) => { const d = apart(q, p), a = Math.abs(Math.atan2(Math.sin(towards(q, p) - q.facing), Math.cos(towards(q, p) - q.facing))); return d < 14 - (w.sky.rain + w.sky.fog) * 4 && (a < 1.3 || d < 2.5); };

/** The strongrooms, one in each town, and where you stand to reach them. */
export const ROOMS = (['assay', 'guild'] as BuildingKind[]).map((kind) => { const i = BUILDINGS.findIndex((b) => b.kind === kind), b = BUILDINGS[i], s = SPOTS[spotOf(`in${i}`)], [x, z] = facing(b); return { x: s.x, z: s.z, wx: b.x + (x * b.d) / 2, wz: b.z + (z * b.d) / 2, yaw: Math.atan2(x, z), name: b.name }; });
export const makeVaults = (): Vault[] => ROOMS.map(() => ({ left: HEIST.bars, back: 0, keg: 0, fuse: 0, by: 0 }));
/** Blown, and nobody has got round to boarding it up. */
export const gaping = (v: Vault) => v.back > HEIST.again - HEIST.open;
/** Carrying this much off at a time. The wagon is emptied in the same way. */
export function load(w: World, p: Player, f: InputFrame, ready: boolean, secs: number, take: () => number): boolean {
  if (!ready || !f.using || p.horse) { act(p, 'none'); return false; } walk(p, 0, 0, 0); p.work += STEP; if (p.work < secs) return true;
  p.work = 0; const n = take(); p.purse += n; note(w, 'coin', p, 2, `Gold! ${n} pence`); return true;
}
export function cracking(w: World, p: Player): Player['offer'] {
  const i = ROOMS.findIndex((r) => Math.hypot(r.x - p.x, r.z - p.z) < 2.1); if (i < 0 || w.raid.stage !== 'none') return null; const v = w.vaults[i];
  if (gaping(v)) return v.left ? { use: 'load', to: i, text: `Load gold, ${v.left} ${v.left === 1 ? 'bar' : 'bars'} left`, bad: true } : null;
  if (v.back > 0) return p.keg ? { use: 'info', to: 0, text: 'Boarded up, and nothing behind it' } : null;
  if (v.fuse > 0) return { use: 'info', to: 0, text: 'Get back!' };
  return v.keg ? { use: 'light', to: i, text: 'Light the fuse', bad: true } : p.keg ? { use: 'keg', to: i, text: 'Set the powder at the door', bad: true } : null;
}
export function set(w: World, p: Player) { const v = w.vaults[p.offer!.to]; if (!p.keg || v.keg) return; p.keg = 0; v.keg = 1; act(p, 'stoop'); p.stun = 0.7; note(w, 'thud', p, 0.8); if (w.folk.some((q) => !q.inside && !lying(q) && !isFence(q) && apart(q, p) < 30 && looks(w, q, p))) wrong(w, p, 'break', 2, 0); }
export function light(w: World, p: Player) { const v = w.vaults[p.offer!.to]; if (!v.keg || v.fuse) return; v.fuse = HEIST.fuse; v.by = p.id; act(p, 'stoop'); p.stun = 0.4; note(w, 'fuse', p); note(w, 'note', p, 0, 'Lit. Stand well back'); }
/** It goes off. Everybody near it is thrown about, and nobody dies of it but the one who lit it. */
function blast(w: World, i: number) {
  const v = w.vaults[i], r = ROOMS[i], at = { x: r.x, z: r.z }, p = w.players.find((q) => q.id === v.by); v.keg = v.fuse = 0; v.back = HEIST.again; note(w, 'blast', at, 3); scare(w, at.x, at.z, 120);
  for (const q of [...w.players, ...w.folk, ...w.law, ...w.bandits]) {
    const d = apart(q, at); if (d > HEIST.reach || q.dead || (q as Folk).inside) continue; const k = 1 - d / HEIST.reach, you = w.players.includes(q as Player); if (you && ((q as Player).stocks > 0 || (q as Player).roll > 0)) continue;
    const harm = HEIST.harm * k * (d < 2.4 ? 1.4 : 1); q.hp = Math.max(you && d < 2.4 ? 0.5 : 1, q.hp - harm); q.calm = 0; if (!q.horse) { shove(q, towards(at, q), 2 + k * 6); q.stun = Math.max(q.stun, 0.6 + k * 1.6); act(q, k > 0.45 ? 'down' : 'hurt'); q.speed = 0; } note(w, 'cut', q, harm);
  }
  for (const h of w.horses) if (!h.rider && apart(h, at) < 40) note(w, 'neigh', h, 0.8);
  if (!p || p.dead) return; const masked = p.masked && !w.folk.some((f) => f.knew > 0 && apart(f, p) < 40), town = townOf(at.x, at.z), c = w.cry;
  // It wakes the whole town, and nobody needs telling what it was.
  if (!c.on) { rise(w, p, 1, 0, town); c.known = !masked; } c.what = 'blast'; c.level = Math.max(c.level, 2); c.blood = Math.max(c.blood, 1); c.kills = Math.max(c.kills, HEIST.kills); if (!masked) named(w, p); charge(w, p, HEIST.price);
  for (const f of w.folk) if (f.trade === 'reeve' && !f.dead && homeOf(f) === town && apart(f, at) < 130 && f.stun <= 0) { if (f.inside) { f.inside = false; f.there = false; } f.knows = true; f.hear = range(w, 0.3, 1.5); }
  const first = w.folk.filter((f) => !f.dead && !f.inside && !isFence(f) && f.trade !== 'reeve' && !lying(f) && f.stun <= 0 && apart(f, at) < 60).sort((a, b) => apart(a, at) - apart(b, at))[0]; if (first && !first.horse) { takeUp(w, first); spread(w, first, 60); say(w, first, line(w, 'blast'), true); }
}
/** Time passes for locks and strongrooms, whether you were awake for it or not. */
export function mended(w: World, secs: number) { w.locks = w.locks.map((t) => Math.max(0, t - secs)); for (const v of w.vaults) { if (v.back <= 0) continue; const was = gaping(v); v.back = Math.max(0, v.back - secs); if (was && !gaping(v)) v.left = 0; if (!v.back) v.left = HEIST.bars; } }
export function heist(w: World) {
  if (w.tick % 60 === 0) mended(w, 1);
  w.vaults.forEach((v, i) => { if (v.fuse <= 0) return; if (w.tick % 20 === 0) note(w, 'fuse', ROOMS[i]); if ((v.fuse -= STEP) <= 0) blast(w, i); });
}
