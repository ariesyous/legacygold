/** Two people in one world: coming and going, and who the law is after. */
import { clear, settle, towards } from './bodies';
import { act } from './folk';
import { makePlayer } from './fight';
import { outside } from './halls';
import { dismount, horseOf } from './horse';
import { owe } from './law';
import { note } from './say';
import { NORTH } from './town';
import type { Horse, Player, World } from './types';

/** Whoever the world belongs to. Friends count up from there, and each keeps their number for good. */
export const HOST = 1;
/** How many can be here at once, and how many are remembered. */
export const SEATS = 2, FRIENDS = 8;
/** What their horses are numbered from. They only exist while their riders are here. */
const MARE = 560, MARES = ['Nettle', 'Clover', 'Bramble', 'Sorrel', 'Teasel', 'Yarrow', 'Burdock', 'Tansy'], COATS = [3, 1, 2, 0];

/** Nothing can skip a night, or slow down, while somebody else is in the middle of something. */
export const company = (w: World) => w.players.length > 1;
export const nobody = () => ({ who: 0, known: false, hid: 0 });
/** The law is after them, or after both of them. */
export const sought = (w: World, p: { id: number }) => w.cry.who === p.id || w.cry.pal.who === p.id;
/** The chase turns to somebody else. What is known of the one they were after is kept for when it turns back. */
export function onto(w: World, p: Player) {
  const c = w.cry; if (!c.who || c.who === p.id) return; const last = w.players.find((q) => q.id === c.who);
  // Whatever has not been shouted yet belongs to whoever did it.
  if (c.owed && last) owe(w, last, c.owed); c.owed = 0;
  const was = { who: c.who, known: c.known, hid: c.hid }, next = c.pal.who === p.id ? c.pal : nobody(); c.who = p.id; c.known = next.known; c.hid = next.hid; c.pal = was;
}
/** One of two is out of it, and the other is not. True if that leaves somebody to chase. */
export function shed(w: World, p: Player): boolean {
  const c = w.cry; p.held = 0; if (c.who && !sought(w, p)) return true;
  const q = c.pal.who ? w.players.find((o) => o !== p && sought(w, o) && !o.dead) : undefined; if (!q) return false;
  onto(w, q); c.pal = nobody(); c.x = q.x; c.z = q.z; c.lost = 0; return true;
}

const stallOf = (id: number) => MARE + id - HOST;
function mare(p: Player): Horse {
  const i = p.id - HOST - 1; return { id: stallOf(p.id), name: MARES[i % MARES.length], x: p.x, z: p.z, px: p.x, pz: p.z, facing: p.facing, pf: p.facing, speed: 0, gone: 0, up: 0, vy: 0, owner: p.id, rider: 0, mode: 'wait', way: [], wayT: 0, hx: p.x, hz: p.z, hf: p.facing, coat: COATS[i % COATS.length] };
}
/** Out of the saddle and with nothing going on, but with everything they own. */
function still(p: Player) {
  p.horse = p.speed = p.up = p.vy = p.vx = p.vz = p.stun = p.held = p.stocks = p.hold = p.door = p.work = p.noise = p.loud = p.mark = p.load = p.pull = p.roll = p.hip = p.want = p.cut = p.wind = p.guard = p.swing = p.stared = p.veiled = p.heard = p.sayT = 0;
  p.out = p.aim = p.more = p.told = false; p.loot = []; p.offer = null; act(p, 'none'); p.grit = Math.max(3, p.grit);
}
/** A friend walks in, beside whoever they came to see. `key` is how they are known again next time. */
export function arrive(w: World, key: string, name: string): Player {
  const host = w.players[0]; let i = w.friends.findIndex((f) => f.key === key);
  if (i < 0) {
    // Whoever has stayed away longest is forgotten first.
    i = w.friends.length < FRIENDS ? w.friends.length : w.friends.reduce((m, f, k) => (f.day < w.friends[m].day ? k : m), 0); const id = HOST + 1 + i;
    w.packs = w.packs.filter((q) => q.owner !== id); w.friends[i] = { key, day: w.day, p: makePlayer(id, host.look + 1 + i) };
  }
  const p = structuredClone(w.friends[i].p), at = outside(host); still(p); if (p.look % 5 === host.look % 5) p.look++; p.name = name; if (p.dead || p.hp <= 0) Object.assign(p, makePlayer(p.id, p.look + 1), { name });
  const stand = (o: { x: number; z: number }, near: number, room: number) => { for (let k = 0; k < 40; k++) { const a = host.facing + Math.PI * 0.5 + k * 2.4, r = near + k * 0.12, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; if (clear(x, z, room)) { o.x = x; o.z = z; return; } } o.x = at.x; o.z = at.z; };
  stand(p, 1.8, 0.45); settle(p); p.px = p.x; p.pz = p.z; p.facing = p.pf = towards(p, at); w.players.push(p); const h = mare(p); stand(h, 3.6, 1.1); h.px = h.hx = h.x; h.pz = h.hz = h.z; w.horses.push(h); return p;
}
/** And goes again. What they have is kept for next time. */
export function depart(w: World, id: number) {
  const p = w.players.find((q) => q.id === id); if (!p || id === HOST) return; if (p.horse) dismount(w, p);
  const c = w.cry; if (sought(w, p) && !shed(w, p)) { c.on = false; c.who = 0; c.pal = nobody(); for (const f of w.folk) if (f.knows) { f.knows = false; f.hear = 0; } }
  if (w.hunted.who === id) w.hunted.who = 0; for (const f of w.folk) if (f.chat === id) f.chatT = 0;
  const h = horseOf(w, stallOf(id)), on = h && w.players.find((q) => q.horse === h.id); if (on) dismount(w, on);
  w.horses = w.horses.filter((q) => q !== h); w.players = w.players.filter((q) => q !== p); w.arrows = w.arrows.filter((a) => a.by !== id);
  const f = w.friends[id - HOST - 1]; if (f) { if (p.z > NORTH) { const q = outside(p); p.x = q.x; p.z = q.z; } still(p); f.p = p; f.day = w.day; }
}
/** The world as it would be if everybody else went home now, for keeping. The one being played is not touched. */
export function alone(w: World): World { if (!company(w)) return w; const a = structuredClone(w); for (const p of a.players.slice(1)) depart(a, p.id); return a; }
/** Everybody else is told something. */
export const tellRest = (w: World, p: Player, kind: 'note' | 'slept', s: string) => { for (const q of w.players) if (q !== p) note(w, kind, q, 1, s); };
/** Somebody here has too much going on for the night to be skipped. */
export const troubled = (w: World, p: Player) => w.players.find((q) => q !== p && (q.dead > 0 || q.stocks > 0 || q.held > 0 || q.calm < 8 || sought(w, q) || w.duel.who === q.id || w.bandits.some((b) => !b.dead && !b.inside && b.mode === 'chase' && Math.hypot(b.x - q.x, b.z - q.z) < 40)));
