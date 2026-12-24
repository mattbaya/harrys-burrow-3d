# Harry's Burrow 3D — Agent Notes

This directory is a standalone mini-repo for the Harry's Burrow 3D browser game. It is intentionally separate from the main `phred-agent` codebase.

## File layout

```
harrys-burrow-3d/
├── index.html         # entire game (HTML, CSS, Three.js code)
├── lib/STLLoader.js   # bundled loader for the wombat model
├── models/            # external 3D assets (wombat STL, Harry GLB, tree glTF), about 105 MB
├── README.md          # human-facing quick start and rules
└── CLAUDE.md          # this file
```

## Architecture

- Single-file game using Three.js r128 (loaded from CDN), plus GLTFLoader for realistic models.
- Grid-based world. Cells are `(c, r, l)`: column, row, layer.
  - `l = 0` — sky layer: standing on the grass (walkable without digging)
  - `l = 1` — surface grass blocks (diggable); the top of the grass is at `y = 0`
  - `l = 2..7` — dirt layers
  - `l = 8` — bedrock floor
- The simulation (`update`) runs in fixed 1/60 s steps, separate from drawing, so game speed does not depend on the frame rate. Timers counted in ticks are in 60ths of a second.
- The player (wombat), Harry, thieves, and the AI wombat live on the grid; their meshes glide after their cell.
- The wombats, Harry, and trees are loaded STL/GLB/glTF models from `models/`; everything else (items, rocks, dirt cubes, boulders, poop walls, thieves) is procedural.

### Terrain rendering

- Each layer is one merged mesh (`getLayerMesh`, `buildLayer`) holding only the faces that touch open space, plus a "cap" mesh with the tops that are covered by the layer above. Never add one mesh per block.
- Change cells with `setTile()`: it marks the affected layers dirty, and `updateView()` rebuilds them on the next frame.
- `updateView()` does the see-through effect. In the overhead and third person views, layers above the wombat fade to `OPACITY_ABOVE`, its own layer to `OPACITY_OWN`, and the caps are darkened so open tunnels stand out as bright paths. Loose objects above it are hidden; Harry, thieves, the AI wombat, and trees above it are faded. In first person everything is solid, lit by `lamp`.
- Anything new that can stand above the wombat needs the same treatment, or it will hide the wombat.
- The wombats are drawn after the see-through layers (`renderOrder = 20`).

### Views and camera

- `viewMode` is `'overhead'`, `'third'`, or `'first'`; change it with `setView()`. `V`, the View button, and `zoomView()` (scroll wheel) all go through it.
- `updateCamera()` places the camera. `cameraAngle` is shared by all views, and each view has its own distance and pitch.
- Movement keys are relative to the view: `getCameraRelativeMove()`. A held key keeps its grid direction while the camera turns.
- In first person underground, the camera sits at the back of the cell (`eyeBack`) so walls, floor, and roof are visible, and the wombat's own mesh is hidden.
- Following the AI wombat only works in the overhead view.

### Moving, falling, and stacking

- The wombat grips the walls and never falls. Harry does fall (`settleHarry`), and only the wombat can get him out (`rescueHarry`).
- Rocks, boulders, items, and dirt cubes all fall by one shared rule in `updatePhysics()` (`isSupported`).
- `layoutCubes()` piles dirt cubes into the corners of their cell. A cell holds at most `CUBES_PER_CELL`; extras crumble away.
- Digging a block makes 4 small dirt cubes (`spawnDigCubes`): onto the grass around the hole at the surface, otherwise behind the wombat and in the dug cell.
- Thieves take the shortest way round trees and boulders (`stepRoundObstacles`) and claw through poop walls.

### Loading and speed

- All models start downloading at page load. If the wombat is not there yet when a level starts, a stand-in is used and swapped when it arrives (`setWombatMesh`); Harry does the same. One Harry is reused for all levels.
- The models are far too detailed for real time, so they are thinned at load: the wombat with `simplifyGeometry()` (500k to about 48k triangles), the trees with `thinLeaves()` and `keepLargestPieces()` (over 1 million to about 130k triangles each).
- The scene is drawn without gamma correction, so glTF textures have to go through `matchSceneColors()` or they come out nearly black.
- The game draws at the screen's own pixel ratio (up to 2) and `tuneSharpness()` lowers it if frames take too long.

## Key constants

See the top of the `<script>` block in `index.html`:

- `BLOCK` — size of one grid cell.
- `COLS`, `ROWS` — horizontal grid dimensions.
- `LAYERS` — total vertical layers (including sky and bedrock).
- `SKY = 0`, `SURFACE = 1`, `BEDROCK_LAYER = LAYERS - 1`.
- `OVERHEAD_MIN/MAX`, `CHASE_MIN/MAX` — zoom range of the overhead and third person views.
- `MOVE_TICKS` — ticks the wombat takes to walk one cell.
- `LEVELS` — items, thieves, and rocks for each level.

## Testing

### Syntax check

Extract the inline JavaScript and run Node's syntax checker:

```bash
mkdir -p temp
python3 - <<'PY'
import re
with open('index.html') as f:
    html = f.read()
scripts = re.findall(r'<script[^>]*>(.*?)</script>', html, re.DOTALL)
open('temp/burrow_check.js','w').write('\n'.join(scripts))
PY
node --check temp/burrow_check.js
```

### Local server

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

### In the browser console

The game's top-level functions and variables are reachable from the console, so play can be tested much faster than real time: `await startGame()`, press keys with `handleKey('k')`, and step the simulation with `update(1 / 60)`. Call `updateView()`, `updateCamera()`, and `updateUI()` before looking at the screen.

Browsers slow down hidden tabs to a few frames per second. Only judge smoothness in a visible tab.

## Deployment

Copy the game file and the `lib/` and `models/` directories to the live directory:

```bash
cp index.html README.md CLAUDE.md ~/phred.boppers.net/harrys-burrow-3d/
cp -r lib models ~/phred.boppers.net/harrys-burrow-3d/
```

Live URL: https://phred.boppers.net/harrys-burrow-3d/

## Conventions

- Keep the game in one file unless it becomes unwieldy.
- External 3D models (STL/GLB/glTF) live in `models/` and are loaded via STLLoader (`lib/STLLoader.js`) or GLTFLoader; procedural fallbacks are used if a model fails to load.
- No build tools or bundlers.
- When changing mechanics, update this file and `README.md` if the public interface changes.

## Things that are intentionally rough / easy to extend

- The AI wombat uses a simple state machine and can get stuck.
- Harry's project AI is basic and may abandon projects when cubes are scarce.
- Boulders do not damage characters when they land.
- `models/harry/man_bust.obj` (13 MB) is not used by the game.

## Positioning convention

Characters and loose objects always stand on what is below them via `getFloorY(c, r, l)`: on top of the cell if it is still solid (grass), otherwise on the cell's own floor. Use `wombatY()` for the wombats, which hang on the rim when they are over a hole in the grass. Each moving mesh stores its world height in `userData.height` so carried items can be held at mouth level rather than a fixed offset.
