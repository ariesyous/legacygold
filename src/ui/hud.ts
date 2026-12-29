import type { View } from '../render/view';
import { COLD, fine, SENTENCE } from '../sim/crime';
import { footing, placeAt } from '../sim/town';
import type { Ev, Person, World } from '../sim/types';
import { clock } from './panel';

const $ = (id: string) => document.getElementById(id)!;
const text = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
const pence = (n: number) => (n === 1 ? '1 penny' : `${n} pence`);

/** Words on top of the picture: where you are, what you could do, what people are saying, and how much trouble you are in. */
export class Hud {
  private tags: { box: HTMLElement; name: HTMLElement; words: HTMLElement; was: string; w: number; h: number }[] = []; private noteT = 0; private place = ''; private placeT = 0;
  constructor(private view: View, private world: World) {
    for (let i = 0; i < 6; i++) { const box = document.createElement('div'), name = document.createElement('span'), words = document.createElement('q'); box.className = 'tag'; box.append(name, words); $('tags').append(box); this.tags.push({ box, name, words, was: '', w: 0, h: 0 }); }
  }
  note(s: string) { text($('note'), s); $('note').classList.add('on'); this.noteT = 2.4; }
  happen(e: Ev) {
    const c = $('curtain');
    if (e.kind === 'note') this.note(e.s);
    if (e.kind === 'coin' && e.s) this.note(e.s);
    if (e.kind === 'away') this.note('They have lost you');
    if (e.kind === 'free') this.note('Let that be a lesson');
    if (e.kind === 'caught') { text($('verdict'), e.n ? `${e.s}. The reeve keeps your ${pence(e.n)}, and the street keeps you a while.` : `${e.s}. You have no purse to take, so the street will have to do.`); c.classList.remove('lift'); c.hidden = false; void c.offsetWidth; setTimeout(() => c.classList.add('lift'), 1700); setTimeout(() => { c.hidden = true; }, 2900); }
  }
  frame(k: number, dt: number, key: string) {
    const w = this.world, me = w.players[0], s = this.view.shot;
    if ((this.noteT -= dt) < 0) $('note').classList.remove('on');
    const o = $('offer'); o.hidden = !me.offer; if (me.offer) { text($('offerK'), key); text($('offerT'), me.offer.text); o.classList.toggle('bad', ['steal', 'pocket', 'lift'].includes(me.offer.use)); }
    // Speech first, then whoever is close enough to know by name.
    const list = w.folk.filter((f) => !f.inside || f.sayT > 0).map((f) => ({ f: f as Person, d: Math.hypot(f.x - me.x, f.z - me.z), loud: f.mode !== 'live' })).filter((q) => (q.f.sayT > 0 && q.d < (q.loud ? 30 : 15)) || q.d < 3).sort((a, b) => +(b.f.sayT > 0) - +(a.f.sayT > 0) || a.d - b.d);
    const used: { x: number; y: number; w: number; h: number }[] = []; let i = 0;
    for (const { f, d } of list) {
      if (i >= this.tags.length) break; const x = f.px + (f.x - f.px) * k, z = f.pz + (f.z - f.pz) * k, p = s.project([x, footing(x, z) + (f.horse ? 2.95 : f.act === 'sit' ? 1.75 : f.act === 'down' ? 1 : 2.15), z]); if (p.d < 0.5 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.1) continue;
      const t = this.tags[i++]; text(t.name, d < 4.5 ? f.name : ''); text(t.words, f.sayT > 0 ? f.said : ''); t.box.hidden = false; const now = `${t.name.textContent}|${t.words.textContent}`; if (now !== t.was || !t.w) { t.was = now; t.w = t.box.offsetWidth; t.h = t.box.offsetHeight; } const bw = t.w, bh = t.h;
      const cx = Math.min(innerWidth - bw / 2 - 8, Math.max(bw / 2 + 8, (p.x * 0.5 + 0.5) * innerWidth)); let y = (0.5 - p.y * 0.5) * innerHeight;
      for (let n = 0; n < 4; n++) { const hit = used.find((u) => Math.abs(u.x - cx) < (u.w + bw) / 2 + 4 && y > u.y - u.h - 3 && y - bh < u.y + 3); if (!hit) break; y = hit.y - hit.h - 4; } if (y - bh < 4) { t.box.hidden = true; continue; } used.push({ x: cx, y, w: bw, h: bh });
      t.box.style.transform = `translate(${Math.round(cx)}px,${Math.round(y)}px) translate(-50%,-100%)`;
    }
    for (; i < this.tags.length; i++) this.tags[i].box.hidden = true;
    const c = w.cry, cry = $('cry'); cry.hidden = !(c.on || me.stocks > 0);
    if (me.stocks > 0) { text($('cryName'), 'In the stocks'); text($('cryText'), `Let out in ${Math.ceil(me.stocks)} seconds`); $('cryBar').style.transform = `scaleX(${me.stocks / SENTENCE})`; }
    else if (c.on) {
      text($('cryName'), 'Hue and cry'); const away = c.lost > 1; text($('cryText'), me.held > 0 ? 'They have hold of you' : away ? 'Out of sight. Stay hidden' : `${c.voices} ${c.voices === 1 ? 'voice' : 'voices'} after you, fine ${pence(fine(w))}`);
      $('cryBar').style.transform = `scaleX(${me.held > 0 ? me.held : away ? 1 - c.lost / COLD : 1})`;
    }
    cry.classList.toggle('held', me.held > 0); cry.classList.toggle('away', c.lost > 1 && me.stocks <= 0);
    if ((this.placeT -= dt) < 0) { this.placeT = 0.4; const p = placeAt(me.x, me.z); if (p !== this.place) { this.place = p; text($('place'), p); } text($('hourT'), clock(w.sky.hour)); text($('purse'), pence(me.purse)); }
  }
}
