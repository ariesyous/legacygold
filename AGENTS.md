# Legacy Gold: notes for coding agents

A lo-fi open world demo for the browser, in TypeScript with Babylon.js and Vite. There is no server: two people play by connecting their browsers. [README.md](README.md) explains the game itself. This file covers what you need to change it safely.

## Commands

```
npm install
npm run dev          # play locally
npm run typecheck    # a second or two
npm test             # everything, about two minutes
npm run build        # type check, then build to dist/
```

Run `npm test` and `npm run build` before calling a change finished. There is no linter or formatter. **Pushing to `main` publishes the game** to GitHub Pages.

## Layout

| Path | What it holds |
|---|---|
| `src/main.ts` | The frame loop, and who hears about each event |
| `src/sim/types.ts` | `World`, `InputFrame`, and every body and event |
| `src/sim/world.ts` | `createWorld` and `step`, which calls everything else in a fixed order |
| `src/sim/town.ts` | The map as data: buildings, props, roads, the creek, and `SPOTS`, the places people do things |
| `src/sim/country.ts` | The valley outside town as data: the six places, the lake, the outer roads, signposts and lost gold |
| `src/sim/east.ts` | The far valley as data: Tollmere, its walls and people's places, the river, the farms and both roads |
| `src/sim/settle.ts` | Puts everything that lives in the far valley into a world, new or loaded |
| `src/sim/travel.ts` | The carter and the two riders between the towns |
| `src/sim/halls.ts` | What is behind the doors, as data: each room's walls, furniture, beds, counter, chest and places to be |
| `src/sim/rooms.ts` | Going in and out, who is at home, keepers, locks at night, and what can be bought or taken in there |
| `src/sim/bodies.ts` | Walking, bumping into things, and who can see what |
| `src/sim/paths.ts` | Finding the way (`route`) and following it (`go`) |
| `src/sim/folk.ts` | The cast and their days. `day` is an ordinary moment in one |
| `src/sim/horse.ts` | Riding, and horses left to themselves |
| `src/sim/crime.ts` | Witnesses, the hue and cry, the chase and the stocks |
| `src/sim/law.ts` | The five seals, who is sent for each, searching, and the price on your head |
| `src/sim/rob.ts` | Holding people up: who is frightened, how much, and what they do about it. Also the mask going on and off |
| `src/sim/loot.ts` | Goods, tills, what shops remember, and the two fences |
| `src/sim/heist.ts` | Locks after dark, powder, and the two strongrooms |
| `src/sim/wagon.ts` | The gold wagon, its driver and its guards |
| `src/sim/feel.ts` | Every number that decides how weapons, counters, rolls, zoom and slow motion feel |
| `src/sim/hero.ts` | What a player can do |
| `src/sim/fight.ts` | Blades, bows, guns, counters, wounds, dying, and the next stranger |
| `src/sim/gunmen.ts` | How the law and the gangs shoot and ride. They differ only in their `Style` and numbers |
| `src/sim/bandits.ts` | The camps, and how bandits fight |
| `src/sim/gang.ts` | The eight riders: robbing a town, chasing, and going home |
| `src/sim/raid.ts` | A raid from the bell to the reward, who hides, who fights, and the stolen gold |
| `src/sim/boss.ts` | The four who run the camps: how each fights, what they are worth, and what happens when one dies |
| `src/sim/duel.ts` | The stranger in the square, from the challenge to the stake |
| `src/sim/holdup.ts` | Being stopped on the road, by day and after dark |
| `src/sim/wild.ts` | Deer |
| `src/sim/find.ts` | What has been seen of the map, and the places found |
| `src/sim/jobs.ts` | Work on offer each morning, and every step of doing it |
| `src/sim/trade.ts` | Things to buy, beds, the claim, and what the dead leave behind |
| `src/sim/company.ts` | A second player: coming, going, and how one chase can be after two people |
| `src/net/wire.ts` | The connection, through PeerJS Cloud: `Room` for the host and `Visit` for the friend |
| `src/net/delta.ts` | What changed in a world since last time |
| `src/net/play.ts` | `Host`, which runs the only real world, and `Guest`, which guesses ahead and is put right |
| `src/net/party.ts` | Which of those is going on. `main.ts` asks it for every step |
| `src/ui/meet.ts` | The Play together panel |
| `src/save.ts` | Keeping one game in the browser |
| `src/sim/say.ts` | Every line anybody says |
| `src/render/view.ts` | Each frame, in order: shadows, photographs of people, the scene, finishing |
| `src/render/shaders.ts` | The light and all the finishing steps |
| `src/render/actors.ts`, `models/` | Bodies: how they are built (`person`, `horse`) and posed (`pose`, `actPose`, `horsePose`) |
| `src/render/models/rooms.ts` | What rooms and furniture look like |
| `src/render/looks/` | One short file per look. `behind.ts` is the one that matters |
| `src/render/sparks.ts` | Blood, powder smoke and flashes |
| `src/input/input.ts` | The locked cursor, keys, fingers and gamepads |
| `src/ui/`, `src/audio/` | Words on the screen, and sounds made from noise and waves |

## Rules that are easy to break

**The simulation must stay deterministic.** A friend's game runs the same steps ahead of the host's, so anything that differs between the two shows up as people being slid about.
- Inside `src/sim`, no `Math.random`, no clocks, and nothing from the browser. Use `nextRandom`, `range` and `pick`.
- Everything that changes lives on `World`, as plain data that survives JSON: no `Map`, `undefined`, `Infinity` or `NaN`. The path search keeps scratch arrays outside it, which is fine because nothing is remembered between searches.
- `src/sim` never imports from `render`, `ui`, `audio` or `input`. Those only read the world, and learn what happened from `w.events`, which is emptied at the start of every step.
- `players` is a list. Never assume there is only one inside `src/sim`.

**Raise `VERSION` in `save.ts`** whenever anything on `World` changes shape or meaning, or people's old games will load wrong. Missing and extra fields are caught, but a changed meaning is not. `brought` carries version 3 over to 4, `joined` carries 4 over to 5, `posted` carries 5 over to 6, `crooked` carries 6 over to 7, `barred` carries 7 over to 8, `welcomed` carries 8 over to 9, and `shared` carries 9 over to 10. `tests/save3.json` to `tests/save9.json` are real games from those versions: keep them as they are, and try to bring the next version along as well.

**There may be two players.** Only the host's world is real. Fifteen times a second it sends what changed, and the friend starts again from that and repeats every step the host has not heard of yet.
- On a friend's machine `players` is put in another order, so that `players[0]` is always whoever is looking. Everything outside `src/sim` may rely on that. Inside `src/sim`, go by `id`. The host is always 1, and friends are 2 to 9.
- Anything pressed must be in `InputFrame` and pass through `tidy`, or it will not reach the host. `tidy` is also all that stands between the host and whatever a stranger sends.
- Never change `world` from the screen without going by `party.step`. A friend's copy is thrown away 15 times a second.
- Both ends must run the same code. `__BUILD__` is a hash of `src`, and people with different ones are turned away.
- With company, nothing pauses, slows down or skips the night. Ask `company(w)` before calling `morning` for one person's sake.
- `cry.who` is who they are after just now, and `cry.pal` is the other one. Ask `sought(w, p)`, use `onto` to turn the chase to somebody, and `off` when it is over for one of them.
- `note` needs to go to everybody it concerns. Kinds in `YOURS` (`main.ts`) are only shown to whoever they are about, and those in `SURE` (`play.ts`) are never shown on a guess.
- `pack` leaves the friend out, and keeps what they own in `w.friends`. Their horse exists only while they do.
- `tests/link.ts` joins two games with a slow wire. Use it after changing anything a friend does.

**There are two towns.** `TOWNS` lists them, and town 0 is Cutpurse Creek. `STOCKS`, `DOORS`, `price` and `faces` have one entry for each, `homeOf(f)` says where somebody belongs, and `w.cry.town` says whose chase it is. Never measure "in town" from the middle of the map: ask `outOf`. The cast is in one list, so new people go at the end, and `FIRST` + index is their id.

**The world is two round valleys and a gap.** `inside` and `beyond` say where it ends. The grids for paths and the map grow to the east only, so old coordinates stay good.

**The path search must not remember.** Costs are worked out the first time a square is looked at and kept as Float32. `at` always reads the kept one back, because the first answer has more digits, and two worlds in one process would drift apart.

**Nothing that blocks the way may come or go.** Walls and the path search are fixed when the game loads, which is why the tent and the cabin on the claim stand on the same ground.

**Anyone can die.** A dead townsperson keeps their place in `w.folk` and is lying there, then buried, then replaced by a newcomer with the same id and job. Anything that looks for a person must skip the `dead` ones, and anything that remembers one keeps the name as well as the id. Fists never kill: only `wound` does. After changing damage or timing, look at the balance tests in `tests/fight.test.ts`, where bots fight one, two and four bandits.

**The law's own people** are in `w.law`, `w.dogs` and the horses owned by `LAW`. They exist from the start, parked out of the world with `inside` set, and are handed out and called back, so nothing is ever added or removed. Seals come from `cry.kills`, climb one at a time, and only witnessed killings count. After changing `WANTED` or `LAWMEN`, check that three seals can be fought, five cannot, and a horse gets you away from all of them.

**The riders** are camp 5, `RIDERS`, in `w.bandits`, with their horses at the end of `w.horses`, owned by `GANG`. They wait out of the world just as the law does: `sally` brings them out, and they put themselves away once nobody can see. `rally` leaves them alone. `calm` in `raid.ts` says whether trouble may start, and how often it comes is `TROUBLE` in `feel.ts`. After changing a raid, check that it still ends with nobody helping, that no more than `RAID.dead` of the town die, and that nobody is left in mode `guard`.

**The bosses** are in `BOSSES`, by id. Three of them, and the duellist, are at the end of `w.bandits`, after the riders, and the chief is where he always was. While `w.quiet[camp]` is above 0 nobody lives there: no refills, no raids from it, and `rally` does nothing. Killing one gives the killer a `head` job, which is paid at either of `DOORS`.

**A duel** belongs to one player, `w.duel.who`. While `facing`, `paces` filters what they may do, only the two of them can be hit, `wound` hands losing to `beaten` so that nobody dies of it, and nobody else complains about the guns. The stranger is camp 6, `DUEL`, and most things that go through `w.bandits` should skip them.

**Holding somebody up** puts them in mode `yield`, with `chat` as the robber and `p.mark` pointing back. `stage` is 0 until `demand`, so aiming alone is no crime. Every way out goes through `loosen`, `brawl` or `lower`, and nobody may be left in `yield` or `stand`. `TILLS` has one entry for everybody with something worth taking, and `w.shops` runs beside it: add to the end. Fences are `trade` `fence`. They see nothing, tell nobody and are never given work.

**Indoors is a long way north.** Every closed building has one room, on a grid beyond `NORTH` (z 900), so nothing in either town had to move. `hallAt(p)` says which room a point is in, or null outdoors.
- Somebody with `inside` set is at home but not in the room. `fill` puts them in it when a player walks in, and `rooms` puts them away once no player is there.
- Never measure from a person to the street with plain `Math.hypot` if either may be indoors. Use `gap`, which goes by way of the door, or `outside`, which gives the door they are behind. Two people in different rooms can look 40 m apart.
- `go` walks people through doors by itself (`doorway`). Horses and dogs stay out.
- `furnish` lays rooms out. `tests/rooms.test.ts` walks into all of them and checks that everything in them can be reached, so a new kind of building is covered as soon as it has a layout.
- The seven keepers, trade `keeper`, are at the end of the cast. They never leave, and are never given work.
- Walls are single sheets that only show from inside, and `view.ts` leaves out any the camera is behind. Outdoors, `hollow` leaves out the building the camera has backed into.

**A lock or a strongroom** is a place to stand and a picture of a door. `LOCKS` is worked out from `BUILDINGS`, and `w.locks` runs beside it, so changing which kinds of door have something `BEHIND` them changes the save. `mended` passes time for both, and `morning` calls it for the night. The blast never takes anybody below 1, except whoever lit it and stayed.

**The gold wagon** is four officers of trade `guard` and a `driver`, at the end of `w.law`, with their horses, owned by `ESCORT`, at the end of `w.horses`. They are not the law's: `muster`, `recall` and `hush` leave them alone, and with nobody to chase they are in mode `escort`. `calm` is false while it is rolling, so no raid starts. Every trip must end in `clearWagon`, whoever is dead. After changing it, check that trips left alone arrive from both ends, and that an attack can go either way.

**A mask only hides a name.** Seals and chases are the same with it on. `charge` puts the price in `cry.hid` while `cry.known` is false. `named` moves it to the real price, and `hush('away')` drops it. Anything new that costs the player must go through `charge`.

**A knockout is not a kill.** `hit` has `n` 0 for a knockout, 1 or 2 for a wound and 3 or 4 for a kill, and the marks and sounds differ so that nobody seems to come back to life.

**Aiming never fires.** `aim` only points, and `fire` is a separate press. `hit` is melee with anything, and becomes a counter while somebody's blow is between `STRIKE.flash` and `STRIKE.land`. `tests/arms.test.ts` holds all of this down.

**Slow motion and pausing live in `main.ts`**, by running fewer steps. A step is always one sixtieth of a second.

**Keep `s.detachControl()` in `view.ts`.** Without it Babylon swallows every mouse press.

**A tap is always lawful.** An offer marked `bad` only happens after `HOLD` seconds of `using`. In `wrong`, anything under heat 2 is small, and the first of those in a day is only a scolding.

**Height** is `up` on a body. A low thing in `POSTS` or `BLOCKS` has an `h` and can be jumped; without one it is a wall. Moving anybody by hand means setting `up` and `vy` to 0.

**Nothing in Cutpurse Creek may move.** Woods and rocks come from a seeded sequence, so new land is always added after the old. `tests/valley.test.ts` compares the town with `tests/town.json`.

**Only what is near is drawn.** Land comes in tiles (`land.ts`), each far place is a mesh of its own (`view.ts`), and solid trees and grass are gathered round the player (`forest.ts`). `offRoad`, `shore` and `ground` are called a million times while loading, so keep them cheap.

**Only gold is gold.** Do not use saturated yellow for anything else. The palette in `palette.ts` makes lookalikes expensive on purpose.

**Adding a spot** to `SPOTS` needs open ground: two tests check that it can be reached and that nothing stands on it. Everybody in `CAST` needs somewhere different to stand unless the spot is `loose` or `inside`.

**Adding a movement** means one case in `actPose`. Nothing has to be drawn or baked. `BONES` in `people.ts` sets the width of the bone table, and `HORSE_JOINTS` must not be longer than it.

**Backquotes in `shaders.ts`** end the string, even inside a GLSL comment.

## Looking at it

`window.lg` has `world`, `view`, `hud`, `frame` and `step`. Set `lg.held = true` to stop the loop, change `lg.world` as you like, then `lg.view.render(lg.world, 1, 0, 0.016, { x: 0, y: 0, quarter: 0 })`.

Without a graphics card (in a container) a frame takes about 0.2 s, almost all of it drawing. Do not judge speed there: the game's own work is under 2 ms.
