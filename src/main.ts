import './ui/style.css';
import { Audio } from './audio/audio';
import { Input } from './input/input';
import { level } from './render/looks/behind';
import { Party } from './net/party';
import { View } from './render/view';
import { Keeper } from './save';
import { ARMS, GUNS, SLOW, ZOOM } from './sim/feel';
import { facing } from './sim/duel';
import { type Ev, type InputFrame, STEP } from './sim/types';
import { createWorld, step } from './sim/world';
import { Hud } from './ui/hud';
import { Chart } from './ui/map';
import { Meet } from './ui/meet';
import { Panel } from './ui/panel';
import { Wheel } from './ui/wheel';

/** These are for whoever they are about, and nobody else. */
const YOURS = new Set<Ev['kind']>(['died', 'slept', 'note', 'job', 'coin', 'mask', 'away', 'jailed', 'caught', 'free', 'duel', 'wanted', 'click']);
const $ = (id: string) => document.getElementById(id)!;
function start() {
  const canvas = $('game') as HTMLCanvasElement, keeper = new Keeper(), world = keeper.load() ?? createWorld(1849), view = new View(canvas, world), input = new Input(canvas, $('base'), $('knob')), audio = new Audio(), panel = new Panel(view, world, (n) => input.turn(n), () => audio.mute(), () => keeper.ok, () => { Object.assign(world, createWorld(Date.now() | 0)); keeper.save(world); }), party = new Party(world), meet = new Meet(party, () => world), hud = new Hud(view, world), chart = new Chart(world, (id) => { if (party.live) drop = id; else advance({ mx: 0, mz: 0, run: false, drop: id }); }), wheel = new Wheel((n) => { input.choose(n); byHand = false; });
  for (const t of ['pagehide', 'visibilitychange']) addEventListener(t, () => { if (t === 'pagehide' || document.hidden) keeper.save(world); });
  /** The wheel was opened by a finger, so it stays until something is chosen. */
  let byHand = false, fingers = false;
  /** Something to drop at the next step, in a world that does not stop for the map. */
  let drop: number | undefined, drawn = 0;
  party.onNote = (s) => hud.note(s); party.onWorld = (away) => { keeper.away = away; panel.guest(away); hud.fresh(); view.look.yaw = world.players[0].facing; level(); if (!away) keeper.save(world); };
  meet.onOpen = () => { input.taps(); input.release(); panel.toggle(false); };
  // The map needs a cursor, and the game wants it back afterwards.
  chart.onToggle = () => { input.taps(); canvas.focus({ preventScroll: true }); if (chart.open) input.release(); else input.take(); };
  input.onLock = () => { panel.toggle(false); meet.toggle(false); input.taps(); };
  input.onKey = (c) => { if (c === 'KeyM') chart.toggle(); if (c === 'Escape') { chart.toggle(false); meet.toggle(false); byHand = false; } if (c === 'KeyU') document.body.classList.toggle('bare'); };
  panel.mouse(input);
  $('offer').onpointerdown = (e) => { e.preventDefault(); input.tap('use'); input.pressing = true; }; for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { input.pressing = false; }); $('offer').oncontextmenu = (e) => e.preventDefault();
  for (const b of document.querySelectorAll<HTMLButtonElement>('#pad button, #maskB')) b.onpointerdown = (e) => {
    e.preventDefault(); e.stopPropagation(); input.touched(); const t = b.dataset.b!, held = (on: boolean) => b.setAttribute('aria-pressed', String(on));
    if (t === 'run') held((input.hurry = !input.hurry)); else if (t === 'aim') held((input.aim = !input.aim)); else if (t === 'arms') byHand = !byHand; else { input.tap(t as 'hit'); byHand = false; }
  };
  $('rest').onclick = () => input.take();
  $('wheel').onpointerdown = (e) => { if (!(e.target as HTMLElement).closest('.cell')) byHand = false; };

  canvas.focus({ preventScroll: true });
  let last = performance.now(), owed = 0, time = 0, fps = 60, since = 0, stop = 0, slow = 0;
  /** One step, and everybody who wants to hear about it. */
  function advance(f: InputFrame) { if (drop !== undefined) { f = { ...f, drop }; drop = undefined; } hear(party.step(f)); }
  function hear(l: Ev[]) {
    const me = world.players[0], pal = world.players[1];
    for (const e of l) {
      if (pal && e.who === pal.id && YOURS.has(e.kind)) { const s = e.kind === 'died' ? (e.n ? 'has been taken' : 'is dead') : e.kind === 'jailed' ? 'has been to the cells' : e.kind === 'caught' ? 'is in the stocks' : e.kind === 'duel' && !e.n ? 'has a duel to fight' : ''; if (s) hud.note(`${pal.name} ${s}`); continue; }
      if (pal && e.kind === 'last' && e.s !== String(me.id)) continue;
      audio.hear(e, world); hud.happen(e); view.happen(e, world);
      if (e.kind === 'thud' || e.kind === 'fall') { const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < 2.5) view.shake = Math.max(view.shake, 0.09 * e.n); } else if (e.kind === 'cut' && e.who === me.id) view.shake = Math.max(view.shake, 0.13);
      // The world holds its breath for a moment when a blow lands, and for longer when it is a good one.
      else if (e.kind === 'hit' && e.s === String(me.id)) { view.shake = Math.max(view.shake, e.n > 1 ? 0.08 : 0.05); stop = Math.max(stop, e.n > 1 ? 0.075 : 0.045); }
      else if ((e.kind === 'counter' || e.kind === 'last') && e.s === String(me.id)) { slow = SLOW.kill; if (e.kind === 'counter') { stop = 0.09; view.shake = 0.12; } }
      else if (e.kind === 'bang' && e.who === me.id) { const g = GUNS[me.arm as 'pistol']; view.kick = Math.max(view.kick, 0.055 * (g?.kick ?? 0.5)); view.shake = Math.max(view.shake, 0.05 * (g?.kick ?? 0.5)); }
      // Through a door the picture goes dark for a moment. With the button you are turned to face the room, and on foot you already do.
      else if (e.kind === 'door' && e.who === me.id) { if (e.n) { view.look.yaw = me.facing; level(); } const f = $('fade'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
      else if (e.kind === 'splat' && e.who === me.id) view.shake = 0.07;
      else if (e.kind === 'duel' && !e.n && e.who === me.id) { view.look.yaw = me.facing; level(); } else if (e.kind === 'duel' && e.n === 2 && e.who === me.id) view.shake = 0.25;
    }
  }
  function frame(dt: number) {
    const me = world.players[0], was = input.free; input.free = view.look.id === 'behind'; if (was && !input.free) input.release();
    const kind = me.out ? me.arm : 'none', zoom = ZOOM[kind] ?? ZOOM.blade; input.steady = me.aim ? zoom.mouse : 1; view.zoom = zoom; view.hand = input.hand;
    if (input.asked()) chart.toggle(); const rest = input.lost && !panel.open && !chart.open && !meet.open, live = party.live; $('restT').textContent = live ? 'The valley goes on without you. Click to come back' : 'Click to go on'; $('rest').hidden = !rest; $('take').hidden = !input.free || input.hand || input.lost || time > 60;
    hear(party.before()); const idle = chart.open || rest || meet.open, f = live && idle ? { mx: 0, mz: 0, run: false } : input.frame(view.look.yaw), can = !idle && !me.dead && !me.stocks && !facing(world, me), up = can && (input.wheel || byHand);
    // Letting go chooses. Tapping outside the wheel, or losing the game, does not.
    if (!can) byHand = false; if (wheel.open && !up && can && !fingers) input.choose(wheel.chosen); if (up && !wheel.open) fingers = byHand; wheel.show(up, me, fingers);
    if (up) wheel.push(input.spin.x, input.spin.y, me); const n = input.scrolled(); if (n) { const at = up ? wheel.chosen : ARMS.indexOf(kind), to = (((at + Math.sign(n)) % 6) + 6) % 6; if (up) { const a = (to * Math.PI) / 3; input.spin = { x: Math.sin(a) * 60, y: -Math.cos(a) * 60 }; } else input.choose(to); }
    // The world waits while you look at the map or have let go of the cursor, and crawls while you choose.
    slow = Math.max(0, slow - dt); const rate = live ? 1 : up ? SLOW.wheel : world.duel.stage === 'draw' && world.duel.who === me.id ? SLOW.duel : slow > 0 ? SLOW.rate : 1;
    // With somebody else here it does neither, because it is their world too.
    if (idle) input.taps(); if (live) { stop = slow = 0; owed = Math.min(owed + dt, 0.1); if (chart.open && (drawn += dt) > 1) { drawn = 0; chart.draw(); } } else if (idle) owed = 0; else if (stop > 0) stop -= dt; else owed = Math.min(owed + dt * rate, 0.1); time += dt; if (time > 60) $('keys').classList.add('off');
    if (input.free && !(live && idle)) Object.assign(f, view.aim(world)); let tapped = false;
    while (owed >= STEP) {
      const t = tapped || idle ? null : input.taps(); advance(!t ? f : up ? { ...f, pick: t.pick } : { ...f, ...t }); tapped = true; owed -= STEP;
    }
    party.after(); party.guest?.lean(true, dt); view.render(world, owed / STEP, time, dt, input.turned(dt), idle && !live ? 0 : dt * rate); hud.frame(owed / STEP, dt, input.useKey, input.hitKey); party.guest?.lean(false); audio.around(world, { x: me.x, z: me.z, yaw: view.look.yaw });
    fps += (1 / Math.max(dt, 0.001) - fps) * 0.05; if (!lab.held) keeper.tick(world, time); if ((since += dt) > 0.25) { since = 0; panel.tick(fps); }
  }
  /** For looking at one moment closely from a console or a test: hold the loop and call `frame` by hand. */
  const lab = { world, party, meet, view, panel, hud, chart, keeper, input, wheel, frame, step, held: false }; Object.assign(window, { lg: lab });
  // A hidden page is not drawn, and then nothing would call `frame`. Whoever is visiting still needs the world to go on, so something else keeps time.
  let beat = 0, timer: Worker | null = null;
  const behind = () => { const now = performance.now(), dt = Math.min(0.25, (now - beat) / 1000); beat = now; if (!document.hidden || !party.live || party.visiting || lab.held) return; for (owed += dt; owed >= STEP; owed -= STEP) party.step({ mx: 0, mz: 0, run: false }); last = now; };
  document.addEventListener('visibilitychange', () => {
    // Some pages that hold the game do not allow this. Nor do they allow visitors.
    if (document.hidden && party.live && !party.visiting && !timer) try { timer = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); beat = performance.now(); timer.onmessage = behind; } catch { /* then it waits */ }
    else if (!document.hidden) { timer?.terminate(); timer = null; }
  });
  view.engine.runRenderLoop(() => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (!lab.held) frame(dt); });
}
try { start(); } catch (e) {
  console.error(e); const s = $('sorry'); s.hidden = false; s.textContent = 'This needs WebGL 2, which this browser has turned off or does not have. Try a recent Chrome, Edge, Firefox or Safari.';
}
