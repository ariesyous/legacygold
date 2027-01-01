/** Work. Each morning a few people want something done, and whoever listens can have it. Nobody has to. */
import { ahead, apart, lying } from './bodies';
import { GLADES } from './country';
import { posting } from './wagon';
import { outside } from './halls';
import { isKeeper } from './rooms';
import { nextRandom, pick, range } from './rng';
import { note, say } from './say';
import { homeOf } from './folk';
import { atDesk, DOORS, settled } from './law';
import { sacks, stashAt } from './raid';
import { BEHIND, CAMPS, COUNTERS, PLACES, SPOTS, spotOf, TOWNS } from './town';
import { travels } from './travel';
import { EAST_GLADES } from './east';
import { FIRST, type Folk, type Job, type JobKind, type Player, type World } from './types';
import { wrong } from './crime';
import { purses } from './loot';

export const CARRY = 3;
const GOODS = ['a fiddle', 'a wedding ring', 'a prayer book', 'a silver spoon', 'a good left boot', 'a deed', 'a tin whistle', 'a locket'];
/** Those who live out of town, and where. */
const FARMS = ['Goose Mill', 'Honeycott Farm', 'Sorrel Farm', 'Sorrel Farm'];
const yonder = (f: Folk) => (f.trade === 'hermit' ? "Hermit's Hollow" : f.trade === 'fisher' ? 'Stillwater' : f.trade === 'farmer' ? FARMS[f.id - FIRST - 40] : undefined);
/** Who buys venison, and at which door. */
export const TABLES = [{ name: 'The Honest Scale', door: 'in3' }, { name: 'The Weary Goose', door: 'in21' }];
/** Where a lost thing lies, at each place in turn. */
export const LAIN: [number, number][] = [[3.4, -8.6], [-6, -8], [8.6, 4.4], [6.4, -9.6], [4.6, 3.2], [9, 5], [-2.2, 7.7], [-5.8, 1.7], [-7.8, -1.7], [-7.7, 2.3], [7.3, -3.3], [5, 3.2]];
export const lostAt = (j: Job) => { const s = PLACES[j.to], [x, z] = LAIN[j.to]; return { x: s.x + x, z: s.z + z }; };
const person = (w: World, id: number) => w.folk.find((f) => f.id === id);
const well = (f: Folk | undefined, name: string) => !!f && !f.dead && f.name === name;
const camp = (n: number) => (n < 2 ? CAMPS[n].name : CAMPS[2].name);
/** How much they have on. A bounty that only has to be claimed is no work. */
const busy = (p: Player) => p.jobs.filter((j) => j.kind !== 'head' || !j.got).length;
/** Who is left at a camp. Those who are running do not count. */
const left = (w: World, j: Job) => (w.quiet[j.to] > 0 ? 0 : w.bandits.filter((b) => !b.dead && !b.inside && b.camp === j.to).length);
const pence = (n: number) => `${n} ${n === 1 ? 'penny' : 'pence'}`;

/** A new day: yesterday's offers are gone, and five people in each town want something. */
export function newDay(w: World) { w.day++; w.risen = true; w.jobs = []; purses(w); drawUp(w, 0); drawUp(w, 1); posting(w); }
export function drawUp(w: World, town: number) {
  const busy = new Set(w.players.flatMap((p) => p.jobs.map((j) => j.from)));
  const list = w.folk.filter((f) => !f.dead && homeOf(f) === town && !yonder(f) && !travels(f) && f.trade !== 'fence' && !isKeeper(f)), kinds: JobKind[] = ['parcel', 'bounty', 'lost', 'venison', 'debt'];
  const some = (ok: (f: Folk) => boolean) => { const all = list.filter((f) => !busy.has(f.id) && ok(f)); if (!all.length) return null; const f = pick(w, all); busy.add(f.id); return f; };
  kinds.forEach((kind, i) => {
    const f = some((q) => (q.trade === 'reeve') === (kind === 'bounty')); if (!f) return;
    const j: Job = { id: w.day * 10 + i + town * 5, kind, from: f.id, giver: f.name, to: 0, name: '', what: '', pay: 0, owed: 0, got: false, asked: false };
    if (kind === 'parcel') { const far = nextRandom(w) < 0.6, over = nextRandom(w) < 0.4, to = pick(w, w.folk.filter((q) => !q.dead && q !== f && !travels(q) && q.trade !== 'fence' && !isKeeper(q) && (over ? homeOf(q) !== town && !yonder(q) : homeOf(q) === town && !!yonder(q) === far))); if (!to) return; j.to = to.id; j.name = to.name; j.pay = Math.floor(over ? range(w, 26, 36) : far ? range(w, 13, 20) : range(w, 4, 8)); }
    else if (kind === 'bounty') { const c = (town ? [4] : [0, 1]).filter((n) => w.quiet[n] <= 0 && w.bandits.filter((b) => b.camp === n && !b.dead).length > 1); if (!c.length) return; j.to = pick(w, c); j.name = camp(j.to); j.pay = Math.floor(range(w, 22, 32)); }
    else if (kind === 'lost') { j.to = Math.floor(nextRandom(w) * 6) + town * 6; j.name = PLACES[j.to].name; j.what = pick(w, GOODS); j.pay = Math.floor(j.to === 5 ? range(w, 30, 40) : range(w, 13, 21)); }
    else if (kind === 'venison') { j.to = town; j.name = TABLES[town].name; j.pay = Math.floor(town ? range(w, 18, 26) : range(w, 13, 19)); }
    else { const to = pick(w, list.filter((q) => q !== f && q.trade !== 'reeve')); if (!to) return; j.to = to.id; j.name = to.name; j.owed = Math.floor(range(w, 8, 17)); j.pay = Math.floor(j.owed * range(w, 0.55, 0.85)); }
    w.jobs.push(j);
  });
}

/** What they say when you ask. */
export function asks(w: World, j: Job): string {
  const f = person(w, j.to), by = person(w, j.from), far = f && (yonder(f) ?? (by && homeOf(f) !== homeOf(by) ? TOWNS[homeOf(f)].name : undefined));
  switch (j.kind) {
    case 'parcel': return `Take this to ${j.name}${far ? `, ${far === TOWNS[1].name || far === TOWNS[0].name ? 'over in' : 'out at'} ${far}` : ''}. ${pence(j.pay)} when it gets there.`;
    case 'bounty': return `${j.name} is full of thieves. Empty it, and there is ${pence(j.pay)} for you.`;
    case 'lost': return `I left ${j.what} at ${j.name}. ${pence(j.pay)} if it comes back.`;
    case 'venison': return `${j.name} is out of venison. ${pence(j.pay)} for a deer, at the door.`;
    case 'sacks': case 'head': return '';
    case 'debt': return `${j.name} owes me ${pence(j.owed)}. Get it, however you like, and ${pence(j.pay)} is yours.`;
  }
}
const lawman = (j: Job) => (homeOf({ id: j.from }) ? 'the watch' : "a reeve's man");
const the = (s: string) => s.replace(/^an? /, 'the ');
/** One line, for the corner of the screen and the back of the map. */
export function brief(w: World, p: Player, j: Job): string {
  switch (j.kind) {
    case 'parcel': { const f = person(w, j.to), far = f && (yonder(f) ?? TOWNS[homeOf(f)].name); return `Parcel for ${j.name}${far ? `, ${f && !yonder(f) ? 'in' : 'at'} ${far}` : ''}`; }
    case 'bounty': return j.got ? `Tell ${lawman(j)} it is done` : `Clear ${j.name}, ${left(w, j)} left`;
    case 'lost': return j.got ? `Take ${the(j.what)} back to ${j.giver}` : `Find ${j.what} at ${j.name}`;
    case 'venison': return `${p.venison ? 'Take the venison to' : 'Venison for'} ${j.name}`;
    case 'head': return !j.got ? `Bounty on ${j.name}, at Wolf Crown` : `Claim ${pence(j.pay)} for ${j.name}, at either law door`;
    case 'sacks': return `Take the stolen gold back to ${j.name}`;
    case 'debt': return j.got ? `Take ${pence(j.owed)} back to ${j.giver}` : j.asked ? `Get ${pence(j.owed)} out of ${j.name}` : `Ask ${j.name} for ${pence(j.owed)}`;
  }
}
/** Where to go about it. */
export function goal(w: World, p: Player, j: Job): { x: number; z: number; text: string } | null {
  const at = (o: { x: number; z: number } | undefined, text: string) => (o ? { x: outside(o).x, z: outside(o).z, text } : null), home = homeOf({ id: j.from });
  switch (j.kind) {
    case 'parcel': return at(person(w, j.to), j.name);
    case 'head': { if (!j.got) return at(PLACES[5], 'Bounty'); const [x, z] = [...DOORS].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0]; return { x, z, text: 'Bounty to claim' }; }
    case 'sacks': case 'bounty': return j.got ? at(w.folk.filter((f) => f.trade === 'reeve' && homeOf(f) === home && !f.dead).sort((a, b) => +a.inside - +b.inside || apart(p, a) - apart(p, b))[0], home ? 'The watch' : "A reeve's man") : at(CAMPS[j.to === 4 ? 2 : j.to], 'Bounty');
    case 'lost': return j.got ? at(person(w, j.from), j.giver) : at(PLACES[j.to], `Lost: ${j.what.replace(/^an? /, '')}`);
    case 'venison': { if (p.venison) return at(SPOTS[spotOf(TABLES[j.to].door)], 'Venison'); const [x, z] = [...GLADES, ...EAST_GLADES].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0]; return { x, z, text: 'Deer' }; }
    case 'debt': return j.got ? at(person(w, j.from), j.giver) : at(person(w, j.to), j.name);
  }
}

/** Whoever stands behind the counter you are at. A stall is wider than an arm is long, but not than a voice carries. */
export function keeper(w: World, p: Player): Folk | null { const c = COUNTERS.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.35); return c < 0 ? null : (w.folk.find((f) => !f.inside && !lying(f) && f.there && f.mode === 'live' && f.spot === BEHIND[c]) ?? null); }
const faced = (w: World, p: Player): Folk[] => { const k = keeper(w, p), l = w.folk.filter((f) => !f.inside && !lying(f) && !f.horse && f.mode === 'live' && f !== k && apart(p, f) < 2 && ahead(p, f, 1.2)).sort((a, b) => apart(p, a) - apart(p, b)); return k ? [k, ...l] : l; };

/** Finishing something comes before nearly everything else you could do. */
export function handing(w: World, p: Player): Player['offer'] {
  if (w.cry.on) return null;
  for (const j of p.jobs) if (j.kind === 'lost' && !j.got) { const q = lostAt(j); if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5) return { use: 'find', to: j.id, text: `Pick up ${the(j.what)}` }; }
  if (w.stash) { const q = stashAt(w.stash); if (Math.hypot(q.x - p.x, q.z - p.z) < 1.8) return { use: 'sacks', to: 0, text: `Pick up the gold stolen from ${TOWNS[w.stash.town].name}` }; }
  if (!p.jobs.length) return null;
  if (DOORS.some(([x, z], i) => Math.hypot(x - p.x, z - p.z) < 1.8 || atDesk(p, i))) { const j = p.jobs.find((q) => q.kind === 'head' && q.got); if (j) return { use: 'give', to: j.id, text: `Claim ${pence(j.pay)} for ${j.name}` }; }
  for (const j of p.jobs) if (j.kind === 'debt' && !j.got && j.asked) { const f = person(w, j.to); if (f && f.act === 'down' && !f.dead && apart(p, f) < 1.7) return { use: 'squeeze', to: j.id, text: `Take the ${pence(j.owed)} ${j.name} owes`, bad: true }; }
  for (const f of faced(w, p)) for (const j of p.jobs) {
    if (j.kind === 'parcel' && f.id === j.to) return { use: 'give', to: j.id, text: `Give ${f.name} the parcel` };
    if (j.kind === 'bounty' && j.got && f.trade === 'reeve' && homeOf(f) === homeOf({ id: j.from })) return { use: 'give', to: j.id, text: `Claim ${pence(j.pay)} from ${f.name}` };
    if (j.kind === 'sacks' && f.trade === 'reeve' && homeOf(f) === homeOf({ id: j.from })) return { use: 'give', to: j.id, text: `Hand over the gold, for ${pence(j.pay)}` };
    if (j.kind === 'lost' && j.got && f.id === j.from) return { use: 'give', to: j.id, text: `Give ${f.name} ${the(j.what)}` };
    if (j.kind === 'debt' && f.id === j.from && j.got) return { use: 'give', to: j.id, text: `Give ${f.name} the ${pence(j.owed)}` };
    if (j.kind === 'debt' && f.id === j.from && j.asked && p.purse >= j.owed) return { use: 'settle', to: j.id, text: `Pay ${j.name}'s ${pence(j.owed)} yourself` };
    if (j.kind === 'debt' && f.id === j.to && !j.got) return { use: 'dun', to: j.id, text: j.asked ? `Ask ${f.name} again` : `Ask ${f.name} for ${pence(j.owed)}` };
  }
  return null;
}
/** Somebody in front of you has work. */
export function hiring(w: World, p: Player): Player['offer'] {
  if (w.cry.on) return null;
  for (const f of faced(w, p)) { const j = w.jobs.find((q) => q.from === f.id); if (j) return p.heard !== j.id ? { use: 'work', to: j.id, text: `Ask ${f.name} about work` } : busy(p) < CARRY ? { use: 'take', to: j.id, text: `Take the job, ${pence(j.pay)}` } : { use: 'work', to: j.id, text: 'You have enough to do already' }; }
  return null;
}
const drop = (p: Player, j: Job) => { p.jobs = p.jobs.filter((q) => q !== j); };
/** Paid is done. */
export function paid(w: World, p: Player, j: Job, f: Folk | null, thanks: string) { p.purse += j.pay; drop(p, j); if (f) { f.shy = 30; f.wary = 0; say(w, f, thanks); } note(w, 'coin', p, 3, `Paid ${pence(j.pay)}`); }
/** The Use button, for anything to do with a job. True if it was. */
export function work(w: World, p: Player): boolean {
  const o = p.offer!; if (o.use === 'sacks') { sacks(w, p); return true; } const j = [...p.jobs, ...w.jobs].find((q) => q.id === o.to); if (!j) return false; const by = person(w, j.from) ?? null, to = person(w, j.to) ?? null;
  const stop = (f: Folk, secs: number) => { f.chat = p.id; f.chatT = secs; f.shy = 25; };
  switch (o.use) {
    case 'work': if (by) { say(w, by, asks(w, j)); stop(by, by.sayT); p.heard = j.id; } return true;
    case 'take': if (busy(p) >= CARRY) return true; w.jobs = w.jobs.filter((q) => q !== j); p.jobs.push(j); if (by) say(w, by, j.kind === 'bounty' ? 'Mind yourself.' : pick(w, ['Good. Off you go.', 'You have an honest hat.', 'I knew you would.'])); note(w, 'job', p, 1, brief(w, p, j)); return true;
    case 'find': j.got = true; p.act = 'stoop'; p.t = 0; p.stun = 0.6; note(w, 'job', p, 1, brief(w, p, j)); return true;
    case 'dun': if (to) { // Fear is quicker than asking nicely.
      const scared = j.asked && (to.wary > 0 || p.out); stop(to, 3);
      if (scared || (!j.asked && nextRandom(w) < 0.45)) { j.got = true; say(w, to, scared ? 'Take it! Take it!' : pick(w, ['Fine. Count it.', 'I was just on my way over with it.'])); note(w, 'coin', p, 1, brief(w, p, j)); }
      else { say(w, to, j.asked ? pick(w, ['I said no.', 'Still no.', 'Ask me when I am rich.']) : pick(w, ['Owe? Me? Never met them.', 'Tomorrow. Or the day after.', 'It went in the creek.'])); if (!j.asked) note(w, 'note', p, 0, 'They might need persuading'); j.asked = true; }
    } return true;
    case 'squeeze': j.got = true; note(w, 'coin', p, 1, brief(w, p, j)); wrong(w, p, 'thief', 1, 0, j.to); return true;
    case 'settle': p.purse -= j.owed; paid(w, p, j, by, 'I do not mind whose pocket it came from.'); return true;
    case 'give': if (j.kind === 'head') { paid(w, p, j, null, ''); return true; } if (j.kind === 'sacks') settled(p, homeOf({ id: j.from })); paid(w, p, j, j.kind === 'parcel' ? to : j.kind === 'bounty' || j.kind === 'sacks' ? (faced(w, p).find((f) => f.trade === 'reeve') ?? null) : by, j.kind === 'sacks' ? 'All of it? Well. You surprise me.' : j.kind === 'bounty' ? 'I did not see a thing. Good work.' : j.kind === 'parcel' ? pick(w, ['For me? Nobody sends me things.', 'About time. Here.', 'It is dented. Never mind.']) : j.kind === 'debt' ? 'Every penny. I am impressed.' : 'I thought I would never see it again.'); return true;
    default: return false;
  }
}
export function stepJobs(w: World) {
  if (w.sky.hour < 6) w.risen = false; else if (!w.risen) newDay(w); if (w.tick % 20) return;
  w.jobs = w.jobs.filter((j) => well(person(w, j.from), j.giver) && ((j.kind !== 'parcel' && j.kind !== 'debt') || well(person(w, j.to), j.name)) && (j.kind !== 'bounty' || left(w, j) > 0));
  for (const p of w.players) {
    if (!w.posted && DOORS.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 5)) w.posted = true;
    const j = w.jobs.find((q) => q.id === p.heard), f = j && person(w, j.from); if (p.heard && (!f || apart(p, f) > 5)) p.heard = 0;
    for (const q of p.jobs) {
      if (q.kind === 'bounty') { if (!q.got && !left(w, q)) { q.got = true; note(w, 'job', p, 1, brief(w, p, q)); } continue; }
      // Whoever is needed has died, or somebody else has their job now.
      const need: [number, string][] = q.kind === 'parcel' ? [[q.to, q.name]] : q.kind === 'debt' ? (q.got ? [[q.from, q.giver]] : [[q.from, q.giver], [q.to, q.name]]) : q.kind === 'lost' ? [[q.from, q.giver]] : [];
      const gone = need.find(([id, name]) => !well(person(w, id), name)); if (gone) { drop(p, q); note(w, 'note', p, 0, `${gone[1]} is dead. That job is over`); }
    }
  }
}
export function quit(w: World, p: Player, id: number) { const j = p.jobs.find((q) => q.id === id); if (j?.kind === 'sacks') { drop(p, j); p.purse += j.owed; note(w, 'coin', p, 3, `${pence(j.owed)}, and nobody saw`); } else if (j) { drop(p, j); note(w, 'note', p, 0, 'Dropped. Nobody minds'); } }
