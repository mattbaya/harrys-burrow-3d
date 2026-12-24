# Harry's Burrow 3D

A browser-based digging game built with Three.js. You play as a wombat retrieving items from Harry Baya's BopList while Harry wanders around, falls in holes, and occasionally wanders off.

Play it live at: https://phred.boppers.net/harrys-burrow-3d/

## How to run locally

There is nothing to build, but the game needs a local web server, because browsers block the 3D model files when `index.html` is opened directly:

```bash
cd harrys-burrow-3d
python3 -m http.server 8000
# open http://localhost:8000
```

The 3D models are about 3 MB together. If you start before they have arrived, you play with simple stand-in shapes, and the real wombat and Harry take over as soon as they have loaded.

## How to play

1. Press `Q` to sniff out the nearest item on the BopList. A marker shows through the dirt, and the hint at the bottom of the screen says which keys lead there, such as `3×D · 2×W · 4×K (down)`.
2. Dig your way to it and pick it up with `Space`.
3. Carry it back to Harry. Walking up next to him hands it over.
4. Deliver everything on the list to finish the level. Harry does a little dance, and the next level begins. There are six levels.

If thieves get away with something Harry still needs, the level is lost and you can retry it with the score you started it with.

## Controls

| Key | Action |
|-----|--------|
| `W` / `A` / `S` / `D` or arrows | Walk, or dig sideways when underground. Hold to keep going |
| `K` or `PgDn` | Dig down / go down a layer |
| `I` or `PgUp` | Climb or dig up a layer |
| `Space` | Pick up / drop an item or dirt cube, or shake an item out of a nearby tree |
| `P` | Stash item in pouch / take item out |
| `Shift` + direction | Push a chain of up to 6 rocks, dirt cubes, or found items |
| `V` or the View button | Change the view |
| Scroll wheel or pinch | Zoom, moving on from one view to the next |
| Mouse drag | Look around |
| `H` | Show / hide the key help |
| Follow AI wombat button | Watch the other wombat instead of yours |

| Ability | Effect |
|---------|--------|
| `Q` | Sniff out the nearest item on the list |
| `E` | Drop a cube-shaped poop wall behind you |
| `R` | Call Harry back when he wanders off |

## Views

| View | What you see |
|------|--------------|
| Overhead (the default) | The yard from above. Zoom out to see all of it |
| Third person | From just behind and above the wombat |
| First person | Through the wombat's eyes |

Directions always follow the view: `W` goes the way you are looking. In the third and first person views, `←` and `→` turn you left and right instead of walking sideways.

When the wombat is underground, everything above it turns see-through in the overhead and third person views, and its own tunnels show up as bright paths. In first person the tunnels are solid, lit by a headlamp.

## Core mechanics

- **Grass layer**: the wombat and Harry start on the grass and can walk around without digging.
- **Moving**: wombats always go nose first. Yours turns before it sets off and tips onto its nose or its tail to go straight down or up. Its feet leave prints that point the way it went and fade after 5 seconds.
- **Digging**: press `K` to dig down. Dirt sprays out behind the wombat. Each full block is made of 1/4-size cubes, and digging one throws out 4 small dirt cubes: onto the grass around the hole, or behind you in a tunnel.
- **Stacking dirt**: with a dirt cube right in front of its nose, `Space` makes the wombat pick it up, and `Space` again puts it down in front of it. Put several in the same spot to stack them; 8 fit, two high.
- **Climbing**: wombats grip the walls, so you never fall down a shaft and can always climb or dig back up.
- **Items**: retrieve the objects on Harry's BopList and bring them back to him. He takes only one of each and turns down spares.
- **Pouch**: wombats can stash one item in their pouch, so you can carry two items at once.
- **Pushing**: hold `Shift` + direction to push a chain of up to 6 rocks, dirt cubes, or found items. Boulders and poop walls stop the chain.
- **Harry**: he gets bored and walks around, but also picks his own projects — building towers, building ramps, chasing the AI wombat, or just wandering. He is not very aware and can fall into holes, and he can't get out by himself: the marker and hint lead you to him, and bumping into him boosts him back up. Fill in your holes, or wall them off with dirt cubes, to keep him safe.
- **Filling holes**: drop or push a dirt cube into a dug surface hole to patch it.
- **Thieves**: from level 2 on, Harry sometimes leaves the yard and animals come for whatever you have dug up and left lying around. Get right next to a thief to chase it off (+25 points). They flee when Harry comes back, so press `R` to call him, or slow them down with poop walls.
- **Trees**: some items are caught in trees. Stand near the trunk and press `Space` to shake them loose.
- **Rocks, boulders, and poop**: they all fall when you dig out everything underneath them. Boulders are 2×2 and cannot be pushed.
- **AI wombat**: a second autonomous wombat roams the map collecting rocks and occasionally dropping blue poop walls that only it can move.

## Deployment

The live version is deployed by copying the game file and the three small model files:

```bash
cp index.html README.md CLAUDE.md ~/phred.boppers.net/harrys-burrow-3d/
mkdir -p ~/phred.boppers.net/harrys-burrow-3d/models
cp models/*.glb ~/phred.boppers.net/harrys-burrow-3d/models/
```

No build step is required.

## Tech notes

- Single-file HTML/CSS/JS using Three.js loaded from a CDN.
- No external build tools or bundlers.
- Models: the game loads `models/harry.glb`, `models/tree.glb`, and `models/wombat.glb`. They are small versions of the full-size originals in `models/harry/`, `models/tree/`, and `models/wombat/` (112 MB), which the game itself does not use. Harry and the wombat have joints, so the game can make them walk.
- Rocks, dirt cubes, items, boulders, and poop walls are procedural.
- All sounds are synthesized in the browser.

### Remaking the small models

Only needed if you change one of the originals or want more or less detail. It takes a few minutes and needs Node 20 or later and `cwebp` (`brew install webp`):

```bash
node tools/slim-models.mjs            # all three
node tools/slim-models.mjs harry      # or just one: wombat, harry, or tree
```

## Credits

- Harry: [Old Man_Cartoon Character with 2K Textures](https://sketchfab.com/3d-models/old-man-cartoon-character-with-2k-textures-94cb68f430f547e4b1e69d90c82d9ef0) by aymanalkady, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Simplified and given joints for this game.
- Trees: [Island Tree 02](https://polyhaven.com/a/island_tree_02) by Rob Tuytel and Rico Cilliers, Poly Haven, CC0. Simplified for this game.
