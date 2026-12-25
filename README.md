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
blender/run.sh desk_corner.py            # the finished desk corner
blender/run.sh desk_light.py desk_corner # its baked light, also: wall_corner, reflection
```

While `npm run dev` is running, `/style.html` shows the style sample.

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
