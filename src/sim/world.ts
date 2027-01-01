/** Makes a world and moves it on, one sixtieth of a second at a time. No graphics, no clock, no chance outside `w.rng`. */
import { bandits, makeBandits } from './bandits';
import { apart, fall, lying, RADIUS, sees, settle, walk } from './bodies';
import { gather, quiet, stepCry, stepThrown, uproar } from './crime';
import { makePlayer, mend, stepArrows } from './fight';
import { duel, noDuel } from './duel';
import { act, BODY, day, ghost, greet, live, makeFolk, rouse } from './folk';
import { gang } from './gang';
import { hero } from './hero';
import { clearRoad, holdup } from './holdup';
import { carry, horseOf, idle, makeHorses } from './horse';
import { find } from './find';
import { newDay, stepJobs } from './jobs';
import { law, makeLaw } from './law';
import { fresh } from './paths';
import { guard, peace, raid } from './raid';
import { nextRandom, range } from './rng';
import { grudge, held, shops, stand } from './rob';
import { makeShops } from './loot';
import { makeChests, rooms } from './rooms';
import { heist, makeLocks, makeVaults } from './heist';
import { idleWagon, wagon } from './wagon';
import { line, say } from './say';
import { settleBosses, settleEast, settleFences, settleGang, settleKeepers, settleWagon, troubles } from './settle';
import { NUGGETS, OLD_GOLD } from './town';
import { travels } from './travel';
import { type Body, clamp, type Folk, type InputFrame, type Person, type Sky, STEP, type World } from './types';
import { makeDeer, wild } from './wild';

export { RADIUS, settle } from './bodies';
export { RUN, WALK } from './hero';
/** Real seconds in a day. */
export const DAY = 480;

export function createWorld(seed: number): World {
  const w: World = {
    seed, rng: seed | 0, tick: 0,
    sky: { hour: 16.6, rate: 24 / DAY, kind: 'clear', turn: 100, rain: 0, fog: 0, wet: 0.35 },
    players: [makePlayer(1, 0)],
    folk: [], horses: [], bandits: [], deer: [], law: [], dogs: [], hunt: 0, seen: new Array<number>(64).fill(0), found: [], day: 0, risen: true, jobs: [], packs: [], claim: { stage: 0, dug: 0 }, trouble: { road: 0, raid: 0 }, raid: peace(), stash: null, holdup: clearRoad(), hunted: { who: 0, t: 0, lost: 0, x: 0, z: 0 }, quiet: [0, 0, 0, 0, 0], posted: false, shops: makeShops(), fenced: false, locks: makeLocks(), chests: makeChests(), vaults: makeVaults(), wagon: idleWagon(), duel: noDuel(), feud: false, friends: [], arrows: [], graves: [], tale: { kind: 'none', victim: '' }, cry: quiet(), thrown: [], nuggets: NUGGETS.slice(0, OLD_GOLD).map(([x, z, y]) => ({ x, z, y, back: 0 })), events: [],
  };
  makeFolk(w); w.horses = makeHorses(1, w.folk.filter((f) => f.trade === 'reeve').slice(0, 2).map((f) => f.id)); makeBandits(w); makeDeer(w); makeLaw(w); newDay(w); settleEast(w); settleGang(w); settleBosses(w); settleFences(w); settleWagon(w); settleKeepers(w); w.trouble = troubles(w); return w;
}

function weather(w: World) {
  const s: Sky = w.sky;
  s.hour = (s.hour + s.rate * STEP) % 24;
  if (s.turn > 0 && (s.turn -= STEP) <= 0) {
    const roll = nextRandom(w);
    s.kind = s.kind !== 'clear' ? 'clear' : roll < 0.8 ? 'rain' : 'fog';
    s.turn = s.kind === 'clear' ? range(w, 90, 190) : s.kind === 'fog' ? range(w, 35, 60) : range(w, 50, 95);
  }
  const ease = (v: number, to: number, secs: number) => v + clamp(to - v, -STEP / secs, STEP / secs);
  s.rain = ease(s.rain, s.kind === 'rain' ? 1 : 0, 5);
  s.fog = ease(s.fog, s.kind === 'fog' ? 1 : s.kind === 'rain' ? 0.25 : 0, 8);
  // The street soaks quickly and dries slowly. It never dries out altogether: this is a creek town.
  s.wet = s.rain > 0.3 ? ease(s.wet, 1, 14) : ease(s.wet, 0.3, 90);
}

/** Jump clear of a horse that is coming too fast to stop. */
function dodge(w: World, f: Folk): boolean {
  if (f.mode === 'dodge') { walk(f, f.jx, f.jz, 5.2); if ((f.modeT -= STEP) <= 0) { live(f); if (f.knows && w.cry.on && (f.bold || f.trade === 'reeve')) f.mode = 'chase'; } return true; }
  if (f.inside || f.horse || lying(f) || f.mode === 'gather') return false;
  for (const h of w.horses) {
    if (!h.rider || h.speed < 4.5) continue; const dx = f.x - h.x, dz = f.z - h.z, sx = Math.sin(h.facing), cz = Math.cos(h.facing), on = dx * sx + dz * cz, side = dx * cz - dz * sx;
    if (on < 0.3 || on > h.speed * 0.62 || Math.abs(side) > 1.35) continue;
    const s = side < 0 ? -1 : 1; rouse(f); f.mode = 'dodge'; f.modeT = 0.45; f.jx = cz * s; f.jz = -sx * s; if (f.sayT <= 0) say(w, f, line(w, 'jump'), true); return true;
  }
  return false;
}
function folk(w: World, f: Folk) {
  if (f.dead) { ghost(w, f); return; } mend(f, BODY[f.trade] ?? 4);
  if (f.act === 'down') { if (f.stun <= 0) { f.grit = f.trade === 'reeve' ? 4 : 3; if (f.mode === 'stand') grudge(w, f); rouse(f); f.mode = f.knows && w.cry.on && f.bold ? 'chase' : 'live'; } return; }
  if (f.stun > 0) { walk(f, 0, 0, 0); return; }
  if (f.wary > 0) f.wary -= STEP;
  if (f.mode === 'yield') { held(w, f); return; } if (f.mode === 'stand') { stand(w, f); return; }
  if (dodge(w, f)) return;
  if (f.mode === 'gather') { gather(w, f); return; }
  if (f.mode === 'guard') { guard(w, f); return; }
  if (f.mode !== 'live') { uproar(w, f); return; }
  // Somebody who has taken up the cry once will take it up again if you walk past.
  if (f.knows && w.cry.on && !travels(f) && f.hear <= 0 && !f.inside && w.cry.lost < 0.05 && nextRandom(w) < STEP / 2.5 && sees(w, f, w.players.find((p) => p.id === w.cry.who)!)) { rouse(f); f.mode = f.bold ? 'chase' : 'cry'; f.modeT = 4; return; }
  day(w, f); greet(w, f);
}

export function step(w: World, inputs: InputFrame[]) {
  w.tick++; w.events = []; fresh();
  const people: Person[] = [...w.players, ...w.folk, ...w.bandits, ...w.law];
  for (const b of [...people, ...w.horses, ...w.deer, ...w.dogs]) { b.px = b.x; b.pz = b.z; b.pf = b.facing; }
  for (const p of people) { p.t += STEP; if (p.stun > 0) p.stun -= STEP; if (p.sayT > 0) p.sayT -= STEP; if (p.act === 'hurt' && p.stun <= 0) act(p, 'none'); }
  for (const p of people) if (p.vx || p.vz) { if (!p.horse && !(p as Folk).inside) { p.x += p.vx * STEP; p.z += p.vz * STEP; settle(p); } p.vx *= 0.86; p.vz *= 0.86; if (Math.hypot(p.vx, p.vz) < 0.15) p.vx = p.vz = 0; }
  weather(w);
  w.players.forEach((q, i) => hero(w, q, inputs[i] ?? { mx: 0, mz: 0, run: false }));
  for (const f of w.folk) folk(w, f); bandits(w); gang(w); holdup(w); duel(w); raid(w); wagon(w); heist(w); law(w); wild(w); find(w); stepJobs(w); shops(w); rooms(w);
  if (w.packs.length) { for (const q of w.packs) q.left -= STEP; w.packs = w.packs.filter((q) => q.left > 0); }
  for (const h of w.horses) { idle(w, h); if (!w.players.some((p) => p.id === h.rider)) fall(h, false); }
  for (const p of people) { const h = horseOf(w, p.horse); if (h) carry(p, h); }
  stepCry(w); stepThrown(w); stepArrows(w); for (const n of w.nuggets) if (n.back > 0) n.back -= STEP;
  // Nobody stands inside anybody else, apart from those who have been trying to get past for too long.
  const all: Body[] = [...w.players.filter((p) => !p.horse && !p.stocks && !p.dead), ...[...w.folk, ...w.bandits, ...w.law].filter((f) => !f.inside && !f.horse && f.stuck < 5 && !lying(f) && f.mode !== 'gather')];
  const still = (b: Body) => { const a = (b as Person).act; return a === 'sit' || a === 'swing' || a === 'stoop'; };
  for (const p of w.players) if (!p.horse) for (const g of w.graves) { const d = Math.hypot(p.x - g.x, p.z - g.z); if (d < 0.65 && d > 1e-6) { p.x += ((p.x - g.x) / d) * (0.65 - d); p.z += ((p.z - g.z) / d) * (0.65 - d); } }
  for (let i = 0; i < all.length; i++) {
    const a = all[i];
    for (let j = i + 1; j < all.length; j++) { const b = all[j]; if (Math.abs(b.x - a.x) > 0.6) continue; const d = apart(a, b); if (d < 0.6 && d > 1e-6) { const k = (0.6 - d) / d / 2, x = (b.x - a.x) * k, z = (b.z - a.z) * k, sa = still(a) ? 0 : still(b) ? 2 : 1, sb = still(b) ? 0 : still(a) ? 2 : 1; a.x -= x * sa; a.z -= z * sa; b.x += x * sb; b.z += z * sb; } }
    for (const h of w.horses) if (Math.abs(h.x - a.x) < 1.4 && Math.abs(h.z - a.z) < 1.4) for (const o of [-0.6, 0, 0.6]) { const x = a.x - h.x - Math.sin(h.facing) * o, z = a.z - h.z - Math.cos(h.facing) * o, d = Math.hypot(x, z), m = 0.72; if (d < m && d > 1e-6 && !still(a)) { a.x += (x / d) * (m - d); a.z += (z / d) * (m - d); } }
    if (!still(a)) settle(a, RADIUS);
  }
}
