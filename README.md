# Legacy Gold

The start of a lo-fi open world game for the browser, set in Cutpurse Creek, a muddy medieval gold-rush town. Built with [Babylon.js](https://www.babylonjs.com).

Right now it is a **look test**: one town you can walk round, drawn three ways, to settle how the game should look before it grows.

| | Camera | People and trees |
|---|---|---|
| **1. Angled** | High and fixed, no perspective | Solid, drawn at the size of a pixel, facing 16 ways |
| **2. Diorama** | A long lens, blurred near and far | Flat pictures, facing 8 ways |
| **3. Behind** | Over the shoulder, with a horizon | Flat pictures, facing 8 ways |

The **Look bench** changes the hour, the weather, the size of the pixels and how strictly the picture keeps to its 64 colours.

## Controls

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Walk | WASD, or arrows in looks 1 and 2 | Left stick | Left thumb |
| Run | Shift or Space | A or right trigger | Push the stick all the way |
| Turn the camera | Q and E | Bumpers | Arrows beside the look buttons |
| Look round (look 3) | Drag, or arrows | Right stick | Drag on the right |
| Change look | 1, 2, 3 | | Tap its name |
| Hide the controls | H | | |

## Rules of the look

- **Old pictures, new light.** Colours, poses and directions are as few as a 1996 artist had. Shadows, lamplight, reflections, fog and bloom are worked out smoothly, and only squeezed into the palette at the end.
- **Only gold is gold.** Saturated yellow is kept for gold itself. Lamps burn orange, and autumn is rust.
- **One set of art.** People are modelled once in code. Looks 2 and 3 photograph those models into flat pictures every frame, so a new movement works everywhere at once.

## Development

```
npm install
npm run dev            # play locally
npm test               # the simulation: same seed same world, no walking through walls, every door reachable
npm run build          # type check and build to dist/
npm run build:single   # everything in one HTML file, in dist-single/
```

- `src/sim` is the world with no graphics, in fixed steps of a sixtieth of a second. `town.ts` is the map as data, `world.ts` moves everyone. It must stay deterministic and hold only plain data, so that playing together can be added later: no `Math.random`, no clocks, nothing from the browser.
- `src/render` draws it. `view.ts` runs each frame, `shaders.ts` holds the light and the finishing steps, `actors.ts` and `forest.ts` handle people and trees and take their photographs, `models/` and `textures.ts` are all the art, and `looks/` holds one short file per look.
- In the browser console, `lg` has the live `world` and `view`. Set `lg.held = true` to stop the loop, and call `lg.frame(1 / 60)` to step it.

All art is made in code. There are no image files.

## Deployment

Pushing to `main` runs the tests and publishes to GitHub Pages. In the repository settings, set Pages to deploy from **GitHub Actions** first.
