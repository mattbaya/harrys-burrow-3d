# Harry's Burrow 3D

A browser-based digging game built with Three.js. You play as a wombat retrieving items from Harry Baya's BopList while Harry wanders around, falls in holes, and occasionally wanders off. Three pigs that build castles, a family of pandas, beavers, squirrels, and fish share the yard with you.

Play it live at: https://phred.boppers.net/harrys-burrow-3d/

## How to run locally

There is nothing to build, but the game needs a local web server, because browsers block the 3D model files when `index.html` is opened directly:

```bash
cd harrys-burrow-3d
python3 -m http.server 8000
# open http://localhost:8000
```

The 3D models are about 3 MB together. If you start before they have arrived, the game waits a few seconds for the trees. For the rest you play with simple stand-in shapes, and the real wombat and Harry take over as soon as they have loaded.

## How to play

1. Walk about: the wombat smells anything on the BopList that is buried within three blocks of it, down as well as sideways. It then shows through the dirt, at the bottom of a golden shaft that marks where to dig, with one frame for each block down. It stays golden for as long as there is dirt over it. **When you have dug it free it glows green**: press `Space` to grab it. (Right next to it, `Space` also pulls it out through the last bit of dirt.) Press `Q` to sniff out the nearest item from anywhere in the yard; after that your nose needs a minute's rest. The hint at the bottom of the screen says which keys lead there, such as `3×D · 2×W · 4×K (down)`. When you get down to the depth where it lies, you hear three notes, and the hint starts with "🎯 Right depth!": from there on, dig sideways. Your nose also points to things that already lie about in the open.
2. Dig your way to it and pick it up with `Space`.
3. Drag it back to Harry. Walking up next to him hands it over, and he keeps it in his hand until you bring him the next thing.
4. Deliver everything on the list to finish the level. Harry does a little dance, your wombat comes and dances along, and the next level begins. After level 8 it goes on for as long as you like, faster and faster.

If a thief gets out of the yard with something Harry still needs, and there is no other one left, the level is lost. You can retry it with the score you started it with.

## Controls

| Key | Action |
|-----|--------|
| `W` / `A` / `S` / `D` or arrows | Walk, or dig sideways when underground. Hold to keep going |
| `K` or `PgDn` | Dig down / go down a layer |
| `I` or `PgUp` | Climb or dig up a layer |
| `Space` | Pick up / drop an item or dirt cube, or shake an item out of a nearby tree. A thing that you have dug free and can reach glows green. Things always come before dirt, also when one is still stuck in the earth next to you or you have a dirt cube in your mouth |
| `P` | Stash item in pouch / take item out |
| `Shift` + direction | Push a chain of up to 6 rocks, dirt cubes, or found items |
| `V` or the View button | Change the view |
| Scroll wheel or pinch | Zoom, moving on from one view to the next |
| Mouse drag | Look around |
| `H` | Show / hide the key help |
| Follow a pig button | Watch one of the pigs instead of your wombat |

| Ability | Effect |
|---------|--------|
| `Q` | Sniff out the nearest item on the list, however far away. It then shows through the dirt. Works once a minute, and every 20 seconds from level 7 on |
| `E` | Drop a cube-shaped poop wall behind you |
| `B` | Build a raft from logs, at the edge of the water |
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
- **Stacking dirt**: with a dirt cube right in front of its nose or at its own feet, `Space` makes the wombat pick it up, and `Space` again puts it down in front of it, or at its own feet where there is no room. Put several in the same spot to stack them; 8 fit, two high.
- **Pits**: walk over an open hole and you fall to the bottom of it, on the grass and in tunnels. When you climb or dig down with `K` or `I`, you grip the walls, so you can always climb or dig back up.
- **Items**: retrieve the objects on Harry's BopList and bring them back to him. There are 22 kinds, from a Pre-USB mouse and an Apple /// to a 300 Baud Acoustic Coupler Modem, a Button Making Machine, and a Cuban Sandwich. Your wombat holds a thing by its cord and drags it along behind. Harry takes only one of each, and only while he is around. The clipboard in his hand shows the same list as the screen, with a tick at everything he has.
- **Pouch**: wombats can stash one item in their pouch, so you can carry two items at once.
- **Pushing**: walk into a single rock to roll it along, or hold `Shift` + direction to push a chain of up to 6 rocks, dirt cubes, or found items. Boulders, somebody else's poop, trees, and bamboo stop the chain.
- **Pushing dirt**: walk through loose dirt and you push it along in front of you. It gathers into a cube of 8, and what is over goes off to the sides. It never goes on top of a thing, and `Space` still takes things before dirt. Pushed into water it turns into solid ground: one block, or two for a full cube of 8. The beavers don't like that at all, and come at once to dig it out.
- **Harry**: he gets bored and walks around, but also picks his own projects — building towers, building ramps, chasing a pig, or just wandering. He is not very aware and can fall into holes, and he can't get out by himself: the marker and hint lead you to him, and bumping into him boosts him back up. Fill in your holes to keep him safe. When he goes for a walk (from level 6 on), he walks to the edge of the yard and out over it, and comes back in over any edge that isn't panda land or a little island. On levels 7 and 8 he goes less often: he stays for 70 to 100 seconds in between, instead of 25 to 45.
- **Eight yards**: each one is bigger than the one before, and somebody or something new comes with it. A screen before the level says who it is and what they do.

  | Level | Yard | Bedrock | List | New |
  |---|---|---|---|---|
  | 1 Front Yard | 15×15 | 4 down | 3 (2 on the grass, 1 one level down) | just you and Harry |
  | 2 The Garden | 18×16 | 5 down | 3 | the pigs |
  | 3 Under the Porch | 21×18 | 5 down | 4 | things in trees, spares, more boulders |
  | 4 The Old Oaks | 23×19 | 5 down | 4 | the squirrels |
  | 5 Down the Gully | 25×20 | 6 down | 5 | the beavers, fish, and water |
  | 6 The Back Fence | 27×21 | 6 down | 5 | Harry goes for walks, and the thieves come |
  | 7 The Bamboo Grove | 29×22 | 7 down | 5 | the pandas, bamboo, and ramps |
  | 8 The Whole Yard | 32×24 | 8 down | 6 | the Tasmanian devil, and everybody at once |

  From level 2 on, one thing always lies on the grass. You can start on any of these eight levels: pick one on the first screen. `?level=5` at the end of the address picks it for you, and that works for later levels too, like `?level=12`. Progress is not saved: when you reload the page, level 1 is picked again, or the level in the address.
- **After level 8** the game goes on: level 9, 10, and so on, each a new yard as big as the last one, with everybody in it and six other things on the list. There is no last level.
- **Faster and faster**: from level 8 on, every level goes 20% faster: 1.2 times the usual speed on level 8, 1.4 times on level 9, up to twice the speed on level 12 and after. That goes for the whole game, your wombat too, so all the times in this text get shorter by as much. The countdowns on the screen show real seconds. However fast it goes, a short tap on a key is still one step.
- **Going home**: when Harry has everything on his list, he walks to the edge of the yard, and only there is the level won. If wide water, holes, bamboo, logs, or a rock keep him in, he walks up to it and waits. The marker and the hint show where, and how many logs it takes: build a bridge or a ramp, fill it up with dirt, or clear the way. He can't jump down more than 1 block, so where a ramp takes him up higher than that, he needs one on the other side as well. Dirt walls he kicks down himself. From level 7 on he waits for a minute at most: then he climbs over the bamboo or swims across the water by himself. A ramp or a bridge gets him home sooner. Holes, logs, and rocks he still leaves to you.
- **Harry swims**: up to 2 blocks of water in a row. If there is more ahead of him, he turns round. Only his head stays out of the water, and he moves at a quarter of his usual speed. Once he is out he stands and drips for 10 seconds. While he swims, the beavers go for what he has in his hand, and only for that: they carry it to their dam, and it is on his list again. Touch the beaver to make it let go, or fetch it from the dam. After that they leave him alone for a minute, and for three minutes he won't go for a swim with something in his hand. If they rob him on his way home, he puts the next thing in his pocket, where they can't get at it.
- **Rafts**: take a log to the edge of the water and press `B`. A raft takes 2 wooden or 6 bamboo logs. Push Harry onto it, climb on, and steer with the walking keys; walk off onto the bank, and he comes along, dry. Be quick: after 10 seconds on the water the beavers come for the raft, and once they gnaw at it, it sinks in 5 seconds. Then you both wash up on the shore farthest from their dam, soaked and stunned for 10 seconds, and what Harry had in his hand is on the dam. Water that runs into a hole he is stuck in lifts him out.
- **Harry builds too**: when he is bored and there are bamboo logs about, he carries them off one by one and makes a bridge or a ramp. He also takes them out of dams, but never the last one.
- **Filling holes**: drop or push a dirt cube into a dug surface hole to patch it. The pandas do it too.
- **Pandas**: two pandas live in the yard. They stroll about, rest, sit down to eat bamboo, and push loose dirt cubes back into open holes. If they close one while you are underground, dig your way up with `I`. As long as they have no land of their own, they drag what you have dug up and left lying on the grass to an open hole and bury it again. Get right next to a panda with something and it lets go. They walk through bamboo as if it wasn't there. Pandas can swim, so water doesn't stop them.
- **Bamboo**: a few plants grow in every yard with pandas, and they plant more. Its roots go all the way down to the bedrock, so nobody but a panda gets through by walking or digging. You can climb over it on a log. It grows 20% of a block every minute, until it is 3 blocks tall; the pandas eat some of that again. Plants next to each other, also corner to corner, grow together into a thick wall. It gets low where you would not see your wombat for it.
- **Bamboo logs**: a stalk that a beaver gnaws through leaves a log for every block of its height. They are as good as wooden ones for dams, bridges, ramps, and walls, but the pandas want them back. Every now and then one comes to take a bamboo log away, also out of a dam or something you have built, and plants it again or eats it. They leave it alone while you are close by.
- **Beavers**: three beavers gnaw down the trees, and bamboo too, and cut them into logs. They build their first dam just a few blocks from the edge, and then dig a ditch from there to the edge. Later dams can be anywhere. When it is through, water comes in. Then they dig all round the dam, to make it an island. When they have done that, two young beavers come out and go off to build a dam of their own, up to four colonies in the biggest yard. The old ones dig the banks away and build more dams, for a bigger pond. Earth or dirt cubes that you hold the water back with, they dig out again. Where they gnaw a gap in a panda fence, the land behind it is free again. When their pond comes close to a building, they dig a moat round it. With water on all sides it falls apart: its dirt floats to the bank, and leaves only water where it stood; what was in it ends up on the grass. That works with a moat that you dig yourself, too. Beavers leave their poop on the bank near the dam, with bits of stick and leaves in it. Pigs and Harry don't build a bridge where it stinks; you still can.
- **Water**: it fills every open block beside or below it, also your tunnels. Beavers and pandas swim across, beavers twice as fast as they walk, and Harry a little way. If it reaches you, it washes you ashore. Harry's things float: whatever lies in the ground right next to water, buried or not, washes out and drifts up to the top. There a beaver takes it to the dam, or you take it out from the bank with `Space`. What nobody fetches within 45 seconds is washed ashore. Fill a block up with a dirt cube, or drop poop in it, to hold the water back; in a tunnel it takes at least 6 dirt cubes. Beavers clear dirt away again after a while, but not poop. You can't close the place where it comes in; only the pandas can, on their own land.
- **Fish**: they turn up in a pond of more than 10 blocks that is at least 3 blocks wide both ways somewhere. One also comes when something you have found lies right beside the water, or has been floating for 20 seconds without a beaver coming for it, and puts it on top of the beavers' dam. Stand next to the dam and press `Space` to take it off the logs; if there is water between, lay a bridge or fill it up with dirt. Fish and beavers pick a piece of dam that is at most 2 blocks of water away from you, and if there is none, they leave the thing on a bank. Get right next to a fish or a beaver that carries something and it lets go. Beavers eat fish, but not one that is carrying something.
- **Logs**: `Space` takes a log from a pile, a dam, a bridge, or a ramp (a thing that lies on top of the logs comes first), and `Space` again lays it down in front of you: on water or a hole for a bridge, against bamboo for a ramp, or on the grass, where two or more on a pile make a wall. When you take the last log of a piece of dam at the water, it bursts.
- **Bridges and ramps**: each takes 3 bamboo logs, or 1 wooden one, which gets split in three. Before that nobody can use it, and when one log is taken out of it, it needs a new one. A ramp stands on the block in front of the bamboo and goes 2 blocks up, so taller bamboo takes two ramps, one on top of the other. Loose dirt in the place for a ramp doesn't matter: your log flattens it. Bamboo with a ramp on it doesn't grow, and nobody eats or gnaws it. Your wombat can climb down the far side by itself. Beavers take bridges and ramps for spare logs, and pandas want the bamboo in a bridge back, but not while you or Harry are close by, or on the far side of the fence.
- **Pandas hate ramps**: when they find one on their bamboo, whoever built it, they take it apart log by log. They stack the logs in a corner of their land, up to 4 on a pile, or along the fence as near to a corner as they can when there is no room (as long as they have no land, in a corner of the yard). They leave a ramp alone for a minute after you have put a log in it, while somebody is close to it, while you are behind the fence, and while Harry is on his way home. Once you are over the fence, you can take logs from their stack. If something Harry needs is on their land and you can't get at a single log, he finds two for you after 20 seconds.
- **Panda land**: the pandas are playing a slow game of Qix for the yard. First they plant a bamboo fence from edge to edge, and what is behind it is theirs: it turns dark green, and nobody gets in without a ramp. After that they add to it in squares of 3×3 blocks, with bamboo round them, and clear away the bamboo that ends up in the middle. The panel shows how much they own. They never fence anybody in, and always leave you part of the yard. Harry's things that end up on their land stay there, and the pandas carry off whatever you have dug up and left lying on the grass, to keep it there too. Climb over a ramp to get it back. Your wombat gets out again by itself. Water on their land they fill in with dirt, block by block, a whole pond if need be; the beavers then start again somewhere else.
- **Panda babies**: the first comes when the two pandas bump into each other. When they own 30% of the yard there is another one, and then one more for every further 10%. A baby is grown up after 4 minutes, and works on the fences like the others.
- **Thieves**: from level 6 on, Harry sometimes leaves the yard. Once he has been given the first thing on his list, the pandas are tempted while he is gone, and kangaroos, emus, and Tasmanian devils come in from outside for whatever you have dug up and left lying around. When one is off with something Harry still needs, the marker and the hint lead you to it. Get right next to a thief to make it drop its loot (+25 points). They give up when Harry comes back, so press `R` to call him, or keep them out with poop: they can't get through it.
- **Trees**: some items are caught in trees. Stand near the trunk, or right under the item, and press `Space` to shake it loose. Their roots go two levels down, and no wombat gets through those. A tree that a beaver fells leaves a stump and drops 3 acorns. Beavers dig stumps out for the wood; one that is left alone for 4 minutes grows again.
- **Squirrels**: they live in the trees, and climb over walls and bamboo, but they can't cross water. They bury the acorns that fall, always where a tree can grow, and best of all near water. After a minute a sprout comes up, but only if all eight blocks around it are open; otherwise it waits until they are. It starts out at a fifth of the size of a tree, and gets a fifth bigger every minute, or every half minute with water within 3 blocks. When it is full-grown, a new squirrel moves in, up to 10 in one yard. From three quarters of its full size on, beavers may fell it. The acorns of a tree that a beaver has felled come first: all the squirrels fetch and bury those at twice their usual speed. With 12 trees in the yard (fewer in a small one), the squirrels eat the other acorns instead. Trees that the pandas have fenced in don't take the yard's places: the squirrels carry acorns over the bamboo, and go on planting outside until at least half of those trees stand there. With fewer than 4 trees left outside, they also make do with a tighter spot, but never one that would block a way.
- **Flying acorns**: whoever comes within two blocks of a squirrel's tree may get an acorn thrown at them: you, Harry, pigs, beavers, pandas, and thieves. A beaver that is after the tree gets it first. A hit leaves them seeing stars for 10 seconds. The squirrel aims at where you are, so keep moving. Each squirrel throws at most once every 40 seconds, and whoever was hit is left alone for a while after that. The acorns stay on the ground, for any squirrel to plant. If one hits Harry while he has something in his hand, the squirrel comes down, snatches it, and puts it on top of a tree far away from him. It is back on his list then: shake it out of the tree and bring it to him again. Get right next to the squirrel on its way there, and it lets go. On his way home Harry falls for that only once.
- **Rocks, boulders, and poop**: they all fall when you dig out everything underneath them, and rocks and boulders squash poop that they land on. All poop stinks: you can see it, and nobody gets through a block with poop in it except the kind of animal that left it. That kind can walk into it to push it along. Dig the ground away under it and it drops, like a rock. Boulders are 2×2 and cannot be pushed.
- **The pigs**: three muddy pigs roam the yard, and they love to build, all three on the same thing. They carry rocks that you have brought up to their corner of the yard, and shove your poop walls around. When they get bored they build little pyramids out of dirt, or wall Harry in. Leave them alone and they get more ambitious: after a few pyramids comes a shed, then a home, and in the end castles. Pigs always work in teams of three. With every castle come six more, up to 21 in the biggest yard: three that live in it, and three that go and build something of their own. Pigs can't swim, but water in their way doesn't stop them for long: they fetch logs and build a bridge, or dig up some lawn and fill the water in. Over bamboo they build ramps. Walk into a wall, a pyramid, or a building that isn't finished to knock that part down. If you leave Harry walled in, he has enough of it after a while and kicks the wall down himself. If poop boxes Harry in and you can't get to him, he holds his nose and climbs out over it after a minute, or right away where nobody could dig him out.
- **How pigs dig**: a block takes them 5 seconds, but loose dirt they take at once, so they look for that first. The rest comes out of a trench round the building: 2 deep, with 2 blocks of grass in between, and a crossing one block wide in the middle of each side.
- **Pink poop**: pigs leave it all over the lawn, never within 2 blocks of a building, and best of all right beside Harry. Pieces next to each other join up into a little wall. Only pigs get through it, so it can box Harry in. To free him, dig the ground away below him, two blocks deep, push him along the tunnel, and bring him up through another hole. (Your wombat digs on ahead of him as it pushes.)
- **Pig noses**: pigs notice what lies in the ground within 3 blocks of them, and now and then one sniffs out something further off, up to 9 blocks. They dig it up and keep it, in a building if they have one.
- **Finished buildings**: sheds, homes, and castles are like huge stones. Nobody can knock them down or push them. But dig away at least half of the ground right under one, get out from below, and it caves in to a pile of loose dirt. It stays up for as long as you or Harry are right under it, and for good if there is a boulder below. When a finished building is destroyed, all the pigs in the yard drop what they are doing and put it up again, at twice their usual speed and with the dirt that lies about; if the place is under water, they do it somewhere else. One that is knocked down while they are building it, its own team puts up again.
- **Life in a castle**: the three pigs that live there add up to three more levels to it, take a nap inside now and then, and fill in the ground again that you have dug away under it, but not while you are near. And they go out for things to put on top of its towers: on the grass, in the trees, on panda land, and straight out of a panda's mouth. Get right next to a pig on the way and it drops what it has. To get something out of a building, bring it down: everything lands on the grass. `Q` smells what is in there too, and the hint tells you which building to dig under.
- **Pandas against pigs**: pandas climb over walls and buildings. Once they have some land they rob the pigs, on the way or from the top of a tower, and take the loot home.

## Deployment

Back up what is there, then copy the game file, the notes, `.htaccess`, and the three small model files. Run this on the web server, in an up-to-date clone (`git pull --ff-only`):

```bash
live=~/phred.boppers.net/harrys-burrow-3d
cp -a "$live" ~/harrys-burrow-3d-backup-$(date +%Y%m%d-%H%M%S)
mkdir -p "$live/models"
cp -p models/*.glb "$live/models/"
cp README.md CLAUDE.md index.html .htaccess "$live/"
```

Then check that the site serves exactly what is in the clone. No output means that all is well:

```bash
url=https://phred.boppers.net/harrys-burrow-3d
for f in index.html models/harry.glb models/tree.glb models/wombat.glb; do
  curl -fsS "$url/$f" | cmp - "$f"
done
```

To go back to an older version, copy the files from its backup over the live ones.

`.htaccess` makes browsers ask on every visit whether a file has changed (`Cache-Control: no-cache`), so players get a new version right away. What hasn't changed isn't downloaded again; `cp -p` keeps the dates of the models, because a new date counts as a change. Only somebody who last played before 27 December 2026 may need one hard refresh (Ctrl+Shift+R, or Cmd+Shift+R on a Mac).

No build step is required.

## Tech notes

- Single-file HTML/CSS/JS using Three.js loaded from a CDN.
- No external build tools or bundlers.
- Models: the game loads `models/harry.glb`, `models/tree.glb`, and `models/wombat.glb`. They are small versions of the full-size originals in `models/harry/`, `models/tree/`, and `models/wombat/` (112 MB), which the game itself does not use. Harry and the wombat have joints, so the game can make them walk.
- Everything else is made in code: Harry's things, the pandas and the other animals, bamboo, rocks, boulders, and dirt.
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
