import './ui/style.css';
import { Audio } from './audio/audio';
import { Input } from './input/input';
import { View } from './render/view';
import { Keeper } from './save';
import { type InputFrame, STEP } from './sim/types';
import { createWorld, step } from './sim/world';
import { Hud } from './ui/hud';
import { Chart } from './ui/map';
import { Panel } from './ui/panel';

const $ = (id: string) => document.getElementById(id)!;
function start() {
  const canvas = $('game') as HTMLCanvasElement, keeper = new Keeper(), world = keeper.load() ?? createWorld(1849), view = new View(canvas, world), input = new Input(canvas, $('base'), $('knob')), audio = new Audio(), panel = new Panel(view, world, (n) => input.turn(n), () => audio.mute(), () => keeper.ok, () => { Object.assign(world, createWorld(Date.now() | 0)); keeper.save(world); }), hud = new Hud(view, world), chart = new Chart(world, (id) => advance({ mx: 0, mz: 0, run: false, drop: id }));
  for (const t of ['pagehide', 'visibilitychange']) addEventListener(t, () => { if (t === 'pagehide' || document.hidden) keeper.save(world); });
  chart.onToggle = () => { input.taps(); canvas.focus({ preventScroll: true }); };
  input.onKey = (c) => { if (c === 'Tab') chart.toggle(); if (c === 'Escape') chart.toggle(false); if (/^Digit[123]$/.test(c)) panel.choose(+c[5] - 1); if (c === 'KeyH') document.body.classList.toggle('bare'); if (c === 'KeyM') $('quiet').click(); };
  $('offer').onpointerdown = (e) => { e.preventDefault(); input.tap('use'); input.pressing = true; }; for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { input.pressing = false; }); $('offer').oncontextmenu = (e) => e.preventDefault();
  for (const b of $('pad').querySelectorAll<HTMLButtonElement>('button')) b.onpointerdown = (e) => { e.preventDefault(); const t = b.dataset.b!; if (t === 'run') { input.hurry = !input.hurry; b.setAttribute('aria-pressed', String(input.hurry)); } else if (t === 'bow') input.shoot(); else input.tap(t as 'hit'); };

  canvas.focus({ preventScroll: true });
  let last = performance.now(), owed = 0, time = 0, fps = 60, since = 0, stop = 0;
  /** One step, and everybody who wants to hear about it. */
  function advance(f: InputFrame) {
    step(world, [f]); const me = world.players[0];
    for (const e of world.events) {
      audio.hear(e, world); hud.happen(e);
      if (e.kind === 'thud' || e.kind === 'fall') { const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < 2.5) view.shake = Math.max(view.shake, 0.09 * e.n); } else if (e.kind === 'cut') { if (e.who === me.id) view.shake = Math.max(view.shake, 0.13); else if (e.s === String(me.id)) { view.shake = Math.max(view.shake, 0.05); stop = 0.05; } } // The world holds its breath for a moment when a blow lands.
      else if (e.kind === 'splat' && e.who === me.id) view.shake = 0.07;
    }
  }
  function frame(dt: number) {
    const me = world.players[0]; input.free = view.look.id === 'behind'; input.armed = me.out;
    if (input.asked()) chart.toggle();
    // The world waits while you look at the map.
    if (chart.open) { input.taps(); owed = 0; } else if (stop > 0) stop -= dt; else owed = Math.min(owed + dt, 0.1); time += dt; if (time > 50) $('keys').classList.add('off');
    const f = input.frame(view.look.yaw); if (f.aim && !f.seek) Object.assign(f, view.aim(world)); let tapped = false;
    while (owed >= STEP) {
      advance(tapped ? f : { ...f, ...input.taps() }); tapped = true; owed -= STEP;
    }
    view.render(world, owed / STEP, time, dt, input.turned(dt)); hud.frame(owed / STEP, dt, input.useKey); audio.around(world, { x: me.x, z: me.z, yaw: view.look.yaw });
    fps += (1 / Math.max(dt, 0.001) - fps) * 0.05; if (!lab.held) keeper.tick(world, time); if ((since += dt) > 0.25) { since = 0; panel.tick(fps); }
  }
  /** For looking at one moment closely from a console or a test: hold the loop and call `frame` by hand. */
  const lab = { world, view, panel, hud, chart, keeper, frame, step, held: false }; Object.assign(window, { lg: lab });
  view.engine.runRenderLoop(() => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (!lab.held) frame(dt); });
}
try { start(); } catch (e) {
  console.error(e); const s = $('sorry'); s.hidden = false; s.textContent = 'This needs WebGL 2, which this browser has turned off or does not have. Try a recent Chrome, Edge, Firefox or Safari.';
}
