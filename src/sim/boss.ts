/** The four who run the camps. Each has a way of fighting, and a price that either law door will pay. */
import { BOSSES, DENS, MAGPIE, NELL, TAM } from './bandits';
import { apart, clear, shot, towards, walk } from './bodies';
import { BOSS } from './feel';
import { assail } from './fight';
import { act } from './folk';
import { fire, gunplay } from './gunmen';
import { go } from './paths';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { type Bandit, type Player, STEP, type World } from './types';

/** What is on the poster. It goes with the name, so a successor is worth something else. */
export const worth = (b: Bandit) => BOSSES[b.id].pay + (b.look % 11);
/** Those still at large, for the posters. */
export const wanted = (w: World) => w.bandits.filter((b) => BOSSES[b.id] && !b.dead && !b.inside);
/** The end of one of them. The rest lose heart, and the camp is empty for days. */
export function fallen(w: World, b: Bandit, p?: Player) {
  w.quiet[b.camp] = BOSS.empty; const rest = w.bandits.filter((o) => o.camp === b.camp && o !== b && !o.dead && !o.inside).sort((x, y) => apart(x, b) - apart(y, b));
  for (const o of rest) { o.mode = 'flee'; o.modeT = 26; o.way = []; o.level = o.hold = 0; if (o.act !== 'down') act(o, 'none'); } if (rest[0]) say(w, rest[0], line(w, 'broken'), true);
  // Anybody already asked to do it is owed for it, whoever did.
  for (const q of w.players) { const had = q.jobs.find((j) => j.kind === 'head' && !j.got && j.name === b.name); if (!had) continue; if (q === p) q.jobs = q.jobs.filter((j) => j !== had); else had.got = true; }
  if (!p) return;
  p.jobs.push({ id: w.day * 10 + 2e6 + b.camp, kind: 'head', from: 0, giver: '', to: b.camp, name: b.name, what: '', pay: worth(b), owed: 0, got: true, asked: false }); note(w, 'job', p, 1, `${b.name} is dead. ${worth(b)} pence at either law door`);
}

/** Two pistols, one after the other, and never in the same place for both. */
function nell(w: World, b: Bandit, p: Player, saw: boolean, d: number): boolean {
  const g = BOSS.nell; if (!saw) { b.level = b.hold = 0; if (b.act === 'aim') act(b, 'none'); return false; }
  if (b.level > 0) { b.level -= STEP; if (b.level <= 0) { b.level = 0; if (shot(b, p)) fire(w, b, p, g); if (b.hold) b.hold = 0; else { b.hold = 1; b.level = g.second; } } }
  else if (b.cool <= 0 && d < g.far && shot(b, p)) { b.level = g.show; b.hold = 0; note(w, 'glint', b); }
  // Round and round, changing her mind.
  if ((b.wary -= STEP) <= 0) { b.wary = range(w, 0.8, 2.1); b.knows = !b.knows; } const a = towards(p, b), s = b.knows ? 1 : -1, out = d < 4.5 ? 1.8 : Math.max(-1, Math.min(1, (g.keep - d) / 4)), was = b.gone;
  walk(b, Math.cos(a) * s + Math.sin(a) * out, -Math.sin(a) * s + Math.cos(a) * out, d < 5 ? 4.3 : g.pace); if (b.gone - was < STEP * 0.8) b.wary = Math.min(b.wary, 0.1);
  b.facing = towards(b, p); act(b, b.level > 0 ? 'aim' : 'none'); return true;
}
/** Slow enough to see coming, and not to be stood in front of. Everything he does takes nearly twice as long. */
function tam(w: World, b: Bandit, p: Player, saw: boolean): boolean {
  const g = BOSS.tam; if (b.act === 'strike' && w.tick % 5 < 2) { b.t -= STEP; walk(b, 0, 0, 0); return true; }
  if ((saw || b.act === 'strike') && assail(w, b, p, g.reach, g.harm, g.push, g.stun)) return true; act(b, 'none'); go(w, b, b.jx, b.jz, g.pace, 1.2, 1); return true;
}
/** Somewhere else to shoot from. */
function nest(w: World, b: Bandit, p: Player) {
  let top = -1e9; const c = DENS[b.camp]; for (let i = 0; i < 24; i++) { const a = range(w, 0, 6.283), r = range(w, 16, 34), q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; if (!clear(q.x, q.z, 0.5) || apart(b, q) < 5 || Math.hypot(q.x - c.x, q.z - c.z) > 46) continue; const score = (shot(q, p) ? 16 : 0) - Math.abs(apart(b, q) - 13) + nextRandom(w) * 4; if (score > top) { top = score; b.jx = q.x; b.jz = q.z; } }
  b.hold = top > -1e9 ? 6 : 0; b.way = [];
}
/** One shot from a long way off, and then gone. */
function magpie(w: World, b: Bandit, p: Player, saw: boolean, d: number): boolean {
  const g = BOSS.magpie; if (b.act === 'aim' || b.act === 'strike') { const was = b.act; gunplay(w, b, p, saw, g, 1.6); if (was === 'aim' && b.act !== 'aim') nest(w, b, p); return true; }
  if (saw && d < 2.6 && assail(w, b, p, 1.95, 1.6, 0.6)) return true;
  if (b.hold > 0) { b.hold = Math.max(0, b.hold - STEP); act(b, 'none'); if (go(w, b, b.jx, b.jz, 4.7, 1)) { b.hold = 0; b.cool = range(w, g.wait[0], g.wait[1]); } return true; }
  if (d < 9 || (!saw && b.cool <= 0)) { nest(w, b, p); if (!b.hold) return false; return true; }
  return gunplay(w, b, p, saw, g, 1.6, 99);
}
/** Whatever is particular to them. False if they should do as anybody else would. */
export function boss(w: World, b: Bandit, p: Player, saw: boolean, d: number): boolean { return b.id === NELL ? nell(w, b, p, saw, d) : b.id === TAM ? tam(w, b, p, saw) : b.id === MAGPIE ? magpie(w, b, p, saw, d) : false; }
/** She sees much further than the rest of them, once she is looking. */
export const spots = (w: World, b: Bandit, p: Player, d: number) => b.id === MAGPIE && d < BOSS.magpie.far * (1 - 0.4 * w.sky.fog) && (b.mode === 'chase' || d < 34) && shot(b, p);
