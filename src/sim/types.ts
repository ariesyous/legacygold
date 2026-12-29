/** Everything here is plain data, so a World can be saved, sent and compared as JSON. */

/** What one player asks for in one step. Directions are in the world, so the simulation never hears about cameras. */
export interface InputFrame { mx: number; mz: number; run: boolean }

/** Someone who walks. `px`, `pz` and `pf` are where they were a step ago, for smooth drawing. Facing 0 looks along +z. */
export interface Body {
  id: number; x: number; z: number; px: number; pz: number; facing: number; pf: number;
  speed: number;
  /** Metres walked so far. The walk cycle is drawn from this, so feet do not slide. */
  gone: number;
}
export interface Player extends Body { name: string }
export interface Folk extends Body {
  name: string; trade: Trade; pace: number;
  /** Which stroll they are on, the stop they are heading for, and how long they still mean to stand about. */
  route: number; stop: number; wait: number;
}
export type Trade = 'digger' | 'merchant' | 'reeve' | 'monk' | 'washer' | 'smith' | 'lady' | 'drover';

export type Weather = 'clear' | 'rain' | 'fog';
export interface Sky {
  /** Hours since midnight, 0 to 24, and hours that pass each second. */
  hour: number; rate: number;
  kind: Weather; /** Seconds until the weather turns by itself, or -1 to leave it be. */ turn: number;
  /** 0 to 1. Rain and fog ease in and out; wet lags behind rain, so puddles outlast it. */
  rain: number; fog: number; wet: number;
}
export interface World { seed: number; rng: number; tick: number; sky: Sky; players: Player[]; folk: Folk[] }

export const STEP = 1 / 60;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
