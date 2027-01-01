/** Things worth stealing: what each shop has, what it remembers, and who buys without asking. */
import { apart } from './bodies';
import { HEIST, ROB } from './feel';
import { homeOf } from './folk';
import { nextRandom, pick, range } from './rng';
import { note, say } from './say';
import { FIRST, type Folk, type Good, type Player, type Shop, type World } from './types';

/** What it is called, and what it is worth to somebody a long way from where it was made. */
export const GOODS: [string, number][] = [
  ['a bolt of cloth', 9], ['silver spoons', 13], ['a box of spice', 12], ['good boots', 7], ['a mantel clock', 17], ['a cask of brandy', 11], ['a sealed parcel', 14], ['a crate of glass', 12], ['a case of knives', 10], ['a fur collar', 12], ['a jar of medicine', 9], ['candlesticks', 11],
];
/** Everybody with more on them than a purse: who they are, counted from the first, what they take in a day, how many things they might give up, and which. `roads` are the ones who never close. */
export interface Till { who: number; pence: [number, number]; goods: [number, number]; sells: number[]; road?: boolean }
export const TILLS: Till[] = [
  { who: 0, pence: [8, 13], goods: [1, 1], sells: [7, 11, 4] }, { who: 11, pence: [8, 12], goods: [1, 1], sells: [0, 3] }, { who: 25, pence: [8, 14], goods: [1, 1], sells: [2, 0] }, { who: 24, pence: [9, 15], goods: [1, 1], sells: [8, 3] },
  { who: 14, pence: [15, 24], goods: [1, 2], sells: [1, 5, 11] },
  { who: 28, pence: [18, 30], goods: [1, 2], sells: [8, 4, 1] }, { who: 29, pence: [8, 12], goods: [1, 1], sells: [2, 1] }, { who: 30, pence: [17, 28], goods: [1, 2], sells: [5, 1, 9] }, { who: 31, pence: [10, 15], goods: [1, 1], sells: [10, 4] },
  { who: 35, pence: [8, 13], goods: [1, 1], sells: [0, 9] }, { who: 36, pence: [8, 13], goods: [1, 1], sells: [2, 10] }, { who: 37, pence: [9, 15], goods: [1, 1], sells: [8, 3] },
  { who: 48, pence: [12, 20], goods: [1, 2], sells: [7, 5, 0], road: true }, { who: 49, pence: [10, 17], goods: [1, 1], sells: [6], road: true }, { who: 50, pence: [10, 17], goods: [1, 1], sells: [6], road: true },
  // Behind the counters indoors.
  { who: 53, pence: [14, 22], goods: [1, 2], sells: [5, 1, 11] }, { who: 54, pence: [10, 16], goods: [1, 2], sells: [0, 3, 7] }, { who: 57, pence: [16, 26], goods: [1, 2], sells: [5, 9, 1] }, { who: 58, pence: [16, 26], goods: [1, 2], sells: [8, 4] },
];
const INDEX = new Map(TILLS.map((t, i) => [t.who, i])), at = (id: number) => INDEX.get(id - FIRST);
export const makeShops = (): Shop[] => TILLS.map(() => ({ shut: 0, wary: 0, face: 0, name: '' }));
const shopOf = (w: World, id: number): Shop | undefined => w.shops[at(id) ?? -1];
export const isShop = (id: number) => at(id) !== undefined;
/** Shut since somebody robbed it. Those who live on the road cannot afford to. */
export const closed = (w: World, id: number) => { const s = shopOf(w, id); return !!s && s.shut > 0 && !TILLS[at(id)!].road; };
/** Robbed lately, and not about to let it happen twice. */
export const wary = (w: World, id: number) => { const s = shopOf(w, id); return !!s && s.wary > 0; };
/** Which stranger this is. The next one has a different face. */
const faceOf = (p: Player) => p.look + 1;
/** They know who it was. Whoever takes over after a death was not there. */
export const barred = (w: World, p: Player, id: number) => { const s = shopOf(w, id), f = w.folk.find((q) => q.id === id); return !!s && s.wary > 0 && s.face === faceOf(p) && f?.name === s.name; };
/** Somebody behind a counter will not deal with you, and why. */
export function turned(w: World, p: Player, id: number): Player['offer'] {
  const f = w.folk.find((q) => q.id === id); if (!f) return null;
  return closed(w, id) ? { use: 'info', to: 0, text: 'Shut. They were robbed' } : barred(w, p, id) ? { use: 'info', to: 0, text: `${f.name} remembers your face` } : p.masked ? { use: 'info', to: 0, text: 'Nobody serves a mask' } : null;
}

/** What they have on them just now. Taking it is what shuts the shop. */
export function empty(w: World, f: Folk): { pence: number; goods: Good[] } {
  const i = at(f.id), s = shopOf(w, f.id), had = f.pocket; if (i === undefined || !s || s.shut > 0) { f.pocket = 0; return { pence: had, goods: [] }; }
  const t = TILLS[i], again = s.wary > 0, pence = Math.round(range(w, t.pence[0], t.pence[1] + 1) * (again ? ROB.less : 1)), n = Math.max(0, t.goods[0] + Math.floor(nextRandom(w) * (t.goods[1] - t.goods[0] + 1)) - (again ? 1 : 0)), goods: Good[] = [], from = i > 14 ? homeOf(f) : i < 5 ? 0 : t.road ? (f.x > 220 ? 0 : 1) : 1;
  for (let k = 0; k < n; k++) goods.push({ kind: pick(w, t.sells.filter((q) => t.sells.length <= n || !goods.some((g) => g.kind === q))), town: from });
  s.shut = ROB.shut; s.wary = ROB.shut + ROB.wary; s.name = f.name; s.face = 0; return { pence, goods };
}
/** They have had a good look at you. */
export function marked(w: World, p: Player, f: Folk) { const s = shopOf(w, f.id); if (s && s.wary > 0) { s.face = faceOf(p); s.name = f.name; } }

/** Time passes for the shops too, whether you were awake for it or not. */
export function pass(w: World, secs: number) { for (const s of w.shops) { s.shut = Math.max(0, s.shut - secs); s.wary = Math.max(0, s.wary - secs); if (!s.wary) { s.face = 0; s.name = ''; } } }
/** Once a day everybody has a few pence again, if somebody has been through their pockets. */
export function purses(w: World) { for (const f of w.folk) if (!f.dead && f.pocket < 2) f.pocket = 2 + ((f.id * 7 + w.day * 5) % (f.trade === 'digger' ? 4 : 7)); }

/** Somebody who buys things, and has never in their life asked where they came from. */
export const isFence = (f: { trade: Folk['trade'] }) => f.trade === 'fence';
const side = (f: Folk) => (f.id === FIRST + 51 ? 0 : 1);
/** What a thing fetches from one of them. Nobody pays full price for what the neighbours are looking for. */
export const fetches = (g: Good, town: number) => Math.round(GOODS[g.kind][1] * (g.town === town ? ROB.local : 1));
export const worthOf = (p: Player, town: number) => p.sack.reduce((n, g) => n + fetches(g, town), 0);
const things = (n: number) => (n === 1 ? '1 thing' : `${n} things`);
export function fencing(w: World, p: Player): Player['offer'] {
  const f = w.folk.find((q) => isFence(q) && !q.dead && !q.inside && q.mode === 'live' && apart(p, q) < 2.2); if (!f || w.cry.on) return null;
  return p.sack.length ? { use: 'fence', to: f.id, text: `Sell ${things(p.sack.length)}, ${worthOf(p, side(f))} pence` } : p.keg ? null : p.purse >= HEIST.keg ? { use: 'powder', to: f.id, text: `Buy a keg of powder, ${HEIST.keg} pence` } : { use: 'info', to: 0, text: `A keg of powder is ${HEIST.keg} pence` };
}
export function sellUp(w: World, p: Player, id: number) {
  const f = w.folk.find((q) => q.id === id); if (!f || !p.sack.length) return; const n = worthOf(p, side(f)), near = p.sack.filter((g) => g.town === side(f)).length;
  say(w, f, near * 2 > p.sack.length ? 'From round here? Then it is worth less.' : pick(w, ['I never saw you.', 'Lovely. I shall not ask.', 'Across the river, is it? Good.'])); f.shy = 20; p.purse += n; p.sack = []; note(w, 'coin', p, 3, `${n} pence, and no questions`);
}
