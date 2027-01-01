/** What a player can do, one step at a time. */
import { ahead, aloft, apart, fall, lying, settle, towards, turnTo, walk } from './bodies';
import { sought } from './company';
import { bare, caught, fine, hurt, off, wrong } from './crime';
import { another, blade, counter, face, gunOf, holding, mend, others, pick, pouch, ranged, rivals, room, sabre, sheathe, square, WHOLE, wound } from './fight';
import { BUTT, HEIST, RECALL, ROLL, STALK, WAGON } from './feel';
import { act } from './folk';
import { rally } from './bandits';
import { carry, dismount, horseOf, mount, steer, whistle } from './horse';
import { amends, jail, settled } from './law';
import { demand, neckerchief, robbing, stickup } from './rob';
import { fencing, sellUp, turned } from './loot';
import { begin as tryLock, burgle, cracking, light, load, picking, set } from './heist';
import { crate, grab } from './wagon';
import { door, inside, push, using } from './rooms';
import { nextRandom } from './rng';
import { GANG } from './gang';
import { accept, challenge, facing, paces } from './duel';
import { asked, yieldUp } from './holdup';
import { handing, hiring, quit, work } from './jobs';
import { deal, housing, shopping } from './trade';
import { hello, line, note, say } from './say';
import { BEHIND, COUNTERS, FLETCHERS, STOCKS, townOf, wading } from './town';
import { type Bandit, type Folk, type InputFrame, type Player, STEP, type World, wrap } from './types';

export const WALK = 2.1, RUN = 4.9, GRIT = 5, HOLD = 0.5;
const up = (f: Folk) => !f.inside && !lying(f) && !f.horse;

/** What the Use button would do now. The most pressing thing comes first. */
function offer(w: World, p: Player): Player['offer'] {
  if (p.stocks > 0) return { use: 'struggle', to: 0, text: 'Wriggle' };
  if (p.act === 'down' || p.stun > 0) return null;
  if (p.held > 0) return { use: 'struggle', to: 0, text: 'Break free' };
  if (w.holdup.stage === 'ask' && w.holdup.who === p.id) { const n = asked(p); return { use: 'yield', to: 0, text: n ? `Hand over ${n} pence` : 'Turn out your pockets' }; }
  if (p.mark) return robbing(w, p);
  if (p.horse) return p.speed < 3.4 ? { use: 'dismount', to: p.horse, text: 'Get down' } : null;
  const seconds = challenge(w, p); if (seconds) return seconds;
  const gold = crate(w, p) ?? cracking(w, p); if (gold) return gold;
  const near = w.folk.filter((f) => up(f) && apart(p, f) < 2).sort((a, b) => apart(p, a) - apart(p, b));
  if (w.cry.on && sought(w, p)) { const r = w.folk.find((f) => f.trade === 'reeve' && f.knows && up(f) && apart(p, f) < 4); if (r && w.cry.blood < 2 && p.purse >= fine(w, p.id)) return { use: 'fine', to: r.id, text: `Pay ${fine(w, p.id)} pence and be done` }; }
  const gone = [...w.folk, ...w.bandits, ...w.law].find((f) => f.dead && !f.inside && f.pocket > 0 && apart(p, f) < 1.6); if (gone) return { use: 'loot', to: gone.id, text: `Take what ${gone.name} carried`, bad: gone.trade !== 'bandit' };
  const deer = w.deer.findIndex((d) => d.dead > 0 && d.back > 0 && apart(p, d) < 1.7); if (deer >= 0) return { use: 'skin', to: deer, text: 'Take the venison' };
  const n = w.nuggets.findIndex((q) => q.back <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 1.3); if (n >= 0) return { use: 'nugget', to: n, text: 'Take the gold' };
  const task = handing(w, p) ?? amends(w, p); if (task) return task;
  const h = w.horses.filter((q) => !q.rider && apart(p, q) < 1.9).sort((a, b) => apart(p, a) - apart(p, b))[0];
  if (h) return h.owner === p.id || h.owner === GANG ? { use: 'mount', to: h.id, text: `Ride ${h.name}` } : { use: 'steal', to: h.id, text: `Steal ${h.name}`, bad: true };
  // A purse can be reached from behind, by somebody who is not running.
  const mark = near.find((f) => apart(p, f) < 1.35 && f.pocket > 0 && !f.knows && !ahead(f, p, 1.75) && ahead(p, f, 1.1) && p.speed < 3); if (mark) return { use: 'pocket', to: mark.id, text: `Pick ${mark.name}'s pocket`, bad: true };
  const bad = w.cry.on && sought(w, p) ? door(w, p) : null; if (bad && bad.use !== 'info') return bad;
  const trade = fencing(w, p) ?? (p.masked ? null : hiring(w, p)) ?? shopping(w, p) ?? housing(w, p) ?? inside(w, p); if (trade && trade.use !== 'info') return trade; const way = picking(w, p) ?? door(w, p), next = way && way.use !== 'info' ? way : (trade ?? way); if (next) return next;
  const c = COUNTERS.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.35); const arrows = FLETCHERS.includes(c), keeper = arrows ? w.folk.find((f) => up(f) && f.there && f.spot === BEHIND[c]) : undefined;
  const shy = keeper && !w.cry.on ? turned(w, p, keeper.id) : null; if (shy) return shy;
  if (keeper && !w.cry.on && p.shot < pouch(p) && (gunOf(p) || p.arrows >= room(p))) return { use: 'balls', to: keeper.id, text: p.purse >= 4 ? 'Buy 8 shot, 4 pence' : 'Shot is 4 pence for 8' };
  if (keeper && !w.cry.on) return p.arrows >= room(p) ? null : { use: 'buy', to: keeper.id, text: p.purse >= 4 ? 'Buy 6 arrows, 4 pence' : 'Arrows are 4 pence for 6' };
  if (c >= 0 && !near.some((f) => apart(p, f) < 1 && ahead(p, f, 0.6))) return { use: 'lift', to: c, text: 'Lift something from the stall', bad: true };
  const f = near.find((q) => ahead(p, q, 1.2) && q.mode === 'live'); return f ? { use: 'greet', to: f.id, text: `Talk to ${f.name}` } : null;
}

/** A tap does what is lawful. Anything else has to be held, so that nobody turns thief by meaning to say hello. */
function press(w: World, p: Player, f: InputFrame) {
  const was = p.offer; p.offer = offer(w, p); const o = p.offer; if (!o?.bad || was?.use !== o.use || was.to !== o.to) p.hold = 0;
  if (!o?.bad) { if (f.use) use(w, p); return; }
  if (f.use) p.hold = STEP; else if (p.hold > 0 && f.using) { p.hold += STEP; if (p.hold >= HOLD) { p.hold = 0; use(w, p); } }
  else if (p.hold > 0) { p.hold = 0; const q = w.folk.filter((g) => up(g) && g.mode === 'live' && apart(p, g) < 2 && ahead(p, g, 1.2)).sort((a, b) => apart(p, a) - apart(p, b))[0]; if (q) greet(w, p, q); else note(w, 'note', p, 0, 'Hold it down if you mean it'); }
}
function greet(w: World, p: Player, f: Folk) { f.chat = p.id; f.chatT = 3; f.shy = 20; say(w, f, hello(w, f)); act(p, 'talk'); p.stun = 0.25; }
function use(w: World, p: Player) {
  const o = p.offer; if (!o || work(w, p) || deal(w, p) || using(w, p)) return;
  const f = w.folk.find((q) => q.id === o.to), h = horseOf(w, o.to);
  switch (o.use) {
    case 'struggle':
      if (p.stocks > 0) { p.stocks = Math.max(0.01, p.stocks - 0.35); p.t = 0; note(w, 'thud', p, 0.2); return; }
      p.held -= 0.17; if (p.held <= 0) { p.held = 0; for (const q of w.folk) if (q.mode === 'chase' && !q.horse && apart(q, p) < 1.7) hurt(w, q, p, 0.5, 0, 0.9); } return;
    case 'dismount': dismount(w, p); return;
    case 'yield': yieldUp(w, p); return;
    case 'duel': accept(w, p); return;
    case 'rob': demand(w, p); return;
    case 'fence': sellUp(w, p, o.to); return;
    case 'powder': if (f && p.purse >= HEIST.keg) { p.purse -= HEIST.keg; p.keg = 1; f.shy = 20; say(w, f, line(w, 'keg')); note(w, 'coin', p, 1, 'A keg of powder'); } return;
    case 'lock': tryLock(w, p); return;
    case 'keg': set(w, p); return;
    case 'light': light(w, p); return;
    case 'load': case 'crate': if (p.act !== 'load') { act(p, 'load'); p.work = 0; } return;
    case 'mount': if (h) mount(w, p, h); return;
    case 'steal': if (h) { mount(w, p, h); wrong(w, p, 'thief', 2, 0); } return;
    case 'skin': { const d = w.deer[o.to]; d.back = 0; p.venison++; act(p, 'stoop'); p.stun = 0.9; note(w, 'note', p, 1, 'Venison. Somebody in town will want that'); return; }
    case 'nugget': { const n = w.nuggets[o.to]; const pay = townOf(p.x, p.z) ? 15 : 10; n.back = 150; p.purse += pay; act(p, 'stoop'); p.stun = 0.35; note(w, 'coin', p, 2, pay > 10 ? `Gold! They give ${pay} pence for it here` : `Gold! Worth ${pay} pence`); return; }
    case 'loot': { const d = [...w.folk, ...w.bandits, ...w.law].find((q) => q.id === o.to)!; p.purse += d.pocket; note(w, 'coin', p, 2, `${d.pocket} pence`); d.pocket = 0; if ((d.trade === 'bandit' || d.arm === 'pistol' || d.arm === 'long') && p.shot < pouch(p)) { p.shot = Math.min(pouch(p), p.shot + 3); w.events[w.events.length - 1].s += ' and 3 shot'; } act(p, 'stoop'); p.stun = 0.35; if (d.trade !== 'bandit') wrong(w, p, 'thief', 1, 0); return; }
    case 'buy': if (f && p.purse >= 4) { p.purse -= 4; p.arrows = Math.min(room(p), p.arrows + 6); note(w, 'coin', p, 1, '6 arrows'); say(w, f, 'Straight as a promise.'); f.shy = 20; } return;
    case 'balls': if (f && p.purse >= 4) { p.purse -= 4; p.shot = Math.min(pouch(p), p.shot + 8); note(w, 'coin', p, 1, '8 shot'); say(w, f, 'Mind which end you look down.'); f.shy = 20; } return;
    case 'amends': note(w, 'coin', p, 2, `${p.price[o.to]} pence paid. Nobody here is looking for you`); p.purse -= p.price[o.to]; settled(p, o.to); return;
    case 'serve': jail(w, p, 'Handed yourself in', o.to); return;
    case 'fine': p.purse -= fine(w, p.id); settled(p, w.cry.town); if (f) say(w, f, 'Paid is paid. On your way.'); off(w, p, 'coin'); w.events[w.events.length - 1].s = 'Fine paid'; return;
    case 'lift': if (FLETCHERS.includes(o.to)) { p.arrows = Math.min(room(p), p.arrows + 3); note(w, 'coin', p, 0, '3 arrows'); } else { p.purse += 3; note(w, 'coin', p, 1, 'Worth 3 pence'); } wrong(w, p, 'thief', 1, 0); return;
    case 'pocket': if (f) {
      const got = Math.min(f.pocket, 2 + Math.floor(nextRandom(w) * 5)); f.pocket -= got; p.purse += got; note(w, 'coin', p, 1, `${got} pence`);
      const owes = p.jobs.find((j) => j.kind === 'debt' && !j.got && j.to === f.id); if (owes) { owes.got = true; note(w, 'job', p, 1, `And the ${owes.owed} pence they owed`); }
      // A light touch is not always light enough.
      if (nextRandom(w) < 0.22 + p.speed * 0.12) wrong(w, p, 'thief', 1, 0, 0, f.id);
      else wrong(w, p, 'thief', 1, 0, f.id);
    } return;
    case 'greet': if (f) greet(w, p, f); return;
  }
}
/** A blow or a push lands on whoever is in front. */
function land(w: World, p: Player, fist: boolean) {
  note(w, 'swish', p); const f = others(w).filter((q) => up(q) && apart(p, q) < 1.6 && ahead(p, q, 1)).sort((a, b) => apart(p, a) - apart(p, b))[0];
  // A friend, if the two of you have agreed to fight, and nobody else is closer.
  const q = rivals(w, p).find((o) => apart(p, o) < 1.6 && ahead(p, o, 1)); if (q && (!f || apart(p, q) < apart(p, f))) { if (p.act === 'butt') wound(w, q, p, BUTT.harm, BUTT.push, BUTT.stun, 8); else { hurt(w, q, p, fist ? 0.35 : 1.1, fist ? 1 : 0, fist ? 0.6 : 0.85); if (fist) note(w, 'hit', q, q.act === 'down' ? 0 : 1, String(p.id)); } return; }
  if (!f) return;
  const twice = f.wary > 0 && f.act === 'hurt';
  if (p.act === 'butt') { wound(w, f, p, BUTT.harm, BUTT.push, BUTT.stun, 8); note(w, 'thud', f, 1); return; }
  // Fists only ever knock people out. That has a mark of its own, 0, so that nobody takes it for a kill.
  hurt(w, f, p, fist ? 0.35 : 1.1, fist ? 1 : 0, fist ? 0.6 : 0.85); if (fist) note(w, 'hit', f, f.act === 'down' ? 0 : 1, String(p.id));
  if (f.trade === 'bandit') { rally(w, f as Bandit, p); return; }
  if (fist) { if (f.act !== 'down') say(w, f, line(w, 'hurt'), true); wrong(w, p, 'brute', (f.act === 'down' ? 2 : 1) * (f.trade === 'reeve' ? 1.5 : 1), 8); return; }
  if (f.trade === 'reeve' || twice || w.cry.on) { say(w, f, line(w, 'shove')); wrong(w, p, 'brute', 0.5, 3); } else { f.wary = Math.max(f.wary, 14); say(w, f, line(w, 'shove')); }
}

export function hero(w: World, p: Player, f: InputFrame) { deed(w, p, f); if (!p.horse && !p.stocks && fall(p, true)) note(w, 'step', p, 1); }
function deed(w: World, p: Player, f: InputFrame) {
  if (f.drop) quit(w, p, f.drop);
  if (p.dead) { p.dead += STEP; p.speed = 0; p.offer = null; if (p.dead > 2.8) another(w, p, false); return; }
  mend(p, WHOLE); stickup(w, p); bare(w, p); if (f.mask && !p.stocks && !facing(w, p)) neckerchief(w, p); p.slip = Math.max(0, p.slip - STEP); p.spared = Math.max(0, p.spared - STEP);
  if (p.stocks > 0) {
    const held = STOCKS[townOf(p.x, p.z)]; p.stocks -= STEP; act(p, 'stocks'); p.x = held.x; p.z = held.z; p.facing = held.facing; p.speed = 0; p.held = 0; press(w, p, f);
    if (p.stocks <= 0) { p.stocks = 0; act(p, 'none'); p.x += Math.sin(held.facing) * 1.5; p.z += Math.cos(held.facing) * 1.5; settle(p); w.thrown = []; note(w, 'free', p); } return;
  }
  if (p.held >= 1) { caught(w, p); return; }
  p.held = Math.max(0, p.held - STEP * 0.55);
  p.heal = p.grit < GRIT ? p.heal + STEP : 0; if (p.heal > 7) { p.heal = 0; p.grit++; }
  if (p.act === 'down') { walk(p, 0, 0, 0); p.offer = null; if (p.stun <= 0) { p.grit = 3; act(p, 'none'); } else if (w.folk.some((q) => q.mode === 'chase' && !q.dead && apart(p, q) < 2.5)) p.held = 1; return; }
  if (facing(w, p)) { const g = paces(w, p, f); if (!g) return; f = g; } else if (f.whistle && !p.horse) whistle(w, p);
  p.want = Math.max(0, p.want - STEP); p.wind = Math.max(0, p.wind - STEP); p.guard = Math.max(0, p.guard - STEP);
  if (!facing(w, p)) press(w, p, f); if (p.act !== 'slash' && p.act !== 'stab' && p.roll <= 0) { if (f.draw) sheathe(w, p); if (f.pick !== undefined) pick(w, p, f.pick); }
  const h = horseOf(w, p.horse); if (h) { if (f.jump && !aloft(h)) { h.vy = 5 + h.speed * 0.2; note(w, 'neigh', h, 0.25); } steer(w, h, f); if (fall(h, false)) note(w, 'hoof', h, 1); if (p.held > 0) h.speed *= 0.985; carry(p, h); sabre(w, p, f); if (p.cut <= 0) ranged(w, p, f); trample(w, p); return; }
  p.cut = 0; const l = Math.min(1, Math.hypot(f.mx, f.mz)), was = p.gone;
  const tread = () => { const stride = p.speed > 3.2 ? 1.35 : 0.72; if (!aloft(p) && Math.floor(p.gone / stride) !== Math.floor(was / stride)) note(w, wading(p.x, p.z) ? 'splash' : 'step', p, p.speed / RUN); };
  // Rolling, with your mind made up about where.
  if (p.roll > 0) {
    p.roll -= STEP; const k = p.roll / ROLL.secs; p.x += p.rx * ROLL.speed * (0.45 + 0.75 * k) * STEP; p.z += p.rz * ROLL.speed * (0.45 + 0.75 * k) * STEP; settle(p); p.facing = Math.atan2(p.rx, p.rz); p.speed = 2.5;
    if (f.fire || f.hit) p.want = RECALL * 2; if (p.roll <= 0) { p.roll = 0; p.wind = ROLL.wait; act(p, 'none'); } return;
  }
  if ((f.dodge || (f.jump && f.aim)) && !aloft(p) && p.wind <= 0 && p.stun <= 0.25 && p.held < 0.8) {
    const a = l > 0.2 ? Math.atan2(f.mx, f.mz) : (f.yaw ?? p.facing) + Math.PI; p.rx = Math.sin(a); p.rz = Math.cos(a); p.roll = ROLL.secs; p.stun = p.pull = p.load = p.hip = p.held = p.vx = p.vz = 0; p.aim = false; act(p, 'roll'); p.t = 0; note(w, 'roll', p); return;
  }
  if (f.jump && !f.aim && !aloft(p) && p.stun <= 0 && p.held <= 0) { p.vy = 5.9 + p.speed * 0.14; note(w, 'swish', p, 0.4); }
  if (p.stun > 0) { p.pull = 0; p.aim = false; if (f.fire || f.hit) p.want = RECALL; walk(p, 0, 0, 0); return; }
  if (f.hit && counter(w, p)) return;
  if (burgle(w, p, f)) return;
  if (push(w, p, f)) return;
  if (p.act === 'load') { const o = p.offer?.use, v = w.vaults[p.offer?.to ?? 0]; if (load(w, p, f, o === 'load' || o === 'crate', o === 'crate' ? WAGON.secs : HEIST.each, () => { if (o === 'crate') return grab(w, p); v.left--; return HEIST.pay; })) return; }
  const has = holding(p), far = gunOf(p) || has === 'bow', blow = p.act === 'punch' || p.act === 'shove' || p.act === 'butt', aimed = ranged(w, p, f);
  // Aiming slows you to a careful walk, and you face where it points.
  if (far && aimed && !blow && !f.hit && !f.shove && p.act !== 'slash') {
    if (p.act !== 'draw' || p.t > 0.22) act(p, 'aim'); walk(p, f.mx, f.mz, l * (p.aim ? STALK[has as 'bow'] : f.run ? RUN * 0.85 : WALK)); p.facing = p.ay; tread(); return;
  }
  if (p.act === 'aim') act(p, 'none');
  const cut = !far && blade(w, p, f), busy = cut || (p.act === 'draw' && p.t < 0.22) || (p.act === 'punch' && p.t < 0.32) || (p.act === 'butt' && p.t < 0.42) || (p.act === 'shove' && p.t < 0.4);
  if (cut) { /* The blade sees to itself. */ } else if (!busy) {
    const fist = far ? !!f.hit : has === 'none' && (f.hit || f.fire || p.want > 0); if (fist || f.shove) {
      act(p, !fist ? 'shove' : far ? 'butt' : 'punch'); p.t = 0; p.want = 0; face(p, f);
      // Fists find the nearest face without needing perfect aim.
      if (!square(w, p, 2)) { const q = others(w).filter((o) => up(o) && apart(o, p) < 2 && Math.abs(wrap(towards(p, o) - p.facing)) < 1.2).sort((a, b) => apart(a, p) - apart(b, p))[0]; if (q) p.facing = towards(p, q); }
    } else act(p, 'none');
  } else { if (!far && (f.fire || f.hit)) p.want = RECALL; if (p.act !== 'draw' && p.t >= 0.12 && p.t - STEP < 0.12) land(w, p, p.act !== 'shove'); }
  const a = p.facing, face_ = p.aim && f.yaw !== undefined;
  walk(p, f.mx, f.mz, l * (face_ ? STALK.blade : f.run && !p.load ? RUN : p.load ? WALK * 1.35 : WALK) * (p.held > 0 ? 0.4 : cut ? 0.6 : busy ? 0.4 : 1)); if (busy) { p.facing = a; turnTo(p, a); } else if (face_) p.facing = f.yaw!; tread();
}
/** Ride somebody down and the street will have something to say. */
function trample(w: World, p: Player) {
  if (p.speed < 5.2 || p.up > 0.6) return; for (const f of others(w)) if (up(f) && f.stun <= 0) { const nx = p.x + Math.sin(p.facing) * 0.9, nz = p.z + Math.cos(p.facing) * 0.9; if (Math.min(apart(p, f), Math.hypot(f.x - nx, f.z - nz)) < 0.75) { hurt(w, f, p, 1.2, 3, 1); note(w, 'hit', f, 0, String(p.id)); if (f.trade === 'bandit') rally(w, f as Bandit, p); else wrong(w, p, 'brute', 2, 10); } }
}
