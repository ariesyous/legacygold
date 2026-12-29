/** Everything here is plain data, so a World can be saved, sent and compared as JSON. */

/** What one player asks for in one step. Directions are in the world, so the simulation never hears about cameras. */
export interface InputFrame { mx: number; mz: number; run: boolean; /** True only on the step the button went down. */ use?: boolean; hit?: boolean; shove?: boolean; whistle?: boolean }

/** Someone who walks. `px`, `pz` and `pf` are where they were a step ago, for smooth drawing. Facing 0 looks along +z. */
export interface Body {
  id: number; x: number; z: number; px: number; pz: number; facing: number; pf: number;
  speed: number;
  /** Metres walked so far. The walk cycle is drawn from this, so feet do not slide. */
  gone: number;
}
/** What somebody is busy doing, which is mostly what they look like. */
export type Act = 'none' | 'talk' | 'swing' | 'stoop' | 'drink' | 'sit' | 'punch' | 'shove' | 'hurt' | 'down' | 'cower' | 'cry' | 'stocks' | 'throw' | 'ride';
export interface Person extends Body {
  name: string;
  /** `t` is how long the act has gone on. `grit` is how many more blows they can take. `stun` counts down while they cannot do anything. */
  act: Act; t: number; grit: number; stun: number;
  /** The id of the horse under them, or 0. */ horse: number;
  /** The last thing they said, and how long it still hangs in the air. */ said: string; sayT: number;
}
export type Use = 'mount' | 'steal' | 'dismount' | 'greet' | 'pocket' | 'lift' | 'nugget' | 'fine' | 'struggle';
export interface Player extends Person {
  purse: number;
  /** What the Use button would do just now, and to whom. */ offer: { use: Use; to: number; text: string } | null;
  /** How close they are to being collared, 0 to 1, and seconds still to serve in the stocks. */ held: number; stocks: number;
  heal: number;
}
/** live: going about the day. cry: shouting. fetch: running for a reeve's man. chase, flee, gather (at the stocks), dodge: as they sound. */
export type Mode = 'live' | 'cry' | 'fetch' | 'chase' | 'flee' | 'gather' | 'dodge';
export interface Folk extends Person {
  trade: Trade; pace: number; bold: boolean; /** Pence on them. */ pocket: number;
  mode: Mode; modeT: number;
  /** The spot they are bound for, the way there, and whether they have arrived and gone in. */
  spot: number; way: [number, number][]; there: boolean; inside: boolean;
  /** Seconds of getting nowhere, and where that began. */ stuck: number; sx: number; sz: number;
  /** Who they are talking to, for how long, and how long until they want to talk again. */ chat: number; chatT: number; shy: number;
  /** Seconds until they take in a shout they have heard, 0 for nothing heard. */ hear: number;
  /** They know what you did, and saw or heard it. */ knows: boolean;
  /** Seconds they will go on thinking badly of you. */ wary: number;
  /** The way they jumped. */ jx: number; jz: number;
}
export interface Horse extends Body { name: string; /** 0 for one tied up in the street, a player's id, or a reeve's man's id. */ owner: number; rider: number; mode: 'wait' | 'come'; way: [number, number][]; wayT: number; hx: number; hz: number; hf: number; coat: number }
export type EventKind = 'step' | 'hoof' | 'splash' | 'whistle' | 'neigh' | 'swish' | 'thud' | 'fall' | 'shout' | 'bell' | 'coin' | 'throw' | 'splat' | 'say' | 'clink' | 'caught' | 'free' | 'away' | 'note';
/** Something that happened during a step, for eyes and ears. `n` is a strength or a choice, and `s` is words for the screen. */
export interface Ev { kind: EventKind; x: number; z: number; n: number; s: string; who: number }
export interface Thrown { x: number; y: number; z: number; vx: number; vy: number; vz: number; kind: number }
/** The hue and cry. In law everyone who hears it must take it up, so it goes from mouth to mouth instead of appearing from nowhere. */
export interface Cry { on: boolean; /** Whose blood is up for. */ who: number; heat: number; t: number; /** Seconds since anyone in it could see you. */ lost: number; x: number; z: number; voices: number; what: string }
export interface Nugget { x: number; z: number; y: number; back: number }
export type Trade = 'digger' | 'merchant' | 'reeve' | 'monk' | 'washer' | 'smith' | 'lady' | 'drover';

export type Weather = 'clear' | 'rain' | 'fog';
export interface Sky {
  /** Hours since midnight, 0 to 24, and hours that pass each second. */
  hour: number; rate: number;
  kind: Weather; /** Seconds until the weather turns by itself, or -1 to leave it be. */ turn: number;
  /** 0 to 1. Rain and fog ease in and out; wet lags behind rain, so puddles outlast it. */
  rain: number; fog: number; wet: number;
}
export interface World { seed: number; rng: number; tick: number; sky: Sky; players: Player[]; folk: Folk[]; horses: Horse[]; cry: Cry; thrown: Thrown[]; nuggets: Nugget[]; /** Cleared at the start of every step. */ events: Ev[] }

export const STEP = 1 / 60;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
