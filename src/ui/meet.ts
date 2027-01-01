import type { Party } from '../net/party';
import { cleanCode, type Trouble } from '../net/wire';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const text = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
const WHY: Record<Trouble, string> = {
  nobody: 'Nobody is hosting with that code. Check it, or ask your friend to host again.',
  blocked: 'This page could not connect. The network here, or the page itself, may not allow it. Try another network, or the public page.',
  lost: 'The connection to your friend ended. You are back in your own valley.',
  old: 'You have different versions of the game. Both of you should refresh the page, then try again.',
  full: 'Somebody is already playing there. There is room for two.',
};

/** Hosting, joining and leaving. */
export class Meet {
  onOpen: () => void = () => {}; private was = '';
  constructor(private party: Party, private world: () => { feud: boolean }) {
    const name = $<HTMLInputElement>('myName'), code = $<HTMLInputElement>('codeIn'), link = () => `${location.href.split('#')[0]}#room=${party.code}`;
    name.value = party.name; name.oninput = () => party.call(name.value); code.oninput = () => { code.value = cleanCode(code.value); this.show(); };
    $('with').onclick = () => this.toggle(); $('meetShut').onclick = () => this.toggle(false); $('hostB').onclick = () => party.open(); $('leaveB').onclick = () => party.leave();
    const go = () => { party.join(cleanCode(code.value)); }; $('joinB').onclick = go; code.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    $('copyB').onclick = () => { const b = $('copyB'), said = (s: string) => { b.textContent = s; setTimeout(() => { b.textContent = 'Copy link'; }, 2000); }; (navigator.clipboard?.writeText(link()) ?? Promise.reject(new Error())).then(() => said('Copied'), () => { const i = $<HTMLInputElement>('linkT'); i.focus(); i.select(); said('Copy it from above'); }); };
    $('shareB').onclick = () => { void navigator.share({ title: 'Legacy Gold', text: 'Come and play in my valley', url: link() }).catch(() => {}); }; $('shareB').hidden = !('share' in navigator) || !matchMedia('(pointer: coarse)').matches;
    $('feudB').onclick = () => { party.feud(!world().feud); this.show(); };
    party.onChange = () => this.show(); const asked = () => { const c = cleanCode(/room=([^&]+)/.exec(location.hash)?.[1] ?? ''); if (!c || party.mode !== 'alone') return; code.value = c; history.replaceState(null, '', location.href.split('#')[0]); this.toggle(true); $('joinB').focus(); }; addEventListener('hashchange', asked);
    this.link = link; this.show(); asked();
  }
  private link: () => string;
  get open() { return !$('meet').hidden; }
  toggle(on = !this.open) { if (on === this.open) return; $('meet').hidden = !on; $('with').setAttribute('aria-expanded', String(on)); if (on) { this.show(); this.onOpen(); } }
  show() {
    const p = this.party, m = p.mode, friend = p.friend?.name ?? '', now = [m, p.why, friend, p.code].join(); document.body.dataset.party = m;
    $('meetAlone').hidden = m !== 'alone'; $('meetRoom').hidden = m !== 'open'; $('leaveB').hidden = m === 'alone'; text($('leaveB'), m === 'visiting' ? 'Leave, and go home' : m === 'joining' ? 'Stop trying' : 'Stop hosting');
    text($('meetSays'), m === 'opening' ? 'Opening your valley…' : m === 'joining' ? 'Looking for your friend…' : m === 'open' ? (friend ? `${friend} is here.` : 'Waiting for your friend. They open the link, or type the code.') : m === 'visiting' ? `You are in ${friend}'s valley. Your own is kept as you left it, and your things here are kept for next time.` : p.why ? WHY[p.why] : 'Two of you in one valley. One hosts, and the other comes to them.'); $('meetSays').classList.toggle('bad', m === 'alone' && !!p.why);
    $<HTMLButtonElement>('over').disabled = m !== 'alone'; text($('codeT'), p.code); $<HTMLInputElement>('linkT').value = m === 'open' ? this.link() : ''; $<HTMLButtonElement>('joinB').disabled = cleanCode($<HTMLInputElement>('codeIn').value).length < 6; const feud = this.world().feud; $('feudB').setAttribute('aria-pressed', String(feud)); text($('feudB'), `Hurting each other: ${feud ? 'on' : 'off'}`); $('feudT').hidden = m !== 'visiting'; text($('feudT'), feud ? 'You can hurt each other here.' : 'You cannot hurt each other here.');
    text($('with'), m === 'open' && friend ? `With ${friend}` : m === 'visiting' ? `With ${friend}` : m === 'open' ? 'Hosting' : 'Play together'); $<HTMLInputElement>('myName').disabled = m === 'joining' || m === 'visiting';
    // Once you are in, there is nothing more to do here.
    if (now !== this.was && m === 'visiting' && !this.was.startsWith('visiting')) this.toggle(false); this.was = now;
    if (m === 'alone' && p.why === 'lost') this.toggle(true);
  }
}
