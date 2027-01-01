/** What people say. Short, because it has to be read over somebody's head while walking. */
import { nextRandom, pick } from './rng';
import type { Folk, Person, Trade, World } from './types';

export function note(w: World, kind: World['events'][number]['kind'], at: { x: number; z: number; id?: number }, n = 1, s = '') { w.events.push({ kind, x: at.x, z: at.z, n, s, who: at.id ?? 0 }); }
export function say(w: World, p: Person, s: string, loud = false) { p.said = s; p.sayT = 1.5 + s.length * 0.055; note(w, loud ? 'shout' : 'say', p, 1, s); }

const HELLO: Record<Trade, string[]> = {
guard: ['Move along.', 'Nothing to see here.'], driver: ['Mind the wheels.', 'It is only turnips. Heavy ones.'],
  keeper: ['Wipe your boots.', 'Shut the door behind you.', 'What will it be?', 'Warmer in here, at least.', 'You break it, you have bought it.'],
  fence: ['You did not see me, and I did not see you.', 'Full price for anything from across the river.', 'I buy. I do not ask.', 'Heavy sack? I can help with that.'],
  digger: ['Mind my pans.', 'Any luck? No, me neither.', 'Found a speck. Only a speck.', 'Dig, sleep, dig.', 'You have clean boots. New, are you?'],
  merchant: ['Fresh in, barely stolen.', 'Finest onions this side of the creek.', 'You look like a buyer.', 'Look with your eyes, friend.'],
  reeve: ['Keep it civil.', 'I know every face here. Not yours.', 'Blades stay in their belts.', 'Move along.'],
  monk: ['Saint Ore keep you.', 'Gold rusts the soul.', 'Dig deep, but not too deep.', 'Peace on you.'],
  washer: ['Mud. Always mud.', 'Wipe your feet, wherever they are going.', 'That coat wants a wash.', 'I have found more gold in pockets than they have in the creek.'],
  smith: ['Picks, shoes, hinges. No swords.', 'Mind the sparks.', 'If it bends, bring it here.', 'Hot work.'],
  lady: ['Do stand downwind.', 'I own half this street. Which half is a matter for the courts.', 'Charming. What is that smell?', 'You there. Hm. No.'],
  bandit: ['You are lost, friend.'], posse: ['Eyes open.'], hunter: ['Nothing personal.'], rider: ['Make way.'],
  hermit: ['I came out here for the quiet.', 'You are the third this year. Too many.', 'The stones moved again. Do not tell me they did not.', 'There is a wolf on the east hill, and it wears a hat.', 'Go home. Or sit. But hush.'],
  fisher: ['Shh. Eels.', 'It is deeper than it looks. So am I.', 'Caught a boot. Good boot.', 'The creek brings me all your rubbish.', 'Something big lives under the rock.'],
  farmer: ['Barley will not cut itself.', 'Mind the rows.', 'Geese are worse than bandits. Bandits get tired.', 'Town folk. Always lost.', 'Rain Tuesday. My knee says so.'],
  clerk: ['Name, and nature of business?', 'There is a form for that.', 'All goods to be declared.', 'Stamp first. Questions after.', 'You are not on my list.'],
  carter: ['Mind the wheels.', 'Bridge road. Always the bridge road.'], courier: ['No time!', 'Letters for the other side.'],
  drover: ['Whistle and she will come.', 'Never stand behind one.', 'A horse knows an honest hand.', 'Good legs on that one.'],
};
const TALK = [
  'They say he found one as big as a fist.', 'Third claim jumped this week.', 'Tuppence for an egg!', 'The mine groaned again last night.', 'I dug for nine days. Nine.', 'She sold the cow for a sieve.', 'The reeve takes a tenth, and then another tenth.', 'My cousin went up the hill. Has not come down.',
  'It was a village last spring. It was a field last winter.', 'The well tastes of pennies.', 'He bit it. It was brass.', 'Never lend a digger a shovel.', 'Coffins are up again.', 'There was a wedding, but he found a nugget on the way.', 'I heard wolves on the ring trail.',
];
/** The other side of the river has its own troubles. */
const FAR_TALK = [
  'They toll you in, they toll you out.', 'He declared one goose. There were nine.', 'The clock is slow. The guild says the sun is fast.', 'Never buy a pistol from somebody with nine fingers.', 'They dig for gold over there. With their hands!', 'Somebody whistles in the holes at night.', 'My boot is still in the slough.', 'The gibbet creaks when it is going to rain.',
  'A penny to cross, a penny to complain.', 'I saw a light in Magpie Wood.', 'Fenn says it will not explode. Again.', 'The Goose waters the ale. The river does the rest.', 'Creek folk smell of pennies.', 'There is brandy in the font. I am not complaining.',
];
const WARY = ['You again.', 'Hands where I can see them.', 'I remember that hat.', 'Keep walking.', 'I have counted my coins, you know.'];
const LINES = {
  shove: ['Oi!', 'Watch it!', 'Were you raised in a barn?', 'Use your eyes!'], hurt: ['Ow! My nose!', 'Murder! Nearly!', 'Get off me!'], thief: ['Stop, thief!', 'Thief! Thief!', 'Out! Out! Hue and cry!'],
  brute: ['Out! Out! Stop that brute!', 'Hue and cry! Hue and cry!', 'Seize them!'], join: ['Out! Out!', 'Which way?', 'After them!', 'Hue and cry!', 'There! That hat!'], fetch: ['Reeve! Reeve!', 'Fetch the reeve!'], watch: ['Watch! Watch!', 'Call the watch!'], reeve: ['Stand, in the name of the law!', 'Hold there!', 'You! Stay where you are!'],
  lost: ['Where did they go?', 'Lost them.', 'Check behind the tavern.', 'They cannot have gone far.'], jump: ['Whoa!', 'Mind the street!', 'Mad thing!', 'Slow that beast!'], jeer: ['Boo!', 'Have a turnip!', 'That is for my onions!', 'Shame!', 'Good arm, Bess!', 'Aim for the hat!'],
  scold: ['I saw that.', 'Do that again and I shout.', 'Hands to yourself!', 'Not in this street, friend.', 'Your mother would weep.'],
  bang: ['What was that?', 'Saints alive!', 'Get down!', 'Was that thunder?', 'Mind my ears!'],
  blade: ['Put that away!', 'Easy, now.', 'No need for steel.', 'I want no part of this.'], warn: ['Blades stay in their belts. Put it up.', 'Sheathe that. I will not ask twice.'], murder: ['Murder! Murder!', 'Blood in the street!', 'Murder! Hue and cry!'],
  bandit: ['Your purse or your throat!', 'Wrong trail, friend.', 'Leave the boots on. I want them clean.', 'Get them!', 'That coat is mine.'], quit: ['Not worth it.', 'Let them run.', 'Gone. Back to the fire.'],
  posse: ['There! Ride!', 'Cut them off!', 'For the reward!', 'Do not lose that coat!', 'Round the side!'], hunter: ['Dead pays the same.', 'Hold still. It is cheaper.', 'I can smell the money.', 'Mine! That one is mine!', 'Let the dogs work.'],
  rider: ["In the king's name!", 'Close up! Close up!', 'No prisoners!', 'Form on me!', 'Ride them down!'], known: ['That is the face on the poster!', 'You! I know you!', 'There is a price on that head!'],
  hero: ['The last stranger thinned out the bandits. You have a hat to live up to.', 'Trail has been quieter since that other one.'],
  raid: ['Heads down and purses out!', 'Stay indoors and keep your ears!', 'This street is ours!', 'Who wants to be brave?', 'Burn nothing! Take everything!'], sack: ['Got it! Ride!', 'Heavy! Lovely and heavy!', 'That is the lot!'], away: ['Out! Out! Ride!', 'Enough! Home!', 'Leave the slow ones!'],
  guard: ['Stand together!', 'Not our gold!', 'Get indoors, all of you!', 'Hold the street!', 'Here they come!'], mine: ['Other side! Aim for the other side!', 'I am with you, you fool!'],
  broken: ['They are dead! Run!', 'I never liked this job!', 'Every man for himself!'], duel: ['Anybody? One shot each, for money.', 'You look quick. Are you?', 'I have been in this square an hour.', 'Stand over there and draw. That is all it is.'], early: ['Before the bell? For shame.', 'I heard no bell. Did you hear a bell?'], coward: ['Very wise.', 'Mind the step.'], won: ['Quick, but not today.', 'Fetch them a doctor. And a drink.'], tied: ['We are both terrible at this.', 'Let us say no more about it.'],
  purse: ['Your purse or your neck.', 'Road tax, friend. Off with the purse.', 'Stop there. Hands. Purse.'], paid: ['Pleasure. Mind how you go.', 'Same time next week?', 'Honest folk. I nearly weep.'], broke: ['Nothing? Not a penny? Go home.', 'I should give you something.'], after: ['After them!', 'Oi! That was rude!', 'Get the horses!'],
  help: ['Help! Thieves!', 'Take the turnips! Not the purse!', 'Somebody! Anybody!'], saved: ['Bless that hat!', 'I thought I was finished!'], thanks: ['For your trouble. And your aim.', 'Take this. I insist.'], robbed: ['Every penny! Gone!', 'That was my rent!'],
  blast: ['What in heaven was that?', 'The strongroom! They have blown the strongroom!', 'Powder! Somebody fetch everybody!'],
  wagon: ['Away from the gold!', 'Shoot for the hat!', 'Close up! Keep them off the box!', 'You picked the wrong wagon!'],
  driver: ['Take it! I only drive it!', 'They do not pay me enough for this.', 'It is not my gold!'],
  late: ['Out. It is the middle of the night.', 'Who let you in? Out!', 'This is my house. Leave it.'],
  keg: ['Keep it dry, and keep it away from me.', 'Count to seven. Count quickly.', 'You did not get that here.'],
  freeze: ['Easy! Easy!', 'Mind where you point that.', 'What? What did I do?', 'Is that loaded?'], robbed0: ['You cannot be serious.', 'Here? In daylight?', 'All right. All right!', 'Do not do anything sudden.'],
  meek: ['Take it! Just take it!', 'It is only money. Here.', 'My hands are up! Look!', 'Anything you like!'], all: ['That is all I have!', 'There is no more!'], bare_: ['That is the whole till!', 'You have cleaned me out!'],
  refuse: ['No.', 'I have been robbed by better.', 'You will not shoot me. Not for this.', 'Work for it, like the rest of us.'], reach: ['Well, if that is how it is...', 'One moment. It is in my coat.'], stand: ['Out of my shop!', 'Not today! Not again!', 'I was in the war, you know!'],
  let: ['Help! Robbed!', 'I am robbed! Robbed!'], veil: ['Take that off your face.', 'Let us see who is under there.', 'Nobody honest dresses like that.'],
  grab: ['Got you!', 'Hold still!', 'Here! I have them!'], rain: ['Here it comes.', 'Under cover, quick.', 'Lovely. More mud.'], night: ['Late to be about.', 'Lamps do not see everything.', 'Get indoors.'],
};
/** A line nobody else is in the middle of saying. */
const fresh = (w: World, list: string[]) => { const left = list.filter((s) => !w.folk.some((f) => f.sayT > 0 && f.said === s)); return pick(w, left.length ? left : list); };
export const line = (w: World, k: keyof typeof LINES) => fresh(w, LINES[k]);
export const chatter = (w: World, f: Person) => fresh(w, f.x > 230 ? FAR_TALK : TALK);
const TALE = ['The last one with a hat like that killed # .', 'We buried # because of a stranger. Keep your distance.', 'You are not another of that sort, are you? Poor # .'];
export const hello = (w: World, f: Folk) => w.tale.kind !== 'none' && nextRandom(w) < 0.35 ? (w.tale.kind === 'hero' ? line(w, 'hero') : pick(w, TALE).replace('# .', `${w.tale.victim}.`).replace('#', w.tale.victim)) : f.wary > 0 ? pick(w, WARY) : (w.sky.hour > 21.5 || w.sky.hour < 4.5) && f.trade !== 'digger' ? line(w, 'night') : pick(w, HELLO[f.trade]);
