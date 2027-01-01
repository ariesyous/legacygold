/** Doing wrong, being seen doing it, and what the whole street does next. */
import { aloft, apart, clear, lying, sees, settle, towards, turnTo, walk } from './bodies';
import { nobody, onto, shed, sought } from './company';
import { act, homeOf, live, rouse } from './folk';
import { facing } from './duel';
import { another, assail, wound } from './fight';
import { dismount, driveTo, horseOf, mount } from './horse';
import { NOTED, PRICE_OF } from './feel';
import { charge, cold, jail, LAW, owe, seals, settled, sniffs, spots } from './law';
import { go } from './paths';
import { gap, hallAt, outside } from './halls';
import { ROOM } from './feel';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { BEHIND, footing, outOf, STOCKS, townOf } from './town';
import { travels } from './travel';
import { clamp, type Cry, type Folk, type Person, type Player, STEP, type World } from './types';

export const EARSHOT = 17;
export const quiet = (): Cry => ({ on: false, who: 0, heat: 0, t: 0, lost: 0, x: 0, z: 0, voices: 0, what: '', blood: 0, kills: 0, level: 0, rise: 0, next: 0, owed: 0, town: 0, known: false, hid: 0, pal: nobody() });
/** What it takes to be let go on the spot. It settles everything they know about. */
export const fine = (w: World, id = w.cry.who) => Math.max(4 + Math.round(w.cry.heat) * 4 + w.cry.blood * 10, w.players.find((p) => p.id === id)?.price[w.cry.town] ?? 0) + (id === w.cry.pal.who ? w.cry.pal.hid : w.cry.hid);
const awake = (f: Folk) => !f.inside && !lying(f);

/** How far off somebody would notice, or bother about, something small. And how long the street remembers it: a day. */
const PETTY = 20, MEMORY = 480;
/** Something wrong was done. The first small thing in a day only gets you told off. After that, or for anything serious, whoever saw it, or stood close enough to hear it, will shout once it has sunk in. True if anybody did. `blind` is somebody who has not noticed, and `sure` is somebody who certainly has. */
export function wrong(w: World, p: Player, what: string, heat: number, noise: number, blind = 0, sure = 0): boolean {
  let any = false, rode = false; const small = heat < 2, saw = w.folk.filter((f) => f.id !== blind && f.trade !== 'fence' && f.mode !== 'yield' && awake(f) && (f.id === sure || gap(f, p) < noise || (sees(w, f, p) && (!small || apart(f, p) < PETTY))));
  if (small && saw.length && !w.cry.on && p.slip <= 0 && !w.folk.some((f) => f.hear > 0)) {
    p.slip = MEMORY; for (const f of saw) f.wary = 120; note(w, 'note', p, 0, 'Seen. Next time they will shout');
    for (const f of saw.filter((q) => q.sayT <= 0 && q.stun <= 0).sort((a, b) => apart(a, p) - apart(b, p)).slice(0, 2)) say(w, f, line(w, 'scold'), true); return true;
  }
  for (const f of saw) { any = true; f.wary = 120; if (!f.knows) { f.knows = true; f.hear = range(w, 0.35, 1.1); } }
  // The law's own riders are witnesses too, once they are here.
  if (w.cry.on && w.law.some((o) => o.id !== blind && o.mode === 'chase' && !o.inside && !lying(o) && (apart(o, p) < Math.max(noise, 8) || spots(w, o, p)))) any = rode = true;
  if (any) blame(w, p, what, heat, saw, rode && !p.masked); else note(w, 'note', p, 0, 'Nobody saw');
  return any;
}
/** It is known to have been you, or at least to have been somebody in a mask. Nobody who watched it go on is fooled. */
export function blame(w: World, p: Player, what: string, heat: number, saw: Folk[], sure = false) {
  const c = w.cry; if (!c.who) c.town = townOf(p.x, p.z); onto(w, p); if (sure || !p.masked || saw.some((f) => f.knew > 0)) named(w, p);
  if (what !== 'blood' || !c.blood) charge(w, p, PRICE_OF[what] ?? 0); c.who = p.id; c.what = what; c.heat = Math.min(9, c.heat + heat); c.x = p.x; c.z = p.z; c.lost = 0;
}
/** Somebody has put a face to it. Everything done behind the mask in this chase goes on the price. */
export function named(w: World, p: Player) { const c = w.cry; if (c.known) return; c.known = true; const n = c.hid; c.hid = 0; if (n) { charge(w, p, n); note(w, 'note', p, 0, 'They have seen your face'); } }
/** A shout carries only so far, and everyone it reaches is bound to pass it on. */
export function spread(w: World, f: Folk, r = EARSHOT) {
  const far = r * (1 - 0.25 * w.sky.rain) * (w.cry.blood > 1 ? 1.6 : 1);
  for (const o of w.folk) if (!o.knows && !lying(o) && o.mode !== 'yield' && o.trade !== 'fence' && gap(o, f) < (o.inside ? far * 0.5 : far)) { o.knows = true; o.hear = range(w, 0.4, 1.3); }
}
const strong = (f: Folk) => f.trade === 'reeve' || f.bold;
/** It has sunk in. Shout, and then do whatever this sort of person does. */
export function takeUp(w: World, f: Folk) {
  const c = w.cry, first = !c.on; if (first) { c.on = true; c.t = 0; note(w, 'bell', f); const p = w.players.find((q) => q.id === c.who); if (p) owe(w, p, c.owed); c.owed = 0; }
  // Nobody between towns stops for this. They only make sure that everybody hears.
  if (travels(f)) { f.hear = 0; f.wary = 60; say(w, f, line(w, 'join'), true); spread(w, f); return; }
  if (f.mode === 'stand') { f.hear = 0; if (f.sayT <= 0) say(w, f, line(w, 'thief'), true); spread(w, f); return; }
  rouse(f); f.chatT = 0; f.hear = 0; f.modeT = range(w, 6, 11);
  const law = w.folk.filter((o) => o.trade === 'reeve' && !o.knows && !lying(o) && gap(o, f) < 150).sort((a, b) => gap(a, f) - gap(b, f))[0];
  // Past a certain point it is no longer a matter for greengrocers. Nor does anybody grab a robber with a weapon in their hand, unless they are paid to.
  const you = w.players.find((q) => q.id === c.who), armed = c.what === 'rob' && !!you?.out && f.trade !== 'reeve';
  if (seals(w) > 2 && f.trade !== 'reeve') { f.mode = 'flee'; f.modeT = 5; } else if (strong(f) && !armed) f.mode = 'chase';
  else if (f.grit < 3 || f.hp < 4) { f.mode = 'flee'; f.modeT = 5; }
  else if (law && !w.folk.some((o) => o.mode === 'fetch' && o.chat === law.id)) { f.mode = 'fetch'; f.chat = law.id; f.modeT = 40; }
  else f.mode = 'cry';
  say(w, f, line(w, f.trade === 'reeve' ? 'reeve' : first ? (c.blood > 1 ? 'murder' : c.what === 'thief' || c.what === 'rob' ? 'thief' : c.what === 'mask' ? 'veil' : 'brute') : f.mode === 'fetch' ? (homeOf(f) ? 'watch' : 'fetch') : 'join'), true); spread(w, f);
}
/** It is over, one way or another. */
export function hush(w: World, kind: 'away' | 'coin' | 'caught') {
  for (const f of w.folk) { if (f.knows) f.wary = 90; f.knows = false; f.hear = 0; if (f.mode !== 'live' && f.mode !== 'dodge' && f.mode !== 'yield' && f.mode !== 'stand') live(f); }
  const c = w.cry, both = w.players.filter((q) => sought(w, q)), p = w.players.find((q) => q.id === c.who) ?? w.players[0]; w.cry = quiet();
  for (const q of [...both.filter((o) => o !== p), p]) { q.held = 0; const at = q === p ? c : c.pal; note(w, kind, q, 1, kind === 'away' && !at.known && at.hid > 0 ? 'They have lost you, and nobody saw your face' : ''); }
}
export function stepCry(w: World) {
  const c = w.cry; for (const f of w.folk) if (f.hear > 0 && f.stun <= 0 && !lying(f) && f.mode !== 'yield') { f.hear -= STEP; if (f.hear <= 0) takeUp(w, f); }
  // Whoever would have told of it is dead, or was never there.
  if (!c.on && c.who && !w.folk.some((f) => f.hear > 0)) { w.cry = quiet(); return; }
  const you = w.players.find((q) => q.id === c.who); if (you && !c.known && !you.masked && (w.folk.some((f) => f.knows && awake(f) && sees(w, f, you, 1.5)) || w.law.some((o) => o.mode === 'chase' && spots(w, o, you)))) named(w, you);
  c.voices = w.folk.filter((f) => f.knows && f.hear <= 0).length; if (!c.on) return; choose(w);
  const p = w.players.find((q) => q.id === c.who)!; c.t += STEP;
  if (w.folk.some((f) => f.knows && f.hear <= 0 && awake(f) && sees(w, f, p, 1.5)) || w.law.some((o) => o.mode === 'chase' && spots(w, o, p)) || sniffs(w, p)) { c.x = p.x; c.z = p.z; c.lost = 0; }
  else { const was = c.lost; c.lost += STEP * (seals(w) < 3 && outOf(p.x, p.z) > 80 ? 1.6 : 1); if (was < 4 && c.lost >= 4) { const f = [...w.folk, ...w.law].filter((q) => q.mode === 'chase' && !q.inside && !q.dead).sort((a, b) => apart(a, p) - apart(b, p))[0]; if (f) say(w, f, line(w, 'lost'), true); } }
  // Nobody searches one room for ever.
  if (c.lost > ROOM.gives && hallAt(c)) { const q = outside(c); c.x = q.x; c.z = q.z; }
  if (c.lost > cold(w)) hush(w, 'away');
}

/** It is over for one of them. If there is somebody else to chase, it goes on without them. */
export function off(w: World, p: Player, kind: 'coin' | 'caught') { if (shed(w, p)) note(w, kind, p, 1, ''); else hush(w, kind); }
/** With two to chase, they go for whoever they can see, and whoever is nearer. Drawing them off is half the fun. */
function choose(w: World) {
  const c = w.cry; if (!c.pal.who || w.tick % 20) return; const p = w.players.find((q) => q.id === c.who), q = w.players.find((o) => o.id === c.pal.who); if (!p || !q || q.dead || q.stocks) return;
  const after = [...w.folk.filter((f) => f.knows && f.hear <= 0 && awake(f) && sees(w, f, q, 1.5)), ...w.law.filter((o) => o.mode === 'chase' && spots(w, o, q))]; if (!after.length) return;
  const near = (o: Player) => Math.min(...after.map((f) => gap(f, o))); if (c.lost > 0.5 || near(q) < near(p) * 0.5) { onto(w, q); c.x = q.x; c.z = q.z; c.lost = 0; }
}

/** What each of them does while it lasts. */
export function uproar(w: World, f: Folk) {
  const c = w.cry, p = w.players.find((q) => q.id === c.who) ?? w.players[0], saw = c.lost < 0.05 && sees(w, f, p, 1.5);
  if ((f.mode === 'cry' || f.mode === 'chase') && f.sayT <= 0 && c.lost < 1 && nextRandom(w) < STEP / 3.5) { say(w, f, line(w, f.trade === 'reeve' ? 'reeve' : 'join'), true); spread(w, f); }
  if (f.mode === 'nag') { // Two steps behind, until it is put away.
    const q = w.players.filter((o) => (o.out || o.masked) && !o.dead).sort((a, b) => apart(a, f) - apart(b, f))[0]; f.modeT -= STEP;
    if (!q || apart(q, f) > 20 || f.modeT <= 0) { live(f); for (const o of w.players) o.warned = Math.max(o.warned, 40); return; }
    if (f.sayT <= 0 && nextRandom(w) < STEP / 6) say(w, f, line(w, q.out ? 'warn' : 'veil')); act(f, 'none'); if (go(w, f, q.x, q.z, 2.6, 3.2, 1.5)) turnTo(f, towards(f, q)); return;
  }
  if (f.mode === 'cry') { turnTo(f, towards(f, c)); walk(f, 0, 0, 0); act(f, 'cry'); if ((f.modeT -= STEP) <= 0) live(f); return; }
  if (f.mode === 'flee') { act(f, 'none'); const q = w.players.reduce((m, o) => (apart(o, f) < apart(m, f) ? o : m)), a = towards(outside(q), f), h = hallAt(f); if (h) go(w, f, h.sill.x, h.sill.z, 4.2); else walk(f, Math.sin(a), Math.cos(a), f.knows ? 4.2 : 2.9); if ((f.modeT -= STEP) <= 0) live(f); return; }
  if (f.mode === 'fetch') {
    const o = w.folk.find((q) => q.id === f.chat)!; act(f, 'none'); f.modeT -= STEP; if (o.knows || lying(o) || f.modeT <= 0) { live(f); return; }
    if (go(w, f, o.x, o.z, 3.9, 3, 2.5)) { o.knows = true; o.hear = 0.35; say(w, f, line(w, homeOf(f) ? 'watch' : 'fetch'), true); live(f); } return;
  }
  chase(w, f, p, saw);
}
function chase(w: World, f: Folk, p: Player, saw: boolean) {
  const c = w.cry, reeve = f.trade === 'reeve', d = apart(f, p), h = horseOf(w, f.horse);
  if (!reeve && c.t > 40 && !saw) { live(f); return; }
  if (!reeve && seals(w) > 2) { f.mode = 'flee'; f.modeT = 4; return; }
  // Two seals, and they would sooner have you alive, as long as you have nothing in your hand.
  const steel = c.blood > 0 && (p.out || seals(w) > 2);
  // A bare blade keeps ordinary people at a distance. It only makes the reeve's men reach for theirs.
  if (!reeve && p.out && saw && d < 4.6) { turnTo(f, towards(f, p)); const a = towards(p, f); walk(f, 0, 0, 0); if (d < 3) { f.x += Math.sin(a) * STEP * 2; f.z += Math.cos(a) * STEP * 2; settle(f); } act(f, 'cry'); return; }
  if (reeve && steel && !h && (saw || f.act === 'strike') && assail(w, f, p, p.horse ? 2.5 : 2.2, 2.5, 0.4)) return;
  if (h && hallAt(c)) { const q = outside(c); if (apart(f, q) > 8) driveTo(w, h, q.x, q.z, 8, 5); else { driveTo(w, h, h.x, h.z, 0, 9); if (h.speed < 3) { dismount(w, f); rouse(f); } } if (h.wayT > 4) { dismount(w, f); rouse(f); } return; }
  if (h) {
    if (p.horse && d < 2.6) { if (steel && saw) { if (f.cool <= 0) { f.cool = 1.6; note(w, 'slash', f); wound(w, p, f, 2, 0, 0); } } else p.held += STEP * 1.05; } // Alongside, with a hand on the bridle.
    if (!p.horse && saw && d < 6.5) { driveTo(w, h, h.x, h.z, 0, 9); if (h.speed < 3) { dismount(w, f); rouse(f); } return; }
    const [tx, tz] = saw ? [p.x, p.z] : [c.x, c.z]; if (driveTo(w, h, tx, tz, p.horse ? 9.7 : 8, saw ? 1.7 : 4) && !saw) search(w, f); if (h.wayT > 4) { dismount(w, f); rouse(f); } return;
  }
  if (saw && d < 1.25 && !p.horse && !aloft(p) && p.roll <= 0 && p.guard <= 0) { // Hands on.
    if (p.held <= 0 && f.sayT <= 0) say(w, f, line(w, 'grab'), true);
    turnTo(f, towards(f, p), 12); walk(f, 0, 0, 0); act(f, 'shove'); f.t = 0.12; p.held += STEP * (reeve ? 0.95 : 0.68); if (d > 0.8) { f.x += (p.x - f.x) * 0.06; f.z += (p.z - f.z) * 0.06; settle(f); } return;
  }
  if (saw && p.horse && d < 1.9 && p.speed < 2.5) { turnTo(f, towards(f, p), 12); act(f, 'shove'); f.t = 0.12; p.held += STEP * 1.1; return; }
  act(f, 'none');
  // A reeve's man with a horse near by would sooner ride than run.
  const own = reeve ? w.horses.find((q) => q.owner === f.id && !q.rider) : undefined;
  if (own && !hallAt(c) && (p.horse || c.heat >= 2 || c.t > 25) && d > 14 && apart(f, own) < d + 25 && apart(f, own) < 60) { if (go(w, f, own.x, own.z, 4.6, 1.7, 2.5)) { mount(w, f, own); f.way = []; } return; }
  if (f.modeT > 90) { f.modeT -= STEP; if (go(w, f, f.jx, f.jz, 3, 1, 1.5) || f.modeT <= 90) f.modeT = 0; if (!saw) return; f.modeT = 0; f.way = []; }
  // Everybody gets winded, so a long run is worth it.
  const lead = saw ? Math.min(0.5, d * 0.05) * p.speed : 0, tx = saw ? p.x + Math.sin(p.facing) * lead : c.x, tz = saw ? p.z + Math.cos(p.facing) * lead : c.z;
  if (go(w, f, tx, tz, (reeve ? 4.5 : 4.2) - clamp((c.t - 10) / 20, 0, 1) * 0.7, saw ? 0.75 : 1.5, saw ? 1.2 : 2.5) && !saw) search(w, f);
}
/** People behind a counter would sooner sell you something. */
const KEEPS = BEHIND;
/** A blade in the hand is nobody's business out on the trail. In the street it is everybody's. */
export function bare(w: World, p: Player) {
  p.warned = Math.max(0, p.warned - STEP); if (!p.out || p.dead || p.stocks || w.cry.on || w.raid.stage !== 'none' || facing(w, p) || w.bandits.some((b) => b.mode === 'chase' && !b.dead && apart(b, p) < 25)) return;
  for (const f of w.folk) {
    if (f.mode !== 'live' || !awake(f) || f.horse || f.stun > 0) continue; const d = apart(f, p);
    // It is not a crime. The reeve's men only follow and go on about it.
    if (f.trade === 'reeve') { if (p.warned <= 0 && d < 13 && sees(w, f, p) && !w.folk.some((o) => o.mode === 'nag')) { rouse(f); f.mode = 'nag'; f.modeT = 22; say(w, f, line(w, 'warn'), true); note(w, 'note', p, 0, 'They would rather you put that away'); } }
    else if (!f.bold && f.trade !== 'fence' && d < 4.2 && (p.aim || !KEEPS.includes(f.spot) || !f.there) && sees(w, f, p)) { rouse(f); f.mode = 'flee'; f.modeT = 1.6; if (f.sayT <= 0) say(w, f, line(w, 'blade')); }
  }
}
/** Look about near where you were last seen. */
function search(w: World, f: Folk) { for (let i = 0; i < 6; i++) { const a = range(w, 0, 6.28), r = range(w, 5, 13), x = w.cry.x + Math.sin(a) * r, z = w.cry.z + Math.cos(a) * r; if (clear(x, z, 0.5)) { f.jx = x; f.jz = z; f.modeT = 96; f.way = []; return; } } }

/** Send somebody so many metres that way, over the next few steps. */
export function shove(o: Person, a: number, metres: number) { o.vx = Math.sin(a) * metres * 8.4; o.vz = Math.cos(a) * metres * 8.4; }
/** Knock somebody about. `from` is whoever did it. */
export function hurt(w: World, o: Person, from: { x: number; z: number }, push: number, grit: number, stun: number) {
  const a = towards(from, o); if (o.horse || o.dead) return; if ('mode' in o) { const f = o as Folk, was = f.mode; rouse(f); if (f.trade === 'bandit' || f.id >= LAW) f.mode = was; }
  shove(o, a, push); o.grit -= grit; o.stun = Math.max(o.stun, stun); o.speed = 0; note(w, 'thud', o, grit ? 1 : 0.5);
  if (o.grit <= 0) { act(o, 'down'); o.stun = 'mode' in o ? 12 : 5; note(w, 'fall', o); } else { o.act = 'hurt'; o.t = 0; }
}

/** The mask and the sack are the first things to go. True if there was anything in it. */
export function stripped(p: Player) { const had = p.sack.length > 0; p.sack = []; p.loot = []; p.masked = p.told = false; p.keg = p.door = p.work = 0; p.veiled = p.mark = 0; return had; }
/** Seconds in the stocks: the first time, and after that. */
export const SENTENCE = [12, 26];
/** Taken. They empty your purse, and time passes. */
export function caught(w: World, p: Player) {
  if (sought(w, p)) { onto(w, p); named(w, p); }
  // The gallows, for those who went too far. A cell, for blood. The stocks, for everything else.
  if (seals(w) > 2) { another(w, p, true); return; }
  const t = w.cry.town, there = STOCKS[t]; if (w.cry.blood || p.price[t] >= NOTED.face || w.players.some((q) => q !== p && q.stocks > 0)) { jail(w, p, w.cry.blood > 1 ? `Taken for the killing of ${p.deeds.victim}` : w.cry.blood ? 'Taken for drawing blood' : p.price[t] ? 'Taken, with a price on your head' : 'Taken'); return; }
  const lost = p.purse, heat = w.cry.heat, bag = stripped(p); if (p.horse) { const h = horseOf(w, p.horse)!; dismount(w, p); if (h.owner !== p.id) { h.x = h.px = h.hx; h.z = h.pz = h.hz; h.facing = h.pf = h.hf; } }
  for (const f of w.folk) if (f.horse && !travels(f)) { const h = horseOf(w, f.horse)!; dismount(w, f); h.x = h.px = h.hx; h.z = h.pz = h.hz; h.facing = h.pf = h.hf; h.speed = 0; }
  const crowd = w.folk.filter((f) => awake(f) && homeOf(f) === t && !travels(f)).sort((a, b) => +b.knows - +a.knows || apart(a, there) - apart(b, there)); off(w, p, 'caught');
  w.events[w.events.length - 1].n = lost; w.events[w.events.length - 1].s = heat > 3 ? 'Riot and breach of the peace' : 'Breach of the peace'; if (bag) w.events[w.events.length - 1].s += ', and the sack with it';
  p.purse = 0; settled(p, t); p.x = p.px = there.x; p.z = p.pz = there.z; p.facing = p.pf = there.facing; p.speed = 0; p.stocks = p.term = SENTENCE[Math.min(p.times++, 1)]; p.up = p.vy = p.hold = 0; p.grit = 5; p.out = p.aim = false; p.pull = p.warned = p.load = p.roll = p.hip = p.want = p.vx = p.vz = 0; p.stun = 0; act(p, 'stocks'); w.sky.hour = (w.sky.hour + (w.sky.rate ? 0.6 : 0)) % 24;
  // The street turns out to enjoy it.
  let n = 0; for (const f of crowd) {
    if (n >= 8) break; let put = false;
    for (let k = 0; k < 14 && !put; k++) { const i = n + k * 0.37, a = there.facing + (((i * 0.618) % 1) - 0.5) * 2.3, r = 3.3 + ((i * 0.37) % 1) * 1.7, x = there.x + Math.sin(a) * r, z = there.z + Math.cos(a) * r; if (!clear(x, z, 0.36) || w.folk.some((o) => o.mode === 'gather' && Math.hypot(o.x - x, o.z - z) < 0.75)) continue; put = true; rouse(f); f.x = f.px = x; f.z = f.pz = z; f.facing = f.pf = a + Math.PI; }
    if (!put) continue; f.speed = 0; f.mode = 'gather'; f.modeT = range(w, 1, 4); f.shy = 0; n++;
  }
}
/** Rotten vegetables. */
export function gather(w: World, f: Folk) {
  const p = w.players.find((q) => q.stocks > 0); if (!p) { live(f); return; }
  walk(f, 0, 0, 0); turnTo(f, towards(f, p)); f.modeT -= STEP;
  if (f.act === 'throw') {
    if (f.t >= 0.3 && f.t - STEP < 0.3 && f.trade !== 'reeve') {
      const good = nextRandom(w) < 0.62, tx = p.x + (good ? 0 : range(w, -0.9, 0.9)), tz = p.z + (good ? 0.1 : range(w, -0.6, 0.6)), ty = 1.12 + (good ? 0 : range(w, -0.7, 0.8)), x = f.x, z = f.z, y = 1.6, t = Math.hypot(tx - x, tz - z) / 8.5;
      w.thrown.push({ x, y, z, vx: (tx - x) / t, vz: (tz - z) / t, vy: (ty - y) / t + 4.9 * t, kind: Math.floor(nextRandom(w) * 3) }); note(w, 'throw', f);
    }
    if (f.t > 0.75) act(f, 'none'); return;
  }
  act(f, f.sayT > 0 ? 'cry' : 'none');
  if (f.modeT <= 0) { f.modeT = range(w, 1.6, 4.2); if (f.trade === 'reeve') return; if (nextRandom(w) < 0.35) say(w, f, line(w, 'jeer'), true); else act(f, 'throw'); }
}
export function stepThrown(w: World) {
  for (const t of w.thrown) { t.x += t.vx * STEP; t.y += t.vy * STEP; t.z += t.vz * STEP; t.vy -= 9.8 * STEP; }
  w.thrown = w.thrown.filter((t) => {
    const p = w.players.find((q) => q.stocks > 0 && Math.hypot(q.x - t.x, q.z + 0.15 - t.z) < 0.34 && t.y > 0.75 && t.y < 1.5);
    if (p) { note(w, 'splat', { x: t.x, z: t.z, id: p.id }, 1, String(t.kind)); return false; }
    if (t.y < footing(t.x, t.z) + 0.05) { note(w, 'splat', t, 0.3, String(t.kind)); return false; } return true;
  });
}
