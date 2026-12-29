import './ui/style.css';
import { Input } from './input/input';
import { View } from './render/view';
import { footing } from './sim/town';
import { STEP } from './sim/types';
import { createWorld, step } from './sim/world';
import { Panel } from './ui/panel';

const $ = (id: string) => document.getElementById(id)!;
function start() {
  const canvas = $('game') as HTMLCanvasElement, world = createWorld(1849), view = new View(canvas, world), input = new Input(canvas, $('base'), $('knob')), panel = new Panel(view, world, (n) => input.turn(n));
  input.onKey = (c) => { if (/^Digit[123]$/.test(c)) panel.choose(+c[5] - 1); if (c === 'KeyH') { const off = !document.body.classList.toggle('bare'); for (const id of ['top', 'side', 'bar']) $(id).hidden = !off; } };

  canvas.focus({ preventScroll: true });
  let last = performance.now(), owed = 0, time = 0, fps = 60, since = 0;
  /** Whoever is close enough to talk to has their name over their head. */
  const label = $('name');
  function names(k: number) {
    const me = world.players[0], f = world.folk.map((q) => ({ q, d: Math.hypot(q.x - me.x, q.z - me.z) })).filter((q) => q.d < 3.2).sort((a, b) => a.d - b.d)[0];
    if (!f) { label.textContent = ''; return; }
    const x = f.q.px + (f.q.x - f.q.px) * k, z = f.q.pz + (f.q.z - f.q.pz) * k, p = view.shot.project([x, footing(x, z) + 2.25, z]);
    if (label.textContent !== f.q.name) label.textContent = f.q.name;
    label.style.transform = `translate(${Math.round((p.x * 0.5 + 0.5) * innerWidth)}px,${Math.round((0.5 - p.y * 0.5) * innerHeight)}px) translate(-50%,-100%)`;
  }
  function frame(dt: number) {
    input.free = view.look.id === 'behind';
    owed = Math.min(owed + dt, 0.1); time += dt;
    const f = input.frame(view.look.yaw); while (owed >= STEP) { step(world, [f]); owed -= STEP; }
    view.render(world, owed / STEP, time, dt, input.turned(dt)); names(owed / STEP);
    fps += (1 / Math.max(dt, 0.001) - fps) * 0.05; if ((since += dt) > 0.25) { since = 0; panel.tick(fps); }
  }
  /** For looking at one moment closely from a console or a test: hold the loop and call `frame` by hand. */
  const lab = { world, view, panel, frame, held: false }; Object.assign(window, { lg: lab });
  view.engine.runRenderLoop(() => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (!lab.held) frame(dt); });
}
try { start(); } catch (e) {
  console.error(e); const s = $('sorry'); s.hidden = false; s.textContent = 'This needs WebGL 2, which this browser has turned off or does not have. Try a recent Chrome, Edge, Firefox or Safari.';
}
