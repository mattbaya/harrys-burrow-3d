# Harry's Burrow 3D — Agent Notes

This directory is a standalone mini-repo for the Harry's Burrow 3D browser game. It is intentionally separate from the main `phred-agent` codebase.

## File layout

```
harrys-burrow-3d/
├── index.html         # entire game (HTML, CSS, Three.js code)
├── models/*.glb       # the three small model files the game loads (3 MB)
├── models/*/          # their full-size originals (112 MB), only read by tools/slim-models.mjs
├── tools/             # makes the small model files from the originals (Node, no dependencies)
├── lib/STLLoader.js   # not used any more
├── README.md          # human-facing quick start and rules
└── CLAUDE.md          # this file
```

## Architecture

- Single-file game using Three.js r128 (loaded from CDN), plus GLTFLoader for the models.
- Grid-based world. Cells are `(c, r, l)`: column, row, layer.
  - `l = 0` — sky layer: standing on the grass (walkable without digging)
  - `l = 1` — surface grass blocks (diggable); the top of the grass is at `y = 0`
  - `l = 2..BEDROCK_LAYER - 1` — dirt layers
  - `l = BEDROCK_LAYER` — bedrock floor, 4 to 8 levels down
- Characters and items on the grass are in the sky layer. Rocks, dirt cubes, and poop on the grass are in the surface layer, on top of the solid block there.
- The simulation (`update`) runs in fixed 1/60 s steps, separate from drawing, so game speed does not depend on the frame rate. Timers counted in ticks are in 60ths of a second. On the fast levels more of these steps are played per second (`gameSpeed()`), so a step stays the same and nothing else has to know about it.
- The player (wombat), Harry, the pandas, thieves, and the AI wombat live on the grid. Their cell changes at once and their mesh catches up by walking there. Loose objects glide.
- The wombat, Harry, and trees are loaded from `models/*.glb`; everything else (items, pandas and other animals, bamboo, rocks, dirt cubes, boulders, poop walls) is procedural.

### Levels

- `LEVELS` says everything about a level: size and depth (`cols`, `rows`, `deep`), what is on the list and where it is (`surface`, `hanging`, `buried`, `spares`), who lives there (`pigs`, `squirrels`, `beavers`, `pandas`, `thieves`), and the screen before it (`intro`).
- `COLS`, `ROWS`, `LAYERS`, and `BEDROCK_LAYER` belong to the level that is being played. `setYard()` changes them, makes the ground anew, and scales the limits that depend on how much room there is (`MIN_YARD`, `POND_MAX`, `MAX_PIGS`, and so on). Never work anything out from them once and for all at the top of the script.
- Any kind of animal may be missing. Without pigs `aiWombat` is an empty object, so check `aiWombat.mesh`. The rows of the panel are hidden for whoever isn't there.
- `enterLevel()` builds the yard and then shows the screen over it (`showIntro()`, `state` is `'intro'`). `portrait()` takes the pictures with the game's own shapes. When somebody or something new is added to the game, give it an `intro`.
- What lies on the grass at the start is `untouched` until your wombat has had it, or Harry would collect it himself.
- There is no last level. After the ones in `LEVELS` (`YARDS` of them), `levelAt(idx)` makes more, as copies of the last one with another name (`FAR_YARDS`) and other things on the list, and adds them to `LEVELS`. Use `levelAt()` for a level that may not have been made yet.
- From level 8 on the whole game goes faster, `SPEED_UP` more on each level, up to `TOP_SPEED` (`speedOf()`, `gameSpeed()`). Your wombat goes faster along with everybody, so the chances stay as they are. Harry's dance is always at the usual speed. A countdown on the screen goes through `secondsLeft()`, which turns seconds of the game into real ones. `since` in `heldMoves` makes a short tap one step there, because a step is over before the key is up.
- The level to start on is picked on the first screen (`#levelPick`, radio buttons made from `LEVELS`; `pickLevel()` sets `firstLevel`). `?level=5` in the address picks one beforehand, also one without a button, like 12. `showOverlay()` hides the choice on every other screen. Nothing is saved between visits.
- `nose`, `stays`, and `waits` keep the yards from level 7 on from taking too long: how soon your wombat can sniff again (`NOSE_REST` elsewhere), how long Harry stays between two walks (`HARRY_STAYS`), and after how much waiting he gets over bamboo and wide water by himself on his way home (never elsewhere). Without them a game there that has gone on for a while takes two to four times as long.

### Terrain rendering

- Each layer is one merged mesh (`getLayerMesh`, `buildLayer`) holding only the faces that touch open space, plus a "cap" mesh with the tops that are covered by the layer above. Never add one mesh per block.
- Change cells with `setTile()`: it marks the affected layers dirty, and `updateView()` rebuilds them on the next frame.
- `updateView()` does the see-through effect. In the overhead and third person views, layers above the wombat fade to `OPACITY_ABOVE`, its own layer to `OPACITY_OWN`, and the caps are darkened so open tunnels stand out as bright paths. On the way out, a cap stays until the layer above it is solid again, or the whole yard would turn to glass for a moment. Loose objects above it are hidden; Harry, the animals, bamboo, the AI wombat, and trees above it are faded (`fadeFigure()`). In first person everything is solid, lit by `lamp`.
- Anything new that can stand above the wombat needs the same treatment, or it will hide the wombat. All dirt cubes share one material, so one that stands between the camera and the wombat borrows one of the `glassCubeMats`, from nearly solid to nearly clear (`updateGlassCubes()`). It clears quickly and comes back slowly, so that cubes flying past don't flicker.
- The wombats are drawn after the see-through layers (`renderOrder = 20`).
- Your own wombat is as brown as a beaver, so it has light of its own to tell it by: `goldenEdge()` along its outline, `groundGlow()` under its feet (it hangs on the shadow, `blob`), and the `lamp` at `WOMBAT_LIGHT`, which in first person is the headlamp. A strong lamp turns the fur orange.
- A buried item is invisible until its own cell is dug (`revealItems()`). What the wombat smells shows through the dirt: `followNose()` marks wanted items within `NOSE` blocks as `smelled`, and `Q` does it from any distance. `drawNose()` draws those once more in a scene of their own (`noseScene`), after the finished picture and with an empty depth buffer, each with a shaft from the wombat's layer down to it. Only the far walls of the shaft are drawn, and dark, or it looks like a tower on the grass. `noseMask` keeps the wombat in front. Found items that lie in the ground are drawn that way too, until they are picked up.

### Views and camera

- `viewMode` is `'overhead'`, `'third'`, or `'first'`; change it with `setView()`. `V`, the View button, and `zoomView()` (scroll wheel) all go through it.
- `updateCamera()` places the camera. `cameraAngle` is shared by all views, and each view has its own distance and pitch.
- Movement keys are relative to the view: `getCameraRelativeMove()`. A held key keeps its grid direction when the game turns the camera, and turns along when the player does (`steerHeldKeys()`).
- In first person underground, the camera sits at the back of the cell (`eyeBack`) so walls, floor, and roof are visible, and the wombat's own mesh is hidden. So is an animal or the AI wombat while the camera is inside it.
- Following the AI wombat only works in the overhead view.
- `#message` must not cover the panels at the sides: it is never wider than the gap between them, and in windows narrower than 900 px it moves down to just above the hint.
- When the list is done, `joinHarry()` brings your wombat up beside him, and `danceWombat()` lets it dance along.
- When the list is done, `isShowtime()` is true and every view shows Harry's dance from the front (`shownView()`). Use `shownView()` for anything that depends on what is on screen, and `viewMode` for what the player chose. Until the dance is over, zooming and the view buttons do nothing.

### Walking

- Both wombats move with `walkWombat()`: set the new cell, call `startWalk()` (or `moveWombatTo()`), and it does the rest. **A wombat always goes nose first.** It turns, or tips its nose down or up (`pitch`), before it sets off, so never move its mesh directly.
- `poseWombat()` swings the legs by the ground covered, never by time, so the feet don't slide. The same goes for Harry in `poseHarry()`.
- Each time a foot comes down, `leavePrint()` puts a print on the surface under it: floor, wall, or roof. Prints point the way the wombat went and last `PRINT_TICKS`.
- Move Harry with `sendHarry()`. His cell changes at once; `walkHarry()` turns him, walks him there, and only then lets him fall (`settleHarry()` waits while `harry.walking`). If you push him over a hole, your wombat stops at the edge until he is down. When he is boosted out of a hole he goes up first and across second. On his own errands he goes round everything he would tread on (`harryMoveToward()`).
- Harry's list and the dirt cube he carries hang on his forearms (`setHarryModel()`, `holdCube()`). `writeBoplist()` paints the list on his clipboard; call it whenever `boplist` changes.
- With the last thing on his list Harry isn't done yet: `harry.homeward` is set, and `goHome()` walks him to the edge of the yard. `wayHome()` finds the easiest way, and `inHarrysWay()` says what every cell costs him. The first thing on it that he can't pass is `harry.trouble`; the hint, the marker, and the player deal with that. It depends on where he comes from (`from`), for ramps have a direction, and on how far he has swum (`SWIM_MAX`), so `wayHome()` keeps every cell once for each number of water blocks in a row. He keeps two cells away from bamboo, to leave room for the ramp, and doesn't go up before he can get down again. What nobody can move (a tree, a boulder, a building) he squeezes past if there is no other way at all, and if there is no log in the whole yard he finds one, so he always gets out. The pandas plant and reclaim nothing in the meantime. At the edge `finishLevel()` sets `levelcomplete`. `harry.waited` counts how long he has stood in front of trouble. Once `homeAlone()`, bamboo, drops, and wide water don't stop him any more, and `harryFloor()` keeps him on top of the bamboo, for `getFloorY()` only knows bamboo that has a ramp.
- `celebrate()` replaces `update()` while `state` is `'levelcomplete'`: everyone finishes their step, `danceHarry()` runs for `DANCE_TICKS`, and then the next level starts.
- Harry swims on the grass layer (`swimsAt()`, `harry.l` stays `SKY`). `canHarryWanderTo()` lets him go `SWIM_MAX` blocks out, and `harryProjectTick()` turns him round. For a way that he plans, `harrySwims()` keeps him near the bank. `walkHarry()` slows him down (`SWIM_PACE`) and sinks him (`SWIM_DEEP`); `harry.wet` turns into `soggyUntil` once he is out, and `updateHarry()` waits for that. `eyeHarry()` sends two beavers after what is in his hand while `harryInWater()`, `planRob()` is their job, and `robbed` is the minute's rest. `scared` keeps him out of the water with a thing in his hand, and `wary` keeps the beavers from robbing him over and over on his way home, or he would never get there. `wayHome()` counts the time that he stands dripping (`DRIP_COST`). `takeGift()` is the only way to take a thing off him: it unticks the list and calls off the way home.
- His project `logs` (`planLogWork()`, `workWithLogs()`): `harry.site` is what he works on and `harry.log` what he has on his shoulder. Drop it with `dropHarrysLog()` when he leaves. `fresh` on a pile, bridge, or ramp keeps beavers, or beavers and pandas, off it for a while.
- With reduced motion turned on (`calmMotion`), nobody sways or spins, and the dance is a gentle one.
- All prints are one mesh (`printMesh`) and all flying dirt is one instanced mesh (`clodMesh`), each with a fixed number of slots.

### Shapes made in code

- `solid()` melts any number of coloured primitives into one mesh, so a thing costs one to three draw calls. `decal()` paints a flat picture on a canvas. `box`, `ball`, `tube`, `bend`, and `slab` make the primitives. `piecesAt()` places a group of them that is turned as a whole.
- `SHAPES.<type>()` makes each of Harry's things, and the bamboo. A thing stands on y = 0, has its telling side towards -Z or up, and is held by its cord at `userData.handle` on the +Z side. `createItemMesh()` builds each kind once and then clones it. Every type in `ITEM_CATALOG` needs a shape; a plain box is the fallback. A new type also needs a place in the lists in `LEVELS`, because only the levels after 8 pick from the whole catalog, and a line in `HOLD_LIKE` if Harry should not hold it up flat. `isMany()` decides between "is" and "are" from the words before " of ".
- `ANIMALS.<type>(size)` makes an animal with its feet at the origin and its nose towards +Z. `userData.pose({ stride, effort, sit, chew, dig })` moves its joints. `userData.stride` is the ground it covers in one round of `stride`, so that its feet don't slide.
- Colours lighter than about `#b8b2a4` burn out to white in the sun.

### Carrying and holding

- The wombat drags a thing along by its cord: `carryLoad()` calls `dragAlong()` once a tick, which makes it follow the way the wombat went (`drag.path`), so it never cuts through the earth at a corner. Where there is nothing to lie on it hangs from the wombat's mouth (`restSpot()`). `drawCord()` runs the cord along the flank that you can see. Nothing may turn to earth where the thing is (`draggedThrough()`).
- A dirt cube is carried in the corner of its mouth, so that you can see it from behind.
- In first person `showLoadToWombat()` puts what you carry close to the camera instead, small, so that it never sticks in a wall. What leaves the pouch starts beside the wombat there (`outOfPouch()`), not in its mouth, which is right in front of the lens.
- Harry holds the last thing he was given (`giveToHarry()`, `holdGift()`), in his left hand, or on his back while he carries a dirt cube. `HOLD` and `HOLD_LIKE` say how each kind is held.

### Moving, falling, and stacking

- The wombat grips the walls when it goes up or down (`wombat.grip`). When it walks out over a pit, on the grass or in a tunnel, it falls to the bottom (`walkYourWombat()`). Harry falls too (`settleHarry`), and only the wombat can get him out (`rescueHarry`).
- Rocks, boulders, poop, items, and dirt cubes all fall in `updatePhysics()`. Whatever stands or lies somewhere is held up by the same things (`hasFooting()`): earth, a rock, or a boulder in the cell below.
- `layoutCubes()` piles dirt cubes into the corners of their cell. A cell holds at most `CUBES_PER_CELL`; extras crumble away. Cubes never lie on a rock: they slip down beside it.
- `updatePhysics()` lets the lowest things fall first, so that a pile comes down in one go, and boulders after everything that can hold them up.
- `squash()` removes the poop that a rock lands on, and the poop and dirt cubes that a boulder lands on.
- `glide()` moves every loose thing to its place. What goes over an edge rolls out over the hole first and then drops. A rock lies on one of its faces, `ROCK_HALF` below its middle.
- Nothing can be pushed into Harry, a wombat, a thief, a tree, or bamboo (`canPushObjectTo()`). A panda gets out of the way of a thing that is pushed to where it rests (`shovedInto()`).
- A single rock is pushed by just walking into it (`tryMove()`). One that lies on the grass also rolls on ahead of a wombat that digs along underneath it.
- `itemInReach()` is what `Space` takes, and it includes smelled things that are still in the earth right next to your wombat (`unearth()`). `prizeInReach()` is the same for things on the list only. `readyToGrab()` is that thing once it is dug free (or hangs in a tree): only then is it drawn green (`GREEN`) by `drawNose()` and the beacon. While there is earth over it it stays gold (`GOLD`), also right next to your wombat. `tellReach()` gives a sign both times. What glows green has to be what `Space` takes, and never something that is still covered.
- `tellDepth()` gives the sign at the right depth, and `pointToLoose()` sets `scentItem` to a known thing that lies in the open when nothing else is being tracked.
- `itemInReach()` is what `Space` takes: things Harry still wants before spares, in its own cell, all eight round it, and the ones above and below, also out of a tree. It always comes before dirt. `cubeInReach()` is the same for dirt cubes: the one in front of its nose, or else the one at its own feet. The hint only offers things that Harry still wants. Poop keeps the wombat out of its cell, so it can take a treasure from the next cell when there is poop on top of it.
- A thing in a tree hangs from `tree.hook`, a twig on the outside of the crown on a side picked at random (`createTree()`, `nearestTwig()`). It can be shaken loose from right beside the trunk, or from right under the thing.
- `directionsTo()` writes the hint in an order that works: round a hole in the grass, up onto the grass before anything else if that is where the target is, round bamboo, and down first if a trunk stands over the target. Harry in a hole comes before everything else, and then a thief that is off with something he needs (`robber()`); the marker and `Q` follow the same order.
- A rock that lands on a treasure ends up below it, or nobody could get at it. Things in one cell lie on top of each other, and on top of poop (`cellSpot()`).
- Digging a block makes 4 small dirt cubes (`spawnDigCubes`): onto the grass around the hole at the surface, otherwise behind the wombat and in the dug cell. `sprayDirt()` throws loose dirt out behind the digger; it is only for show.

### Animals

- All poop is in `poopWalls`: yours, the pigs' (`aiOwned`, pink), and the beavers' (`beaver` is their colony). `drawStink()` draws the wisps as one instanced mesh. `wayTo()` and `stepRoundClutter()` first look for a way that doesn't even go past any (`stinksAt()`).
- Everybody who walks about in the yard goes round poop, things, and bamboo if there is a way round (`avoidable()`), and does not walk into anybody (`someoneAt()`). Harry only looks out for the wombats, but a panda steps aside when somebody comes to where it rests (`stepAside()`). The AI wombat and the pandas find their way with `stepRoundClutter()`, Harry with `harryMoveToward()`, and thieves with `wayTo()`.
- Pandas and thieves are the same kind of object (`makeAnimal()`), and all of them move with `sendAnimal()` and `walkAnimal()`: they turn first, then walk nose first at an even pace, and their legs go by the ground covered. Never move their mesh directly. `drawAnimals()` poses and fades them once per picture.
- `planDry()` comes before their other jobs: a panda fills a wet cell on their land with earth, down to the bottom, but not with anybody, a floating thing, or a bridge in it.
- Pandas swim. `pandaMay()` is where one can go, water included (`swimsAt()`); `pandaStays()` is where one can also stop and do something. Use the second for every place where a job is done.
- `growth` of a plant is its height in blocks, up to `BAMBOO_TALL`, at `BAMBOO_RATE`. `userData.grow()` draws it: up to `LEAFY` by morphing, and above that on bare poles. `hidesWombat()` makes it bow down in front of the camera.
- `plantHedge()` works out the thick canes between plants that stand next to each other, when a plant has come or gone, and `drawHedge()` draws them all as one instanced mesh (`hedge`), as high as the plants at both ends. `b.wall` is that height at a plant; it goes down to almost nothing where it would hide the wombat.
- Bamboo logs: `planReclaim()` fetches one (`p.log`), and `planReplant()` plants or eats it.
- Ramps come before every other job: `planDismantle()` takes one log out (`p.stacks`), and `planStack()` puts it on a pile with `stack`, at the best of `stackSpots()`: a corner of `claimed`, or else along the fence. Nobody touches a ramp that is `inUse()`; `RAMP_GRACE` is how long your wombat has to go for the next log. Logs in a stack are out of reach for the yard, so don't count them as logs that somebody could use (`claimedAt()`). `findLogsForYou()` keeps the level winnable when they have them all.
- Bamboo is nothing to a panda: use `pandaAvoids()` for them, not `avoidable()`.
- Two pandas live in the yard of every level with `pandas` (`settlePandas()`). What one is up to is its job: `chooseJob()` picks filling a hole, eating, planting, strolling, or resting, and `workOn()` does it.
- `planFill()` works out backwards from a hole how a loose dirt cube can be pushed in, and `pushOn()` pushes it there cell by cell. They fill one hole at a time, also one with some loose dirt in it, and not the one your wombat needs to get out (`mayFill()`).
- The first time in a level that the two grown-ups are next to each other, `bump()` brings a baby. If they haven't met by chance after `meetWait`, they go and look for each other (`seek()`), and leap over a trench that is in the way (`leapAcross()`). It looks for a whole way first, along the grass and over holes at most two cells wide; if there is none, they live on as before and look again later. A baby that is cut off from its parents sits down and waits (`tagAlong()`). They walk up to the edge, get up and turn first, and land on clear grass if there is any. The baby leaps after its parent the same way, and a panda that is left on a scrap of grass leaps to a bigger piece (`leaveIsland()`).
- Bamboo fills its whole column down to the bedrock (`rootedAt()`, `roots`). `isPassable()` and `isOpenGround()` are false there, and `isOpenGround()` also on panda land; pandas use `isClear()` and `isGrass()` instead, for they go through. `createRoots()` draws the roots, which show only while the camera follows somebody below the grass.
- The pandas fence off the yard (`planFence()`, `planPost()`): out of a number of ways from edge to edge it takes the one that wins the most land for every plant, and they plant it one by one (`PANDA_BUSY` is how fast they walk to it, `PLANTING` how long it takes). Fences may go corner to corner, because nobody walks slantwise. After every plant `claimLand()` gives them all columns your wombat can't get to any more (`claimed`), and `pandaLand()` is drawn dark green. With some land they go on with `planSection()`, squares of `SECTION` cells next to it, and only when there is no room for one with another fence. `thinOut()` clears away bamboo in the middle of their land, or `MAX_BAMBOO` would stop them.
- Every 10% from 30% on (`nextBaby`, `births`) brings a baby (`addBaby()`). It grows for `GROW_UP` seconds, and `growUp()` gives it the shape of an adult. `pandas[0]` and `pandas[1]` are the first two; `n` is which figure one uses.
- What has been lying on the grass for `FOUND_AFTER` seconds a panda drops everything for (`lookRound()`, `planBurial()`, `buryOn()`). With land of their own they take it there (`job.hoard`). Otherwise it drags it to an open hole (`dragBehind()`), lets it fall in, and turns the cell at the bottom back into earth, with the thing in it and `found` false again. While it drags, the thing is in `holding` and `stolen`, as with a thief, so `robber()` leads you to it. `dropJob()` lets go of it.
- **A level must stay winnable**: check that first when you change anything about bamboo or buildings. `withinReach()` finds every cell your wombat can still walk, climb, or dig to. `leavesItFair()` uses it before every plant: nobody gets shut in, `MIN_YARD` columns stay free, and everything on the list stays within reach. What is on panda land stays there, for your wombat can fetch it over a ramp; `throwOut()` only sees to things that are in the bamboo itself. Harry has to stay within reach too: `bringHarryBack()` puts him on ground with at least `ISLAND` cells to walk on when the beavers' water has cut him off.
- `canPlant()` is for the garden (at most `MAX_GARDEN` plants, apart from each other), `canRoot()` for a fence.
- Thieves turn up while Harry is away, but not before he has been given something (`thievesMayCome()`). Pandas in `LEVELS[i].thieves` are the ones that live there: they turn thief only when there is something to steal, and go back to their bamboo when Harry returns. The others come in over the edge.
- Thieves take the shortest way to the nearest loot, and out again (`wayTo()`).
- Harry goes for his walks on foot: `strollOut()` takes him along `wayHome()` and one step over the edge (`harry.out`), and stays home if something is in his way. `bringHarryBack()` lets him in over any edge that is open ground (so not panda land), on the mainland, and not in a pen.
- A level is lost (`checkGameOver()`) only when a thief is out of the yard with the last one of something Harry still needs. What a thief has in its mouth can still be won back.

### Beavers, logs, and water

- Beavers use the same animal code as the pandas (`updateBeavers()`); `beaverJob()` picks what one does next, and `sendBeaver()` moves it, twice as fast in the water. Every beaver belongs to a colony (`colonies`), and its `stream` is their plan: `dams`, `path` (from the first dam to the edge), and `flowing`. The order is: dam, ditch (the cell at the edge last), water, then banks (`POND_MAX`) and more dams (`DAMS_MAX`). `reroute()` finds another way when something stands in the way of the ditch. `planStream()` puts the dam two or three cells from the edge as long as there is no water in the yard, and anywhere after that.
- When the water flows, the island comes first: `ring` is every cell round the first piece of dam that can still become one (`islandRing()`). `checkIsland()` starts a new colony with two young beavers, up to `MAX_COLONIES`; their pond stays smaller (`YOUNG_POND_MAX`).
- The raft (`raft`, one at a time) is a cell of water that counts as ground (`raftAt()` in `hasFooting()`, `swimsAt()`, and `wetAt(c, r, SKY)`). `steerRaft()` moves it with everybody on it, `updateRaft()` places them, `stepOff()` lands them, and `planSink()` is the beavers' job once `RAFT_TIME` is over. `sinkRaft()` uses `farShore()` and `loseGift()`.
- `pushDirt()` is called from `tryMove()`, `roomForDirt()` says how much fits in a cell, and `fillWater()` turns it into earth. Cubes with `heap` are drawn as one tight block. What went into the water is in `hurried` as well as in `plugs`, and beavers do that before anything else, except next to a building site (`bySite()`).
- `plugs` is earth that somebody has put in the water's way. `planUnplug()` digs it out, and dives for piles of dirt cubes in tunnels.
- Fish (`updateFish()`): `findPonds()` looks at the water every two seconds, and `callFish()` lets one in where a thing lies in or beside water without fish. They swim in three dimensions: `f.l` is how deep one is, and `swimRound()` finds its way. `fishWants()` says what they fetch (only what has been found), `fishCells()` from where, and `placeFor()` where it goes: the piece of dam with the least water in front of it (`waterBetween()`, at most `CROSS_MAX` cells), or else a bank that your wombat can walk to. A hungry beaver hunts them (`planHunt()`), but not one that carries something.
- A moat comes before the banks: `planMoat()` picks a building within `MOAT_NEAR` cells of the pond (`stream.moat`), `moatOf()` says which cells round it are still dry, and `moatDigs()` finds the shortest way there from the water. What can't be dug (a tree, a boulder, bamboo) may be at most a quarter of the ring. No new moat starts when the grass is more than `MOAT_SHARE` water.
- Things float: `floatUp()` washes a thing out of the earth next to water, also one that hasn't been found yet, and lets it drift up to the grass layer. `isAfloat()` is when it neither falls nor stacks. A beaver takes it to the dam (`planSalvage()`, `bringIt()`, `b.holding`); `BEAVERS_FIRST` ticks later a fish may have it.
- `poopStops(kind, c, r, l)` is the one rule for poop: it stops everybody but the kind that left it (`leftBy()`), and goes into every `...May()` function. `shovePoop()` is how its own kind pushes it. Both use a cached map: set `poopMap = null` whenever poop comes, goes, or moves. `withinReach(..., true)` takes foreign poop for closed.
- `planDung()` leaves poop on the bank near the dam, at most `MAX_DUNG` for a colony. `guardedAt()` is water next to it: pigs and Harry plan no bridge there, unless a pig is stuck on an island.
- The water can dry up for a colony: pandas fill it in on their land, springs too. `beaverJob()` then drops the `stream`, and the colony plans another. So ask `water.size`, not `springs.size`, whether there is water in the yard.
- Everybody who can have something in its mouth or on its back has to be in `checkGameOver()`: thieves, pandas, fish, beavers, and pigs.
- `piles` are logs on the grass, by cell: two or more are a wall (`isWall()`), and `dam` marks the beavers' own. `spans` are bridges and `ramps` ramps, both also while they are unfinished. `polesIn()` counts a wooden log as three. `bridgeAt()` is true only for a finished bridge, `spanAt()` for any. A bridge counts as ground in `isGrass()` and `hasFooting()`, so check `solidAt()` as well where something is going to be built or planted.
- A ramp stands in one cell and leans on the bamboo next to it (`rampKey(c, r, i)`, with `i` from `FACING_DIRS`). It may stand on top of bamboo too. `polesMissing()` says how many logs it still needs for the height of that plant, `rampReach()` how high it goes. `crossedAt()` is what your wombat can get over; it may climb back from the far side. `holdsRamp()` is false where loose dirt lies, except for your wombat (`press`), whose log flattens it. Harry goes by `inHarrysWay()`. `climbHeight()` is how high somebody stands in a cell, in blocks, and `drawRamp()` draws the slope along exactly that line.
- `settleRamps()` takes a ramp apart when it has nothing to stand on or lean on, and gets your wombat back over the fence if it is left behind it without one. `inUse()` is when pandas and beavers keep off.
- `water` holds the wet cells. `updateWater()` lets it spread, a few cells at a time, into everything that `canFlood()`. `setTile()` with anything but `AIR` dries a cell, and so does a rock, poop, or a building in it. `springs` can't be filled. `wetAt(c, r, SKY)` asks whether there is water to cross on the grass.
- A thing on a pile of logs lies in that cell at `SKY`; `cellSpot()` lifts it (`PILE_TOP`), and `itemInReach()` takes it from the next cell, for nobody can walk onto a wall.
- Nobody drowns: `rescueFromWater()` washes everybody ashore that can't swim. Things that float wait for a beaver or a fish first (`item.waits`, `FISH_PATIENCE`). `rescueLostThings()` moves a thing on the list that can only be reached through water, but not while a beaver or a fish is on its way (`helpIsComing()`), or from a dam that your wombat can still lay a bridge to. `withinReach(-1, -1, true)` is what your wombat can get to without going through water; panda land is reckoned without it.
- `removeBamboo()` opens a fence again. `claimed` is worked out anew every time (`claimLand()`), from the open yard (`homeOf()`), also while your wombat is on panda land.

### Squirrels and trees

- `updateSquirrels()`: acorns drop (`dropAcorn()`), a squirrel fetches one and buries it (`seeds`), and `growTrees()` makes a tree of it in `TREE_STEPS` steps of `SPROUT_TICKS`. A tree that has grown has `full` and `size`; the ones from the start of a level have neither. Beavers ask `fullEnough()`.
- `scatterAcorns()` drops `FELLED_ACORNS` when a felled tree is down. They are marked `rush`, and so is the squirrel that has one (`squirrelPace()`); they get buried even when there are enough trees.
- `throwAcorns()`: `pestAt()` picks who gets it (a beaver that `wantsTree()` first), `shots` are in the air, and `daze()` sets `dazedUntil`. Everybody's update asks `dazed()` before it does anything new, so a new kind of animal has to do that too. `spared` keeps them from being hit over and over.
- A hit on Harry goes to `sendSnatcher()`: the squirrel that threw (`shot.by`) gets `robs`, runs to him, and `snatch()` takes his gift with `takeGift()`. It then has `holding` and `tree` (`farTree()`: far from Harry, full-grown, outside panda land, and within your wombat's reach), and `stashInTree()` puts the thing on top as an `inTree` item. Its `perch` is in the tree's own measures, because trees grow. `mindLoot()` sees to it that nothing gets lost: after `SNATCH_TIME` or `HAUL_TIME` it happens anyway, when its tree is felled it picks another one, and next to your wombat it lets go. Without a fair tree they leave Harry alone.
- A new tree must not shut anybody in (`goodForTree()`, `keepsWaysOpen()`), and there has to be solid earth for its roots (`roomForRoots()`). An acorn waits until the eight cells round it are open (`roomRound()`). `enoughTrees()` is when they stop planting: `MAX_TREES` in all, but at least half of that outside panda land (`yardTrees()`). With fewer than `FEW_TREES` out there, `canBury()` also takes a spot with five open cells in one row round it (`snugRound()`), which can't cut anybody off. `nearWater()` doubles how fast a tree grows, and squirrels look there first.
- `treeAt()` is true for trunks, stumps, and roots, down to `ROOTS_DOWN_TO`. `drawTreeRoots()` draws the roots while the camera is below the grass. `leaveStump()` puts a stump in `stumps`; after `STUMP_TICKS` it is a sapling again, and beavers may grub it out first.

### The pigs (`aiWombat`)

- Every function about a pig is written for `aiWombat`: `eachPig()` puts each of `pigs` in there for its turn. Outside of that `aiWombat` is the first one. Whatever asks where "the pig" is has to look at all of `pigs`. Only the first plays tricks on Harry. When two of them end up in one cell, the later one in `pigs` makes room.
- They come in teams of three (`addPig()`, `teamOf()`, `leaders()`). `build`, `unfinished`, `ambition`, `home`, and `cross` a team has in common: the other two read and write those of their `lead`. The leader plans a building and gets bored, and the others join in when they are idle. One that can't get on leaves with `leaveBuilding()`; `stopBuilding()` stops the team. They keep off the building site, or one would be walled in there.
- `callPigs()` brings two teams with every castle, up to `MAX_PIGS`. The one with a `home` lives there: `keepHouse()` picks napping (`sleepers` are out of `pigs` for that time), mending (`mendOn()`), or adding a level (`raiseOn()`, `addLevel()`), and `findPrize()` sends them out for things. If the castle sinks they become builders.
- Where a pig can go is `pigMay()`. If it can't get to something, `planCross()` finds the first bridge or ramp that is missing on the way, and the team builds that (`crossOn()`), or fills the water in with dirt from the lawn (`fillOn()`; always when there are no logs, and never a spring). `planShortcut()` does the same for a pig that is on a scrap of grass, or has a long way round; `aiWombat.cut` is where it last found no way to. A pig that is left behind a fence scrambles over after a while, so fences need not mind the pigs.
- `towerOf()` and `stashSpot()` say where a castle keeps its things, and `h.tops` how high it is above each of its cells.
- Pandas climb: `climbsAt()` is where, `wallHeight()` how high, and `walkAnimal()` does it. They rob pigs and buildings with `planRob()` and `robOn()`; pigs rob them with `robPanda()`. `item.safe` keeps a thing from being stolen back at once.

- The builder used to be a second, blue wombat, and the code and these notes still call it the AI wombat. The player only ever reads "pig". `createPig()` makes it, with the wombat's joints, so everything about walking wombats goes for it too.
- `goGross()` sends one off to Harry with its poop, and `dropIfDue()` leaves it in the cell that the pig has just walked out of. `canPoopAt()` keeps it `POOP_ROOM` blocks from buildings. Pieces side by side join up (`w.joins`). Harry can't step over any poop (`foulAt()`): `pennedAt()` is when it leaves him `PEN` cells or fewer. When he is `cornered()` the pigs hurry. `noWayUp()` is when he can't be boosted out where he is, and `shoveAlong()` pushes him on underground. `wayUnder()` looks whether he can be pushed to a clean place at all, with room for the wombat behind him at every step; if not, he does get out there, for a level must stay winnable. For the same reason `poopStops()` never keeps the wombat from the cell that Harry is in, or from the ground right below him, and after `FED_UP` seconds `holdHisNose()` brings him out by himself.
- They dig with `digAway()` (`PIG_DIGS` seconds a block), but `fetchLoose()` comes first. `planTrench()` lays the trench round a building (`TRENCH_GAP`, `TRENCH_DEEP`, with `onTrenchBridge()` in the middle of each side), and `digTrench()` takes the dirt out of it. Harry doesn't walk into a trench by himself.
- `sniffOut()` finds things in the ground, within `NOSE` blocks at once and within `PIG_NOSE` once every `PIG_SNIFFS` ticks, and `huntOn()` digs for them (state `hunt`).
- It wanders, and takes rocks that you push up onto the grass to its corner of the yard. `rock.tidied` remembers where it put one down, so that it fetches a rock once and then leaves it alone until somebody moves it.
- What it carries, dirt cubes or a rock, is in `load` and out of `dirtCubes` and `rocks` for that time. `carryAILoad()` keeps it on its back.
- It works from beside what it is after, never on top of it: it digs the ground away under Harry from the next cell (`digUnderHarry`), and does not climb onto what it wants to push.
- With somebody in its only way it gives up on a prank or a building. With a rock to put away it waits, and squeezes past in the end. Fenced in by a trench, it climbs across at the narrowest place, and a pyramid that shuts it in it knocks down again.
- When it is bored it builds (`planBuild()`, `buildOn()`): a pyramid, or a wall round Harry. Both are ordinary dirt cubes with a fixed place in their cell (`slot`). `builtAt()` cells can't be walked through by anyone but your wombat, and fall apart when it walks in or something is pushed in (`knockDown()`). Harry kicks all his walls down (`kickWallsDown()`) when he wanders off, or when he has been shut in for 40 seconds (`harry.shut`).
- `aiWombat.ambition` grows with every building that it finishes: two pyramids, then a shed (1), a home (2), and castles (3), if there is room (`planHouse()`). Where there is none it tears down something smaller of its own first. The pandas plant nothing next to a building site (`bySite()`). `BUILDINGS` lists their bricks as `[x, storey, z, look]`. A brick is a dirt cube at twice the size with a painted material (`BRICK_LOOKS`) for as long as it has its slot; `loosen()` makes it an ordinary cube again. Knocking down part of an unfinished one makes the team put it up again (`b.rebuild`). When something comes in between, `unfinished` lets it go on later.

### Finished buildings

- With its last brick a shed, home, or castle becomes one solid thing in `houses` (`raiseHouse()`), and its cubes are gone. `boulderOccupies()` is true for it, so everything that goes for boulders goes for buildings. `l` is the layer its floor is in, `SKY` when it stands on the grass, and `tall` is how many layers it fills. On the grass the block below it can still be dug, so use `underHouse()` for things that lie on the grass.
- With water all round it (`moatOf()`, whoever dug it) a building is `adrift`: `weighDown()` takes it to the bottom without waiting for the cells below, and there it falls apart. Its dirt floats (`floaters`) and `driftDirt()` takes it to the bank.
- `weighDown()` lets one cave in when half of the cells below are empty, and not while your wombat or Harry is in one of them, nor onto a boulder. `wreck()` turns it into loose cubes (`bricksOf()`) and puts it in `wrecks`; `tendWrecks()` gives every team the same build (`rebuild`), and `rushing()` makes them quick. A wreck under water is put up again somewhere else (`planHouse()`).
- The AI wombat takes along what it comes across (`stumbleOn()`), what it hunts for, or scrapes up with the dirt for a building (`digUp()`), and brings it home when it has one (state `store`). Only with a castle does it go out looking for things (`findPrize()`, state `collect`). What it carries is in `aiWombat.loot`; what is inside a building has `item.house`, and both are `stolen`. `emptyHouse()` puts them out on the grass when the building sinks, when it is torn down, or when it can't be sunk any more (`canSink()`), so that nothing on the list is ever lost in there. `item.freed` is how many seconds it then leaves them alone. A pig holds one thing at a time: anything that sets `loot` must go through `takeLoot()`, which drops what it had. If the first one were just overwritten, it would stay `stolen` with nobody holding it, and the level could not be won.
- `updateHouseFade()` makes it see-through when it hides the wombat. `planHouse()` never cuts the lawn in two.

### Loading and speed

- Take a thing out of the game with `discard(mesh)`, not with `scene.remove()` alone. It also frees the shapes; without that, memory grows with every level.
- All models start downloading at page load through `loadModel()`. If the wombat is not there yet when a level starts, a stand-in is used and swapped when it arrives (`setWombatMesh`); Harry does the same (`setHarryModel`). One Harry is reused for all levels.
- `initLevel()` waits up to 8 seconds for the tree model before it touches anything, and then builds the level in one go. **Never `await` anything after that**: half a level would be drawn, with a wombat that isn't anywhere yet, and the sky would stay black for the rest of the game.
- The stand-ins have the same named joints as the models (`WOMBAT_JOINTS`, `HARRY_JOINTS`), so everything that moves works with both. Keep it that way.
- The originals are far too detailed for real time. `tools/slim-models.mjs` makes the files the game uses: the wombat from 500k to 12k triangles, Harry to 25k, a tree from over 1 million to 77k. It also adds the joints and how strongly each one pulls on the skin. To change a joint, change it there and in the stand-in, then remake the file.
- The scene is drawn without gamma correction, so glTF textures have to go through `matchSceneColors()` or they come out nearly black.
- `loadModel()` fetches textures as ordinary images. GLTFLoader's own way (`ImageBitmap`) turns the see-through parts of the leaf picture black in Safari.
- The game draws at the screen's own pixel ratio (up to 2) and `tuneSharpness()` lowers it if frames take too long.

## Key constants

At the top of the `<script>` block in `index.html`, unless it says otherwise:

- `BLOCK` — size of one grid cell.
- `COLS`, `ROWS` — horizontal grid dimensions, different in every level.
- `LAYERS` — total vertical layers (including sky and bedrock).
- `SKY = 0`, `SURFACE = 1`, `BEDROCK_LAYER = LAYERS - 1`.
- `OVERHEAD_MIN/MAX`, `CHASE_MIN/MAX` — zoom range of the overhead and third person views.
- `LEVELS` — see Levels above.
- `MOVE_TICKS` — ticks the wombat takes to walk one cell (next to `tryMove()`).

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

A script that plays thousands of ticks without a pause can freeze a Chrome tab: some Chrome versions try out a new optimiser (V8's Turbolev) that can get stuck on the script itself. Pause with `setTimeout` once per level, or start the browser with `--js-flags=--no-turbolev`.

## Deployment

Commit and push first, so that the live version is always one that is on GitHub. Only deploy when the user asks for it.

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

Live URL: https://phred.boppers.net/harrys-burrow-3d/

## Conventions

- Keep the game in one file unless it becomes unwieldy.
- External 3D models live in `models/` as `.glb` files and are loaded with `loadModel()`; procedural fallbacks are used if a model fails to load. Credit their authors in `README.md`.
- No build tools or bundlers. `tools/` is only for remaking the model files.
- When changing mechanics, update this file and `README.md` if the public interface changes.

## Things that are intentionally rough / easy to extend

- Harry's project AI is basic and may abandon projects when cubes are scarce.
- Boulders do not damage characters when they land.
- `models/harry/man_bust.obj` (13 MB) is not used by the game or by `tools/`.

## Positioning convention

Characters and loose objects always stand on what is below them via `getFloorY(c, r, l)`: on top of the cell if it is still solid (grass), otherwise on the cell's own floor, or a little higher where a boulder bulges up from below. Use `wombatY()` for the wombats, which hang on the rim when they have climbed up to a hole in the grass. What the AI wombat carries rides on its back (`putOnBack()`), placed with its `userData.height` and `pivot` so it tips along when it climbs.
