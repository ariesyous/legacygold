/** Everything here is plain data, so a World can be saved, sent and compared as JSON. */

/** What one player asks for in one step. Directions are in the world, so the simulation never hears about cameras. */
export interface InputFrame { mx: number; mz: number; run: boolean; /** True only on the step the button went down. `hit` is a blow with anything, or a counter if one is coming at you. */ use?: boolean; hit?: boolean; shove?: boolean; whistle?: boolean; /** Put away whatever is in your hand, or bring out the last thing that was. */ draw?: boolean; /** Take up something from the wheel, by its place on it. */ pick?: number; jump?: boolean; /** Held down. Anything against the law asks for this, so that nobody does it by accident. */ using?: boolean; /** Held to take aim. Letting go never fires. */ aim?: boolean; /** Fire, or strike with whatever is in your hand. */ fire?: boolean; reload?: boolean; /** Roll out of the way. */ dodge?: boolean; /** Where you are looking. Without it, aim finds the nearest enemy. `seek` asks for some help with somebody close to the line. */ yaw?: number; pitch?: number; seek?: boolean; /** Give up on the job with this id. */ drop?: number; /** Pull the neckerchief up, or down. */ mask?: boolean }

/** Someone who walks. `px`, `pz` and `pf` are where they were a step ago, for smooth drawing. Facing 0 looks along +z. */
export interface Body {
  id: number; x: number; z: number; px: number; pz: number; facing: number; pf: number;
  speed: number;
  /** Metres walked so far. The walk cycle is drawn from this, so feet do not slide. */
  gone: number;
  /** Height above the ground or floor, and how fast it is changing. */ up: number; vy: number;
}
/** What somebody is busy doing, which is mostly what they look like. */
export type Act = 'none' | 'talk' | 'swing' | 'stoop' | 'drink' | 'sit' | 'punch' | 'shove' | 'hurt' | 'down' | 'cower' | 'cry' | 'stocks' | 'throw' | 'ride' | 'draw' | 'slash' | 'strike' | 'aim' | 'dead' | 'stab' | 'roll' | 'butt' | 'hands' | 'reach' | 'pick' | 'load' | 'sleep';
export type Arm = 'none' | 'sword' | 'club' | 'bow' | 'spear' | 'knife' | 'pistol' | 'long';
export interface Person extends Body {
  name: string;
  /** `t` is how long the act has gone on. `grit` is how many more blows they can take. `stun` counts down while they cannot do anything. */
  act: Act; t: number; grit: number; stun: number;
  /** The id of the horse under them, or 0. */ horse: number;
  /** Wounds they can still take. Only steel and arrows cost any. `calm` is seconds since the last one. */ hp: number; calm: number;
  /** What they fight with, whether it is in their hand, and seconds until they can use it again. */ arm: Arm; out: boolean; cool: number;
  /** Seconds since they died, or 0 for the living. */ dead: number;
  /** How fast a blow is carrying them, and which way. It soon wears off. */ vx: number; vz: number;
  /** Which face and clothes they have. */ look: number;
  /** The last thing they said, and how long it still hangs in the air. */ said: string; sayT: number;
}
export type Use = 'mount' | 'steal' | 'dismount' | 'greet' | 'pocket' | 'lift' | 'nugget' | 'fine' | 'struggle' | 'loot' | 'buy' | 'skin' | 'work' | 'take' | 'give' | 'find' | 'dun' | 'squeeze' | 'settle' | 'info' | 'ware' | 'sell' | 'sleep' | 'dig' | 'pack' | 'balls' | 'amends' | 'serve' | 'yield' | 'sacks' | 'duel' | 'rob' | 'fence' | 'powder' | 'lock' | 'keg' | 'light' | 'load' | 'crate' | 'enter' | 'leave' | 'bath' | 'chest' | 'swipe';
/** Something stolen: what it is, and which town it came from. */
export interface Good { kind: number; town: number }
/** What a shop remembers: seconds it stays shut, seconds it stays wary, whose face they saw, and who was behind the counter. */
/** A strongroom: bars left, seconds until it is full again, whether there is powder at the door, seconds of fuse, and who lit it. */
export interface Vault { left: number; back: number; keg: number; fuse: number; by: number }
/** Where the cart is and where it came from, bags left in it, how near the driver is to giving up (or, below 0, the guards to acting), and how long ago there was trouble. */
export interface Wagon { stage: 'none' | 'due' | 'road' | 'held' | 'done'; from: number; t: number; left: number; x: number; z: number; yaw: number; nerve: number; hot: number; took: boolean; seen: boolean }
export interface Shop { shut: number; wary: number; face: number; name: string }
export type JobKind = 'sacks' | 'head' | 'parcel' | 'bounty' | 'lost' | 'venison' | 'debt';
/** Something to be done for somebody. `to` is a person, a camp or a place, depending on the kind. Names are kept so that a newcomer with the same id is not mistaken for the dead. */
export interface Job { id: number; kind: JobKind; from: number; giver: string; to: number; name: string; what: string; pay: number; owed: number; /** The hard part is over: found, killed or collected. */ got: boolean; /** The debtor has said no once. */ asked: boolean }
export interface Kit { lantern: boolean; quiver: boolean; saddle: boolean; pouch: boolean; lock: boolean }
/** A price on its way from one town to the other: where to, how much, and seconds until it gets there. */
export interface News { to: number; pence: number; left: number }
/** What a dead stranger leaves behind, and for how many more seconds. */
export interface Pack { owner: number; x: number; z: number; purse: number; arrows: number; shot: number; venison: number; kit: Kit; left: number }
export interface Player extends Person {
  purse: number;
  /** What the Use button would do just now, and to whom. */ offer: { use: Use; to: number; text: string; /** Against the law, so it has to be held. */ bad?: boolean } | null; /** Seconds it has been held. */ hold: number;
  /** How close they are to being collared, 0 to 1, and seconds still to serve in the stocks. */ held: number; stocks: number; /** How long this spell in them is, and how many there have been. */ term: number; times: number;
  /** Seconds that people will remember a first small wrong, and before another accident with a blade is forgiven. */ slip: number; spared: number;
  heal: number;
  /** Things bought, work taken on, and the offer of work last listened to. */ kit: Kit; jobs: Job[]; heard: number;
  arrows: number; /** Deer they are carrying the better part of. */ venison: number; /** Seconds the bow has been drawn, and where it points. */ pull: number; ay: number; ap: number;
  /** Balls carried, what is loaded, and seconds left of loading. */ shot: number; loaded: { pistol: number; long: number }; load: number;
  /** Taking aim, and seconds left of standing square after a shot from the hip or a blow. */ aim: boolean; hip: number; /** Seconds since the last shot, up to one. */ kick: number;
  /** Seconds a press is still remembered for, left of a roll, until another, and that nothing can touch you after a counter. And the way you rolled. */ want: number; roll: number; wind: number; guard: number; rx: number; rz: number;
  /** Which of the three swings this is, whether another was asked for, and seconds left of one made from the saddle. */ swing: number; more: boolean; cut: number;
  /** Seconds until a reeve's man will bother you again about a bare blade. */ warned: number;
  /** The price on their head, in pence, in each town. It outlasts the chase. */ price: number[]; /** What one town knows and the other has yet to hear. */ news: News[]; /** Seconds a man of the law has been staring at their face. */ stared: number;
  /** A keg of powder on their back. The door being worked on, counted from 1, seconds spent at it, and how much noise it has made. `loud` is how they came. */ keg: number; door: number; work: number; noise: number; loud: number;
  /** The neckerchief is up. And seconds a man of the law has been looking at it. */ masked: boolean; veiled: number;
  /** Stolen things. */ sack: Good[];
  /** Who they are holding up, whether anybody has told of it, and what is still to be handed over. */ mark: number; told: boolean; loot: Good[];
  /** What will be said of them. */ deeds: { folk: number; bandits: number; victim: string }; by: string;
}
/** guard: standing up to a raid. rob: come to rob the town. yield: somebody has a weapon on them. stand: they would sooner fight than be robbed. live: going about the day. nag: following somebody with a bare blade. cry: shouting. fetch: running for a reeve's man. chase, flee, gather (at the stocks), dodge: as they sound. */
export type Mode = 'guard' | 'rob' | 'live' | 'nag' | 'cry' | 'fetch' | 'chase' | 'flee' | 'gather' | 'dodge' | 'yield' | 'stand' | 'escort';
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
  /** For the dead: seconds until somebody takes their place. */ back: number;
  /** Being held up: how frightened, 0 to 1, how far it has got (1 asked, 2 handing over, 3 all gone), what they have decided (1 to give in, 2 to refuse, 3 to fight) and seconds until the next thing. */ fear: number; stage: number; nerve: number; due: number;
  /** Seconds for which a mask does not fool them. */ knew: number;
  /** Which place they have in the room they are in, or -1. */ post: number;
}
/** A deer: where it lives, and where it is wandering to. */
export interface Deer extends Body { hp: number; dead: number; back: number; mode: 'graze' | 'bolt'; modeT: number; hx: number; hz: number; gx: number; gz: number; stag: boolean }
/** Somebody who may ride and shoot. */
export interface Gunner extends Folk { /** Seconds left of holding a line across the road. */ hold: number; /** Seconds until a shot from the saddle goes off, once it has been shown. */ level: number }
/** What one of their guns does. `show` is how long it is seen coming, `wait` is between shots, `off` is how far they stray in radians, and `run` is how much further for each metre a second the target is moving. */
export interface Barrel { harm: number; show: number; wait: number[]; off: number; far: number; run?: number }
/** A bandit is a person with a camp in place of a day. Camp 2 is the road, 3 is the fort, 4 is Magpie Wood, and 5 is the riders, who wait out of the world like the law's people. `sack` is what they are carrying off. */
export interface Bandit extends Gunner { camp: number; sack: number }
/** Something worth taking, how much is still there, and seconds of work already done on it. */
export interface Mark { x: number; z: number; left: number; work: number }
/** Riders come for a town. warn: the bell is going. in: they are on the road. rob: they are at it. out: they are leaving. `den` is the camp they ride for, `t` is seconds into the stage, or left of the warning, and `helped` is which players had a hand in stopping them. */
export interface Raid { stage: 'none' | 'warn' | 'in' | 'rob' | 'out'; town: number; den: number; t: number; marks: Mark[]; sent: number; slain: number; took: number; saved: number; helped: number[] }
/** What they got away with, where it is, whose it was, and seconds until it has been spent. */
export interface Stash { camp: number; town: number; pence: number; left: number }
/** Somebody stopped on the road. wait: they are across it, ahead of you. ask: your purse, please. stop: they have a traveller. thanks: it is over, and the traveller has something to say. `who` is the player or the traveller. */
/** A duel. `t` is seconds in this stage, `bell` is when it rings, `ready` is when they fire next, `walk` is how long you have been walking off, and `day` is the last day there was one. */
export interface Duel { stage: 'none' | 'wait' | 'stand' | 'draw'; town: number; who: number; stake: number; t: number; bell: number; ready: number; shots: number; walk: number; day: number }
export interface Holdup { stage: 'none' | 'wait' | 'ask' | 'stop' | 'thanks'; who: number; t: number; x: number; z: number }
/** Riders after a player: who, for how long, how long since they saw them, and where. */
export interface Hunted { who: number; t: number; lost: number; x: number; z: number }
/** Somebody the law has sent for: a posse, a bounty hunter, or one of the king's riders. They wait out of the world until they are needed, and `inside` says that they are waiting. */
export interface Officer extends Gunner { }
export interface Arrow { x: number; y: number; z: number; vx: number; vy: number; vz: number; harm: number; by: number; name: string; /** Seconds it will go on lying there, or 0 in flight. */ rest: number; /** A ball from a gun, how hard it throws people, and for how long it stops them. */ ball: boolean; push: number; stun: number }
export interface Grave { name: string; x: number; z: number }
export interface Horse extends Body { name: string; /** 0 for one tied up in the street, a player's id, or a reeve's man's id. */ owner: number; rider: number; mode: 'wait' | 'come'; way: [number, number][]; wayT: number; hx: number; hz: number; hf: number; coat: number }
export type EventKind = 'step' | 'hoof' | 'splash' | 'whistle' | 'neigh' | 'swish' | 'thud' | 'fall' | 'shout' | 'bell' | 'coin' | 'throw' | 'splat' | 'say' | 'clink' | 'caught' | 'free' | 'away' | 'note' | 'steel' | 'slash' | 'cut' | 'slain' | 'pull' | 'loose' | 'stuck' | 'bang' | 'ram' | 'ready' | 'click' | 'hit' | 'counter' | 'roll' | 'stab' | 'last' | 'glint' | 'died' | 'found' | 'job' | 'slept' | 'jailed' | 'wanted' | 'horn' | 'bark' | 'bite' | 'tocsin' | 'raid' | 'duel' | 'mask' | 'fuse' | 'blast' | 'door';
/** Something that happened during a step, for eyes and ears. `n` is a strength or a choice, and `s` is words for the screen. */
export interface Ev { kind: EventKind; x: number; z: number; n: number; s: string; who: number }
export interface Thrown { x: number; y: number; z: number; vx: number; vy: number; vz: number; kind: number }
/** The hue and cry. In law everyone who hears it must take it up, so it goes from mouth to mouth instead of appearing from nowhere. */
export interface Cry { on: boolean; /** Whose blood is up for. */ who: number; heat: number; t: number; /** Seconds since anyone in it could see you. */ lost: number; x: number; z: number; voices: number; what: string; /** 1 once steel has drawn blood, 2 once it has killed. */ blood: number; /** Killings that somebody lived to tell of. One of the reeve's men counts twice. */ kills: number; /** Seals: 0 for none, up to 5. It only climbs while a chase lasts, and one at a time. */ level: number; /** Seconds until it may climb again. */ rise: number; /** Seconds until more of them turn up. */ next: number; /** What will go on the price, once anybody has shouted it. */ owed: number; /** Whose law was broken: 0 for Cutpurse Creek, 1 for Tollmere. */ town: number; /** They know who you are. If not, `hid` is what goes on the price should they find out. */ known: boolean; hid: number; /** The other one they are after, if there are two, and what they know of that one. */ pal: { who: number; known: boolean; hid: number } }
/** Somebody who has been here before, as they were when they left. `key` is what their browser calls itself. */
export interface Friend { key: string; day: number; p: Player }
export interface Nugget { x: number; z: number; y: number; back: number }
export type Trade = 'digger' | 'merchant' | 'reeve' | 'monk' | 'washer' | 'smith' | 'lady' | 'drover' | 'bandit' | 'hermit' | 'fisher' | 'posse' | 'hunter' | 'rider' | 'farmer' | 'clerk' | 'carter' | 'courier' | 'fence' | 'guard' | 'driver' | 'keeper';

export type Weather = 'clear' | 'rain' | 'fog';
export interface Sky {
  /** Hours since midnight, 0 to 24, and hours that pass each second. */
  hour: number; rate: number;
  kind: Weather; /** Seconds until the weather turns by itself, or -1 to leave it be. */ turn: number;
  /** 0 to 1. Rain and fog ease in and out; wet lags behind rain, so puddles outlast it. */
  rain: number; fog: number; wet: number;
}
export interface World { seed: number; rng: number; tick: number; sky: Sky; players: Player[]; folk: Folk[]; horses: Horse[]; bandits: Bandit[]; deer: Deer[]; /** Those the law can send for, and what they hunt with. */ law: Officer[]; dogs: Deer[]; /** Seconds until hunters may find you on the road again. */ hunt: number; /** What has been seen: a row of the map to each number, a bit to each square. And the places found. */ seen: number[]; found: string[]; /** Mornings so far, and whether today's has come. */ day: number; risen: boolean; /** Work on offer. */ jobs: Job[]; packs: Pack[]; /** The plot by the creek: 0 for sale, 1 a tent, 2 a cabin. And the day it was last dug. */ claim: { stage: number; dug: number }; /** Seconds until the next trouble on the road, and the next raid. */ trouble: { road: number; raid: number }; raid: Raid; stash: Stash | null; holdup: Holdup; hunted: Hunted; /** Seconds each camp will go on being empty, because of what happened to whoever ran it. */ quiet: number[]; /** You have read the posters, so the map knows. */ posted: boolean; /** What each shop remembers. And you have heard that there are people who buy such things. */ shops: Shop[]; fenced: boolean; /** Seconds until each door is worth trying again, the two strongrooms, and the gold on the road. */ locks: number[]; /** And until there is anything in each building worth taking again. */ chests: number[]; vaults: Vault[]; wagon: Wagon; duel: Duel; arrows: Arrow[]; graves: Grave[]; /** What the last stranger is remembered for. */ tale: { kind: 'none' | 'murder' | 'hero'; victim: string }; cry: Cry; thrown: Thrown[]; nuggets: Nugget[]; /** Cleared at the start of every step. */ events: Ev[]; /** Friends can hurt each other. And everybody who has come to play here. */ feud: boolean; friends: Friend[] }

export const STEP = 1 / 60;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The id of the first of the townsfolk. Kept down here because half the rules count from it before anything else has loaded. */
export const FIRST = 100;
