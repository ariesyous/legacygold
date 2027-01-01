/** When the gang comes for a whole town. A bell gives a minute's warning, then there are riders in the street, and what they carry off can be followed home. */
import { DENS, RIDERS } from './bandits';
import { apart, lying, towards, turnTo, walk } from './bodies';
import { RAID, TROUBLE } from './feel';
import { facing } from './duel';
import { assail } from './fight';
import { act, homeOf, live, plan, rouse } from './folk';
import { disband, riders, sally } from './gang';
import { from } from './gunmen';
import { dismount } from './horse';
import { settled } from './law';
import { go } from './paths';
import { isKeeper } from './rooms';
import { nextRandom, pick, range } from './rng';
import { line, note, say } from './say';
import { COUNTERS, outOf, SPOTS, spotOf, TOWNS, townOf } from './town';
import { travels } from './travel';
import { rolling } from './wagon';
import { FIRST, type Folk, type Job, type Player, type Raid, type Stash, STEP, type World } from './types';

export const peace = (): Raid => ({ stage: 'none', town: 0, den: 0, t: 0, marks: [], sent: 0, slain: 0, took: 0, saved: 0, helped: [] });
/** What is worth stealing in each town: the assay office or the guild, and two stalls. */
const RICH = [[SPOTS[spotOf('assay')], COUNTERS[1], COUNTERS[3]], [SPOTS[spotOf('guilddoor')], COUNTERS[4], COUNTERS[6]]];
/** Which camps ride against which town. */
const AGAINST = [[0, 1, 3], [4]];
const campOf = (n: number) => ['Crow Hollow', 'Burnt Oak', 'the road', 'Wolf Crown', 'Magpie Wood'][n];
const pence = (n: number) => (n === 1 ? '1 penny' : `${n} pence`);
export const raided = (w: World) => w.raid.stage !== 'none';
/** Is this the wrong moment for trouble to come looking? */
export const calm = (w: World) => !w.cry.on && !rolling(w) && !raided(w) && !facing(w) && w.holdup.stage === 'none' && !w.hunted.who && !w.players.some((p) => p.dead || p.stocks || p.held) && !w.bandits.some((b) => b.mode === 'chase' && !b.dead && !b.inside);

/** Ring the bell. False if there is nobody to come. */
export function sound(w: World, town: number): boolean {
  const dens = AGAINST[town].filter((c) => w.quiet[c] <= 0 && w.bandits.some((b) => b.camp === c && !b.dead)); if (!dens.length) return false;
  w.raid = { ...peace(), stage: 'warn', town, den: pick(w, dens), t: RAID.warn, marks: RICH[town].map((q) => ({ x: q.x, z: q.z, left: Math.floor(range(w, RAID.gold[0], RAID.gold[1])), work: 0 })) };
  const c = TOWNS[town]; note(w, 'raid', c, 0, `Riders are coming for ${c.name}`); note(w, 'tocsin', c); return true;
}
/** Anybody who lives in this town and has somewhere to hide goes there, until it is over. */
export const hiding = (w: World, f: Folk) => { if (!raided(w) || homeOf(f) !== w.raid.town || f.trade === 'reeve' || travels(f)) return false; const s = SPOTS[plan(f, 3)[0]], c = TOWNS[w.raid.town]; return !!s.inside && Math.hypot(s.x - c.x, s.z - c.z) < 85; };
/** The law, and up to three people who have had enough. */
function recruit(w: World) {
  let bold = w.folk.filter((f) => f.mode === 'guard' && f.trade !== 'reeve').length;
  for (const f of w.folk) {
    if (f.dead || lying(f) || isKeeper(f) || f.stun > 0 || homeOf(f) !== w.raid.town || travels(f) || !['live', 'nag', 'flee'].includes(f.mode) || outOf(f.x, f.z) > 85) continue; if (f.trade !== 'reeve') { if (!f.bold || f.trade === 'farmer' || f.trade === 'hermit' || bold >= RAID.bold || f.hp < 3) continue; bold++; }
    if (f.horse) dismount(w, f); rouse(f); f.mode = 'guard'; f.cool = range(w, 0, 0.6); if (nextRandom(w) < 0.5) say(w, f, line(w, 'guard'), true);
  }
}
/** Standing up to them. */
export function guard(w: World, f: Folk) {
  const R = w.raid; if (!raided(w)) { live(f); return; } const c = TOWNS[R.town];
  const b = riders(w).filter((q) => !lying(q) && (apart(q, f) < 11 || Math.hypot(q.x - c.x, q.z - c.z) < 24)).sort((p, q) => apart(p, f) - apart(q, f))[0];
  if (b && (apart(b, f) < 3.4 || f.act === 'strike') && assail(w, f, b, b.horse ? 2.2 : 1.95, f.trade === 'reeve' ? RAID.spear : RAID.fist, 0.3)) return;
  act(f, 'none'); if (b) { go(w, f, b.x, b.z, f.trade === 'reeve' ? 3.6 : 3.2, 1.2, 1); return; }
  // Nobody yet: out in the middle, spread about, looking the way they will come.
  const a = f.id * 2.4, x = c.x + Math.sin(a) * 6, z = c.z + Math.cos(a) * 4; if (go(w, f, x, z, 3.6, 1.5)) { walk(f, 0, 0, 0); turnTo(f, towards(f, DENS[R.den])); if (f.sayT <= 0 && nextRandom(w) < STEP / 9) say(w, f, line(w, 'guard'), true); }
}
/** The gold at the camp, whether or not anything was there already. */
function hoard(w: World, camp: number, town: number, n: number) { const s = w.stash; w.stash = { camp, town, pence: n + (s ? s.pence : 0), left: RAID.stash }; }
/** Everybody has gone. Count it up. */
function finish(w: World) {
  const R = w.raid, name = TOWNS[R.town].name; R.saved += R.marks.reduce((n, m) => n + m.left, 0); if (R.took) hoard(w, R.den, R.town, R.took);
  for (const id of R.helped) { const p = w.players.find((q) => q.id === id); if (!p || p.dead || w.cry.on) continue; const pay = Math.floor(RAID.thanks + R.saved * RAID.share); p.purse += pay; if (!R.took) settled(p, R.town); note(w, 'coin', p, 3, `${name} thanks you: ${pence(pay)}`); }
  note(w, 'raid', TOWNS[R.town], R.took ? 3 : 2, R.took ? `${pence(R.took)} gone to ${campOf(R.den)}` : `${name} is safe`); for (const f of w.folk) if (f.mode === 'guard') live(f); disband(w); w.raid = peace();
}
/** Night falls on whatever was going on, and they had the best of it. */
export function overnight(w: World, secs: number) {
  if (raided(w)) { const R = w.raid; R.took += R.marks.reduce((n, m) => n + m.left, 0) + riders(w).reduce((n, b) => n + b.sack, 0); if (R.took) hoard(w, R.den, R.town, R.took); w.raid = peace(); }
  disband(w); if (w.stash && (w.stash.left -= secs) <= 0) w.stash = null; w.trouble.raid -= secs; w.trouble.road = Math.max(60, w.trouble.road - secs);
}
export function raid(w: World) {
  const R = w.raid, c = TOWNS[R.town]; if (w.stash && (w.stash.left -= STEP) <= 0) w.stash = null;
  if (R.stage === 'none') {
    if (w.trouble.raid > 0) { w.trouble.raid -= STEP; return; } if (w.tick % 60 || w.sky.hour < 9 || w.sky.hour > 18 || !calm(w)) return;
    const p = pick(w, w.players), t = townOf(p.x, p.z); w.trouble.raid = sound(w, t) || sound(w, 1 - t) ? range(w, TROUBLE.raid[0], TROUBLE.raid[1]) : 240; return;
  }
  if (w.tick % 20 === 0 && R.stage !== 'out') recruit(w);
  if ((R.stage === 'warn' || R.stage === 'in') && w.tick % 150 === 0) note(w, 'tocsin', c);
  if (R.stage === 'warn') {
    if ((R.t -= STEP) > 0) return; const d = DENS[R.den], way = Math.atan2(d.x - c.x, d.z - c.z), at = from(w, c.x, c.z, 95, 125, way) ?? from(w, c.x, c.z, 90, 130); if (!at) { R.t = 1; return; }
    R.sent = sally(w, Math.floor(range(w, RAID.riders[0], RAID.riders[1] + 1)), at, c, 'rob'); R.stage = 'in'; R.t = 0; note(w, 'horn', { x: at[0], z: at[1] }, 2); note(w, 'raid', c, 1, 'They are here'); return;
  }
  R.t += STEP; const all = riders(w), up = all.filter((b) => !lying(b));
  if (R.stage === 'in' && (R.t > 60 || all.some((b) => Math.hypot(b.x - c.x, b.z - c.z) < 42))) { R.stage = 'rob'; R.t = 0; }
  if (R.stage !== 'out' && (up.length <= 2 || R.t > RAID.stay || (R.stage === 'rob' && !all.some((b) => b.mode === 'rob')) || !R.marks.some((m) => m.left))) { R.stage = 'out'; R.t = 0; if (up[0]) say(w, up[0], line(w, 'away'), true); }
  if (R.stage === 'out' && !all.length && !w.bandits.some((b) => b.camp === RIDERS && b.sack)) finish(w);
}

/** What was stolen, lying at their camp. */
export const stashAt = (s: Stash) => ({ x: DENS[s.camp].x + 1.7, z: DENS[s.camp].z - 1.2 });
/** Pick it all up. It is a job like any other from then on, and dropping it means keeping it. */
export function sacks(w: World, p: Player) {
  const s = w.stash; if (!s) return; w.stash = null; const f = w.folk.find((q) => q.trade === 'reeve' && !q.dead && homeOf(q) === s.town);
  const j: Job = { id: w.day * 10 + 1e6 + s.camp, kind: 'sacks', from: f?.id ?? (s.town ? FIRST + 28 : FIRST), giver: TOWNS[s.town].name, to: s.camp, name: TOWNS[s.town].name, what: 'the stolen gold', pay: Math.floor(RAID.thanks + s.pence * RAID.share), owed: s.pence, got: true, asked: false };
  p.jobs.push(j); act(p, 'stoop'); p.t = 0; p.stun = 0.8; note(w, 'job', p, 1, `Take ${pence(s.pence)} back to ${j.name}, or keep it (see the map)`);
}
