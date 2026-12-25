# Desk Racers

Tiny toy cars race around a messy bedroom. A 3D arcade racing game for PC
browsers, made with Three.js and Vite. See [PLAN.md](PLAN.md) for the full plan.

```bash
npm install
npm run dev     # play the development version
npm test        # automatic driving tests
npm run zip     # build the itch.io .zip into release/
```

The 3D models are made by Blender 5.3 scripts. To rebuild them:

```bash
node scripts/export-room.mjs             # measurements from the game
blender/run.sh textures.py               # wood, paper, cloth, plastic
blender/run.sh car.py                    # the toy car
blender/run.sh car_low.py                # its lighter copy for far away
blender/run.sh room.py                   # the whole bedroom
blender/run.sh dangers.py                # cat's paw, ball of wool, sliding book
blender/run.sh track.py homework-dash    # one track's road and props
blender/run.sh light.py room floor       # baked light: scene, then zone
```

Light belongs to one exact build of a model. After rebuilding the room or a
track, bake the light of the zones that changed again.

| Action | Keyboard | Gamepad |
|---|---|---|
| Drive | Arrow keys or WASD | Left stick, right and left trigger |
| Drift | Space | A |
| Boost | Shift | B or right bumper |
| Use power-up | E | X |
| Camera | C | Y |
| Restart | R | Back |
| Pause | P | Start |

Development builds also have F2 (driving sliders), F3 (fps and triangles) and
F4 (free camera).
