/** Those who found it easier to take gold than to dig for it. The camps, and those who wait by the road. */
import { apart, clear, lying, open, sees, shot, towards, turnTo, walk } from './bodies';
import { act, BODY, somebody } from './folk';
import { assail, mend, snipe } from './fight';
import { OUTLAWS } from './feel';
import { gunplay } from './gunmen';
import { go } from './paths';
import { nextRandom, pick, range } from './rng';
import { line, say } from './say';
import { FORT } from './country';
import { CAMPS, outOf } from './town';
import { type Arm, type Bandit, type Player, STEP, type World } from './types';

export const OUTLAW = 700;
/** Each camp, by number. The road has no fire to sit round. */
export const DENS = [CAMPS[0], CAMPS[1], { x: 0, z: 0 }, FORT, CAMPS[2]];
export const CHIEF = OUTLAW + 10;
const KIT: [number, Arm][] = [[0, 'sword'], [0, 'club'], [0, 'bow'], [0, 'sword'], [1, 'sword'], [1, 'pistol'], [1, 'club'], [2, 'sword'], [2, 'club'], [2, 'pistol'],
  // Wolf Crown: a chief, two on the bank with a bow and a long gun, and three who mean it.
  [3, 'sword'], [3, 'bow'], [3, 'long'], [3, 'club'], [3, 'sword'], [3, 'sword'],
  // Magpie Wood, in the far valley.
  [4, 'sword'], [4, 'bow'], [4, 'club'], [4, 'sword'], [4, 'pistol'],
  // The riders.
  [5, 'pistol'], [5, 'sword'], [5, 'pistol'], [5, 'club'], [5, 'long'], [5, 'sword'], [5, 'pistol'], [5, 'sword']];
/** How many there were at first, and how many before there were riders. */
const OLD = 16, FOOT = 21;
/** The road, and the riders. Neither has a camp of its own. */
export const ROAD = 2, RIDERS = 5;
const CHIEFS = ['Godric Wolf', 'Hild Halfhand', 'Black Morwenna', 'Sir Hugh Unpaid', 'Ragged Isobel', 'The Miller of Dunn'];
/** What it takes to kill one. */
export const stout = (b: Bandit) => (b.id === CHIEF ? 20 : b.camp === 3 ? 9 : BODY.bandit!);
const NAMES = ['Crooked Alwin', 'Red Mab', 'Nine-Finger Tom', 'Sour Wilkin', 'Black Annis', 'Dirk the Lesser', 'Old Scratch', 'Hob No-Name', 'Lame Gib', 'Sly Merrin', 'Cutty Joan', 'Pox Harry', 'Grim Eda', 'One-Eyed Watt', 'Silent Bram', 'Mother Knuckle', 'Magpie Nan', 'Six-Bells Roger', 'Weeping Colm', 'Bess No-Thumbs', 'The Sexton', 'Long Tibb', 'Sorrel Jack', 'Mad Oswin', 'Kate Spurs', 'The Curate', 'Dead-Eye Pim', 'Rowan Half-Ear', 'Greasy Lil', 'Sam Gallows', 'Ivy Trample'];

/** Where each of them stands when there is nobody to rob. */
const post = (b: Bandit): [number, number] => { const c = DENS[b.camp], a = (b.id - OUTLAW) * 1.9; return [c.x + Math.sin(a) * 2.5, c.z + Math.cos(a) * 2.5]; };
/** A new face in an old place. */
export function fresh(w: World, b: Bandit, x: number, z: number) {
  const chief = b.id === CHIEF, free = (chief ? CHIEFS : NAMES).filter((n) => !w.bandits.some((o) => o !== b && o.name === n)), arm = KIT[b.id - OUTLAW][1];
  Object.assign(b, somebody(w, b.id, pick(w, free), 'bandit', true, (chief ? 20000 : 300) + Math.floor(nextRandom(w) * 9000))); b.hp = stout(b); if (chief) b.grit = 6; b.arm = arm; b.there = false; b.pocket = Math.floor(chief ? range(w, 38, 56) : range(w, 4, 11)); b.x = b.px = b.sx = x; b.z = b.pz = b.sz = z; b.modeT = 0;
}
function gather(w: World, a: number, b: number) {
  KIT.slice(a, b).forEach(([camp], k) => { const i = a + k; const b: Bandit = { ...somebody(w, OUTLAW + i, '', 'bandit', true, 0), camp, sack: 0, hold: 0, level: 0 }; w.bandits.push(b); const away = camp === ROAD || camp === RIDERS, [x, z] = away ? [0, 0] : post(b); fresh(w, b, x, z); b.inside = away; });
}
export const makeBandits = (w: World) => gather(w, 0, OLD), eastBandits = (w: World) => gather(w, OLD, FOOT), makeRiders = (w: World) => gather(w, FOOT, KIT.length);
/** Give everybody still standing what they ought to be carrying. */
export function arm(w: World) { for (const b of w.bandits) if (!b.dead) b.arm = KIT[b.id - OUTLAW][1]; }
const armed = (b: Bandit) => (b.arm === 'pistol' || b.arm === 'long' ? OUTLAWS.gun[b.arm] : null), far = (b: Bandit) => b.arm === 'bow' || !!armed(b);
/** One of them has seen you, or felt you. The rest of the fire gets up as well. */
export function rally(w: World, b: Bandit, p?: Player) {
  if (b.camp === RIDERS) return; // They have their own ideas.
  const first = !w.bandits.some((o) => o.camp === b.camp && o.mode === 'chase'), at = p ?? b;
  for (const o of w.bandits) if (o.camp === b.camp && !o.dead && !o.inside && o.mode !== 'chase') { o.mode = 'chase'; o.modeT = 0; o.way = []; o.jx = at.x; o.jz = at.z; o.cool = range(w, 0, 0.4); o.out = o.arm !== 'none'; if (o.act !== 'down') act(o, 'none'); }
  if (first) say(w, b, line(w, 'bandit'), true);
}

function one(w: World, b: Bandit) {
  if (b.dead) {
    b.dead += STEP; b.back -= STEP; if (!b.inside && ((b.dead > 40 && w.players.every((p) => apart(p, b) > 20)) || b.dead > 150)) b.inside = true;
    if (b.camp !== 2 && b.inside && b.back <= 0 && w.players.every((p) => Math.hypot(p.x - DENS[b.camp].x, p.z - DENS[b.camp].z) > 60)) fresh(w, b, ...post(b)); return;
  }
  // Nobody near, nothing to see: they keep still until somebody comes.
  if (b.inside || (b.mode === 'live' && w.players.every((p) => apart(p, b) > 90))) return; mend(b, stout(b));
  if (b.act === 'down') { if (b.stun <= 0) { b.grit = 3; act(b, 'none'); } return; }
  if (b.stun > 0) { walk(b, 0, 0, 0); return; }
  const p = w.players.filter((q) => !q.dead && !q.stocks).sort((x, y) => apart(b, x) - apart(b, y))[0], d = p ? apart(b, p) : 999, saw = !!p && (sees(w, b, p, 1.8) || (d < 4 && open(b.x, b.z, p.x, p.z)));
  if (b.mode === 'flee') { act(b, 'none'); if (p && d < 45 && (b.modeT -= STEP) > 0) { const a = towards(p, b); walk(b, Math.sin(a), Math.cos(a), 3.6); } else if (b.camp === 2) b.inside = true; else b.mode = 'live'; return; }
  if (b.mode === 'live') {
    if (b.camp === ROAD && w.holdup.stage !== 'none') return; // See `holdup.ts`.
    if (saw) { rally(w, b, p); return; } b.out = false; const c = DENS[b.camp]; let [x, z] = post(b);
    // The archer keeps watch, which means walking round and round.
    if (far(b)) { const a = Math.floor(w.tick / 540 + b.id) * 1.15; x = c.x + Math.sin(a) * 9.6; z = c.z + Math.cos(a) * 9.6; }
    if (go(w, b, x, z, 1.5, 0.6)) { turnTo(b, far(b) ? towards(c, b) : towards(b, c), 4); act(b, b.arm === 'club' ? 'drink' : (Math.floor(w.tick / 260) + b.id) % 3 === 0 && !far(b) ? 'talk' : 'none'); } else act(b, 'none'); return;
  }
  if (saw) { b.jx = p.x; b.jz = p.z; b.modeT = 0; } else b.modeT += STEP;
  const home = b.camp !== 2 ? Math.hypot(b.x - DENS[b.camp].x, b.z - DENS[b.camp].z) : 0;
  // They will not follow you into town, or for ever.
  if (!p || b.modeT > 7 || home > 55 || outOf(b.x, b.z) < 68) { if (b.sayT <= 0 && nextRandom(w) < 0.4) say(w, b, line(w, 'quit')); b.mode = b.camp === 2 ? 'flee' : 'live'; b.modeT = 14; b.way = []; act(b, 'none'); return; }
  if (saw && b.sayT <= 0 && nextRandom(w) < STEP / 9) say(w, b, line(w, 'bandit'), true);
  const g = armed(b); if (g) { if (gunplay(w, b, p, saw, g, OUTLAWS.harm, 15)) return; } else if (b.arm === 'bow' && b.act !== 'strike' && d > 3.2) {
    if (b.act === 'aim' || (saw && d < 19 && shot(b, p))) { if (snipe(w, b, p)) return; act(b, 'none'); if (d < 7.5) { const a = towards(p, b); walk(b, Math.sin(a), Math.cos(a), 2.6); } else { walk(b, 0, 0, 0); turnTo(b, towards(b, p), 6); } return; }
  } else if ((saw || b.act === 'strike') && assail(w, b, p, p.horse ? 2 : 1.95, b.id === CHIEF ? 3.1 : b.arm === 'sword' ? 2.6 : 2.1, b.arm === 'club' ? 0.8 : 0.3)) return;
  // Several at once come at you from several sides, so that one swing cannot answer them all.
  const pack = w.bandits.filter((o) => o.camp === b.camp && !o.dead && !o.inside && o.mode === 'chase' && !far(o)), n = pack.length, k = pack.indexOf(b); let [x, z] = [b.jx, b.jz];
  if (saw && n > 1 && k >= 0 && d < 12) { const a = towards(p, pack[0]) + (k / n) * Math.PI * 2, r = Math.min(1.5, d * 0.5); if (clear(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.4)) { x += Math.sin(a) * r; z += Math.cos(a) * r; } }
  act(b, 'none'); go(w, b, x, z, 4.35, n > 1 ? 0.5 : 1.1, 1);
}
export function bandits(w: World) { for (const b of w.bandits) if (b.camp !== RIDERS) one(w, b); }
export const standing = (w: World) => w.bandits.filter((b) => !b.dead && !b.inside && !lying(b));
