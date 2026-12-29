/** Steel and arrows: who they reach, what they do, and what happens to the dead. */
import { ahead, aloft, apart, lying, open, settle, shot, stops, towards, turnTo, walk } from './bodies';
import { rally, stout } from './bandits';
import { quiet, wrong } from './crime';
import { act, BODY, bury, dig, live, place, rouse } from './folk';
import { newDay } from './jobs';
import { dismount, horseOf } from './horse';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { EDGE, footing, placeAt, START } from './town';
import { strike } from './wild';
import { type Bandit, type Body, clamp, type Folk, type InputFrame, type Person, type Player, STEP, type World, wrap } from './types';

/** Wounds a player can take, seconds in a swing, when in it the edge arrives, and arrows to start with. */
export const WHOLE = 10, SWING = 0.3, LAND = 0.1, QUIVER = 12;
/** How many arrows they can carry. */
export const room = (p: Player) => (p.kit.quiver ? 50 : 30);
const isPlayer = (o: Person): o is Player => 'purse' in o;
/** Everybody a blade could reach. */
export const others = (w: World): Folk[] => [...w.folk, ...w.bandits].filter((f) => !f.inside && !f.dead);
export const foe = (w: World, p: Player, f: Folk) => f.trade === 'bandit' || (w.cry.who === p.id && w.cry.blood > 0 && f.mode === 'chase');

export function makePlayer(id: number, look: number): Player {
  return {
    id, look, x: START.x, z: START.z, px: START.x, pz: START.z, facing: START.facing, pf: START.facing, speed: 0, gone: 0, up: 0, vy: 0, name: 'You', act: 'none', t: 0, grit: 5, stun: 0, horse: 0, said: '', sayT: 0,
    hp: WHOLE, calm: 99, arm: 'sword', out: false, cool: 0, dead: 0, purse: 12, offer: null, hold: 0, held: 0, stocks: 0, term: 0, times: 0, slip: 0, spared: 0, heal: 0, kit: { lantern: false, quiver: false, saddle: false }, jobs: [], heard: 0, arrows: QUIVER, venison: 0, pull: 0, ay: 0, ap: 0, swing: 0, more: false, cut: 0, warned: 0, deeds: { folk: 0, bandits: 0, victim: '' }, by: '',
  };
}

/** A wound. `by` is whoever dealt it, or wherever the arrow came from. */
export function wound(w: World, o: Person, by: { id: number; x: number; z: number; name: string }, harm: number, push: number, stun: number, noise = 10) {
  if (o.dead || (isPlayer(o) && o.stocks > 0)) return;
  const p = w.players.find((q) => q.id === by.id), a = towards(by, o), f = isPlayer(o) ? null : (o as Folk), law = !!f && f.trade !== 'bandit', wasDown = lying(o);
  o.hp -= harm; o.calm = 0; note(w, 'cut', o, harm, String(by.id));
  if (f && f.trade === 'bandit') rally(w, f as Bandit, p);
  if (o.hp <= 0) { slay(w, o, by.name); if (p && f) { if (law) { p.deeds.folk++; p.deeds.victim = f.name; if (wrong(w, p, 'murder', 4, noise, f.id)) w.cry.blood = 2; } else p.deeds.bandits++; } return; }
  // A blow that has already started comes through a light cut. A heavy one stops it.
  if (f && f.act === 'strike' && f.t > 0.06 && stun < 0.6) { /* they grit their teeth */ } else if (!o.horse) {
    if (f) { const was = f.mode; rouse(f); if (f.trade === 'bandit') f.mode = was; }
    o.x += Math.sin(a) * push; o.z += Math.cos(a) * push; settle(o);
    // Somebody in the middle of a swing finishes it, if it is you. That is what makes it feel quick.
    if (!(isPlayer(o) && (o.act === 'slash' || o.pull > 0))) { o.stun = Math.max(o.stun, stun); o.speed = 0; if (!wasDown) { o.act = 'hurt'; o.t = 0; } else act(o, 'down'); }
  }
  // In the thick of a fight with bandits, one slip is an accident.
  if (p && f && law && p.spared <= 0 && !w.cry.on && w.bandits.some((b) => !b.dead && b.mode === 'chase' && apart(b, p) < 15)) { p.spared = 480; f.wary = 120; say(w, f, 'Mind that thing! I am on your side!', true); note(w, 'note', p, 0, 'An accident, they decide. This once'); return; }
  if (p && f && law) { say(w, f, line(w, 'hurt'), true); if (wrong(w, p, 'blood', 2, noise)) w.cry.blood = Math.max(1, w.cry.blood); }
}

function slay(w: World, o: Person, by: string) {
  if (o.horse) dismount(w, o); act(o, 'dead'); o.t = 0; o.dead = STEP; o.hp = 0; o.stun = o.speed = o.sayT = 0; note(w, 'slain', o);
  if (isPlayer(o)) { o.held = o.pull = o.cut = 0; o.by = by; o.offer = null; return; }
  const f = o as Folk; f.mode = 'live'; f.knows = f.there = false; f.hear = f.wary = f.chatT = 0; f.way = []; f.back = f.trade === 'bandit' ? range(w, 900, 1500) : range(w, 480, 960);
}

/** The edge arrives: everybody in front of you, or on either side if you are riding. */
function cleave(w: World, p: Player) {
  const third = p.swing === 2, reach = p.horse ? 2.5 : third ? 2.2 : 2, wide = p.horse ? 2.2 : 1.15; note(w, 'slash', p, p.swing);
  for (const f of others(w)) if (apart(p, f) < reach && ahead(p, f, wide) && open(p.x, p.z, f.x, f.z)) wound(w, f, p, p.horse || third ? 3 : 2, third || p.horse ? 1.2 : 0.35, third ? 0.8 : 0.42);
  for (const d of w.deer) if (!d.dead && apart(p, d) < reach + 0.3 && ahead(p, d, wide)) strike(w, d, 3, p.id);
}
function swing(w: World, p: Player, n: number) {
  act(p, 'slash'); p.t = 0; p.swing = n; p.more = false;
  // Turn to whoever means you harm. Anybody else has to be right in front, so that bystanders are never picked out for you.
  const f = others(w).filter((q) => apart(p, q) < 2.9 && Math.abs(wrap(towards(p, q) - p.facing)) < (foe(w, p, q) ? 2 : 0.6)).sort((a, b) => +foe(w, p, b) - +foe(w, p, a) || apart(p, a) - apart(p, b))[0]; if (f) p.facing = towards(p, f);
}
/** Swinging a sword. True while it keeps you busy. */
export function blade(w: World, p: Player, f: InputFrame): boolean {
  if (p.act === 'slash') {
    if (f.hit) p.more = true; if (p.t >= LAND && p.t - STEP < LAND) cleave(w, p);
    if (p.t < 0.13) { p.x += Math.sin(p.facing) * STEP * 2.6; p.z += Math.cos(p.facing) * STEP * 2.6; settle(p); }
    if (p.t >= SWING && p.more && p.swing < 2) swing(w, p, p.swing + 1); else if (p.t >= SWING + (p.swing === 2 ? 0.2 : 0.1)) act(p, 'none');
  } else if (p.out && f.hit) swing(w, p, 0);
  return p.act === 'slash';
}
/** The same from the saddle: one wide cut at a time. */
export function sabre(w: World, p: Player, f: InputFrame) {
  if (p.cut > 0) { const was = p.cut; p.cut = Math.max(0, p.cut - STEP); if (was > 0.24 && p.cut <= 0.24) { p.swing = 0; cleave(w, p); } } else if (p.out && f.hit) p.cut = 0.4;
}
export function sheathe(w: World, p: Player) { p.out = !p.out; note(w, 'steel', p, p.out ? 1 : 0.5); if (!p.horse) act(p, 'draw'); }

const flight = (power: number) => 24 + 20 * power;
const hand = (p: Person) => footing(p.x, p.z) + p.up + (p.horse ? 2.35 : 1.45);
/** Point at somebody, allowing for the drop and for where they are going. */
function lead(from: Person, to: Body & { horse?: number }, v: number): [number, number] {
  const d0 = apart(from, to), t = d0 / v, x = to.x + Math.sin(to.facing) * to.speed * t, z = to.z + Math.cos(to.facing) * to.speed * t, d = Math.max(0.5, Math.hypot(x - from.x, z - from.z));
  return [Math.atan2(x - from.x, z - from.z), Math.atan2(footing(x, z) + (to.horse ? 2 : 1.1) - hand(from) + 4.9 * (d / v) ** 2, d)];
}
export function loose(w: World, p: Person, yaw: number, pitch: number, v: number, harm: number) {
  const flat = Math.cos(pitch) * v; w.arrows.push({ x: p.x + Math.sin(yaw) * 0.45, y: hand(p), z: p.z + Math.cos(yaw) * 0.45, vx: Math.sin(yaw) * flat, vy: Math.sin(pitch) * v, vz: Math.cos(yaw) * flat, harm, by: p.id, name: p.name, rest: 0 }); if (w.arrows.length > 40) w.arrows.splice(0, 1); note(w, 'loose', p);
}
/** Drawing the bow and letting go. True while it is drawn. */
export function bow(w: World, p: Player, f: InputFrame): boolean {
  if (f.aim && p.cool <= 0) {
    if (p.arrows <= 0) { p.cool = 1.5; note(w, 'note', p, 0, 'No arrows left'); return false; }
    if (p.pull <= 0) note(w, 'pull', p); p.pull += STEP;
    if (f.seek || f.yaw === undefined) {
      const near = others(w).filter((q) => foe(w, p, q) && apart(p, q) < 40 && shot(p, q)).sort((a, b) => apart(p, a) + +!ahead(p, a, 1.6) * 12 - apart(p, b) - +!ahead(p, b, 1.6) * 12)[0];
      const prey: Body | undefined = near ?? w.deer.filter((d) => !d.dead && apart(p, d) < 45 && ahead(p, d, 1.2)).sort((a, b) => apart(p, a) - apart(p, b))[0];
      [p.ay, p.ap] = prey ? lead(p, prey, flight(clamp(p.pull / 0.7, 0.3, 1))) : [p.facing, 0.05];
    } else { p.ay = f.yaw; p.ap = clamp(f.pitch ?? 0, -1.2, 1.2); }
    return true;
  }
  if (p.pull > 0.2) { const k = clamp(p.pull / 0.7, 0.3, 1); loose(w, p, p.ay, p.ap, flight(k), 2 + 3 * k); p.arrows--; p.cool = 0.25; } p.pull = 0; return false;
}

/** Anybody else with a weapon: they show it coming, and then it comes. True while they are at it. */
export function assail(w: World, f: Folk, p: Player, reach: number, harm: number, push: number): boolean {
  if (f.act === 'strike') {
    walk(f, 0, 0, 0); if (f.t < 0.34) turnTo(f, towards(f, p), 7); else if (f.t < 0.4 && apart(f, p) > 1.1) { f.x += Math.sin(f.facing) * STEP * 5; f.z += Math.cos(f.facing) * STEP * 5; settle(f); }
    if (f.t >= 0.38 && f.t - STEP < 0.38) { note(w, 'slash', f); if (!aloft(p) && apart(f, p) < reach + 0.35 && ahead(f, p, 0.9) && open(f.x, f.z, p.x, p.z)) wound(w, p, f, harm, push, 0.16); }
    if (f.t > 0.72) { act(f, 'none'); f.cool = range(w, 0.35, 0.95); } return true;
  }
  if (apart(f, p) > reach || p.dead) return false;
  if (f.cool <= 0) { f.out = true; act(f, 'strike'); f.t = 0; } else { act(f, 'none'); turnTo(f, towards(f, p), 9); walk(f, 0, 0, 0); } return true;
}
/** An archer. True while they are at it. */
export function snipe(w: World, f: Folk, p: Player): boolean {
  if (f.act !== 'aim') { if (f.cool > 0) return false; act(f, 'aim'); f.t = 0; note(w, 'pull', f); }
  walk(f, 0, 0, 0); turnTo(f, towards(f, p), 6); if (f.t < 0.95) return true;
  const v = 30, [yaw, pitch] = lead(f, p, v), off = 0.035 + p.speed * 0.006; loose(w, f, yaw + range(w, -off, off), pitch + range(w, -off, off) * 0.6, v, 2); act(f, 'none'); f.cool = range(w, 1.3, 2.4); return true;
}

export function stepArrows(w: World) {
  if (!w.arrows.length) return;
  for (const a of w.arrows) {
    if (a.rest > 0) {
      a.rest = Math.max(-1, a.rest - STEP) || -1; const p = w.players.find((q) => !q.dead && !q.stocks && q.arrows < room(q) && Math.hypot(q.x - a.x, q.z - a.z) < 1.1); if (p && a.rest < 89) { p.arrows++; a.rest = -1; note(w, 'note', p, 1, 'Took back an arrow'); } continue;
    }
    const x = a.x + a.vx * STEP, y = a.y + a.vy * STEP, z = a.z + a.vz * STEP, dx = x - a.x, dz = z - a.z, l2 = dx * dx + dz * dz || 1e-9; a.vy -= 9.8 * STEP;
    let hit: Person | null = null, best = 2;
    for (const o of [...w.players.filter((q) => !q.dead && !q.stocks), ...others(w)]) {
      if (o.id === a.by || (a.by >= 700 && o.id >= 700)) continue; const t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / l2, 0, 1), up = a.y + (y - a.y) * t - footing(o.x, o.z) - o.up, low = o.act === 'down';
      if (t < best && Math.hypot(o.x - a.x - dx * t, o.z - a.z - dz * t) < (o.horse ? 0.6 : 0.42) && up > (o.horse ? 0.9 : 0) && up < (o.horse ? 2.9 : low ? 0.5 : 1.9)) { best = t; hit = o; }
    }
    if (!hit) {
      const d = w.deer.find((q) => { if (q.dead) return false; const t = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / l2, 0, 1), up = a.y + (y - a.y) * t - footing(q.x, q.z); return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t) < 0.6 && up > 0 && up < 1.5; });
      if (d) { strike(w, d, a.harm, a.by); a.x = d.x + dx * 0.6; a.z = d.z + dz * 0.6; a.y = footing(a.x, a.z) + 0.06; a.vy = -3; a.rest = nextRandom(w) < 0.6 ? 90 : -1; continue; }
    }
    if (hit && open(a.x, a.z, hit.x, hit.z)) { const from = { id: a.by, x: a.x - a.vx, z: a.z - a.vz, name: a.name }; wound(w, hit, from, a.harm, 0.25, 0.35, 5); a.x = hit.x + dx * 0.6; a.z = hit.z + dz * 0.6; a.y = footing(a.x, a.z) + 0.06; a.vy = -3; a.rest = nextRandom(w) < 0.6 ? 90 : -1; continue; }
    if (!open(a.x, a.z, x, z) || stops(x, z, y - footing(x, z))) { a.rest = 90; note(w, 'stuck', a); continue; }
    a.x = x; a.y = y; a.z = z; if (y <= footing(x, z) + 0.05) { a.y = footing(x, z) + 0.1; a.rest = 90; note(w, 'stuck', a, 0.4); } else if (Math.hypot(x, z) > EDGE + 20) a.rest = -1;
  }
  w.arrows = w.arrows.filter((a) => a.rest >= 0);
}

/** Everything that happens between now and breakfast. `all` puts the horses back too, and otherwise yours stays where you left her. */
export function morning(w: World, all: boolean) {
  for (const f of w.folk) if (f.horse) dismount(w, f);
  for (const h of w.horses) if (all || !w.players.some((p) => p.id === h.owner)) { h.x = h.px = h.hx; h.z = h.pz = h.hz; h.facing = h.pf = h.hf; h.speed = 0; h.mode = 'wait'; h.way = []; }
  const night = (7.4 - w.sky.hour + 24) % 24; if (w.sky.rate || !all) w.sky.hour = 7.4; w.cry = quiet(); w.arrows = []; w.thrown = [];
  for (const f of w.folk) if (f.dead) { if (!f.inside) bury(w, f); f.back -= night * 20; }
  for (const f of w.folk) if (!f.dead) { live(f); f.knows = false; f.hear = f.stun = f.sayT = 0; f.hp = BODY[f.trade] ?? 4; f.wary = 0; f.spot = -1; }
  for (const f of w.folk) if (!f.dead) place(w, f);
  for (const b of w.bandits) { b.back -= b.dead ? night * 20 : 0; if (b.dead || b.camp === 2) b.inside = true; b.mode = 'live'; b.modeT = 0; b.out = false; b.stun = 0; if (!b.dead) { b.act = 'none'; b.hp = stout(b); } }
  for (const q of w.packs) q.left -= night * 20; for (const n of w.nuggets) n.back -= n.back > 0 ? night * 20 : 0; newDay(w);
}

/** The end of one stranger and the arrival of the next, some time the following morning. */
export function another(w: World, p: Player, taken: boolean) {
  const where = placeAt(p.x, p.z), at = /^[A-Z]/.test(where) && !/^(The|Back) /.test(where) ? `at ${where}` : `by ${where.replace(/^The /, 'the ').replace(/^Back/, 'the back')}`;
  const s = taken ? `Taken for the murder of ${p.deeds.victim}. The town does not wait long over such things.` : `Killed by ${p.by}, ${at}.`;
  w.tale = p.deeds.folk ? { kind: 'murder', victim: p.deeds.victim } : p.deeds.bandits > 2 ? { kind: 'hero', victim: '' } : { kind: 'none', victim: '' };
  if (p.horse) dismount(w, p); p.jobs = []; dig(w, 'A stranger'); morning(w, true);
  // What they had stays where they fell, unless the law has it. Two days, and then somebody else has been past.
  if (!taken && (p.purse || p.venison || p.arrows || Object.values(p.kit).some(Boolean))) w.packs.push({ owner: p.id, x: p.x, z: p.z, purse: p.purse, arrows: p.arrows, venison: p.venison, kit: { ...p.kit }, left: 960 });
  const fresh = makePlayer(p.id, p.look + 1); for (const q of w.players) if (q !== p && Math.hypot(q.x - fresh.x, q.z - fresh.z) < 1) fresh.x += 1.2; Object.assign(p, fresh); p.px = p.x; note(w, 'died', p, taken ? 1 : 0, s);
}
/** Mend slowly, once nobody has cut you for a while. */
export function mend(o: Person, whole: number) { o.calm += STEP; if (o.cool > 0) o.cool = Math.max(0, o.cool - STEP); if (o.calm > 6 && o.hp < whole) o.hp = Math.min(whole, o.hp + STEP * 0.6); }
export const riding = (w: World, p: Person) => horseOf(w, p.horse);
