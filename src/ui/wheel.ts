import { ARMS, CALLED, GUNS } from '../sim/feel';
import type { Arm, Player } from '../sim/types';

const $ = (id: string) => document.getElementById(id)!;
/** Small drawings on a grid of 48 by 24, in the same few colours as everything else. */
const ART: Record<string, string> = {
  none: '<path fill="#e0b08c" d="M15 6h4v2h3V6h4v2h3v2h2v8h-3v3H18v-2h-3v-3h-3v-6h3z"/><path fill="#9a6848" d="M19 8h1v5h-1zM23 8h1v5h-1zM27 9h1v5h-1zM15 14h7v2h-7z"/>',
  knife: '<path fill="#cfd6e0" d="M18 9h16v2h3v2h-3v1H18z"/><path fill="#8d97a6" d="M18 13h16v1H18z"/><path fill="#9aa0ac" d="M16 7h2v9h-2z"/><path fill="#6d5440" d="M8 10h8v3H8z"/>',
  sword: '<path fill="#cfd6e0" d="M14 10h29v1h2v2h-2v1H14z"/><path fill="#8d97a6" d="M14 13h29v1H14z"/><path fill="#9aa0ac" d="M12 5h2v14h-2z"/><path fill="#6d5440" d="M4 10h8v4H4z"/><path fill="#9aa0ac" d="M2 10h2v4H2z"/>',
  bow: '<path fill="#9a7048" d="M12 4h4v2h6v2h4v2h2v4h-2v2h-4v2h-6v2h-4v-2h3v-2h6v-2h3v-4h-3V8h-6V6h-3z"/><path fill="#d8ccb0" d="M12 5h1v14h-1z"/><path fill="#c8bca2" d="M8 11h28v2H8z"/><path fill="#cfd6e0" d="M36 10h2v1h2v2h-2v1h-2z"/>',
  pistol: '<path fill="#9aa0ac" d="M16 7h24v2H16zM16 10h24v2H16z"/><path fill="#5d6470" d="M16 9h24v1H16zM14 5h4v3h-4z"/><path fill="#7a5234" d="M10 8h12v5H16v3h-2v4H8v-3h2v-4z"/>',
  long: '<path fill="#9aa0ac" d="M16 9h31v2H16z"/><path fill="#7a5234" d="M2 11h6v-1h10v1h20v2H18v2h-6v1H8v2H2z"/><path fill="#5d6470" d="M17 6h4v3h-4zM19 13h1v3h-3v-1h2z"/>',
};
const picture = (a: string) => `<svg viewBox="0 0 48 24" shape-rendering="crispEdges" aria-hidden="true">${ART[a]}</svg>`;
/** What there is to shoot with it, or nothing for a blade. */
export const left = (p: Player, a: Arm) => (a === 'bow' ? `${p.arrows}` : a === 'pistol' || a === 'long' ? `${p.loaded[a]} / ${p.shot}` : '');
const WORDS: Record<string, string> = { none: 'Never kill anybody', knife: 'Quick. Silent from behind', sword: 'Three swings, wide reach', bow: 'Quiet, and drops with distance', pistol: `${GUNS.pistol.holds} shots, then load`, long: 'One shot. Make it count' };

/** The weapon wheel. Push toward what you want, and let go. */
export class Wheel {
  open = false; private at = -1; private cells: HTMLButtonElement[] = [];
  constructor(onPick: (n: number) => void) {
    const box = $('ring'), slice = (i: number) => { const a0 = ((i - 0.5) * Math.PI) / 3 + 0.02, a1 = ((i + 0.5) * Math.PI) / 3 - 0.02, q = (r: number, a: number) => `${(200 + Math.sin(a) * r).toFixed(1)} ${(200 - Math.cos(a) * r).toFixed(1)}`; return `<path data-i="${i}" d="M${q(84, a0)}L${q(196, a0)}A196 196 0 0 1 ${q(196, a1)}L${q(84, a1)}A84 84 0 0 0 ${q(84, a0)}Z"/>`; };
    box.innerHTML = `<svg id="slices" viewBox="0 0 400 400" aria-hidden="true">${ARMS.map((_, i) => slice(i)).join('')}</svg><p id="middle"><b></b><span></span></p>`;
    ARMS.forEach((a, i) => { const b = document.createElement('button'), t = (i * Math.PI) / 3; b.className = 'cell'; b.style.left = `${50 + Math.sin(t) * 35.5}%`; b.style.top = `${50 - Math.cos(t) * 35.5}%`; b.setAttribute('aria-label', CALLED[a]); b.innerHTML = `${picture(a)}<span></span>`; b.onclick = (e) => { e.stopPropagation(); onPick(i); }; box.append(b); this.cells.push(b); });
  }
  /** Which one is chosen, or -1 for no change. */ get chosen() { return this.at; }
  show(on: boolean, p: Player, fingers = false) { if (on === this.open) return; this.open = on; $('wheel').hidden = !on; $('wheel').classList.toggle('touch', fingers); if (on) { this.at = ARMS.indexOf(p.out ? p.arm : 'none'); this.draw(p); } }
  /** `x` and `y` are how far you have pushed. A little is not a choice. */
  push(x: number, y: number, p: Player) { if (Math.hypot(x, y) < 26) return; const n = ((Math.round(Math.atan2(x, -y) / (Math.PI / 3)) % 6) + 6) % 6; if (n !== this.at) { this.at = n; this.draw(p); } }
  private draw(p: Player) {
    for (const s of $('slices').querySelectorAll('path')) s.classList.toggle('on', +s.getAttribute('data-i')! === this.at); this.cells.forEach((c, i) => { c.querySelector('span')!.textContent = left(p, ARMS[i]); c.classList.toggle('on', i === this.at); });
    const m = $('middle'), a = ARMS[this.at]; m.querySelector('b')!.textContent = CALLED[a]; m.querySelector('span')!.textContent = WORDS[a];
  }
}
