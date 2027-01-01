/** How everything in the hand feels, in one place. Seconds, metres and wounds. Change a number, play, and change it back. */
import type { Arm } from './types';

/** The weapon wheel, in order. Number keys 1 to 6. */
export const ARMS: Arm[] = ['none', 'knife', 'sword', 'bow', 'pistol', 'long'];
export const CALLED: Record<string, string> = { none: 'Fists', knife: 'Knife', sword: 'Sword', bow: 'Bow', pistol: 'Pistol', long: 'Long gun' };

/** One entry for each of three blows in a row. `secs` is a whole blow, `land` is when it arrives, `rest` is what follows if nothing else does, and `step` is how hard it carries you forward. */
export interface Blade { secs: number; land: number; reach: number; wide: number; harm: number[]; push: number[]; stun: number[]; rest: number[]; step: number; noise: number }
export const BLADES: Record<'knife' | 'sword', Blade> = {
  sword: { secs: 0.3, land: 0.1, reach: 2, wide: 1.15, harm: [2, 2, 3], push: [0.35, 0.35, 1.2], stun: [0.42, 0.42, 0.8], rest: [0.1, 0.1, 0.2], step: 2.6, noise: 10 },
  knife: { secs: 0.19, land: 0.07, reach: 1.65, wide: 0.95, harm: [1.2, 1.2, 2.2], push: [0.12, 0.12, 0.6], stun: [0.32, 0.32, 0.8], rest: [0.05, 0.05, 0.16], step: 4.2, noise: 6 },
};

/** `speed` is of the ball, `off` is how far it can stray in radians: aimed, from the hip, and for each metre a second you are moving. `kick` is how hard it jumps. */
export interface Gun { holds: number; harm: number; speed: number; wait: number; reload: number; aimed: number; hip: number; run: number; push: number; stun: number; kick: number }
export const GUNS: Record<'pistol' | 'long', Gun> = {
  pistol: { holds: 2, harm: 4, speed: 95, wait: 0.24, reload: 1.5, aimed: 0.006, hip: 0.028, run: 0.007, push: 0.55, stun: 0.55, kick: 0.6 },
  long: { holds: 1, harm: 9, speed: 150, wait: 0.35, reload: 2.4, aimed: 0.001, hip: 0.02, run: 0.011, push: 1.5, stun: 1, kick: 1 },
};
/** Extra strays while off the ground. */ export const AIRBORNE = 0.03;
/** What a blow to the head is multiplied by, and how far down from the top counts as one. */ export const HEAD = { times: 2.5, tall: 0.42 };
/** Hitting somebody with the wrong end of a gun or a bow. It is still a weapon, so it wounds. */ export const BUTT = { harm: 2, push: 0.7, stun: 0.9 };
/** Balls carried at the start and at most. */ export const SHOT = 20, SHOTS = 40;
/** With a bigger pouch, and how much of the usual loading time a better lock takes. */ export const POUCH = 80, LOCK = 0.62;
/** Seconds for news to get from one town to the other. */ export const TIDINGS = 480;
/** How far a gun is heard by people and deer, and by a camp. */ export const BANG = 40, WAKE = 60;

/** Everybody else's blow: when they start to show it, when it lands, and when they are done. The counter works between the first two. */
export const STRIKE = { flash: 0.2, land: 0.54, done: 0.9 };
/** What a counter does with each thing in your hand, and how long nothing can touch you afterwards. */
export const COUNTER = { reach: 2.9, safe: 0.55, harm: { none: 0, knife: 6, sword: 6, bow: 2, pistol: 2, long: 3 } as Record<string, number> };
export const ROLL = { secs: 0.46, speed: 7.6, wait: 0.4, safe: 0.4 };
/** How long a press is remembered while you are busy. */ export const RECALL = 0.24;
/** Metres a second while aiming. */ export const STALK = { bow: 1.5, pistol: 2.1, long: 1.6, blade: 2.1 };

/** The camera: metres it comes in, how much narrower the view gets, and how much slower the mouse turns while it does. */
export const ZOOM: Record<string, { near: number; view: number; mouse: number }> = { bow: { near: 2.9, view: 0.12, mouse: 0.72 }, pistol: { near: 3, view: 0.1, mouse: 0.75 }, long: { near: 3.5, view: 0.27, mouse: 0.42 }, blade: { near: 1.4, view: 0.03, mouse: 0.9 } };
/** Radians for each pixel the mouse moves, before the slider. */ export const MOUSE = 0.0024;
/** The wanted level. Everything here is by seals, 0 to 5, unless it says otherwise. */
export const WANTED = {
  /** Killings it takes to reach each. The first two come from smaller things. */ kills: [0, 0, 0, 2, 4, 7],
  /** Seconds at each seal before the next, however many you have killed. */ rise: 20,
  /** Seconds out of sight before they give up. */ cold: [9, 10, 20, 30, 45, 60],
  /** How many of each are sent, and how many of anybody can be after you at once. */ posse: [0, 0, 0, 4, 0, 0], hunter: [0, 0, 0, 0, 4, 0], rider: [0, 0, 0, 0, 0, 6], dogs: [0, 0, 0, 0, 2, 0], most: 10,
  /** Seconds before the first of them set out, and between those who take the place of the dead. */ first: 3, again: 20, /** And how many come each time. */ few: 2,
};
/** Pence on your head for each thing. */ export const PRICE_OF: Record<string, number> = { thief: 3, brute: 2, blood: 5, folk: 15, law: 25, rider: 40, rob: 6, break: 5, wagon: 15 };
/** Below the first, nobody troubles to know your face. Above the second, hunters do. The third is a face that brings a posse at once. */ export const NOTED = { face: 15, hunted: 40, feared: 60 };
/** What the law can do. `wait` is between shots, and `off` is how far they stray in radians. */
export const LAWMEN = { guard: { hp: 9, harm: 3 }, driver: { hp: 5, harm: 1 }, posse: { hp: 7, harm: 2.2 }, hunter: { hp: 7, harm: 2 }, rider: { hp: 10, harm: 2.4 }, gun: { pistol: { harm: 1.5, show: 0.8, wait: [3, 4.8], off: 0.07, far: 24 }, long: { harm: 2.4, show: 1.15, wait: [4.4, 6.6], off: 0.05, far: 34 } }, dog: { hp: 3, harm: 0.8, pace: 7.4, wait: 1.5 } };
/** How slow the world goes with the wheel open, and for how long and how slow on a counter or the last of a gang. */
export const SLOW = { wheel: 0.18, kill: 0.5, rate: 0.26, duel: 0.3 };
/** How often trouble comes without being looked for, in seconds. A day is 480. `first` is for the first raid and the first fight on the road. */
export const TROUBLE = { raid: [2900, 3850], firstRaid: [560, 900], road: [760, 1240], firstRoad: 260 };
/** Bandits with guns. Three or four hits are enough, but there is always time to move, and moving is what makes them miss. */
export const OUTLAWS = { harm: 2.2, gun: { pistol: { harm: 2.6, show: 0.95, wait: [3.4, 5.4], off: 0.07, far: 22, run: 0.02 }, long: { harm: 3.4, show: 1.3, wait: [5, 7.4], off: 0.045, far: 34, run: 0.018 } } };
/** A raid: seconds of warning, how many come, what is in each of three places, seconds to fill a sack, how long they stay, how many of the town can die, how many stand up to them besides the law, what those two do to a rider, how much of a rider's harm they feel, and what the town pays: something for coming, and a share of what was saved. */
export const RAID = { warn: 60, riders: [5, 6], gold: [14, 24], fill: 11, stay: 75, dead: 3, bold: 2, spear: 0.36, fist: 0.2, soft: 0.34, thanks: 10, share: 0.6, stash: 960 };
/** On the road: how long they wait for an answer, what they ask for and at least how much, and how long riders keep after you. */
export const HOLDUP = { ask: 10, share: 0.34, least: 5, riders: 3, lost: 12, chase: 75, reward: [14, 24] };
/** Those who run the camps. `empty` is how long one is deserted afterwards. Nell fires twice, `second` apart, and `keep` is how near she likes to be. */
export const BOSS = {
  empty: 2400, nell: { harm: 2.1, show: 0.85, wait: [2.3, 3.6], off: 0.07, far: 24, run: 0.02, second: 0.38, keep: 9, pace: 3.5 },
  tam: { harm: 4.2, push: 3, stun: 0.7, reach: 2.6, pace: 3.4 }, magpie: { harm: 3.3, show: 1.25, wait: [0.5, 1.3], off: 0.028, far: 46, run: 0.022 },
};
/** Duels. `bell` is how long you wait for it, `grace` is how long before drawing counts as too soon, `quick` is how soon they fire for the smallest stake and the biggest, and `draw` is how long your own hand takes. All in the world's time, which runs at `SLOW.duel` once the bell goes. */
export const DUELS = { from: 10, until: 15.5, stake: [15, 40], bell: [3.4, 7.2], grace: 1.4, quick: [1.3, 0.92], draw: 0.2, hp: 4, gun: { harm: 1, show: 0.3, wait: [0, 0], off: 0.042, far: 30, run: 0 } };
/** How many riders there are altogether. Never change this without bringing old games along: see `save.ts`. */
export const WHOLE_CREW = 8;
/** Holding people up. `far` is how near you have to be, and `ride` how near to somebody on a horse. `fear` is how much of their courage goes each second, by what you are holding, and `bang` is what a shot takes at once. `reach` is how long they are seen going for a weapon, `each` is between one thing handed over and the next, `breath` is before they dare to shout, and `grace` is how long you can look away. `brave` is how likely each sort is to be trouble. A shop is `shut` and then `wary` for so many seconds, and has `less` to take. A mask put on within `near` metres of somebody fools them for none of the next `knew` seconds. */
/** Indoors. `near` is how many seconds somebody may have lost sight of you and still know which door it was, `most` is how many will crowd in after you, and `gives` is when they decide you have slipped out again. `forced` is how long a picked lock stays open. `boots` and `creak` are how likely running, and creeping right past, are to wake a sleeper in any one second. `patience` is how long you have to leave somebody's house at night once they have told you to. */
export const ROOM = { near: 1.6, most: 5, gives: 12, forced: 150, boots: 1.4, creak: 0.16, patience: 12, chest: [5, 11], good: 0.55, again: 1440, shelves: 960 };
export const ROB = { far: 8, ride: 15, fear: { gun: 0.62, bow: 0.48, blade: 0.38 }, bang: 0.45, reach: 1.25, each: 0.95, breath: 2.6, grace: 0.55, brave: { bold: 0.5, wary: 0.6, rest: 0.05 }, stand: 16, knife: 1.5, shut: 480, wary: 2400, less: 0.5, local: 0.6, sack: 6, near: 14, knew: 90, veil: { ask: 1.2, act: 9 } };

/** Working a lock after dark. Noise runs from 0 to 1: `rate` is what the work makes each second, `hooves` and `boots` are what you bring with you, `hush` and `fade` are how fast each dies away, and above `deaf` somebody may wake, with odds of `wake` a second. */
export const BREAK = { secs: 5, rate: 0.085, deaf: 0.26, wake: 0.55, fade: 0.11, hush: 0.2, hooves: 0.8, boots: 0.55, two: 0.4, again: 1440, room: 6 };
/** A strongroom: how many bars, what each is worth, seconds to lift one, and before it is full again. `open` is how long before it is boarded up, and `reach` and `harm` are for the blast. `kills` is what it counts as, which is three seals. */
export const HEIST = { bars: 10, pay: 12, each: 1.5, again: 1920, open: 110, fuse: 7, reach: 9, harm: 5, kills: 2, price: 20, keg: 15 };
/** The gold wagon: which days, when it sets out, what is in it and how well it is looked after. `see` is how far off they notice a weapon, `warn` is how long they put up with one, `leash` is how far they will be drawn, and `close` is how near one has to be for the driver to feel brave. */
export const WAGON = { every: 3, first: 2, hour: 10, late: 15, hp: 9, grabs: 5, bag: 20, secs: 1.4, pace: 3.3, bolt: 6, see: 34, warn: 0.7, leash: 95, close: 20, nerve: 1.6, hot: 25, price: 15, trip: 420 };
