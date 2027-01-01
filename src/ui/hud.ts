import type { View } from '../render/view';
import { BOSSES, RIDERS, stout } from '../sim/bandits';
import { wanted, worth } from '../sim/boss';
import { sought } from '../sim/company';
import { fine } from '../sim/crime';
import { after, cold, days, DOORS, seals } from '../sim/law';
import { open } from '../sim/bodies';
import { BREAK, CALLED, HEIST, ROB, WAGON } from '../sim/feel';
import { coming, gunOf, ramming, WHOLE } from '../sim/fight';
import { left } from './wheel';
import { SIGNS } from '../sim/country';
import { EAST_SIGNS } from '../sim/east';
import { homeOf } from '../sim/folk';
import { HOLD } from '../sim/hero';
import { brief } from '../sim/jobs';
import { hallAt, outside } from '../sim/halls';
import { footing, placeAt, townOf, TOWNS } from '../sim/town';
import type { Ev, Person, World } from '../sim/types';
import { clock } from './panel';

const $ = (id: string) => document.getElementById(id)!;
const text = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
const POSTED = [...SIGNS, ...EAST_SIGNS];
const pence = (n: number) => (n === 1 ? '1 penny' : `${n} pence`);

/** What each seal is called, and what is said when it is stamped. */
const AFTER = ['', 'Hue and cry', "The reeve's men", 'A posse', 'Bounty hunters', "The king's riders"], SENT = ['', '', 'They have drawn on you', 'A posse is riding out', 'Bounty hunters are coming, and dogs', "The king's riders have your name"];
const CAMP = ['Crow Hollow', 'Burnt Oak', '', 'Wolf Crown', 'Magpie Wood'];
const keeps = (p: { x: number; z: number }) => (townOf(p.x, p.z) ? 'The watch keeps' : 'The reeve keeps');
const watch = (w: World) => w.cry.town === 1;
const hunting = (w: World) => { const n = seals(w) > 2 ? after(w) : w.cry.voices + w.law.filter((o) => o.trade === 'guard' && o.mode === 'chase' && !o.inside && !o.dead).length; return n === 1 ? 'one' : String(n); };

/** Words on top of the picture: where you are, what you could do, what people are saying, and how much trouble you are in. */
export class Hud {
  private tags: { box: HTMLElement; name: HTMLElement; words: HTMLElement; was: string; w: number; h: number }[] = []; private noteT = 0; private grave = ''; private place = ''; private placeT = 0;
  constructor(private view: View, private world: World) {
    for (let i = 0; i < 6; i++) { const box = document.createElement('div'), name = document.createElement('span'), words = document.createElement('q'); box.className = 'tag'; box.append(name, words); $('tags').append(box); this.tags.push({ box, name, words, was: '', w: 0, h: 0 }); }
    for (let i = 0; i < 8; i++) { const m = document.createElement('i'); m.className = 'mark'; m.hidden = true; $('tags').append(m); this.marks.push(m); }
  }
  private marks: HTMLElement[] = []; private poster = false;
  private lit = -1; private up = 0; private off = 0; private gone = 0; private sign = '';
  /** Big words across the top, for something the whole town hears about. */
  private alarm(n: number, s: string) { const a = $('alarm'); text($('alarmName'), ['Raid', 'Raid', 'They are beaten', 'They got away'][n]); text($('alarmText'), s); a.classList.toggle('good', n === 2); a.hidden = false; this.alarmT = n > 1 ? 6 : 1e9; }
  private alarmT = 0; private sheets = '';
  /** The posters, for as long as you are standing in front of them. */
  private posters(on: boolean) {
    const w = this.world, l = on ? wanted(w) : [], s = l.map((b) => b.name).join(); $('posters').hidden = !l.length; if (s === this.sheets) return; this.sheets = s; if (l.length) $('posters').replaceChildren(...l.map((b) => { const d = document.createElement('div'); for (const [t, x] of [['small', 'Wanted'], ['b', b.name], ['span', CAMP[b.camp]], ['em', pence(worth(b))]]) { const q = document.createElement(t); q.textContent = x; d.append(q); } return d; }));
  }
  /** The two words that matter in a duel. */
  private duel() { const D = this.world.duel, on = (D.stage === 'stand' || D.stage === 'draw') && D.who === this.world.players[0].id, e = $('duel'); e.hidden = !on; if (!on) return; const go = D.stage === 'draw'; e.classList.toggle('go', go); text($('duelName'), go ? 'Draw!' : 'Wait for the bell'); text($('duelText'), go ? 'Aim, and fire' : `${pence(D.stake)} each. Hands off your gun`); }
  /** How close somebody is to giving in. */
  private fear(me: World['players'][number]) {
    const f = me.mark ? this.world.folk.find((q) => q.id === me.mark) : undefined, e = $('fear'), box = me.act === 'load', lock = me.door > 0 && me.act === 'pick'; e.hidden = !(f?.mode === 'yield' && f.stage) && !lock && !box; if (e.hidden) return; let bad = false, full = 0, says = '';
    if (lock) { full = me.noise; bad = full > 0.5; says = `Lock ${Math.floor((me.work / BREAK.secs) * 100)}% done. ${full < BREAK.deaf ? 'Quiet so far' : bad ? 'Far too loud!' : 'Getting loud'}`; }
    else if (box) { full = me.work / (me.offer?.use === 'crate' ? WAGON.secs : HEIST.each); says = 'Heaving it out'; }
    else if (f) { bad = f.nerve === 3 && f.fear < 1; full = f.fear; says = bad ? 'Going for a weapon!' : f.stage === 3 ? 'Nothing left' : f.fear >= 1 ? 'Handing it over' : f.nerve === 2 ? 'Not convinced' : 'Losing their nerve'; }
    text($('fearT'), says); e.classList.toggle('bad', bad); $('fearBar').style.transform = `scaleX(${Math.min(1, full)})`;
  }
  /** In another world now, so nothing said before counts. */
  fresh() { this.grave = this.place = this.sign = this.sheets = ''; this.placeT = 0; this.lit = -1; $('alarm').hidden = true; $('curtain').hidden = true; }
  /** Your friend's name, wherever they are. Off to one side if that is where they have got to. */
  private pal(me: World['players'][number], k: number) {
    const o = this.world.players[1], e = $('pal'), mine = hallAt(me), theirs = o && hallAt(o); e.hidden = !o || (!!mine && mine !== theirs); if (!o || e.hidden) return; const at = mine === theirs ? { x: o.px + (o.x - o.px) * k, z: o.pz + (o.z - o.pz) * k } : outside(o), d = Math.hypot(at.x - me.x, at.z - me.z), p = this.view.shot.project([at.x, footing(at.x, at.z) + o.up + (o.horse ? 3 : o.dead ? 1 : 2.25), at.z]);
    let x = p.x, y = p.y; if (p.d < 0.5) { const s = this.view.shot, r = s.right, side = (at.x - s.eye[0]) * r[0] + (at.z - s.eye[2]) * r[2]; x = side > 0 ? 1 : -1; y = 0; } const edge = innerWidth < 700 ? 0.8 : 0.9; x = Math.max(-edge, Math.min(edge, x)); y = Math.max(-0.5, Math.min(0.8, y));
    text($('palName'), o.name); text($('palFar'), o.dead ? 'dead' : o.stocks ? 'in the stocks' : theirs && !mine ? 'indoors' : d > 25 ? `${Math.round(d / 5) * 5} m` : ''); e.classList.toggle('hurt', o.hp < WHOLE * 0.35 && !o.dead); e.style.transform = `translate(${Math.round((x * 0.5 + 0.5) * innerWidth)}px,${Math.round((0.5 - y * 0.5) * innerHeight)}px) translate(-50%,-100%)`;
  }
  note(s: string) { text($('note'), s); $('note').classList.add('on'); this.noteT = 2.4; }
  happen(e: Ev) {
    const c = $('curtain'), fall = (title: string, words: string, secs: number) => { text($('fate'), title); text($('verdict'), words); c.classList.remove('lift'); c.hidden = false; void c.offsetWidth; clearTimeout(this.up); clearTimeout(this.off); this.up = window.setTimeout(() => c.classList.add('lift'), secs * 1000); this.off = window.setTimeout(() => { c.hidden = true; }, secs * 1000 + 1200); };
    if (e.kind === 'died') fall(e.n ? 'Taken' : 'Dead', `${e.s} Next morning, another stranger steps down in Penny Street.`.replace('Next morning', this.world.players[1] ? 'Before long' : 'Next morning'), 4);
    if (e.kind === 'cut' && e.who === this.world.players[0].id) { const h = $('sting'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); }
    if (e.kind === 'found') { const [name, word] = e.s.split('|'), f = $('found'); text($('foundName'), name); text($('foundWord'), word); f.hidden = true; void f.offsetWidth; f.hidden = false; clearTimeout(this.gone); this.gone = window.setTimeout(() => { f.hidden = true; }, 5000); }
    if (e.kind === 'raid') this.alarm(e.n, e.s);
    if (e.kind === 'duel') { if (!e.n) fall('A duel', `${e.s} each. Wait for the bell.`, 1.1); else if (e.n < 5) this.note(e.s); }
    if (e.kind === 'slept') fall('Morning', e.s, 1.6);
    if (e.kind === 'note' || e.kind === 'job') { this.note(e.s); this.placeT = 0; }
    if (e.kind === 'coin' && e.s) this.note(e.s);
    if (e.kind === 'click' && e.s && e.who === this.world.players[0].id) this.note(e.s);
    // What just landed: a tick, a bright one for the head, a red one if that was the end of them, and a pale ring if they will get up again.
    if (e.kind === 'hit' && e.s === String(this.world.players[0].id)) { const t = $('tick'); t.className = ''; void t.offsetWidth; t.className = `on${e.n === 0 ? ' out' : e.n % 2 === 0 ? ' head' : ''}${e.n > 2 ? ' kill' : ''}`; }
    const me = this.world.players[0], owed = me.price[this.world.cry.on ? this.world.cry.town : townOf(me.x, me.z)];
    if (e.kind === 'mask') this.note(e.s);
    if (e.kind === 'away') this.note(e.s ? e.s : owed ? `They have lost you, but there is ${pence(owed)} on your head in ${TOWNS[townOf(me.x, me.z)].name}` : 'They have lost you');
    if (e.kind === 'wanted') { const s = $('seals'); s.classList.remove('up'); void s.offsetWidth; s.classList.add('up'); if (SENT[e.n]) this.note(SENT[e.n]); }
    if (e.kind === 'jailed') fall(e.s.startsWith('Handed') ? 'Time served' : 'Taken', `${e.s}.${e.n ? ` ${keeps(me)} your ${pence(e.n)}.` : ''} ${TOWNS[townOf(me.x, me.z)].name} has no more business with you.`, 3);
    if (e.kind === 'free') this.note('Let that be a lesson');
    if (e.kind === 'caught') fall('Taken', e.n ? `${e.s}. ${keeps(me)} your ${pence(e.n)}, and the street keeps you a while.` : `${e.s}. You have no purse to take, so the street will have to do.`, 1.7);
  }
  frame(k: number, dt: number, key: string, strike = 'F') {
    const w = this.world, me = w.players[0], s = this.view.shot;
    if ((this.noteT -= dt) < 0) $('note').classList.remove('on');
    const at = outside(me), R = w.raid, al = $('alarm'); if (R.stage !== 'none') { if (al.hidden) this.alarm(1, ''); const c = TOWNS[R.town], near = Math.hypot(at.x - c.x, at.z - c.z) < 120, n = R.marks.filter((q) => q.left > 0).length, up = w.bandits.filter((b) => b.camp === RIDERS && !b.dead && !b.inside).length; text($('alarmText'), R.stage === 'warn' ? `Riders reach ${c.name} in ${Math.ceil(R.t)}` : R.stage === 'out' ? `${up} riding for ${near ? 'camp' : 'home'}` : near ? `${up} riders, ${n} of ${R.marks.length} safe` : `Riders in ${c.name}`); } else if (!al.hidden && (this.alarmT > 1e6 || (this.alarmT -= dt) < 0)) al.hidden = true; al.classList.toggle('low', w.cry.on || me.stocks > 0);
    const o = $('offer'); o.hidden = !me.offer; if (me.offer) { text($('offerK'), key); text($('offerT'), me.offer.bad ? `Hold to ${me.offer.text[0].toLowerCase()}${me.offer.text.slice(1)}` : me.offer.text); o.classList.toggle('bad', !!me.offer.bad); o.style.setProperty('--held', `${me.offer.bad ? Math.min(100, (me.hold / HOLD) * 100) : 0}%`); }
    const hurt = me.hp < WHOLE && !me.dead; $('health').hidden = !hurt; if (hurt) { $('healthBar').style.transform = `scaleX(${Math.max(0, me.hp / WHOLE)})`; $('health').classList.toggle('low', me.hp < 3.5); }
    // A dot for where a shot from the hip goes, and a cross that closes in while you aim.
    const has = me.out ? me.arm : 'none', gun = gunOf(me), far = !!gun || has === 'bow', c0 = $('cross'), busy = !!me.dead || me.stocks > 0 || me.roll > 0; c0.hidden = busy || this.view.look.id !== 'behind' || (!me.aim && !far && !this.view.hand); c0.classList.toggle('aim', me.aim && far); c0.classList.toggle('full', !me.load && (has !== 'bow' || me.pull > 0.7));
    const ammo = far ? `${CALLED[has]} ${me.load > 0 ? 'loading' : left(me, me.arm)}` : has === 'none' ? '' : CALLED[has]; $('arrows').hidden = !ammo; text($('arrows'), ammo); $('load').hidden = !(me.load > 0); if (gun && me.load > 0) $('load').style.setProperty('--p', String(1 - me.load / ramming(me, gun)));
    // Now is the moment to answer a blow.
    const f0 = me.dead || me.horse ? undefined : coming(w, me), now = $('now'), at0 = f0 && s.project([f0.x, footing(f0.x, f0.z) + 2.5, f0.z]); now.hidden = !at0 || at0.d < 0.5; $('hitB').classList.toggle('now', !!f0); if (at0 && !now.hidden) { text(now, strike); now.style.transform = `translate(${Math.round(Math.min(0.92, Math.max(-0.92, at0.x)) * innerWidth / 2 + innerWidth / 2)}px,${Math.round(Math.max(60, (0.5 - at0.y * 0.5) * innerHeight))}px) translate(-50%,-50%)`; }
    this.fear(me); this.duel(); const foe = w.bandits.filter((b) => BOSSES[b.id] && !b.dead && !b.inside && b.mode === 'chase' && Math.hypot(b.x - me.x, b.z - me.z) < 48)[0], bb = $('boss'); bb.hidden = !foe || !!me.dead || !al.hidden || !$('found').hidden; if (foe && !bb.hidden) { text($('bossName'), foe.name); $('bossBar').style.transform = `scaleX(${Math.max(0, foe.hp / stout(foe))})`; }
    const g = w.graves.find((q) => Math.hypot(q.x - me.x, q.z - me.z) < 1.7)?.name ?? ''; if (g !== this.grave) { this.grave = g; if (g) this.note(`Here lies ${g}`); }
    const post = POSTED.find((q) => Math.hypot(q.x - me.x, q.z - me.z) < 3.4)?.text ?? ''; if (post !== this.sign) { this.sign = post; if (post) this.note(post); }
    this.posters(!w.cry.on && !me.dead && !me.horse && w.duel.stage !== 'draw' && DOORS.some(([x, z]) => Math.hypot(me.x - x, me.z - z) < 3.6));
    const door = DOORS.findIndex(([x, z]) => Math.hypot(me.x - x, me.z - z) < 5), known = me.price[door] ?? 0, reads = known > 0 && !w.cry.on && !me.offer; if (reads !== this.poster) { this.poster = reads; if (reads) this.note(`Wanted: a stranger in a wide hat, ${pence(known)}. Pay at this door, or serve ${days(known) === 1 ? 'a night' : `${days(known)} nights`}`); }
    // Speech first, then whoever is close enough to know by name.
    const list = [...w.folk, ...w.bandits, ...w.law].filter((f) => !f.inside || f.sayT > 0).map((f) => ({ f: f as Person, d: Math.hypot(f.x - me.x, f.z - me.z), loud: f.mode !== 'live' })).filter((q) => (q.f.sayT > 0 && q.d < (q.loud ? 30 : 15)) || q.d < (q.f.dead ? 1.5 : 3)).sort((a, b) => +(b.f.sayT > 0) - +(a.f.sayT > 0) || a.d - b.d);
    const used: { x: number; y: number; w: number; h: number }[] = []; let i = 0;
    for (const { f, d } of list) {
      if (i >= this.tags.length) break; const x = f.px + (f.x - f.px) * k, z = f.pz + (f.z - f.pz) * k, p = s.project([x, footing(x, z) + f.up + (f.horse ? 2.95 : f.act === 'sit' ? 1.75 : f.act === 'down' || f.dead ? 1 : f.act === 'sleep' ? 0.75 : 2.15), z]); if (p.d < 0.5 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.1) continue;
      const t = this.tags[i++]; text(t.name, d >= 4.5 ? '' : f.act === 'down' && !f.dead ? `${f.name}, out cold` : f.dead ? `${f.name}, dead` : f.name); text(t.words, f.sayT > 0 ? f.said : ''); t.box.hidden = false; const now = `${t.name.textContent}|${t.words.textContent}`; if (now !== t.was || !t.w) { t.was = now; t.w = t.box.offsetWidth; t.h = t.box.offsetHeight; } const bw = t.w, bh = t.h;
      const cx = Math.min(innerWidth - bw / 2 - 8, Math.max(bw / 2 + 8, (p.x * 0.5 + 0.5) * innerWidth)); let y = (0.5 - p.y * 0.5) * innerHeight;
      for (let n = 0; n < 4; n++) { const hit = used.find((u) => Math.abs(u.x - cx) < (u.w + bw) / 2 + 4 && y > u.y - u.h - 3 && y - bh < u.y + 3); if (!hit) break; y = hit.y - hit.h - 4; } if (y - bh < 4) { t.box.hidden = true; continue; } used.push({ x: cx, y, w: bw, h: bh });
      t.box.style.transform = `translate(${Math.round(cx)}px,${Math.round(y)}px) translate(-50%,-100%)`;
    }
    for (; i < this.tags.length; i++) this.tags[i].box.hidden = true;
    // A light square is work on offer. A dark one is somebody you already have business with.
    let n = 0; for (const f of w.cry.on ? [] : w.folk) {
      if (f.inside || f.dead || n >= this.marks.length) continue; const due = me.jobs.some((j) => j.kind === 'parcel' ? j.to === f.id : j.kind === 'bounty' ? j.got && f.trade === 'reeve' && homeOf(f) === homeOf({ id: j.from }) : j.kind === 'lost' ? j.got && j.from === f.id : j.kind === 'debt' && (j.got ? j.from : j.to) === f.id); if (!due && !w.jobs.some((j) => j.from === f.id)) continue;
      const d = Math.hypot(f.x - me.x, f.z - me.z); if (d > 45 || (d < 4.5 && f.sayT > 0) || !open(me.x, me.z, f.x, f.z)) continue; const x = f.px + (f.x - f.px) * k, z = f.pz + (f.z - f.pz) * k, p = s.project([x, footing(x, z) + f.up + (f.act === 'sit' ? 2.15 : 2.55), z]); if (p.d < 0.5 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
      const m = this.marks[n++]; m.hidden = false; m.classList.toggle('due', due); m.style.opacity = String(d > 30 ? (45 - d) / 15 : 1); m.style.transform = `translate(${Math.round((p.x * 0.5 + 0.5) * innerWidth)}px,${Math.round((0.5 - p.y * 0.5) * innerHeight) - (d < 4.5 ? 14 : 0)}px) rotate(45deg) scale(${d < 12 ? 1 : 0.75})`;
    }
    for (; n < this.marks.length; n++) this.marks[n].hidden = true;
    this.pal(me, k);
    const c = w.cry, mine = c.pal.who === me.id ? c.pal : c, yours = !w.players[1] || sought(w, me), cry = $('cry'), n5 = seals(w); $('seals').hidden = !c.on; if (n5 !== this.lit) { this.lit = n5; [...$('seals').children].forEach((e, i) => e.classList.toggle('on', i < n5)); $('seals').setAttribute('aria-label', `Wanted, ${n5} of 5`); } cry.hidden = !(c.on || me.stocks > 0);
    if (me.stocks > 0) { text($('cryName'), 'In the stocks'); text($('cryText'), `Let out in ${Math.ceil(me.stocks)} seconds`); $('cryBar').style.transform = `scaleX(${me.stocks / (me.term || 1)})`; }
    else if (c.on) {
      text($('cryName'), n5 === 2 && watch(w) ? 'The watch' : AFTER[n5]); const away = c.lost > 1; text($('cryText'), me.held > 0 ? 'They have hold of you' : !yours ? `After ${w.players[1].name}, not you` : !mine.known && !away ? `${hunting(w)} after you. None knows your face` : !mine.known ? 'Out of sight. Keep the mask on' : away ? 'Out of sight. Stay hidden' : `${hunting(w)} after you, ${c.blood > 1 || seals(w) > 2 || !c.voices ? 'and no fine will do' : `fine ${pence(fine(w, me.id))}`}`);
      $('cryBar').style.transform = `scaleX(${me.held > 0 ? me.held : away ? 1 - c.lost / cold(w) : 1})`;
    }
    cry.classList.toggle('held', me.held > 0); cry.classList.toggle('away', c.lost > 1 && me.stocks <= 0);
    if ((this.placeT -= dt) < 0) { this.placeT = 0.4; const p = placeAt(me.x, me.z); if (p !== this.place) { this.place = p; text($('place'), p); } text($('hourT'), clock(w.sky.hour)); text($('purse'), pence(me.purse)); const here = townOf(me.x, me.z), there = me.price[1 - here]; const owing = me.price[here] ? `${pence(me.price[here])} on your head${there ? ', and more across the river' : ''}` : there ? `${pence(there)} on your head in ${TOWNS[1 - here].name}` : '', says = [me.masked ? 'Masked' : '', owing].filter(Boolean).join('. '); $('maskB').setAttribute('aria-pressed', String(me.masked)); $('sackT').hidden = !me.sack.length && !me.keg; text($('sackT'), [me.sack.length ? `Sack: ${me.sack.length} of ${ROB.sack}` : '', me.keg ? 'Powder keg' : ''].filter(Boolean).join(', ')); $('price').hidden = !says; text($('price'), says); const j = me.jobs[me.jobs.length - 1]; $('task').hidden = !j; if (j) text($('task'), `${brief(w, me, j)}${me.jobs.length > 1 ? `, and ${me.jobs.length - 1} more` : ''}`); }
  }
}
