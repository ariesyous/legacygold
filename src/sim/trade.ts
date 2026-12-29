/** Things money buys: a bed, a drink, better gear, and a wet piece of ground to call your own. */
import { apart } from './bodies';
import { CLAIM } from './country';
import { morning, room, WHOLE } from './fight';
import { SHOTS } from './feel';
import { act, FIRST } from './folk';
import { keeper } from './jobs';
import { nextRandom, range } from './rng';
import { note, say } from './say';
import { COUNTERS, FLETCHER, SPOTS, spotOf } from './town';
import type { Pack, Player, World } from './types';

export const PRICE = { ale: 2, bed: 4, lantern: 15, quiver: 20, saddle: 40, claim: 60, cabin: 90, venison: 6 };
/** Aldous Finch sells lamps, and Hamo Thackeray knows horses. Whoever has their place has their trade. */
const LAMPS = FIRST, HAMO = FIRST + 7;
const by = (p: Player, [x, z]: readonly number[], r = 1.5) => Math.hypot(p.x - x, p.z - z) < r, door = (id: string) => { const s = SPOTS[spotOf(id)]; return [s.x, s.z] as const; };
const late = (w: World) => w.sky.hour >= 17 || w.sky.hour < 5;
/** Nobody sleeps with the street up, or with a bandit at the door. */
const safe = (w: World, p: Player) => !w.cry.on && !w.bandits.some((b) => !b.dead && !b.inside && b.mode === 'chase' && apart(b, p) < 40);

/** Over a counter, or from Hamo in person. Only things you could pay for are mentioned. */
export function shopping(w: World, p: Player): Player['offer'] {
  if (w.cry.on) return null; const k = keeper(w, p), counter = COUNTERS.findIndex((q) => by(p, [q.x, q.z], 1.35));
  if (k?.id === LAMPS && !p.kit.lantern && p.purse >= PRICE.lantern) return { use: 'ware', to: 1, text: `Buy a lantern, ${PRICE.lantern} pence` };
  if (k && counter === FLETCHER && !p.kit.quiver && p.purse >= PRICE.quiver) return { use: 'ware', to: 2, text: `Buy a bigger quiver, ${PRICE.quiver} pence` };
  const h = w.folk[HAMO - FIRST]; if (h && h.id === HAMO && !h.dead && !h.inside && h.mode === 'live' && apart(p, h) < 2 && !p.kit.saddle && p.purse >= PRICE.saddle) return { use: 'ware', to: 3, text: `Buy a better saddle, ${PRICE.saddle} pence` };
  return null;
}
/** Things that belong to a place and not to a person, so they are there at any hour. */
export function housing(w: World, p: Player): Player['offer'] {
  const pack = w.packs.findIndex((q) => q.owner === p.id && Math.hypot(q.x - p.x, q.z - p.z) < 1.5); if (pack >= 0) return { use: 'pack', to: pack, text: 'Take up the last stranger\'s things' };
  if (w.cry.on) return null;
  if (by(p, door('in3'), 1.4)) {
    if (p.venison) { const j = p.jobs.find((q) => q.kind === 'venison'); return j ? { use: 'sell', to: j.id, text: `Hand over the venison, ${j.pay} pence` } : { use: 'sell', to: 0, text: `Sell the venison, ${PRICE.venison} pence` }; }
    if (p.purse >= PRICE.ale) return { use: 'ware', to: 0, text: `A cup of ale, ${PRICE.ale} pence` };
  }
  if (by(p, door('in6')) && safe(w, p)) return !late(w) ? { use: 'info', to: 0, text: 'Beds from five o\'clock' } : p.purse >= PRICE.bed ? { use: 'sleep', to: PRICE.bed, text: `A bed until morning, ${PRICE.bed} pence` } : { use: 'info', to: 0, text: `A bed is ${PRICE.bed} pence` };
  const c = w.claim;
  if (by(p, CLAIM.sign)) { const [what, cost] = c.stage === 0 ? ['Buy this claim', PRICE.claim] : ['Build a cabin', PRICE.cabin]; if (c.stage < 2) return p.purse >= cost ? { use: 'ware', to: 4 + c.stage, text: `${what}, ${cost} pence` } : { use: 'info', to: 0, text: `${what}: ${cost} pence, when you have it` }; }
  if (c.stage > 0 && by(p, CLAIM.dig)) return c.dug !== w.day ? { use: 'dig', to: 0, text: 'Dig your claim' } : { use: 'info', to: 0, text: 'Dug out for today' };
  if (c.stage > 1 && by(p, CLAIM.door) && safe(w, p)) return late(w) ? { use: 'sleep', to: 0, text: 'Sleep until morning' } : { use: 'info', to: 0, text: 'Home. Too early for bed' };
  return null;
}
/** The Use button, for all of the above. True if it was one of them. */
export function deal(w: World, p: Player): boolean {
  const o = p.offer!, pay = (n: number, s: string) => { p.purse -= n; note(w, 'coin', p, 1, s); }, k = keeper(w, p);
  switch (o.use) {
    case 'info': note(w, 'note', p, 0, o.text); return true;
    case 'ware':
      if (o.to === 0) { pay(PRICE.ale, 'Warm, and mostly ale'); p.hp = Math.min(WHOLE, p.hp + 3); act(p, 'drink'); p.stun = 1.5; }
      if (o.to === 1) { pay(PRICE.lantern, 'A lantern. It lights itself after dark'); p.kit.lantern = true; if (k) say(w, k, 'Mind the wick.'); }
      if (o.to === 2) { pay(PRICE.quiver, 'Room for 50 arrows'); p.kit.quiver = true; if (k) say(w, k, 'Now you only have to hit something.'); }
      if (o.to === 3) { pay(PRICE.saddle, 'Farthing likes it'); p.kit.saddle = true; const h = w.folk.find((f) => f.id === HAMO); if (h) say(w, h, 'She will go like butter.'); }
      if (o.to === 4) { pay(PRICE.claim, 'Yours. Mud and all'); w.claim.stage = 1; w.claim.dug = 0; }
      if (o.to === 5) { pay(PRICE.cabin, 'Four walls and most of a roof'); w.claim.stage = 2; } return true;
    case 'sell': { const j = p.jobs.find((q) => q.id === o.to && q.kind === 'venison'), n = j ? j.pay : PRICE.venison; p.venison--; p.purse += n; if (j) p.jobs = p.jobs.filter((q) => q !== j); note(w, 'coin', p, 2, `Paid ${n} pence`); return true; }
    case 'dig': { const n = Math.floor(range(w, 4, 10)); w.claim.dug = w.day; act(p, 'swing'); p.stun = 1.9; p.purse += n; note(w, 'coin', p, 2, `Gold! Worth ${n} pence`); return true; }
    case 'sleep': p.purse -= o.to; p.hp = WHOLE; p.grit = 5; p.slip = 0; morning(w, false); note(w, 'slept', p, o.to ? 0 : 1, o.to ? BEDS[Math.floor(nextRandom(w) * BEDS.length)] : 'Rain came in by the door. It is your rain, and your door.'); return true;
    case 'pack': { const q = w.packs[o.to]; if (!q) return true; w.packs.splice(o.to, 1); p.purse += q.purse; p.venison += q.venison; for (const s of ['lantern', 'quiver', 'saddle'] as const) p.kit[s] ||= q.kit[s]; p.arrows = Math.min(room(p), p.arrows + q.arrows); p.shot = Math.min(SHOTS, p.shot + q.shot); act(p, 'stoop'); p.stun = 0.9; note(w, 'coin', p, 3, `Theirs, and now yours: ${holds(q)}`); return true; }
    default: return false;
  }
}
const BEDS = ['The bed was short, the bread was long, and nobody robbed you.', 'You slept through two fights and a bell.', 'Something walked over you in the night. It was probably a cat.'];
const holds = (q: Pack) => [q.purse ? `${q.purse} pence` : '', q.kit.lantern ? 'a lantern' : '', q.kit.quiver ? 'a quiver' : '', q.kit.saddle ? 'a saddle' : '', q.venison ? 'venison' : ''].filter(Boolean).join(', ') || 'a few arrows';
