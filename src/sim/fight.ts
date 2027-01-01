/** Steel and arrows: who they reach, what they do, and what happens to the dead. */
import { ahead, aloft, apart, lying, open, settle, shot, stops, towards, turnTo, walk } from './bodies';
import { AIRBORNE, ARMS, BANG, BLADES, COUNTER, GUNS, HEAD, LOCK, POUCH, RAID, RECALL, SHOT, SHOTS, STRIKE, WAKE } from './feel';
import { BOSSES, DUEL, OUTLAW, rally, RIDERS, ROAD, stout, TAM } from './bandits';
import { fallen } from './boss';
import { beaten, facing, noDuel, stranger } from './duel';
import { company, sought } from './company';
import { caught, off, quiet, shove, wrong } from './crime';
import { act, BODY, bury, dig, live, place, rouse } from './folk';
import { clearRoad } from './holdup';
import { brawl, startle } from './rob';
import { pass } from './loot';
import { mended } from './heist';
import { alarm, clearWagon, ours } from './wagon';
import { newDay } from './jobs';
import { dismount, horseOf } from './horse';
import { charge, LAW, recall, seals, tidings, victim } from './law';
import { overnight } from './raid';
import { hallAt, outside } from './halls';
import { fill } from './rooms';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { beyond, footing, NORTH, placeAt, START, townOf, TOWNS } from './town';
import { scare, strike } from './wild';
import { type Bandit, type Body, clamp, FIRST, type Folk, type InputFrame, type Person, type Player, STEP, type World, wrap } from './types';

/** Wounds a player can take, and arrows to start with. */
export const WHOLE = 10, QUIVER = 12;
/** How many arrows they can carry. */
export const room = (p: Player) => (p.kit.quiver ? 50 : 30);
export const pouch = (p: Player) => (p.kit.pouch ? POUCH : SHOTS);
/** Seconds it takes to load a gun. */
export const ramming = (p: Player, kind: 'pistol' | 'long') => GUNS[kind].reload * (p.kit.lock ? LOCK : 1);
const isPlayer = (o: Person): o is Player => 'purse' in o;
/** Everybody a blade could reach. */
export const others = (w: World): Folk[] => [...w.folk, ...w.bandits, ...w.law].filter((f) => !f.inside && !f.dead);
/** Friends, if they have agreed to fight. */
export const rivals = (w: World, p: Player): Player[] => (w.feud ? w.players.filter((q) => q !== p && !q.dead && !q.stocks) : []);
export const foe = (w: World, p: Player, f: Folk) => f.trade === 'bandit' || (f.mode === 'stand' && f.chat === p.id) || (sought(w, p) && w.cry.blood > 0 && f.mode === 'chase');

export function makePlayer(id: number, look: number): Player {
  return {
    id, look, x: START.x, z: START.z, px: START.x, pz: START.z, facing: START.facing, pf: START.facing, speed: 0, gone: 0, up: 0, vy: 0, name: 'You', act: 'none', t: 0, grit: 5, stun: 0, horse: 0, said: '', sayT: 0,
    hp: WHOLE, calm: 99, keg: 0, door: 0, work: 0, noise: 0, loud: 0, arm: 'sword', out: false, cool: 0, dead: 0, purse: 12, offer: null, hold: 0, held: 0, stocks: 0, term: 0, times: 0, slip: 0, spared: 0, heal: 0, kit: { lantern: false, quiver: false, saddle: false, pouch: false, lock: false }, jobs: [], heard: 0, arrows: QUIVER, venison: 0, pull: 0, ay: 0, ap: 0, shot: SHOT, loaded: { pistol: GUNS.pistol.holds, long: GUNS.long.holds }, load: 0, aim: false, hip: 0, kick: 1, want: 0, roll: 0, wind: 0, guard: 0, rx: 0, rz: 0, vx: 0, vz: 0, swing: 0, more: false, cut: 0, warned: 0, price: [0, 0], news: [], stared: 0, masked: false, veiled: 0, sack: [], mark: 0, told: false, loot: [], deeds: { folk: 0, bandits: 0, victim: '' }, by: '',
  };
}

/** What is in their hand, or nothing. */
export const holding = (p: Player) => (p.out ? p.arm : 'none');
export const gunOf = (p: Player) => (p.out && (p.arm === 'pistol' || p.arm === 'long') ? p.arm : null);
/** Nothing can touch them just now. */
export const slippery = (o: Person) => isPlayer(o) && (o.roll > 0 || o.guard > 0);

/** A wound. `by` is whoever dealt it, or wherever the arrow came from. `head` is for the marker, and `hush` keeps the rest of a camp from hearing. */
export function wound(w: World, o: Person, by: { id: number; x: number; z: number; name: string }, harm: number, push: number, stun: number, noise = 10, head = false, hush = false) {
  if (o.dead || (isPlayer(o) && o.stocks > 0) || slippery(o)) return;
  if (isPlayer(o) && facing(w, o)) { if (w.duel.stage === 'draw' && by.id === stranger(w).id) beaten(w, o); return; }
  const p = w.players.find((q) => q.id === by.id), a = towards(by, o), f = isPlayer(o) ? null : (o as Folk), law = !!f && f.trade !== 'bandit', wasDown = lying(o);
  // Raiders have a limit, even if they do not know it. And whoever hurts one of them has helped.
  const R = w.raid; if (law && by.id >= OUTLAW && by.id < LAW && R.stage !== 'none') { harm *= RAID.soft; if (R.slain >= RAID.dead) harm = Math.min(harm, Math.max(0, o.hp - 1)); else if (harm >= o.hp) R.slain++; } if (p && f?.trade === 'bandit' && R.stage !== 'none' && (f as Bandit).camp === RIDERS && !R.helped.includes(p.id)) R.helped.push(p.id);
  // One stray shot in a crowd is never a murder, while there are raiders in it.
  if (p && law && f!.id < LAW && !w.cry.on && amid(w, p) && o.hp > 2) harm = Math.min(harm, o.hp - 1);
  // The guards on the gold do not wait to be introduced.
  if (p && f && ours(f)) alarm(w, p);
  o.hp -= harm; o.calm = 0; note(w, 'cut', o, harm, String(by.id));
  if (p) note(w, 'hit', o, (head ? 2 : 1) + (o.hp <= 0 ? 2 : 0), String(p.id));
  // Up to two seals the reeve's men want you alive, and stop when you do.
  if (isPlayer(o) && o.hp <= 0 && w.cry.on && sought(w, o) && seals(w) < 3 && w.folk.some((q) => q.id === by.id && q.trade === 'reeve')) { o.hp = 1; caught(w, o); return; }
  if (o.hp <= 0) shove(o, a, push * 1.5);
  if (f && f.trade === 'bandit' && !hush) rally(w, f as Bandit, p);
  if (o.hp <= 0) { slay(w, o, by.name); if (BOSSES[o.id]) fallen(w, f as Bandit, p); if (p && f && !law && !hush && !w.bandits.some((b) => !b.dead && !b.inside && (b.mode === 'chase' || b.mode === 'rob'))) note(w, 'last', o, 1, String(p.id)); if (p && f) { if (law) { p.deeds.folk++; p.deeds.victim = f.name; if (wrong(w, p, 'murder', 4, noise, f.id)) { const c = w.cry; c.blood = 2; c.kills += f.trade === 'reeve' ? 2 : f.trade === 'guard' ? 0.5 : 1; charge(w, p, victim(f.trade)); } } else p.deeds.bandits++; } return; }
  // A blow that has already started comes through a light cut. A heavy one stops it.
  if (o.id === TAM && stun < 1) push *= 0.3;
  if (f && f.act === 'strike' && f.t > 0.06 && stun < (o.id === TAM ? 1 : 0.6)) { /* they grit their teeth */ } else if (!o.horse) {
    if (f) { const was = f.mode; rouse(f); if (f.trade === 'bandit' || f.id >= LAW) f.mode = was; }
    if (!busy(o)) shove(o, a, push);
    // Somebody in the middle of a swing finishes it, if it is you. That is what makes it feel quick.
    if (!busy(o)) { o.stun = Math.max(o.stun, stun); o.speed = 0; if (!wasDown) { o.act = 'hurt'; o.t = 0; } else act(o, 'down'); }
  }
  // Nobody counts bruises while the town is being robbed.
  if (p && f && law && f.id < LAW && !w.cry.on && amid(w, p)) { say(w, f, line(w, 'mine'), true); return; }
  // In the thick of a fight with bandits, one slip is an accident.
  if (p && f && law && f.id < LAW && p.spared <= 0 && !w.cry.on && w.bandits.some((b) => !b.dead && b.mode === 'chase' && apart(b, p) < 15)) { p.spared = 480; f.wary = 120; say(w, f, 'Mind that thing! I am on your side!', true); note(w, 'note', p, 0, 'An accident, they decide. This once'); return; }
  if (p && f?.trade === 'fence') { if (f.mode !== 'stand') brawl(w, p, f); return; }
  if (p && f && law) { say(w, f, line(w, 'hurt'), true); if (wrong(w, p, 'blood', 2, noise)) w.cry.blood = Math.max(1, w.cry.blood); }
}

/** In a town with raiders in it. */
const amid = (w: World, p: Player) => { const R = w.raid, c = TOWNS[R.town]; return R.stage !== 'none' && R.stage !== 'warn' && Math.hypot(p.x - c.x, p.z - c.z) < 85; };
const busy = (o: Person) => isPlayer(o) && (o.act === 'slash' || o.act === 'stab' || o.act === 'butt' || o.aim || o.hip > 0);
function slay(w: World, o: Person, by: string) {
  if (o.horse) dismount(w, o); act(o, 'dead'); o.t = 0; o.dead = STEP; o.hp = 0; o.stun = o.speed = o.sayT = 0; note(w, 'slain', o);
  if (isPlayer(o)) { o.held = o.pull = o.cut = o.load = o.hip = o.roll = 0; o.aim = false; o.by = by; o.offer = null; return; }
  const f = o as Folk; f.mode = 'live'; f.knows = f.there = false; f.hear = f.wary = f.chatT = 0; f.way = []; f.back = f.trade === 'bandit' ? range(w, 900, 1500) : range(w, 480, 960);
}

const sharp = (p: Player) => (p.out && p.arm === 'knife' ? BLADES.knife : BLADES.sword), edged = (p: Player) => p.out && (p.arm === 'knife' || p.arm === 'sword');
/** They have no idea you are there. */
const unaware = (f: Folk, p: Player) => f.mode === 'live' && !f.knows && f.hear <= 0 && f.chat !== p.id && !ahead(f, p, 1.75) && p.speed < 3.4;
/** The edge arrives: everybody in front of you, or on either side if you are riding. */
function cleave(w: World, p: Player) {
  const b = sharp(p), n = p.swing, knife = b === BLADES.knife, reach = p.horse ? b.reach + 0.5 : b.reach + (n === 2 ? 0.2 : 0), wide = p.horse ? 2.2 : b.wide; note(w, knife ? 'stab' : 'slash', p, n);
  const hit = others(w).filter((f) => apart(p, f) < reach && ahead(p, f, wide) && open(p.x, p.z, f.x, f.z)).sort((x, y) => apart(p, x) - apart(p, y));
  for (const f of knife ? hit.slice(0, 1) : hit) {
    if (knife && !p.horse && !lying(f) && unaware(f, p)) { wound(w, f, p, 99, 0.1, 0, 0, false, true); continue; } // One, from behind, and nobody hears it.
    wound(w, f, p, p.horse ? 3 : b.harm[n], p.horse ? 1.2 : b.push[n], b.stun[n], b.noise);
  }
  for (const q of rivals(w, p)) if (apart(p, q) < reach && ahead(p, q, wide) && open(p.x, p.z, q.x, q.z)) wound(w, q, p, p.horse ? 3 : b.harm[n], p.horse ? 1.2 : b.push[n], b.stun[n], b.noise);
  for (const d of [...w.deer, ...w.dogs]) if (!d.dead && apart(p, d) < reach + 0.3 && ahead(p, d, wide)) strike(w, d, 3, p.id);
}
/** Turn to whoever means you harm. Anybody else has to be right in front, so that bystanders are never picked out for you. */
export function square(w: World, p: Player, reach: number) {
  const f = others(w).filter((q) => apart(p, q) < reach && Math.abs(wrap(towards(p, q) - p.facing)) < (foe(w, p, q) ? 1.7 : 0.6)).sort((a, b) => +foe(w, p, b) - +foe(w, p, a) || apart(p, a) - apart(p, b))[0]; if (f) p.facing = towards(p, f); return f;
}
function swing(w: World, p: Player, n: number, f: InputFrame) {
  act(p, p.arm === 'knife' ? 'stab' : 'slash'); p.t = 0; p.swing = n; p.more = false; p.want = 0; face(p, f); square(w, p, p.arm === 'knife' ? 2.6 : 2.9);
}
/** Blows go where you are looking, unless you are walking somewhere else. */
export function face(p: Player, f: InputFrame) { if (Math.hypot(f.mx, f.mz) > 0.3 && !f.aim) p.facing = Math.atan2(f.mx, f.mz); else if (f.yaw !== undefined) p.facing = f.yaw; }
/** Swinging a sword, or a knife. True while it keeps you busy. */
export function blade(w: World, p: Player, f: InputFrame): boolean {
  const b = sharp(p), at = p.act === 'slash' || p.act === 'stab', press = f.hit || f.fire;
  if (at) {
    if (press) p.more = true; if (p.t >= b.land && p.t - STEP < b.land) cleave(w, p);
    if (p.t < b.secs * 0.45) { p.x += Math.sin(p.facing) * STEP * b.step; p.z += Math.cos(p.facing) * STEP * b.step; settle(p); }
    if (p.t >= b.secs && p.more && p.swing < 2) swing(w, p, p.swing + 1, f); else if (p.t >= b.secs + b.rest[p.swing]) { act(p, 'none'); if (p.more) p.want = RECALL; }
  } else if (edged(p) && (press || p.want > 0) && p.act !== 'draw') swing(w, p, 0, f);
  return p.act === 'slash' || p.act === 'stab';
}
/** The same from the saddle: one wide cut at a time. */
export function sabre(w: World, p: Player, f: InputFrame) {
  if (p.cut > 0) { const was = p.cut; p.cut = Math.max(0, p.cut - STEP); if (was > 0.24 && p.cut <= 0.24) { p.swing = 0; cleave(w, p); } } else if (edged(p) && (f.hit || f.fire)) p.cut = 0.4;
}
export function sheathe(w: World, p: Player, on = !p.out) { p.out = on; p.load = p.pull = p.hip = p.want = 0; note(w, 'steel', p, p.out ? 1 : 0.5); if (!p.horse) act(p, 'draw'); }
/** Something from the wheel. */
export function pick(w: World, p: Player, i: number) {
  const a = ARMS[i]; if (a === undefined || a === holding(p)) return; if (a === 'none') { sheathe(w, p, false); return; } p.arm = a; p.out = false; sheathe(w, p, true);
}

/** Somebody is about to hit you, and it can be seen. */
export const coming = (w: World, p: Player) => others(w).filter((f) => f.act === 'strike' && f.t >= STRIKE.flash && f.t < STRIKE.land && apart(p, f) < COUNTER.reach && open(p.x, p.z, f.x, f.z)).sort((a, b) => b.t - a.t)[0];
/** Knock the blow aside and give one back. True if there was one to answer. */
export function counter(w: World, p: Player): boolean {
  const f = coming(w, p); if (!f) return false; const a = holding(p);
  p.facing = towards(p, f); p.guard = COUNTER.safe; p.held = p.want = p.load = 0; p.swing = 2; p.more = false; note(w, 'counter', f, 1, String(p.id));
  // The pose has already struck, so that it does not land a second time.
  act(p, a === 'sword' ? 'slash' : a === 'knife' ? 'stab' : a === 'none' ? 'punch' : 'butt'); p.t = 0.13; act(f, 'hurt'); f.t = 0;
  for (const o of others(w)) if (o !== f && foe(w, p, o)) { o.cool = Math.max(o.cool, 0.45); if (o.act === 'strike' && o.t < STRIKE.land) o.t = Math.min(o.t, 0.02); }
  if (COUNTER.harm[a]) wound(w, f, p, COUNTER.harm[a], 1.1, 1.3); else { shove(f, p.facing, 0.9); f.grit -= 2; f.stun = 1.4; f.speed = 0; note(w, 'thud', f, 1); if (f.trade === 'bandit') rally(w, f as Bandit, p); if (f.grit <= 0) { act(f, 'down'); f.stun = 12; note(w, 'fall', f); } } return true;
}

const flight = (power: number) => 24 + 20 * power;
const hand = (p: Person) => footing(p.x, p.z) + p.up + (p.horse ? 2.35 : 1.45);
/** Point at somebody, allowing for the drop and for where they are going. */
function lead(from: Person, to: Body & { horse?: number }, v: number, g = 9.8): [number, number] {
  const d0 = apart(from, to), t = d0 / v, x = to.x + Math.sin(to.facing) * to.speed * t, z = to.z + Math.cos(to.facing) * to.speed * t, d = Math.max(0.5, Math.hypot(x - from.x, z - from.z));
  return [Math.atan2(x - from.x, z - from.z), Math.atan2(footing(x, z) + (to.horse ? 2 : 1.1) - hand(from) + (g / 2) * (d / v) ** 2, d)];
}
export function loose(w: World, p: Person, yaw: number, pitch: number, v: number, harm: number, ball?: { push: number; stun: number }) {
  const flat = Math.cos(pitch) * v; w.arrows.push({ x: p.x + Math.sin(yaw) * 0.45, y: hand(p), z: p.z + Math.cos(yaw) * 0.45, vx: Math.sin(yaw) * flat, vy: Math.sin(pitch) * v, vz: Math.cos(yaw) * flat, harm, by: p.id, name: p.name, rest: 0, ball: !!ball, push: ball?.push ?? 0.25, stun: ball?.stun ?? 0.35 }); if (w.arrows.length > 40) w.arrows.splice(0, 1); if (!ball) note(w, 'loose', p);
}
/** Balls hardly drop. */
const FALL = 3;
/** Where the thing in your hand is pointed: where you look, or at somebody, if you asked for help or cannot look. */
function point(w: World, p: Player, f: InputFrame, v: number, g: number) {
  const { yaw } = f; if (yaw === undefined || f.seek) {
    const near = (q: Body) => (yaw === undefined ? apart(p, q) + +!ahead(p, q, 1.6) * 12 : Math.abs(wrap(towards(p, q) - yaw))), ok = (q: Body, far: number, wide: number) => apart(p, q) < far && (yaw === undefined ? wide === 0 || ahead(p, q, wide) : near(q) < 0.26);
    const foes = others(w).filter((q) => foe(w, p, q) && ok(q, 45, 0) && shot(p, q)).sort((a, b) => near(a) - near(b))[0], prey: Body | undefined = foes ?? w.deer.filter((d) => !d.dead && ok(d, 45, 1.2)).sort((a, b) => near(a) - near(b))[0];
    if (prey) { [p.ay, p.ap] = lead(p, prey, v, g); return; } if (yaw === undefined) { p.ay = p.facing; p.ap = 0.05; return; }
  }
  p.ay = yaw; p.ap = clamp(f.pitch ?? 0, -1.2, 1.2);
}
/** A gun has gone off. Everybody has an opinion about it. */
function bang(w: World, p: Player, big: boolean) {
  note(w, 'bang', p, big ? 2 : 1); scare(w, p.x, p.z, WAKE); startle(w, p);
  for (const b of w.bandits) if (!b.dead && !b.inside && b.camp !== DUEL && b.mode === 'live' && apart(b, p) < WAKE) rally(w, b, p);
  if (w.cry.on) return; for (const f of w.folk) if (!f.dead && !f.inside && !f.horse && f.mode === 'live' && f.stun <= 0 && f.trade !== 'reeve' && f.trade !== 'fence' && apart(f, p) < BANG && (!f.bold || apart(f, p) < 9)) { rouse(f); f.mode = 'flee'; f.modeT = range(w, 1.6, 3.4); if (f.sayT <= 0 && nextRandom(w) < 0.3) say(w, f, line(w, 'bang'), true); }
}
/** Bows and guns: aiming, firing with or without it, and loading. True while you stand square to where it points. */
export function ranged(w: World, p: Player, f: InputFrame): boolean {
  p.hip = Math.max(0, p.hip - STEP); p.kick = Math.min(1, p.kick + STEP); p.aim = !!f.aim; const kind = gunOf(p), held = p.out && p.arm === 'bow';
  if (!kind && !held) { p.pull = p.load = 0; if (p.aim && f.yaw !== undefined) { p.ay = f.yaw; p.ap = f.pitch ?? 0; } return false; }
  if (f.fire) p.want = RECALL; const go = p.want > 0;
  if (held) {
    const k = p.aim ? clamp(p.pull / 0.7, 0.3, 1) : 0.6; if (p.aim || go) point(w, p, f, flight(k), 9.8);
    if (p.aim && p.cool <= 0 && p.arrows > 0) { if (p.pull <= 0) note(w, 'pull', p); p.pull += STEP; } else p.pull = 0;
    if (!go || p.cool > 0 || (p.aim && p.arrows > 0 && p.pull < 0.16)) return p.aim || p.hip > 0;
    p.want = 0; if (p.arrows <= 0) { p.cool = 0.5; note(w, 'click', p, 0, 'No arrows left'); return p.aim; }
    const off = p.aim ? 0 : 0.02 + p.speed * 0.006 + (aloft(p) ? AIRBORNE : 0); loose(w, p, p.ay + range(w, -off, off), p.ap + range(w, -off, off) * 0.6, flight(k), 2 + 3 * k); p.arrows--; p.cool = p.aim ? 0.25 : 0.5; p.pull = 0; p.hip = 0.4; p.kick = 0; return true;
  }
  const g = GUNS[kind!]; if (p.aim || go) point(w, p, f, g.speed, FALL);
  if (p.load > 0) { p.load -= STEP; if (go && p.loaded[kind!] > 0) p.load = 0; else if (p.load <= 0) { const n = Math.min(g.holds - p.loaded[kind!], p.shot); p.load = 0; p.loaded[kind!] += n; p.shot -= n; note(w, 'ready', p); } }
  else if (p.shot > 0 && p.cool <= 0 && p.loaded[kind!] < g.holds && (f.reload || !p.loaded[kind!])) { p.load = ramming(p, kind!); note(w, 'ram', p, kind === 'long' ? 2 : 1); }
  if (go && p.cool <= 0 && p.load <= 0) {
    p.want = 0; if (!p.loaded[kind!]) { p.cool = 0.35; note(w, 'click', p, 1, p.shot ? '' : 'No shot left'); return p.aim; }
    const off = (p.aim ? g.aimed : g.hip) + p.speed * g.run * (p.aim ? 0.4 : 1) + (aloft(p) ? AIRBORNE : 0); loose(w, p, p.ay + range(w, -off, off), p.ap + range(w, -off, off), g.speed, g.harm, g); p.loaded[kind!]--; p.cool = g.wait; p.hip = 0.45; p.kick = 0; bang(w, p, kind === 'long');
  }
  return p.aim || p.hip > 0;
}

/** Anybody else with a weapon: they show it coming, and then it comes. True while they are at it. */
export function assail(w: World, f: Folk, p: Person, reach: number, harm: number, push: number, stun = 0.16): boolean {
  if (f.act === 'strike') {
    walk(f, 0, 0, 0); if (f.t < STRIKE.land - 0.06) turnTo(f, towards(f, p), 7); else if (f.t < STRIKE.land + 0.02 && apart(f, p) > 1.1) { f.x += Math.sin(f.facing) * STEP * 5; f.z += Math.cos(f.facing) * STEP * 5; settle(f); }
    if (f.t >= STRIKE.flash && f.t - STEP < STRIKE.flash) note(w, 'glint', f);
    if (f.t >= STRIKE.land && f.t - STEP < STRIKE.land) { note(w, 'slash', f); if (!aloft(p) && apart(f, p) < reach + 0.35 && ahead(f, p, 0.9) && open(f.x, f.z, p.x, p.z)) { const was = p.hp; wound(w, p, f, harm, push, stun); if (push > 2 && isPlayer(p) && !p.dead && p.hp < was) { if (p.horse) dismount(w, p); p.vy = 3.2; } } }
    if (f.t > STRIKE.done) { act(f, 'none'); f.cool = range(w, 0.35, 0.95); } return true;
  }
  if (apart(f, p) > reach || p.dead) return false;
  if (f.cool <= 0) { f.out = true; act(f, 'strike'); f.t = 0; } else { act(f, 'none'); turnTo(f, towards(f, p), 9); walk(f, 0, 0, 0); } return true;
}
/** An archer. True while they are at it. */
export function snipe(w: World, f: Folk, p: Person): boolean {
  if (f.act !== 'aim') { if (f.cool > 0) return false; act(f, 'aim'); f.t = 0; note(w, 'pull', f); }
  walk(f, 0, 0, 0); turnTo(f, towards(f, p), 6); if (f.t < 0.95) return true;
  const v = 30, [yaw, pitch] = lead(f, p, v), off = 0.035 + p.speed * 0.006; loose(w, f, yaw + range(w, -off, off), pitch + range(w, -off, off) * 0.6, v, 2); act(f, 'none'); f.cool = range(w, 1.3, 2.4); return true;
}

export function stepArrows(w: World) {
  if (!w.arrows.length) return;
  for (const a of w.arrows) {
    if (a.rest < 0) continue;
    if (a.rest > 0) {
      a.rest = Math.max(-1, a.rest - STEP) || -1; const p = w.players.find((q) => !q.dead && !q.stocks && q.arrows < room(q) && Math.hypot(q.x - a.x, q.z - a.z) < 1.1); if (p && a.rest < 89) { p.arrows++; a.rest = -1; note(w, 'note', p, 1, 'Took back an arrow'); } continue;
    }
    const x = a.x + a.vx * STEP, y = a.y + a.vy * STEP, z = a.z + a.vz * STEP, dx = x - a.x, dz = z - a.z, l2 = dx * dx + dz * dz || 1e-9; a.vy -= (a.ball ? FALL : 9.8) * STEP;
    let hit: Person | null = null, best = 2, head = false;
    // The two in a duel can only hit each other. Everybody else has seen one before, and is behind something.
    const two = w.duel.stage === 'draw' && (a.by === w.duel.who || a.by === stranger(w).id);
    for (const o of [...w.players.filter((q) => !q.dead && !q.stocks), ...others(w)]) {
      if (!w.feud && a.by < FIRST && isPlayer(o)) continue;
      if (two && o.id !== w.duel.who && o.id !== stranger(w).id) continue;
      if (o.id === a.by || (a.by >= 700 && o.id >= 700) || (a.by >= LAW && !isPlayer(o)) || slippery(o)) continue; const t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / l2, 0, 1), up = a.y + (y - a.y) * t - footing(o.x, o.z) - o.up, low = lying(o);
      if (t < best && Math.hypot(o.x - a.x - dx * t, o.z - a.z - dz * t) < (o.horse ? 0.6 : 0.42) && up > (o.horse ? 0.9 : 0) && up < (o.horse ? 2.9 : low ? 0.5 : 1.9)) { best = t; hit = o; head = !isPlayer(o) && !low && up > (o.horse ? 2.9 : 1.9) - HEAD.tall; }
    }
    if (!hit) {
      const d = [...w.deer, ...w.dogs].find((q) => { if (q.dead || (a.by >= LAW && q.id >= LAW)) return false; const t = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / l2, 0, 1), up = a.y + (y - a.y) * t - footing(q.x, q.z); return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t) < 0.6 && up > 0 && up < 1.5; });
      if (d) { strike(w, d, a.harm, a.by); if (w.players.some((q) => q.id === a.by)) note(w, 'hit', d, d.dead ? 3 : 1, String(a.by)); if (a.ball) { a.rest = -1; continue; } a.x = d.x + dx * 0.6; a.z = d.z + dz * 0.6; a.y = footing(a.x, a.z) + 0.06; a.vy = -3; a.rest = nextRandom(w) < 0.6 ? 90 : -1; continue; }
    }
    if (hit && open(a.x, a.z, hit.x, hit.z)) { const from = { id: a.by, x: a.x - a.vx, z: a.z - a.vz, name: a.name }; wound(w, hit, from, a.harm * (head ? HEAD.times : 1), a.push, a.stun, a.ball ? BANG : 5, head); if (a.ball) { a.rest = -1; continue; } a.x = hit.x + dx * 0.6; a.z = hit.z + dz * 0.6; a.y = footing(a.x, a.z) + 0.06; a.vy = -3; a.rest = nextRandom(w) < 0.6 ? 90 : -1; continue; }
    if (!open(a.x, a.z, x, z) || stops(x, z, y - footing(x, z))) { a.rest = a.ball ? -1 : 90; note(w, 'stuck', a, a.ball ? 1.4 : 1); continue; }
    a.x = x; a.y = y; a.z = z; if (y <= footing(x, z) + 0.05) { a.y = footing(x, z) + 0.1; a.rest = a.ball ? -1 : 90; note(w, 'stuck', a, a.ball ? 1 : 0.4); } else if (beyond(x, z) > 20) a.rest = -1;
  }
  w.arrows = w.arrows.filter((a) => a.rest >= 0);
}

/** Everything that happens between now and breakfast. `all` puts the horses back too, and otherwise yours stays where you left her. */
export function morning(w: World, all: boolean) {
  recall(w); for (const f of w.folk) if (!f.dead && f.z > NORTH) { f.up = 0; f.post = -1; } for (const f of w.folk) if (f.horse) dismount(w, f);
  for (const h of w.horses) if (!w.players.some((p) => p.horse === h.id || (!all && p.id === h.owner))) { h.x = h.px = h.hx; h.z = h.pz = h.hz; h.facing = h.pf = h.hf; h.speed = 0; h.mode = 'wait'; h.way = []; }
  const night = (7.4 - w.sky.hour + 24) % 24; if (w.sky.rate || !all) w.sky.hour = 7.4; w.cry = quiet(); w.arrows = []; w.thrown = [];
  for (const f of w.folk) if (f.dead) { if (!f.inside) bury(w, f); f.back = Math.max(f.back - night * 20, 200); } // Nobody walks in to take over from the dead before breakfast is over.
  for (const f of w.folk) if (!f.dead) { live(f); f.knows = false; f.hear = f.stun = f.sayT = 0; f.hp = BODY[f.trade] ?? 4; f.wary = f.stage = f.knew = 0; f.spot = -1; }
  for (const f of w.folk) if (!f.dead) place(w, f); for (const p of w.players) { const h = hallAt(p); if (h) fill(w, h); }
  for (const b of w.bandits) { b.back -= b.dead ? night * 20 : 0; if (b.dead || b.camp === ROAD || b.camp === RIDERS || b.camp === DUEL) b.inside = true; b.mode = 'live'; b.modeT = 0; b.out = false; b.stun = 0; if (!b.dead) { b.act = 'none'; b.hp = stout(b); } }
  overnight(w, night * 20); pass(w, night * 20); w.chests = w.chests.map((n) => Math.max(0, n - night * 20)); mended(w, night * 20); clearWagon(w); for (const v of w.vaults) v.keg = v.fuse = 0; for (const p of w.players) { p.mark = 0; p.loot = []; } w.holdup = clearRoad(); w.duel = noDuel(w.duel.day); w.quiet = w.quiet.map((q) => Math.max(0, q - night * 20)); for (const p of w.players) tidings(w, p, night * 20); for (const q of w.packs) q.left -= night * 20; for (const n of w.nuggets) n.back -= n.back > 0 ? night * 20 : 0; newDay(w);
}

/** The end of one stranger and the arrival of the next, some time the following morning. */
export function another(w: World, p: Player, taken: boolean) {
  const where = placeAt(p.x, p.z), at = /^[A-Z]/.test(where) && !/^(The|Back) /.test(where) ? `at ${where}` : `by ${where.replace(/^The /, 'the ').replace(/^Back/, 'the back')}`;
  const s = taken ? `Taken for the murder of ${p.deeds.victim}. The town does not wait long over such things.` : `Killed by ${p.by}, ${at}.`;
  w.tale = p.deeds.folk ? { kind: 'murder', victim: p.deeds.victim } : p.deeds.bandits > 2 ? { kind: 'hero', victim: '' } : { kind: 'none', victim: '' };
  if (p.horse) dismount(w, p); p.jobs = []; dig(w, p.name === 'You' ? 'A stranger' : p.name, townOf(p.x, p.z));
  // A friend who is still on their feet does not lose the night.
  if (company(w)) { off(w, p, 'caught'); w.events.pop(); } else morning(w, true);
  // What they had stays where they fell, unless the law has it. Two days, and then somebody else has been past.
  if (!taken && (p.purse || p.venison || p.arrows || Object.values(p.kit).some(Boolean))) w.packs.push({ owner: p.id, x: outside(p).x, z: outside(p).z, purse: p.purse, arrows: p.arrows, shot: p.shot, venison: p.venison, kit: { ...p.kit }, left: 960 });
  const fresh = { ...makePlayer(p.id, p.look + 1), name: p.name }; for (const q of w.players) if (q !== p && Math.hypot(q.x - fresh.x, q.z - fresh.z) < 1) fresh.x += 1.2; Object.assign(p, fresh); p.px = p.x; note(w, 'died', p, taken ? 1 : 0, s);
}
/** Mend slowly, once nobody has cut you for a while. */
export function mend(o: Person, whole: number) { o.calm += STEP; if (o.cool > 0) o.cool = Math.max(0, o.cool - STEP); if (o.calm > 6 && o.hp < whole) o.hp = Math.min(whole, o.hp + STEP * 0.6); }
export const riding = (w: World, p: Person) => horseOf(w, p.horse);
