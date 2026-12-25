# DESK RACERS (working title): Plan

A fast, funny 3D arcade racing game for PC browsers, released on itch.io.
Tiny toy cars race around a kid's messy bedroom. Ordinary objects become the
track: rulers are ramps, books are tunnels, pillows are jumps.

**It must be fun before it is beautiful.**

## Status

| Stage | What | State |
|---|---|---|
| 1 | Driving test: whole room in plain blocks, one car on Track 1 | Done |
| 2 | Racing: computer cars, laps, positions, boost, power-ups on Track 1. First .zip and private itch.io test | Built and tested, waiting for the private itch.io test and feedback |
| 3 | Style sample in Blender: one car and one finished desk corner, for approval | Done. Style not reviewed by the user yet |
| 4 | Track 1 finished: final models, baked lighting, effects, sound, start screen. First public release | Built and playable. Final light is being baked |
| 5 | The rest of the room in Blender | Done |
| 6 | Tracks 2 to 5, one at a time | Built and playable. Final light is being baked |
| 7 | Full menus, car selection, unlocks, time trial, settings | Done |
| 8 | Final performance work, full itch.io release, page text, screenshots, cover | In progress |

Work goes on from stage to stage without stopping for feedback, as the user asked
on 2026-12-25. Installing anything still needs the user's approval first.

## The room

One connected room, shared by every track.

- **Desk**: ruler ramps, book tunnels, pencil barriers, sticky juice spill
- **Bed**: bouncy mattress, blanket hills, pillow jumps
- **Bookshelf**: narrow ledges, falling books, spiral ramp down
- **Floor**: fast wooden boards, slow fluffy rug, toy block walls
- **Under the bed**: dark and dusty, lit by headlights, lost socks to dodge
- **Windowsill**: plant pots, a fan that blows cars sideways

## Tracks

1. **Homework Dash** (easy): a loop around the desk
2. **Under the Bed** (medium): floor, rug, then the dark
3. **Pillow Peaks** (medium): big bouncy jumps over the bed
4. **Shelf Drop** (hard): down the bookshelf, then a huge jump onto the bed
5. **Grand Room Tour** (final): one long lap through every area

Each track has one hidden shortcut and one moving danger, such as a rolling
ball or a cat's paw.

## Gameplay

- 3 laps against 5 computer cars, with Easy, Normal and Hard
- Drifting and big jumps fill the boost meter
- Power-ups: rubber band shot, marble trap, glue puddle, bubble shield
- Falling off returns the car to the track within 2 seconds
- Finish in the top 3 to unlock the next track
- 4 cars with different speed, grip and weight
- Time trial mode with a ghost of the best lap

## Controls

| Action | Keyboard |
|---|---|
| Drive | Arrow keys or WASD |
| Drift | Space |
| Boost | Shift |
| Use power-up | E |
| Camera | C |
| Restart | R |
| Pause | P |

Gamepad support. No phone or touch controls. Arrow keys and Space must not
scroll the web page.

## Look

- A warm, cozy miniature world seen from a toy car's height, so furniture feels
  gigantic
- Late afternoon sun through the window, long soft shadows, dust in the light
- Realistic wood, paper, fabric and plastic, with small scratches and rounded
  edges
- Bright toy cars that stand out from the room
- Original designs only: no real car brands, toys, book covers or characters
- If a `/references` folder exists, match its mood without copying it

## Tools

- Three.js and Vite for the game
- Blender Python scripts in background mode for all 3D models
- Git to save every working version
- No Electron or desktop app unless asked for later

## Technical rules

- Ask before installing anything.
- Blender scripts in `/blender`, models in `/public/models`, game code in `/src`.
- Build at 20 times real size: room 100 x 80 m, desk 15 m high, cars 1.5 m long.
- Forgiving arcade driving, not realistic simulation. Physics runs at a fixed
  rate, separate from the frame rate.
- Each track is a curve in its own data file, used for the road, computer
  drivers, lap counting and returning fallen cars.
- Simple invisible shapes for collisions, separate from the detailed models.
- Car bodies and wheels are separate parts so wheels can spin and steer.
- After each Blender script, render a preview, look at it and fix problems
  before showing it.
- Bake lighting for fixed furniture with Cycles into textures. Real-time light
  and shadows for cars and moving objects.
- Bake Blender materials into image textures and export models as `.glb`.
- Visible triangle limits: High 1,000,000, Medium 500,000, Low 200,000. 60 fps
  on an ordinary laptop matters more than these numbers.
- F2 driving sliders, F3 fps and triangles, F4 free camera. F2 and F4 are hidden
  in the public release.
- Test the game and fix errors before calling a stage done.
- Only sounds that are free for commercial use, listed in `CREDITS.md`.

## itch.io rules

- Relative file paths everywhere (Vite base `./`), including models, textures
  and sounds.
- First download under 50 MB. Load each track only when it is needed.
- Compress models and textures, and show a loading bar.
- Start sound only after the player clicks Play.
- Fullscreen button, and the game fits any window size.
- Save progress in the browser, and keep working if saving is blocked.
- One command builds a `.zip` with `index.html` at the top level. Test that
  build, not only the development version.
- Check itch.io's current file limits before each release.

## Repository rules

- The repository is **public**: no passwords, keys, personal details or local
  machine paths in any file.
- Commit and push after every considerable step.

## Decisions

- Units are metres at 20x scale. +Y is up. The room is centred on the origin,
  100 m along X and 80 m along Z, with the floor at y = 0.
- Blender runs headless and bakes on the CPU, so bake sizes and sample counts
  are kept modest.
- Car feel: floaty and playful, with long drifts and plenty of air time.
- Track 1 edges: pencils on the hardest corners only, open edges elsewhere.
- Track 1 is about 230 m, or roughly 15 to 20 seconds a lap. The desk is
  L-shaped and larger than a real one to fit it.
- Track 1 shortcut: the gap behind the sticky note between the two book rows.
  Moving danger: a marble rolling across the road after the book tunnel.
- `src/race.js` runs the whole simulation without graphics, so `npm test` can
  drive laps automatically.
- The public release is built with `--mode release`, which leaves out F2 and F4.
- The room's simple shapes in `src/room/room.js` are the invisible collisions.
  `blender/room.py` builds the visible room around them.
- Computer cars press the same buttons and obey the same physics as the player.
  Their settings per difficulty are in `src/race/difficulty.js`.
- Power-ups come from parcels on the road. Cars at the back get rubber bands more
  often and the leader gets more defences.
- `npm run zip` builds the public version (no F2 or F4) into `release/`, checks
  itch.io's limits and packs it. Limits checked on 2026-12-25: 1,000 files,
  500 MB extracted, 200 MB per file, 240 characters per path.
- Stage 3 was started before the private itch.io test. That test and the Stage 2
  feedback are still outstanding.
- Blender scripts take their measurements from the game through
  `scripts/export-room.mjs`, so models always line up with the collisions.
- All textures are generated by `blender/textures.py`. No outside images are used.
- One car model is shared by every racer. Its paint is baked in grey and tinted
  in the game.
- Furniture light is baked in two parts: soft light, and how much sun reaches
  each spot. The sun stays a real light on top (`src/render/bakedLight.js`), so
  moving cars cast real shadows into baked sunshine.
- Light images belong to one exact build of a model, because the texture layout
  can shift. After rebuilding a model, bake its light again.
- Dark corners of the baked light are lifted in the game with a curve, so the far
  side of the room stays warm and readable.
- Hidden shortcuts: Track 2 and Track 5 between the shoe boxes under the bed,
  Track 3 past the front of the toy chest, Track 4 straight over the hill to the
  foot of the climb. `tests/tracks.test.mjs` drives all of them.
- Moving dangers: a marble, a cat's paw, a ball of wool, a sliding book and a
  bouncy ball. Each one is a simple ball for collisions.
- A car that goes nowhere for two seconds, or falls, is put back on the road.
  Over a jump it has only fallen once it is below the landing place.
- `careful` zones in a track file tell computer cars where to ease off.
- The four cars share one body model with different proportions and extra parts.
  Lap times on Track 1 are within 2% of each other.
- Time trial has endless laps, no rivals and no power-ups. The best lap is kept
  in the browser as the ghost, for each track.
- Picture quality is Automatic at first: it starts on High and steps down when
  the game stays under 50 fps.
- All sound effects and music are made by code in `src/audio/sound.js`.
- `scripts/bake-all.sh` rebuilds and bakes a list of zones, one at a time. A full
  bake of the game takes a few hours without a graphics card.
