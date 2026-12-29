# Legacy Gold

The start of a lo-fi open world game for the browser, set in Cutpurse Creek, a muddy medieval gold-rush town. Built with [Babylon.js](https://www.babylonjs.com).

It is a playable demo: one town, twenty-five people with names and jobs, a horse called Farthing, and a law that everybody has to help enforce.

## What there is to do

- **Watch.** People get up, work, eat, drink, shelter from the rain and go to bed. A day lasts eight minutes.
- **Ride.** Whistle, and Farthing comes to you. A gallop is twice as fast as a run and turns wide. People jump clear if they can.
- **Do wrong.** Pick a pocket from behind, lift something from a stall, steal a horse, shove or punch. There is also some gold lying about, which is nobody's.
- **Face the hue and cry.** There are no wanted stars. A crime only matters if somebody sees or hears it. They shout, whoever hears them shouts too, and the alarm spreads from mouth to mouth. Some give chase, some run for the reeve's men, and the reeve's men have horses.
- **Get out of it.** Stay out of sight for twelve seconds, pay the fine to a reeve's man, or break free when they grab you. If they take you, you lose your purse and spend a while in the stocks, where the street throws vegetables.

## Controls

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Walk or ride | WASD | Left stick | Left thumb |
| Run or gallop | Shift or Space | A or right trigger | Run, or push the stick all the way |
| Use: mount, talk, take, pay | E or Enter | X | Tap the prompt |
| Punch, shove | F, Q | B, left bumper | Punch, Shove |
| Whistle | R | Y | Whistle |
| Look round | Drag, or arrows | Right stick | Drag on the right |
| Change look | 1, 2, 3 | | In the Look bench |
| Turn the camera in looks 2 and 3 | Z, C | Bumpers | In the Look bench |
| Mute, hide everything | M, H | | |

## Rules of the look

- **Old pictures, new light.** Colours, poses and directions are as few as a 1996 artist had. Shadows, lamplight, reflections, fog and bloom are worked out smoothly, and only squeezed into 64 colours at the end.
- **Only gold is gold.** Saturated yellow is kept for gold and for money. Lamps burn orange, and autumn is rust.
- **One set of art.** People and horses are modelled once in code, and photographed into flat pictures every frame, so a new movement works everywhere at once.

The game is made for the first look, **Behind**. **Angled** and **Diorama** are the two it was chosen over. They still work, and are kept for comparison. The **Look bench** also changes the hour, the weather, the size of the pixels and how strictly the picture keeps to its palette.

## Development

```
npm install
npm run dev            # play locally
npm test               # the simulation, about ten seconds
npm run build          # type check and build to dist/
npm run build:single   # everything in one HTML file, in dist-single/
```

[AGENTS.md](AGENTS.md) says how the code is laid out and what is easy to break.

All art and sound is made in code. There are no image or audio files.

## Deployment

Pushing to `main` runs the tests and publishes to GitHub Pages. In the repository settings, set Pages to deploy from **GitHub Actions** first.
