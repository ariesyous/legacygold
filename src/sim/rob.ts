/** Holding people up: who is being robbed, how frightened they are, and what they do about it. */
import { ahead, apart, lying, open, sees, towards, turnTo, walk } from './bodies';
import { sought } from './company';
import { blame, spread, wrong } from './crime';
import { facing } from './duel';
import { OUTLAWS, ROB } from './feel';
import { assail } from './fight';
import { act, BODY, live, rouse } from './folk';
import { gunplay } from './gunmen';
import { drive, horseOf } from './horse';
import { empty, GOODS, isFence, isShop, marked, pass, wary } from './loot';
import { go } from './paths';
import { nextRandom, range } from './rng';
import { line, note, say } from './say';
import { bolt } from './travel';
import { type Folk, type Gunner, type Player, STEP, type World, wrap } from './types';

/** The law does not put its hands up, and neither does anybody who buys for a living. */
const soft = (f: Folk) => f.trade !== 'reeve' && !isFence(f);
const able = (f: Folk) => soft(f) && !f.dead && !f.inside && !lying(f) && f.stun <= 0;
/** How far off the line a gun can be and still be pointing at somebody. */
const aimed = (p: Player, f: Folk, slack: number) => Math.abs(wrap(towards(p, f) - p.ay)) < slack * (0.07 + 0.55 / Math.max(0.8, apart(p, f)));
const threat = (p: Player) => p.out && p.aim && !p.dead && !p.stocks && p.act !== 'down' && p.held <= 0;
const victim = (w: World, p: Player) => w.folk.find((f) => f.id === p.mark && f.mode === 'yield' && f.chat === p.id);

/** Who you are pointing at, if anybody. Pointing is rude, and nothing worse. */
export function stickup(w: World, p: Player) {
  const ready = threat(p) && !facing(w, p) && (w.raid.stage === 'none' || w.raid.stage === 'warn');
  if (p.mark) {
    const f = victim(w, p); if (!f) { const q = w.folk.find((o) => o.id === p.mark); if (q && !q.dead && q.stage > 0) { tell(w, p, q, 0.5); q.stage = 0; } p.mark = 0; p.loot = []; return; }
    if (f.stage > 0 && !p.masked) marked(w, p, f);
    if (ready && able(f) && apart(p, f) < (f.horse ? ROB.ride : ROB.far * 1.4) && aimed(p, f, 2.4) && open(p.x, p.z, f.x, f.z)) f.modeT = ROB.grace; else if ((f.modeT -= STEP) <= 0) loosen(w, p, f); return;
  }
  if (!ready) return;
  const f = w.folk.filter((q) => able(q) && (q.mode === 'live' || (q.mode === 'flee' && !q.knows)) && q.hear <= 0 && apart(p, q) < ROB.far && aimed(p, q, 1) && open(p.x, p.z, q.x, q.z)).sort((a, b) => Math.abs(wrap(towards(p, a) - p.ay)) * (1 + apart(p, a)) - Math.abs(wrap(towards(p, b) - p.ay)) * (1 + apart(p, b)))[0]; if (!f) return;
  if (!f.horse) rouse(f); f.mode = 'yield'; f.chat = p.id; f.chatT = 0; f.modeT = ROB.grace; f.fear = f.stage = f.nerve = f.due = 0; p.mark = f.id; p.told = false; p.loot = []; if (f.sayT <= 0 && !f.horse) say(w, f, line(w, 'freeze'));
}
export function robbing(w: World, p: Player): Player['offer'] { const f = victim(w, p); return f && f.stage === 0 ? { use: 'rob', to: f.id, text: `Rob ${f.name}`, bad: true } : null; }
/** You have said it out loud. */
export function demand(w: World, p: Player) {
  const f = victim(w, p); if (!f) return; f.stage = 1; f.fear = 0.15; f.t = 0; act(p, p.horse ? 'ride' : p.act); if (f.horse) note(w, 'neigh', f, 0.6); say(w, f, line(w, 'robbed0'), false); p.told = wrong(w, p, 'rob', 2, 0, f.id);
}
/** Whoever was robbed will say so, once they have their breath back. */
function tell(w: World, p: Player, f: Folk, secs: number) {
  if (!p.masked) marked(w, p, f); if (!(p.told && sought(w, p))) blame(w, p, 'rob', 2, [f]); f.knows = true; f.wary = 240; f.hear = secs * range(w, 0.8, 1.3) * (wary(w, f.id) && f.fear < 1 ? 0.5 : 1); p.told = false;
}
/** You have stopped pointing it at them. */
function loosen(w: World, p: Player, f: Folk) {
  p.mark = 0; p.loot = []; const began = f.stage > 0; f.stage = 0; if (began) tell(w, p, f, f.fear >= 1 ? ROB.breath : 0.4); f.fear = 0; if (f.sayT <= 0) say(w, f, line(w, began ? 'let' : 'blade'), began);
  if (f.horse) { f.mode = 'live'; f.modeT = 0; f.wary = Math.max(f.wary, began ? 240 : 0); return; } if (!began && f.bold) { live(f); return; } if (lying(f)) { f.mode = 'live'; return; } rouse(f); f.mode = 'flee'; f.modeT = began ? 7 : 1.6;
}
/** A shot in the air, near somebody who already had plenty to think about. */
export function startle(w: World, p: Player) { const f = victim(w, p); if (f && f.stage > 0) f.fear += ROB.bang; }

/** What it takes to frighten each of them. */
const nerve = (w: World, f: Folk) => (wary(w, f.id) ? ROB.brave.wary : f.bold ? ROB.brave.bold : ROB.brave.rest);
/** Somebody with a weapon pointed at them. */
export function held(w: World, f: Folk) {
  const p = w.players.find((q) => q.id === f.chat), h = horseOf(w, f.horse); if (!p || p.mark !== f.id) { f.stage = 0; if (f.horse) { f.mode = 'live'; f.modeT = 0; } else live(f); return; }
  const still = () => { if (h) drive(w, h, 0, 0, 0); else { walk(f, 0, 0, 0); turnTo(f, towards(f, p), 9); } };
  // Somebody on a fast horse has one more idea than everybody else.
  if (h && f.trade === 'courier' && f.fear < 1) { if (f.stage) bolt(w, f); else bolt(w, f, true); } else still();
  if (!f.stage) { if (!h) act(f, 'none'); return; }
  if (f.nerve === 3) {
    if (!h) act(f, 'reach'); if (f.fear >= 1) { f.nerve = 1; say(w, f, line(w, 'meek')); } else if ((f.due -= STEP) <= 0) { brawl(w, p, f); return; } return;
  }
  if (!h) act(f, 'hands');
  if (f.fear < 1) {
    const d = apart(p, f), arm = p.arm === 'pistol' || p.arm === 'long' ? ROB.fear.gun : p.arm === 'bow' ? ROB.fear.bow : ROB.fear.blade; f.fear += STEP * arm * (f.bold ? 0.7 : 1) * (d < 3 ? 1.3 : 1) * (f.nerve === 2 ? 0.35 : 1) * (h && h.speed > 3 ? 0.3 : 1);
    if (!f.nerve && f.fear > 0.5) {
      const r = nextRandom(w), n = nerve(w, f); f.nerve = h || r > n ? 1 : r > n * 0.5 ? 2 : 3;
      if (f.nerve === 2) { f.fear = 0.3; say(w, f, line(w, 'refuse')); note(w, 'note', p, 0, 'They will need more persuading'); } else if (f.nerve === 3) { f.due = ROB.reach; note(w, 'glint', f); say(w, f, line(w, 'reach')); note(w, 'note', p, 0, 'They are reaching for something!'); }
    }
    if (f.fear >= 1) { f.fear = 1; f.due = 0; if (f.sayT <= 0) say(w, f, line(w, 'meek')); } return;
  }
  f.fear = 1; if (f.stage === 3 || (h && h.speed > 1.5)) return; if ((f.due -= STEP) > 0) return; f.due = ROB.each;
  if (f.stage === 1) { // The money first.
    const q = empty(w, f); if (!p.masked) marked(w, p, f); p.loot = q.goods; p.purse += q.pence; f.stage = 2; note(w, 'coin', p, q.pence > 9 ? 3 : 1, q.pence ? `${q.pence} ${q.pence === 1 ? 'penny' : 'pence'}` : 'Empty pockets');
    const owes = p.jobs.find((j) => j.kind === 'debt' && !j.got && j.to === f.id); if (owes) { owes.got = true; note(w, 'job', p, 1, `And the ${owes.owed} pence they owed`); } return;
  }
  const g = p.loot.shift(); if (g && p.sack.length < ROB.sack) { const first = !p.sack.length; p.sack.push(g); note(w, 'coin', p, 1, `Into the sack: ${GOODS[g.kind][0]}`); if (first && !w.fenced) { w.fenced = true; note(w, 'note', p, 1, `${GOODS[g.kind][0].replace(/^./, (c) => c.toUpperCase())}. No honest shop will buy that. Your map shows who might`); } return; }
  if (g) note(w, 'note', p, 0, 'The sack is full'); p.loot = []; f.stage = 3; say(w, f, line(w, isShop(f.id) ? 'bare_' : 'all'));
}

/** Not everybody gives in. */
export function brawl(w: World, p: Player, f: Folk) {
  p.mark = 0; p.loot = []; f.stage = 0; f.fear = 0; if (!f.horse) rouse(f); f.mode = 'stand'; f.modeT = ROB.stand; f.chat = p.id; f.arm = wary(w, f.id) || isFence(f) ? 'pistol' : 'knife'; f.out = true; f.cool = 0.1; f.knew = Math.max(f.knew, p.masked ? 0 : 60); note(w, 'steel', f); say(w, f, line(w, 'stand'), true); if (w.cry.on) spread(w, f);
}
/** Fighting for their own shop. */
export function stand(w: World, f: Folk) {
  const p = w.players.find((q) => q.id === f.chat), over = !p || p.dead > 0 || p.stocks > 0 || (f.modeT -= STEP) <= 0 || apart(f, p) > 24 || f.hp < (BODY[f.trade] ?? 4) * 0.45;
  if (over) { const end = f.act === 'strike' && f.t < 0.9; if (end && p && !p.dead) { assail(w, f, p, 1.95, ROB.knife, 0.3); return; } lower(w, f); if (isFence(f)) { live(f); return; } if (p && !p.dead && !p.stocks && !f.knows) tell(w, p, f, 0.5); act(f, 'none'); f.mode = 'flee'; f.modeT = 6; return; }
  const saw = apart(f, p) < 5 || (ahead(f, p, 2.2) && sees(w, f, p, 2.2)); if (f.arm === 'pistol' ? gunplay(w, f as Gunner, p, saw, OUTLAWS.gun.pistol, ROB.knife) : assail(w, f, p, 1.95, ROB.knife, 0.35)) return;
  act(f, 'none'); go(w, f, p.x, p.z, 3.9, 1.2, 1);
}
/** Knocked flat in the middle of it. They remember why when they wake. */
export function grudge(w: World, f: Folk) { const p = w.players.find((q) => q.id === f.chat); lower(w, f); if (p && !p.dead && !p.stocks && !f.knows && !isFence(f)) tell(w, p, f, 1); }
function lower(w: World, f: Folk) { f.out = false; f.arm = wary(w, f.id) || isFence(f) ? 'pistol' : 'none'; }

/** What the shops remember, and everybody putting away what they no longer need. */
export function shops(w: World) { pass(w, STEP); for (const f of w.folk) { if (f.knew > 0) f.knew = Math.max(0, f.knew - STEP); if (f.trade === 'reeve' || f.mode === 'stand' || f.mode === 'guard' || (w.tick + f.id) % 30) continue; const arm = wary(w, f.id) || isFence(f) ? 'pistol' : 'none'; if (f.out || f.arm !== arm) { f.out = false; f.arm = arm; } } }

/** Up over the nose, or down again. Anybody watching knows who is under it. */
export function neckerchief(w: World, p: Player) {
  p.masked = !p.masked; p.veiled = 0; const saw = w.folk.filter((f) => !f.inside && !lying(f) && !isFence(f) && apart(f, p) < ROB.near && sees(w, f, p)); for (const f of saw) f.knew = ROB.knew;
  note(w, 'mask', p, p.masked ? 1 : 0, !p.masked ? 'Your face is bare' : saw.length ? `${saw[0].name} saw you put it on` : 'Masked. Nobody can name you');
}
