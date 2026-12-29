import type { InputFrame } from '../sim/types';

type Tap = 'use' | 'hit' | 'shove' | 'whistle' | 'draw' | 'jump';
const none = () => ({ use: false, hit: false, shove: false, whistle: false, draw: false, jump: false });
const TAPS: Record<string, Tap> = { KeyE: 'use', Enter: 'use', KeyF: 'hit', KeyQ: 'shove', KeyR: 'whistle', KeyX: 'draw', Space: 'jump' }, PAD: [number, Tap][] = [[2, 'use'], [1, 'hit'], [3, 'whistle'], [4, 'shove'], [5, 'draw'], [0, 'jump']];
/** Reads keyboard, mouse, touch and gamepad, and turns whichever is in use into one InputFrame. */
export class Input {
  onKey: (code: string) => void = () => {};
  /** The camera can be turned by hand, so dragging and the right stick should do something. */
  free = false;
  /** There is a blade in your hand, so a click is a swing. */
  armed = false;
  private right = false; private shootTill = 0; private pressed = { t: 0, x: 0, y: 0 };
  private down = new Set<string>(); private stick = { x: 0, y: 0 }; private drag = { x: 0, y: 0 }; private quarter = 0; private once = none(); /** Whatever was touched last, so that prompts can name the right button. */ useKey = 'E';
  private move = -1; private look = -1; private from = { x: 0, y: 0 }; private last = { x: 0, y: 0 }; private held = new Set<number>();

  constructor(canvas: HTMLElement, private base: HTMLElement, private knob: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      // Tab is the map, unless somebody is using it to get about the buttons.
      if (e.code === 'Tab') { const on = document.activeElement; if (on && on !== document.body && on !== canvas) return; e.preventDefault(); }
      if (!e.repeat) { this.onKey(e.code); if (e.code === 'KeyZ') this.quarter--; if (e.code === 'KeyC') this.quarter++; const tap = TAPS[e.code]; if (tap) { this.once[tap] = true; this.useKey = 'E'; } }
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => { this.down.clear(); this.right = this.pressing = false; });
    // A second mouse button does not send a press of its own while the first is down, but every movement says which are held.
    const second = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.right = (e.buttons & 2) > 0; }; for (const t of ['pointerdown', 'pointermove', 'pointerup'] as const) canvas.addEventListener(t, second);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      this.pressed = { t: performance.now(), x: e.clientX, y: e.clientY };
      (document.activeElement as HTMLElement | null)?.blur?.(); try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
      if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && this.move < 0) {
        this.move = e.pointerId; this.from = { x: e.clientX, y: e.clientY }; this.base.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; this.knob.style.transform = '';
      } else if (this.look < 0) { this.look = e.pointerId; this.last = { x: e.clientX, y: e.clientY }; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.move) {
        let x = (e.clientX - this.from.x) / 52, y = (e.clientY - this.from.y) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
        this.stick = { x, y: -y }; this.knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
      } else if (e.pointerId === this.look) {
        const k = e.pointerType === 'mouse' ? 0.005 : 0.008; this.drag.x += (e.clientX - this.last.x) * k; this.drag.y += (e.clientY - this.last.y) * k * 0.8; this.last = { x: e.clientX, y: e.clientY };
      }
    });
    const up = (e: PointerEvent) => { if (e.pointerId === this.move) { this.move = -1; this.stick = { x: 0, y: 0 }; this.base.style.display = 'none'; } if (e.pointerId === this.look) { this.look = -1; if (this.armed && e.type === 'pointerup' && e.button === 0 && e.pointerType === 'mouse' && performance.now() - this.pressed.t < 260 && Math.hypot(e.clientX - this.pressed.x, e.clientY - this.pressed.y) < 8) this.once.hit = true; } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }

  turn(n: number) { this.quarter += n; }
  tap(t: Tap) { this.once[t] = true; }
  /** Draw, aim at the nearest enemy and let go, all from one touch. */
  shoot() { this.shootTill = performance.now() + 780; }
  /** The prompt is being held down with a finger or the mouse. */ pressing = false;
  /** Held down by a button on the screen. */ hurry = false;
  /** Buttons that count once each time they go down. Reading them lets go of them. */
  taps() {
    const g = this.pad(); if (g) for (const [b, t] of PAD) { const k = 100 + b; if ((t === 'shove' || t === 'draw') && !this.free) continue; if (g.buttons[b]?.pressed) { if (!this.held.has(k)) { this.once[t] = true; this.useKey = 'X'; } this.held.add(k); } else this.held.delete(k); }
    const out = this.once; this.once = none(); return out;
  }
  /** The one button that has to work while everything else is stopped. */
  asked() { const g = this.pad(), on = !!g?.buttons[8]?.pressed, was = this.held.has(108); if (on) this.held.add(108); else this.held.delete(108); return on && !was; }
  private pad() { try { return [...navigator.getGamepads()].find((g) => g && g.mapping === 'standard') ?? null; } catch { return null; } }

  /** `yaw` is where the camera looks, so that up on the stick means away from you. */
  frame(yaw: number): InputFrame {
    const on = (...c: string[]) => (c.some((q) => this.down.has(q)) ? 1 : 0), dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v), g = this.pad();
    // Arrows turn the camera where it can be turned, and walk where it cannot.
    let x = on('KeyD') - on('KeyA') + this.stick.x, y = on('KeyW') - on('KeyS') + this.stick.y; if (!this.free) { x += on('ArrowRight') - on('ArrowLeft'); y += on('ArrowUp') - on('ArrowDown'); }
    if (g) { x += dead(g.axes[0]); y -= dead(g.axes[1]); }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const auto = performance.now() < this.shootTill;
    return { using: this.pressing || !!on('KeyE', 'Enter') || !!(g && g.buttons[2]?.pressed), aim: auto || this.right || !!on('KeyG') || !!(g && g.buttons[6]?.pressed), seek: auto || !this.free, mx: Math.cos(yaw) * x + Math.sin(yaw) * y, mz: -Math.sin(yaw) * x + Math.cos(yaw) * y, run: this.hurry || !!on('ShiftLeft', 'ShiftRight') || (this.move >= 0 && Math.hypot(this.stick.x, this.stick.y) > 0.92) || !!(g && g.buttons[7]?.pressed) };
  }
  /** How far the camera has been asked to turn since last time. */
  turned(dt: number) {
    const g = this.pad(), dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v); let { x, y } = this.drag;
    if (this.free) { x += ((this.down.has('ArrowRight') ? 1 : 0) - (this.down.has('ArrowLeft') ? 1 : 0)) * dt * 2; y += ((this.down.has('ArrowDown') ? 1 : 0) - (this.down.has('ArrowUp') ? 1 : 0)) * dt; }
    if (g) { x += dead(g.axes[2]) * dt * 2.6; y += dead(g.axes[3]) * dt * 1.6; if (!this.free) for (const [b, q] of [[4, -1], [5, 1]]) { if (g.buttons[b]?.pressed) { if (!this.held.has(b)) this.quarter += q; this.held.add(b); } else this.held.delete(b); } }
    const out = { x: this.free ? x : 0, y: this.free ? y : 0, quarter: this.quarter }; this.drag = { x: 0, y: 0 }; this.quarter = 0; return out;
  }
}
