import type { World, Weather } from '../sim/types';
import type { Input } from '../input/input';
import { LOOKS, type View } from '../render/view';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
export const clock = (h: number) => { const m = Math.floor((h % 1) * 60), q = Math.floor(h) % 24; return `${q % 12 || 12}:${String(m).padStart(2, '0')} ${q < 12 ? 'am' : 'pm'}`; };

/** The bench this demo is judged on: which look, what hour, what weather, how coarse, how few colours. */
export class Panel {
  private hold = false;
  constructor(private view: View, private world: World, onTurn: (n: number) => void, onQuiet: () => boolean, kept: () => boolean, onOver: () => void) {
    const over = $('over'); let sure = 0; $('kept').textContent = kept() ? 'Your game is kept in this browser.' : 'This browser will not let the game be kept. It ends when you close the page.';
    over.onclick = () => { clearTimeout(sure); if (over.dataset.sure) { delete over.dataset.sure; over.textContent = 'Start over'; onOver(); this.toggle(false); return; } over.dataset.sure = '1'; over.textContent = 'Lose everything? Press again'; sure = window.setTimeout(() => { delete over.dataset.sure; over.textContent = 'Start over'; }, 8000); };
    $('looks').innerHTML = LOOKS.map((l, i) => `<button data-i="${i}" aria-pressed="false">${l.name}</button>`).join('');
    for (const b of $('looks').querySelectorAll('button')) b.onclick = () => this.choose(+b.dataset.i!);
    for (const b of $('sky').querySelectorAll<HTMLButtonElement>('button')) b.onclick = () => this.weather(b.dataset.w as Weather);
    const hour = $<HTMLInputElement>('hour'), size = $<HTMLInputElement>('size'), few = $<HTMLInputElement>('few');
    hour.oninput = () => { world.sky.hour = +hour.value; };
    hour.onpointerdown = () => { this.hold = true; }; addEventListener('pointerup', () => { this.hold = false; });
    size.oninput = () => { view.settings.size = +size.value; this.words(); };
    few.oninput = () => { view.settings.palette = +few.value / 100; this.words(); };
    $('stop').onclick = () => { world.sky.rate = world.sky.rate ? 0 : 24 / 480; this.words(); };
    $('open').onclick = () => this.toggle();
    $('left').onclick = () => onTurn(-1); $('right').onclick = () => onTurn(1);
    $('quiet').onclick = () => { $('quiet').setAttribute('aria-pressed', String(onQuiet())); };
    this.choose(0); this.words();
  }
  /** The hour and the weather belong to whoever's valley it is. */
  guest(on: boolean) { for (const e of document.querySelectorAll<HTMLButtonElement>('#hour, #stop, #sky button, #over')) e.disabled = on; }
  get open() { return !$('bench').hidden; }
  /** How quickly the mouse turns you, and which way is up. */
  mouse(input: Input) {
    const m = $<HTMLInputElement>('mouse'), show = () => { $('mouseN').textContent = `${Math.round(input.speed * 100)}%`; $('flip').setAttribute('aria-pressed', String(input.flip)); input.save(); };
    m.value = String(input.speed * 100); m.oninput = () => { input.speed = +m.value / 100; show(); }; $('flip').onclick = () => { input.flip = !input.flip; show(); }; show();
  }
  toggle(on = $('bench').hidden) { $('bench').hidden = !on; $('open').setAttribute('aria-expanded', String(on)); }
  choose(i: number) {
    this.view.settings.look = i; for (const b of $('looks').querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.i! === i));
    $('says').textContent = LOOKS[i].says; $('turns').hidden = i === 0; this.words();
  }
  weather(k: Weather) { this.world.sky.kind = k; this.world.sky.turn = -1; this.words(); }
  words() {
    const s = this.view.settings; $('sizeN').textContent = s.size ? `${s.size}×` : 'auto'; $('fewN').textContent = s.palette < 0.02 ? 'off' : `${Math.round(s.palette * 100)}%`;
    $('stop').textContent = this.world.sky.rate ? 'Stop the clock' : 'Start the clock';
    for (const b of $('sky').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.w === this.world.sky.kind));
  }
  /** A few times a second is plenty. */
  tick(fps: number) {
    const s = this.world.sky, h = $<HTMLInputElement>('hour'); $('time').textContent = clock(s.hour); if (!this.hold) h.value = String(s.hour);
    const p = this.view.picture; $('speed').textContent = `${Math.round(fps)} frames a second, picture ${p.w} by ${p.h}`; this.words();
  }
}
