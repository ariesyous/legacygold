/** The people of both towns: who they are, where they ought to be at any hour, and what they do when nothing is wrong. */
import { ahead, apart, clear, lying, settle, towards, turnTo, walk } from './bodies';
import { dismount, driveTo, horseOf, TROT } from './horse';
import { go } from './paths';
import { hiding } from './raid';
import { closed } from './loot';
import { hallAt, hallBy } from './halls';
import { indoors } from './rooms';
import { nextRandom, pick, range } from './rng';
import { chatter, hello, line, note, say } from './say';
import { FAR_PLOTS, NORTH, PLOTS, SPOTS, spotOf, townOf } from './town';
import { saddle, travel, travels } from './travel';
import { type Act, type Body, FIRST, type Folk, type Person, STEP, type Trade, type World } from './types';

export { FIRST } from './types';
/** Name, trade, whether they will stand up to you, and the day: an hour, then places to choose from. The last entry is bed, and lasts until morning. */
const CAST: [string, Trade, boolean, string][] = [
  ['Aldous Finch', 'merchant', false, '7 stall0; 17.8 square0|ale0|in3; 21.4 in6'],
  ['Marrow Bess', 'washer', false, '6.4 wash0; 12 well|line; 14 wash0; 17.6 line|square1; 20.4 in11'],
  ['Odo Two-Pans', 'digger', false, '6 sluice0; 12 fireA|fire0; 13.2 sluice0; 18 ale0|in3|fire0; 22 tent0'],
  ['Wat Garrow', 'digger', true, '6.2 sluice1; 12.2 fire1|fireA; 13.3 sluice1; 18.2 ale1|in3|fire1; 22.6 tent5'],
  ['Brother Anselm', 'monk', false, '5.6 graves|chapel; 9 square2|well; 12 in0; 14 graves|chapel; 16 square0|square2; 19.5 in0'],
  ['Lady Isolde Crane', 'lady', false, '9 shopA|shopB; 11.5 assay; 13 in6; 14.8 shopB|shopC|bench1; 17.8 in5; 19.6 in6'],
  ['Jory Pike', 'reeve', true, '6 watchB; 10 watchC; 14 watchB; 18 watchD; 22 in1'],
  ['Hamo Thackeray', 'drover', false, '6 stalls; 11 hay|yard; 13 porchA|ale3; 14 stalls; 18.1 in3|ale3; 21.6 in9'],
  ['Tib Sallow', 'digger', false, '6.1 shovel0; 12.4 fire2|fireC; 13.4 shovel0; 18.4 fire2|fireB|ale2; 22.2 tent1'],
  ['Reeve Corbin Stroud', 'reeve', true, '7 watchA; 11 assay|watchC; 15 watchA; 19 watchB|in3; 23 in1'],
  ['Greta Anvil', 'smith', true, '6.5 anvil; 12.5 ale2|square1; 13.5 anvil; 18.5 in3|ale2; 21 in8'],
  ['Nell Hob', 'merchant', false, '7.2 stall1; 17.9 porchA|square1; 20 in2'],
  ['Pell the Younger', 'drover', false, '6.5 hay|yard; 12 shopA|square1; 14 yard|hay; 18 fireB|fireC; 22 in9'],
  ['Sister Maud', 'monk', false, '5.5 chapel; 8.5 well|shopA; 12 in0; 13.5 chapel|graves; 18 in0'],
  ['Widow Tansy', 'washer', true, '7 porchB; 11 shopC|well; 13 porchB; 17 well|shopC; 19 porchB; 21 in6'],
  ['Agnes Thorn', 'reeve', true, '14 watchF; 19.5 watchB|watchC|watchD; 5 in1'],
  ['Dunstan Rook', 'reeve', true, '8 watchF; 13 watchG; 18 watchH; 22.4 in1'],
  ['Osric Coppin', 'smith', false, '7 staves; 12.6 porchC; 13.6 staves; 18 in3|ale1|porchC; 21 in7'],
  ['Peg Lantern', 'digger', true, '5.5 mine; 11.5 spoilA; 14 mine; 17 fireB|fire2; 22 tent7'],
  ['Big Hew', 'digger', true, '5.5 spoilB; 10 mine; 13 spoilB; 17.4 in3|ale0|ale3; 22.8 tent8'],
  ['Cuddy Marsh', 'digger', false, '6.3 sluice2; 12.3 fireC|fire2; 13.2 sluice2; 18.2 fireA|fire1; 21.8 tent3'],
  ['Ines of the Ford', 'digger', true, '6 sluice3; 12.1 fireB|fireC; 13 sluice3; 18 in3|ale2|fireB; 22.4 tent9'],
  ['Tam Quill', 'merchant', false, '8 in4; 12 bench1; 13 in4; 17 assay; 19 in3|ale1; 22 in4'],
  ['Joan Withy', 'washer', false, '6.6 wash1; 12.2 line|well; 14.2 wash1; 17.4 line; 19.8 in16'],
  ['Ysolt Reed', 'merchant', false, '7.6 stall3; 17.7 fireA|bench1; 21.5 in10'],
  ['Rafe Underhill', 'merchant', false, '7.4 stall2; 17.6 square2|bench0; 21.2 in15'],
  ['Old Wenna', 'hermit', true, '6 hermit0; 9 hermit1; 11.5 hermit0; 15 hermit2; 17 hermit0; 22 in19'],
  ['Eel Magge', 'fisher', false, '5.4 jetty; 12 lakeseat; 13.5 jetty; 17.5 lakeline; 19 lakeseat; 21.2 in18'],
  // Tollmere, and the farms round it.
  ['Hobb Fenn', 'smith', true, '7 gunbench; 12.6 innale0|tbench0; 13.6 gunbench; 18.4 innale1|in21; 21.5 in23'],
  ['Martha Crumb', 'merchant', false, '5.4 breaddoor; 12.5 twell|tbench1; 13.5 breaddoor; 18 cross0|innale2; 20.6 in26'],
  ['Gilbert Goose', 'merchant', true, '9.5 innale2|in21; 14 innale0|in21; 17 in21'],
  ['Doctor Lisle', 'lady', false, '9 in27; 11 tshopA|cross0; 14 in27; 17 tbench0|innale0; 20 in27'],
  ['Canon Berengar', 'monk', false, '5.6 churchdoor|tgraves; 12 in22; 14 churchdoor|cross0; 18 in22'],
  ['Alderman Pryce', 'clerk', false, '9 guilddoor|in20; 12.5 cross1|tshopB; 14 guilddoor|in20; 17.6 innale1|in21; 21 in28'],
  ['Loud Wilmot', 'clerk', false, '8 crier; 12 innale2|cross2; 13 crier; 18 innale0|cross2; 22 in29'],
  ['Sabine Oakley', 'merchant', false, '7 tstall0; 17.7 cross1|tbench0; 20.8 in30'],
  ['Dob Harrow', 'merchant', false, '7.3 tstall1; 17.6 innale1|in21; 21.9 in31'],
  ['Petra Stott', 'merchant', true, '7.8 tstall2; 17.5 tbench1|cross2; 21 in32'],
  ['Meg Suds', 'washer', false, '6.3 tline; 11.5 twell; 13 tline; 17 cross0|twell; 19.7 in33'],
  ['Lambert Ink', 'clerk', false, '8.2 in20; 12 tbench1|tshopC; 13 in20; 17.2 guilddoor; 19 innale2|in21; 22 in34'],
  ['Josse Miller', 'farmer', true, '6 sacks; 9 milldoor; 12 in37; 13 sacks; 17 milldoor; 19.5 in37'],
  ['Ada Honeycott', 'farmer', true, '5.5 reap; 12 hens; 13 reap; 17.6 hens; 19.6 in38'],
  ['Noll Sorrel', 'farmer', false, '5.6 hoe; 12 swill; 13 hoe; 18 swill; 20 in40'],
  ['Bet Sorrel', 'farmer', false, '6 pick; 12.4 in40; 13.4 pick; 19.4 in40'],
  ['Sergeant Voss', 'reeve', true, '6 gatewest; 12 beat0; 18 gatewest; 23 in24'],
  ['Hild Barrow', 'reeve', true, '6 gateeast; 14 beat1; 22 in24'],
  ['Corm Tully', 'reeve', true, '10 beat1; 14 gateeast; 19 beat0; 2 in24'],
  ['Ansel Night', 'reeve', true, '18 beat2; 21 gateeast; 5 in24'],
  ['Moll Wainwright', 'carter', false, '0 road1|road0'],
  ['Quick Ysanne', 'courier', false, '0 road0|road1'],
  ['Osmund Lark', 'courier', false, '0 road1|road0'],
  // And two who would rather not be mentioned.
  ['Mother Slack', 'fence', true, '0 fence0'],
  ['Crooked Ned', 'fence', true, '0 fence1'],
  // Seven who mind a counter all day, and are only ever seen by people who come in.
  ['Ned Tapper', 'keeper', true, '0 in3'],
  ['Prue Hallow', 'keeper', false, '0 in2'],
  ['Ib Soaper', 'keeper', false, '0 in5'],
  ['Clerk Amory', 'keeper', false, '0 in1'],
  ['Dorcas Pell', 'keeper', true, '0 in21'],
  ['Wystan Locke', 'keeper', true, '0 in23'],
  ['Constance Vane', 'keeper', false, '0 in24'],
];
/** How many of them belong to the first town. */
const OLD = 28, EASTERN = 51, MINDERS = 53;
/** Which town somebody belongs to: 0 for Cutpurse Creek and 1 for Tollmere. */
export const homeOf = (f: { id: number }) => (f.id < FIRST + OLD || f.id === FIRST + EASTERN || (f.id >= FIRST + MINDERS && f.id < FIRST + MINDERS + 4) ? 0 : 1);
/** The watch wear green, and so does whoever comes after them. */
const WATCH = 20000;
const PLANS = CAST.map(([, , , day]) => day.split(';').map((s) => { const [h, where] = s.trim().split(' '); return { h: +h, spots: where.split('|').map(spotOf) }; }));
const DRY = SPOTS.flatMap((s, i) => (s.dry ? [i] : []));

/** Where someone may be at this hour. Everyone keeps their own time, a few minutes either way. */
export function plan(f: Folk, hour: number): number[] {
  const day = PLANS[f.id - FIRST], h = (hour + ((f.id * 7) % 11) * 0.05 - 0.25 + 24) % 24;
  let best = day[0], late = -1; for (const p of day) if (p.h <= h && p.h > late) { late = p.h; best = p; }
  if (late < 0) best = day.reduce((a, b) => (b.h > a.h ? b : a)); return best.spots;
}
const free = (w: World, f: Folk, i: number) => SPOTS[i].inside || SPOTS[i].loose || !w.folk.some((o) => o !== f && !o.dead && o.spot === i);
export function act(p: Person, a: Act) { if (p.act !== a) { p.act = a; p.t = 0; } }
/** Get up and stop whatever it was. */
export function rouse(f: Folk) { if (f.z > NORTH) { f.up = 0; f.post = -1; settle(f); } else if (f.there) { const s = SPOTS[f.spot]; if (s.seat || f.inside) { f.x = s.x; f.z = s.z; } } f.there = f.inside = false; f.way = []; f.stuck = 0; f.sx = f.x; f.sz = f.z; f.chatT = 0; act(f, 'none'); }
export function live(f: Folk) { f.mode = 'live'; f.modeT = 0; f.way = []; f.stuck = 0; act(f, 'none'); }

/** Somebody new, not yet anywhere. */
export function somebody(w: World, id: number, name: string, trade: Trade, bold: boolean, look: number): Folk {
  return {
    id, name, trade, bold, look, x: 0, z: 0, px: 0, pz: 0, facing: 0, pf: 0, speed: 0, gone: 0, up: 0, vy: 0, act: 'none', t: range(w, 0, 5), grit: trade === 'reeve' ? 4 : 3, stun: 0, horse: 0, said: '', sayT: 0,
    hp: BODY[trade] ?? 4, calm: 99, arm: trade === 'reeve' ? 'spear' : 'none', out: false, cool: 0, dead: 0, vx: 0, vz: 0, back: 0,
    pace: range(w, 1.35, 1.8), pocket: Math.floor(range(w, 2, trade === 'digger' ? 6 : 13)), mode: 'live', modeT: range(w, 10, 50), spot: 0, way: [], there: true, inside: false, stuck: 0, sx: 0, sz: 0, chat: 0, chatT: 0, shy: range(w, 0, 8), hear: 0, knows: false, wary: 0, jx: 0, jz: 0, fear: 0, stage: 0, nerve: 0, due: 0, knew: 0, post: -1,
  };
}
/** What it takes to kill them, for those who are harder to kill than most. */
export const BODY: Partial<Record<Trade, number>> = { reeve: 9, smith: 6, bandit: 7, hermit: 6, fence: 8 };
/** Somewhere there is always room. */
const middle = (f: Folk) => spotOf(homeOf(f) ? 'cross2' : 'square0');
/** Put them where they would be at this hour. */
export function place(w: World, f: Folk) {
  if (travels(f)) { if (!saddle(w, f)) f.spot = plan(f, 0)[0]; return; }
  const all = plan(f, closed(w, f.id) ? 3 : w.sky.hour).filter((s) => free(w, f, s)); f.spot = all[Math.floor(nextRandom(w) * all.length)] ?? middle(f);
  const s = SPOTS[f.spot], [x, z] = s.seat ?? [s.x, s.z]; f.x = x; f.z = z; if (s.loose) { const a = (f.id - FIRST) * 2.4, nx = x + Math.sin(a) * 0.8, nz = z + Math.cos(a) * 0.8; if (clear(nx, nz, 0.35)) { f.x = nx; f.z = nz; } }
  f.px = f.sx = f.x; f.pz = f.sz = f.z; f.facing = f.pf = s.face; f.there = true; f.inside = !!s.inside; f.act = s.act; f.speed = 0; f.mode = 'live'; f.way = []; f.chatT = 0;
}
function arrive(w: World, a: number, b: number) { CAST.slice(a, b).forEach(([name, trade, bold], k) => { const i = a + k, f = somebody(w, FIRST + i, name, trade, bold, trade === 'reeve' && i >= OLD ? WATCH + i : i); w.folk.push(f); f.spot = -1; place(w, f); }); }
export const makeFolk = (w: World) => arrive(w, 0, OLD), eastFolk = (w: World) => arrive(w, OLD, EASTERN), fenceFolk = (w: World) => arrive(w, EASTERN, MINDERS), keepers = (w: World) => arrive(w, MINDERS, CAST.length);

const GIVEN = ['Alys', 'Barnaby', 'Cecily', 'Drogo', 'Edith', 'Fulk', 'Gundred', 'Hawis', 'Isaac', 'Juliana', 'Kit', 'Lettice', 'Milo', 'Orla', 'Perkin', 'Rohese', 'Simkin', 'Thea', 'Ulric', 'Wymond'], FAMILY = ['Ashdown', 'Blackthorn', 'Clay', 'Dray', 'Eastwick', 'Fenn', 'Gall', 'Holloway', 'Ironmonger', 'Kettle', 'Larkin', 'Mould', 'Nettle', 'Oakes', 'Pinch', 'Quarrel', 'Rush', 'Slate', 'Turnpenny', 'Weir'];
/** The dead lie where they fell for a while, then have a grave. Some days later a stranger walks in and takes up the work. */
export function ghost(w: World, f: Folk) {
  f.dead += STEP; f.back -= STEP; const seen = w.players.some((p) => apart(p, f) < 16);
  if (!f.inside && ((f.dead > 25 && !seen) || f.dead > 120)) bury(w, f);
  if (f.inside && f.back <= 0) {
    const far = homeOf(f) === 1, own = travels(f) ? w.horses.find((h) => h.owner === f.id) : undefined; if (own && (own.rider || w.players.some((p) => Math.hypot(p.x - own.hx, p.z - own.hz) < 60))) { f.back = 20; return; }
    let name = ''; do name = `${pick(w, GIVEN)} ${pick(w, FAMILY)}`; while (w.folk.some((o) => o.name === name) || w.graves.some((g) => g.name === name));
    const east = nextRandom(w) < 0.5; Object.assign(f, somebody(w, f.id, name, f.trade, f.trade === 'reeve' || nextRandom(w) < 0.4, (far && f.trade === 'reeve' ? WATCH : 100) + Math.floor(nextRandom(w) * 9000)));
    if (own) { place(w, f); return; }
    f.x = f.px = f.sx = far ? (east ? 502 : 368) : east ? 100 : -99; f.z = f.pz = f.sz = far ? (east ? 7 : 7.4) : east ? 5.5 : -3; f.facing = f.pf = east ? -1.57 : 1.57; f.there = false; f.spot = plan(f, w.sky.hour)[0];
  }
}
export function bury(w: World, f: Folk) { const t = travels(f) ? townOf(f.x, f.z) : homeOf(f); f.inside = true; dig(w, f.name, t); }
/** Another name for one churchyard or the other. When it is full, the oldest makes room. */
export function dig(w: World, name: string, town: number) {
  const taken = (x: number, z: number) => w.graves.some((g) => g.x === x && g.z === z); const plots = town ? FAR_PLOTS : PLOTS, full = w.graves.filter((g) => townOf(g.x, g.z) === town); if (full.length >= plots.length) w.graves.splice(w.graves.indexOf(full[0]), 1);
  const [x, z] = plots.find(([a, b]) => !taken(a, b))!; w.graves.push({ name, x, z });
}

/** Work you can hear. */
function noise(w: World, f: Folk, id: string) { if (f.act === 'swing' && Math.floor(f.t / 1.2 - 0.45) !== Math.floor((f.t - STEP) / 1.2 - 0.45)) note(w, id === 'anvil' ? 'clink' : 'thud', f, id === 'anvil' ? 1 : 0.25); }

/** An ordinary moment in somebody's day. */
export function day(w: World, f: Folk) {
  if (travels(f)) { travel(w, f); return; }
  if (f.horse) { // Ride back, tie up, and carry on.
    const h = horseOf(w, f.horse); if (!h) { f.horse = 0; return; }
    if (driveTo(w, h, h.hx, h.hz, TROT, 1.6) || h.wayT > 6) { h.x = h.hx; h.z = h.hz; h.facing = h.hf; h.speed = 0; dismount(w, f); rouse(f); } return;
  }
  const hide = hiding(w, f); if (hide) f.chatT = 0;
  if (f.chatT > 0) { // Somebody has stopped them.
    f.chatT -= STEP; const o: Body | undefined = [...w.folk, ...w.players].find((q) => q.id === f.chat); if (o) turnTo(f, towards(f, o)); walk(f, 0, 0, 0);
    if (f.act !== 'sit') act(f, f.sayT > 0 ? 'talk' : 'none'); if (f.chatT <= 0) f.shy = range(w, 14, 40); return;
  }
  const ways = plan(f, hide || closed(w, f.id) ? 3 : w.sky.hour), wet = !hide && w.sky.rain > 0.45 && f.trade !== 'reeve', here = SPOTS[f.spot];
  // Nobody changes their mind halfway there, or they would spend the evening walking from one fire to the next.
  if (f.there) f.modeT -= STEP;
  const settled = wet ? here.dry : ways.includes(f.spot);
  if (!settled || (f.modeT <= 0 && ways.length > 1 && !wet)) {
    // In the rain they make for the nearest roof, unless they were going somewhere with one anyway.
    let list = ways.filter((s) => free(w, f, s) && (!wet || SPOTS[s].dry));
    if (!list.length && wet) list = [DRY.filter((s) => free(w, f, s) && !['in13', 'in14'].includes(SPOTS[s].id)).reduce((a, b) => (apart(f, SPOTS[b]) < apart(f, SPOTS[a]) ? b : a))];
    if (!list.length) list = ways.length > 1 || !free(w, f, ways[0]) ? [middle(f)] : ways;
    const next = list[Math.floor(nextRandom(w) * list.length)];
    if (next !== f.spot) { if (wet && !here.dry && f.sayT <= 0 && nextRandom(w) < 0.35) say(w, f, line(w, 'rain')); rouse(f); f.spot = next; }
    f.modeT = range(w, 22, 55);
  }
  const s = SPOTS[f.spot]; if (!f.inside && f.z > NORTH && hallAt(f) === hallBy(f.spot)) { f.there = true; indoors(w, f); return; }
  if (!f.there) {
    const hurry = hide ? 4.3 : wet || w.sky.rain > 0.45 ? 3.4 : f.pace;
    if (go(w, f, s.x, s.z, hurry, s.loose ? 1.2 : 0.35)) { f.there = true; f.inside = !!s.inside; if (s.seat) { f.x = s.seat[0]; f.z = s.seat[1]; f.facing = s.face; } act(f, 'none'); return; }
    act(f, 'none'); if (!hide) meet(w, f); return;
  }
  if (f.inside) return;
  f.speed = 0;
  if (s.loose || s.act === 'talk') { // Company, if there is any.
    const o = w.folk.find((q) => q !== f && !q.dead && q.there && !q.inside && q.mode === 'live' && apart(q, f) < 3.4 && q.act !== 'swing' && q.act !== 'stoop');
    if (o) { turnTo(f, towards(f, o), 4); const mine = (Math.floor(w.tick / 210) + f.id) % 2 === 0; act(f, mine ? 'talk' : 'none'); if (mine && f.sayT <= 0 && nextRandom(w) < STEP / 7) say(w, f, chatter(w, f)); return; }
    turnTo(f, s.face, 4); act(f, 'none'); return;
  }
  turnTo(f, s.face, 5); act(f, s.act); noise(w, f, s.id);
}
/** Passing in the street, people sometimes stop. */
function meet(w: World, f: Folk) {
  f.shy -= STEP; if (f.shy > 0 || w.sky.rain > 0.3 || f.id % 4 !== w.tick % 4) return;
  const o = w.folk.find((q) => q !== f && !q.dead && q.mode === 'live' && !q.there && !q.inside && !q.horse && q.chatT <= 0 && q.shy <= 0 && apart(q, f) < 1.9 && ahead(f, q, 1.2)); if (!o) return;
  if (nextRandom(w) < 0.4) { f.shy = range(w, 8, 20); return; }
  const t = range(w, 4, 7.5); f.chat = o.id; o.chat = f.id; f.chatT = t; o.chatT = t + 0.4; say(w, f, chatter(w, f));
}
/** Notice a stranger who comes close. */
export function greet(w: World, f: Folk) {
  if (f.mode !== 'live' || f.inside || lying(f) || f.horse || f.sayT > 0) return; if (f.there) f.shy -= STEP; if (f.shy > 0) return;
  const p = w.players.find((q) => !q.horse && !q.dead && q.stocks <= 0 && apart(q, f) < 2.7 && ahead(f, q, 1.5)); if (!p) return;
  f.shy = range(w, 25, 60); if (nextRandom(w) < 0.7) say(w, f, hello(w, f));
}
