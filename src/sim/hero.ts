/** What a player can do, one step at a time. */
import { ahead, apart, settle, towards, turnTo, walk } from './bodies';
import { caught, fine, hurt, hush, wrong } from './crime';
import { act } from './folk';
import { carry, dismount, horseOf, mount, steer, whistle } from './horse';
import { nextRandom, range } from './rng';
import { hello, line, note, say } from './say';
import { COUNTERS, STOCKS, wading } from './town';
import { type Folk, type InputFrame, type Player, STEP, type World, wrap } from './types';

export const WALK = 2.1, RUN = 4.9, GRIT = 5;
const up = (f: Folk) => !f.inside && f.act !== 'down' && !f.horse;

/** What the Use button would do now. The most pressing thing comes first. */
function offer(w: World, p: Player): Player['offer'] {
  if (p.stocks > 0) return { use: 'struggle', to: 0, text: 'Wriggle' };
  if (p.act === 'down' || p.stun > 0) return null;
  if (p.held > 0) return { use: 'struggle', to: 0, text: 'Break free' };
  if (p.horse) return p.speed < 3.4 ? { use: 'dismount', to: p.horse, text: 'Get down' } : null;
  const near = w.folk.filter((f) => up(f) && apart(p, f) < 2).sort((a, b) => apart(p, a) - apart(p, b));
  if (w.cry.on && w.cry.who === p.id) { const r = w.folk.find((f) => f.trade === 'reeve' && f.knows && up(f) && apart(p, f) < 4); if (r && p.purse >= fine(w)) return { use: 'fine', to: r.id, text: `Pay ${fine(w)} pence and be done` }; }
  const n = w.nuggets.findIndex((q) => q.back <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 1.3); if (n >= 0) return { use: 'nugget', to: n, text: 'Take the gold' };
  const h = w.horses.filter((q) => !q.rider && apart(p, q) < 1.9).sort((a, b) => apart(p, a) - apart(p, b))[0];
  if (h) return h.owner === p.id ? { use: 'mount', to: h.id, text: `Ride ${h.name}` } : { use: 'steal', to: h.id, text: `Steal ${h.name}` };
  // A purse can be reached from behind, by somebody who is not running.
  const mark = near.find((f) => apart(p, f) < 1.35 && f.pocket > 0 && !f.knows && !ahead(f, p, 1.75) && ahead(p, f, 1.1) && p.speed < 3); if (mark) return { use: 'pocket', to: mark.id, text: `Pick ${mark.name}'s pocket` };
  const c = COUNTERS.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.35); if (c >= 0 && !near.some((f) => apart(p, f) < 1 && ahead(p, f, 0.6))) return { use: 'lift', to: c, text: 'Lift something from the stall' };
  const f = near.find((q) => ahead(p, q, 1.2) && q.mode === 'live'); return f ? { use: 'greet', to: f.id, text: `Talk to ${f.name}` } : null;
}

function use(w: World, p: Player) {
  const o = p.offer; if (!o) return;
  const f = w.folk.find((q) => q.id === o.to), h = horseOf(w, o.to);
  switch (o.use) {
    case 'struggle':
      if (p.stocks > 0) { p.stocks = Math.max(0.01, p.stocks - 0.35); p.t = 0; note(w, 'thud', p, 0.2); return; }
      p.held -= 0.17; if (p.held <= 0) { p.held = 0; for (const q of w.folk) if (q.mode === 'chase' && !q.horse && apart(q, p) < 1.7) hurt(w, q, p, 0.5, 0, 0.9); } return;
    case 'dismount': dismount(w, p); return;
    case 'mount': if (h) mount(w, p, h); return;
    case 'steal': if (h) { mount(w, p, h); wrong(w, p, 'thief', 2, 0); } return;
    case 'nugget': { const n = w.nuggets[o.to]; n.back = 150; p.purse += 10; act(p, 'stoop'); p.stun = 0.35; note(w, 'coin', p, 2, 'Gold! Worth 10 pence'); return; }
    case 'fine': p.purse -= fine(w); if (f) say(w, f, 'Paid is paid. On your way.'); hush(w, 'coin'); w.events[w.events.length - 1].s = 'Fine paid'; return;
    case 'lift': p.purse += 3; note(w, 'coin', p, 1, 'Worth 3 pence'); wrong(w, p, 'thief', 1, 0); return;
    case 'pocket': if (f) {
      const got = Math.min(f.pocket, 2 + Math.floor(nextRandom(w) * 5)); f.pocket -= got; p.purse += got; note(w, 'coin', p, 1, `${got} pence`);
      // A light touch is not always light enough.
      if (nextRandom(w) < 0.22 + p.speed * 0.12) { f.knows = true; f.hear = range(w, 0.6, 1.4); f.wary = 120; w.cry.who = p.id; w.cry.what = 'thief'; w.cry.heat += 1; w.cry.x = p.x; w.cry.z = p.z; w.cry.lost = 0; }
      else wrong(w, p, 'thief', 1, 0, f.id);
    } return;
    case 'greet': if (f) { f.chat = p.id; f.chatT = 3; f.shy = 20; say(w, f, hello(w, f)); act(p, 'talk'); p.stun = 0.25; } return;
  }
}
/** A blow or a push lands on whoever is in front. */
function land(w: World, p: Player, fist: boolean) {
  note(w, 'swish', p); const f = w.folk.filter((q) => up(q) && apart(p, q) < 1.6 && ahead(p, q, 1)).sort((a, b) => apart(p, a) - apart(p, b))[0]; if (!f) return;
  const twice = f.wary > 0 && f.act === 'hurt';
  hurt(w, f, p, fist ? 0.3 : 1.1, fist ? 1 : 0, fist ? 0.6 : 0.85);
  if (fist) { if (f.act !== 'down') say(w, f, line(w, 'hurt'), true); wrong(w, p, 'brute', (f.act === 'down' ? 2 : 1) * (f.trade === 'reeve' ? 1.5 : 1), 8); return; }
  if (f.trade === 'reeve' || twice || w.cry.on) { say(w, f, line(w, 'shove')); wrong(w, p, 'brute', 0.5, 3); } else { f.wary = Math.max(f.wary, 14); say(w, f, line(w, 'shove')); }
}

export function hero(w: World, p: Player, f: InputFrame) {
  if (p.stocks > 0) {
    p.stocks -= STEP; act(p, 'stocks'); p.x = STOCKS.x; p.z = STOCKS.z; p.facing = STOCKS.facing; p.speed = 0; p.held = 0; p.offer = offer(w, p); if (f.use) use(w, p);
    if (p.stocks <= 0) { p.stocks = 0; act(p, 'none'); p.x += Math.sin(STOCKS.facing) * 1.5; p.z += Math.cos(STOCKS.facing) * 1.5; settle(p); w.thrown = []; note(w, 'free', p); } return;
  }
  if (p.held >= 1) { caught(w, p); return; }
  p.held = Math.max(0, p.held - STEP * 0.55);
  p.heal = p.grit < GRIT ? p.heal + STEP : 0; if (p.heal > 7) { p.heal = 0; p.grit++; }
  if (p.act === 'down') { walk(p, 0, 0, 0); p.offer = null; if (p.stun <= 0) { p.grit = 3; act(p, 'none'); } else if (w.folk.some((q) => q.mode === 'chase' && apart(p, q) < 2.5)) p.held = 1; return; }
  p.offer = offer(w, p); if (f.whistle && !p.horse) whistle(w, p);
  if (f.use) use(w, p);
  const h = horseOf(w, p.horse); if (h) { steer(w, h, f); if (p.held > 0) h.speed *= 0.985; carry(p, h); trample(w, p); return; }
  if (p.stun > 0) { walk(p, 0, 0, 0); return; }
  const busy = (p.act === 'punch' && p.t < 0.36) || (p.act === 'shove' && p.t < 0.4);
  if (!busy) {
    if (f.hit || f.shove) {
      act(p, f.hit ? 'punch' : 'shove'); p.t = 0;
      // Fists find the nearest face without needing perfect aim.
      const q = w.folk.filter((o) => up(o) && apart(o, p) < 2 && Math.abs(wrap(towards(p, o) - p.facing)) < 1.7).sort((a, b) => apart(a, p) - apart(b, p))[0]; if (q) p.facing = towards(p, q);
    } else act(p, 'none');
  } else if (p.t >= 0.12 && p.t - STEP < 0.12) land(w, p, p.act === 'punch');
  const l = Math.min(1, Math.hypot(f.mx, f.mz)), was = p.gone, a = p.facing;
  walk(p, f.mx, f.mz, l * (f.run ? RUN : WALK) * (p.held > 0 ? 0.4 : busy ? 0.4 : 1)); if (busy) { p.facing = a; turnTo(p, a); }
  const stride = p.speed > 3.2 ? 1.35 : 0.72; if (Math.floor(p.gone / stride) !== Math.floor(was / stride)) note(w, wading(p.x, p.z) ? 'splash' : 'step', p, p.speed / RUN);
}
/** Ride somebody down and the street will have something to say. */
function trample(w: World, p: Player) {
  if (p.speed < 5.2) return; for (const f of w.folk) if (up(f) && f.stun <= 0) { const nx = p.x + Math.sin(p.facing) * 0.9, nz = p.z + Math.cos(p.facing) * 0.9; if (Math.min(apart(p, f), Math.hypot(f.x - nx, f.z - nz)) < 0.75) { hurt(w, f, p, 1.2, 3, 1); wrong(w, p, 'brute', 2, 10); } }
}
