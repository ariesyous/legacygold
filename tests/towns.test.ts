import { describe, expect, it } from 'vitest';
import old from './save3.json';
import { pack, unpack, VERSION } from '../src/save';
import { clear } from '../src/sim/bodies';
import { caught, wrong } from '../src/sim/crime';
import { ARCH, TOLL } from '../src/sim/east';
import { TIDINGS } from '../src/sim/feel';
import { ramming, wound } from '../src/sim/fight';
import { FIRST, homeOf, place, rouse } from '../src/sim/folk';
import { newDay } from '../src/sim/jobs';
import { DOORS, owe } from '../src/sim/law';
import { hallBy } from '../src/sim/halls';
import { through } from '../src/sim/rooms';
import { route } from '../src/sim/paths';
import { BEHIND, COUNTERS, FAR_PLOTS, spotOf, START, STOCKS, wading } from '../src/sim/town';
import { PRICE } from '../src/sim/trade';
import { travels } from '../src/sim/travel';
import type { Folk, InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false }, tap: InputFrame = { ...still, use: true };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 11; w.sky.rate = 0; w.sky.turn = -1; w.bandits = []; return w; };
const run = (w: World, n: number, f: InputFrame = still) => { for (let t = 0; t < n; t++) step(w, [f]); };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
/** You and one witness in the market at Tollmere, with nobody from the watch about. */
const market = () => { const w = noon(), p = w.players[0], a = w.folk[FIRST_FAR + 7], b = w.folk[FIRST_FAR + 8]; w.folk = w.folk.filter((f) => f === a || f === b || homeOf(f) === 0); for (const [f, x] of [[a, 440], [b, 446]] as const) { rouse(f); put(f, x, 3); f.facing = f.x < 443 ? Math.PI / 2 : -Math.PI / 2; } put(p, 443, 3); return { w, p, a, b }; };
const FIRST_FAR = 28;

describe('two towns', () => {
  it('have a cast each, and a way between them by either road', () => {
    const w = createWorld(1), far = w.folk.filter(homeOf); expect(far.filter((f) => f.trade !== 'reeve' && f.trade !== 'fence' && f.trade !== 'keeper' && !travels(f)).length).toBe(16); expect(far.filter((f) => f.trade === 'reeve').length).toBe(4); expect(far.filter(travels).length).toBe(3);
    for (const wide of [false, true]) { const way = route(START.x, START.z, 440, 2, wide)!; expect(way).not.toBeNull(); expect(Math.hypot(way[way.length - 1][0] - 440, way[way.length - 1][1] - 2)).toBeLessThan(0.6); }
    const dry = route(START.x, START.z, ARCH.x, ARCH.z, true)!, on = route(ARCH.x, ARCH.z, 440, 2, true)!; let wet = 0; for (const l of [dry, on]) for (let i = 1; i < l.length; i++) for (let k = 0; k <= 20; k++) { const x = l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * k) / 20, z = l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * k) / 20; if (x > 150 && wading(x, z)) wet++; } expect(wet).toBe(0);
  });
  it('have room for their dead', () => { for (const [x, z] of FAR_PLOTS) expect(clear(x, z, 0.4), `${x}, ${z}`).toBe(true); const w = noon(), f = w.folk[FIRST_FAR + 2]; rouse(f); put(f, 440, 3); wound(w, f, { id: 0, x: 0, z: 0, name: 'nobody' }, 99, 0, 0); run(w, 60 * 28); expect(w.graves.some((g) => g.name === 'Gilbert Goose' && Math.hypot(g.x - TOLL.x, g.z - TOLL.z) < 60)).toBe(true); });
});

describe('those on the road', () => {
  it('get from one town to the other and back, day after day', () => {
    const w = createWorld(5); w.sky.turn = -1; w.bandits = []; put(w.players[0], -100, 60); const three = w.folk.filter(travels), ends = three.map(() => new Set<number>()), stuck = three.map(() => 0); let worst = 0;
    for (let t = 0; t < 60 * 480 * 3; t++) { step(w, [still]); three.forEach((f, i) => { if (f.there) ends[i].add(f.spot); stuck[i] = f.there || f.inside || f.speed > 0.5 ? 0 : stuck[i] + 1; worst = Math.max(worst, stuck[i]); if (f.trade === 'carter' && f.x > 200) expect(wading(f.x, f.z)).toBe(false); }); }
    for (const e of ends) expect(e.size).toBe(2); expect(worst).toBeLessThan(60 * 12);
  });
  it('walk, or find their horse, once you have pulled them off it', () => { const w = noon(), f = w.folk.find((q) => q.trade === 'courier')!; run(w, 60 * 60); w.horses.find((h) => h.id === f.horse)!.rider = 0; f.horse = 0; rouse(f); run(w, 60 * 12); expect(f.horse).toBeGreaterThan(0); });
});

describe('the law on each side', () => {
  it('knows its own first, and the other side hears a day later', () => {
    const { w, p } = market(); p.slip = 99; expect(wrong(w, p, 'thief', 2, 30)).toBe(true); run(w, 90); expect(w.cry.on).toBe(true); expect(w.cry.town).toBe(1); expect(p.price).toEqual([0, 3]);
    w.folk = []; run(w, 60 * 60); expect(w.cry.on).toBe(false); put(p, 300, 60); run(w, 60 * (TIDINGS - 70)); expect(p.price).toEqual([0, 3]); run(w, 60 * 20); expect(p.price).toEqual([3, 3]); expect(p.news).toEqual([]);
  });
  it('is paid at its own door, and does not speak for the other', () => {
    const w = noon(), p = w.players[0]; w.folk = []; w.cry.town = 1; owe(w, p, 20); expect(p.price).toEqual([0, 20]); p.price[0] = 9; p.purse = 30;
    put(p, ...(DOORS[1] as [number, number])); step(w, [still]); expect(p.offer?.use).toBe('amends'); step(w, [tap]); expect(p.price).toEqual([9, 0]); expect(p.purse).toBe(10); run(w, 60 * (TIDINGS + 5)); expect(p.price, 'old news stays at home').toEqual([9, 0]);
  });
  it('locks you up on its own side of the river', () => {
    const { w, p } = market(); p.price = [7, 40]; p.purse = 5; w.cry.on = true; w.cry.who = p.id; w.cry.town = 1; w.cry.heat = 2; caught(w, p); expect(Math.hypot(p.x - DOORS[1][0], p.z - DOORS[1][1])).toBeLessThan(1); expect(p.price).toEqual([7, 0]); run(w, 60);
    const v = market(); v.w.cry.on = true; v.w.cry.who = v.p.id; v.w.cry.town = 1; v.w.cry.heat = 1; const hamo = v.w.folk[7], was = hamo.x; caught(v.w, v.p); expect(Math.hypot(v.p.x - STOCKS[1].x, v.p.z - STOCKS[1].z)).toBeLessThan(1); expect(Math.abs(hamo.x - was)).toBeLessThan(1); run(v.w, 60 * 13); expect(v.p.stocks).toBe(0); expect(Math.hypot(v.p.x - STOCKS[1].x, v.p.z - STOCKS[1].z)).toBeLessThan(4);
  });
  it('does not know a face from the other side', () => {
    for (const [price, on] of [[[60, 0], false], [[0, 30], true]] as const) { const w = noon(), p = w.players[0], r = w.folk.find((f) => f.name === 'Sergeant Voss')!; w.folk = [r]; rouse(r); put(r, 440, 3); r.facing = Math.PI / 2; r.chatT = 99; r.chat = p.id; p.price = [...price]; put(p, 444, 3); let cried = false; for (let t = 0; t < 60 * 8; t++) { step(w, [still]); cried ||= w.cry.on; } expect(cried, String(price)).toBe(on); }
  });
  it("is one law once the king's riders are out", () => { const w = noon(), p = w.players[0]; w.cry.on = true; w.cry.who = p.id; owe(w, p, 10); w.cry.level = 5; owe(w, p, 40); expect(p.price).toEqual([50, 40]); });
});

describe('work and trade on the far side', () => {
  it('has jobs of its own, and some that cross the river', () => { let over = 0, home = 0; for (let s = 1; s < 12; s++) { const w = createWorld(s); for (let d = 0; d < 6; d++) { newDay(w); for (const j of w.jobs) { if (j.from >= FIRST + FIRST_FAR) home++; if (j.kind === 'parcel' && homeOf({ id: j.from }) !== homeOf({ id: j.to })) { over++; expect(j.pay).toBeGreaterThan(25); } } } } expect(home).toBeGreaterThan(200); expect(over).toBeGreaterThan(15); });
  it('has a gunsmith with a pouch and a lock', () => {
    const w = noon(), p = w.players[0], f = w.folk[FIRST_FAR]; w.jobs = []; place(w, f); p.purse = 100; const was = ramming(p, 'long'); put(p, f.x + 1.2, f.z - 0.6); p.facing = Math.atan2(f.x - p.x, f.z - p.z); step(w, [still]); expect(p.offer?.text).toContain('pouch'); step(w, [tap]); step(w, [still]); expect(p.offer?.text).toContain('lock'); step(w, [tap]); expect(p.kit).toMatchObject({ pouch: true, lock: true }); expect(p.purse).toBe(100 - PRICE.pouch - PRICE.lock); expect(ramming(p, 'long')).toBeLessThan(was * 0.7); step(w, [still]); expect(p.offer?.use).toBe('balls');
  });
  it('pays more for venison, and has a bed after dark', () => { const w = noon(), p = w.players[0], h = hallBy(spotOf('in21'))!; w.jobs = []; w.folk = w.folk.filter((f) => !homeOf(f)); p.venison = 1; through(w, p, h, true); put(p, h.counter!.x, h.counter!.z); step(w, [still]); expect(p.offer?.use).toBe('sell'); const n = p.purse; step(w, [tap]); expect(p.purse).toBe(n + PRICE.farVenison); step(w, [still]); expect(p.offer?.text).toContain('ale'); w.sky.hour = 21; put(p, h.hire!.x, h.hire!.z); step(w, [still]); expect(p.offer?.use).toBe('sleep'); });
  it('sells arrows from one stall there too', () => { const w = noon(), p = w.players[0], c = COUNTERS[6], f = w.folk.find((q) => q.name === 'Petra Stott')! as Folk; w.jobs = []; place(w, f); expect(f.spot).toBe(BEHIND[6]); put(p, c.x, c.z); p.facing = Math.PI; p.purse = 10; step(w, [still]); expect(p.offer?.use).toBe('buy'); });
});

describe('a game from before the bridge', () => {
  it('comes along whole', () => {
    const w = unpack(JSON.stringify(old))!; expect(old.v).toBe(3); expect(w).not.toBeNull(); const p = w.players[0], q = old.w.players[0]; expect(p.purse).toBe(137); expect(p.price).toEqual([22, 0]); expect(p.kit.lantern).toBe(true); expect(p.jobs).toEqual(q.jobs); expect([p.x, p.z]).toEqual([q.x, q.z]); expect(w.claim.stage).toBe(2); expect(w.found).toEqual(['abbey', 'lake']); expect(w.seen.slice(0, 32)).toEqual(old.w.seen); expect(w.rng).toBe(old.w.rng); expect(w.folk.slice(0, 28).map((f) => f.name)).toEqual(old.w.folk.map((f) => f.name));
    expect(w.folk.length).toBe(createWorld(1).folk.length); run(w, 60 * 60); expect(unpack(pack(w))).not.toBeNull(); expect(JSON.parse(pack(w)).v).toBe(VERSION);
  });
  it('but not from any earlier than that', () => { expect(unpack(JSON.stringify({ ...old, v: 2 }))).toBeNull(); });
});
