# Meghnara · The Lotus Shards

A third-person fantasy adventure through a river valley inspired by Bangladesh. Beneath the banyans of Bot-Gach Ghat, the lamps have been lit. Follow them into the mangroves, ring the bell at Panam, and climb the tea terraces before facing the spirit of the Royal Bengal Tiger.

**[Play on GitHub Pages](https://md-fahimul-islam-fahim.github.io/Game_Fahim/)** · [Deployment history](https://github.com/Md-Fahimul-Islam-Fahim/Game_Fahim/actions/workflows/deploy.yml)

Use a WebGL 2 browser with hardware acceleration. Choose **বাংলা / EN** and **Easy**, **Normal** or **Hard** from the title screen or pause menu. Difficulty changes enemy health and incoming damage. Sound begins on the first gesture.

At Bot-Gach Ghat, speak to the old boatman on the left and visit the Lotus Shrine on the right. Each guardian drops two golden petals. Spend three for +5 sword damage, two for +20 maximum health or mana, or one to restock a Healing Lotus. Walk to the water's edge to board a wooden nouka. Steer relative to the camera and move close to a low bank to disembark.

## Find the shards

- **Sundar Grove** lies west of the ghat. Look for the plank walkways and dodge the lunging Jol-Pishach.
- **Panam Bridge** lies to the east. Interact with the brass bell on the left of the arch or slash it and watch for Aleya bolts.
- **Nilgiri Ridge** rises northwest of the sanctum. Leave the warning circle before a Mati-Rakkhosh brings its fists down.
- Clear the two guardians at each shrine, then collect the shard. Pick up pink healing lotuses by walking over them.
- Once all three pedestals glow, enter **Maha-Mandir** from the south. Dodge Shila-Bagh’s pounces and jump over the shockwave. Its armor reduces damage until its runes flare. Strike while **Exposed** for double damage. At half health the tiger becomes enraged, chaining three pounces and firing volleys at range. Watch for a second golden ring. Jump twice before closing in.

The compass points toward the closest outstanding objective. You can tackle the three shrines in any order. The north-up map marks landmarks, shards, boats, the boatman, the shrine and the bell. The white arrow shows your position and facing.

**Smart Hints** gives counters after repeated hits, warns about low resources and guides you past the sealed gate. Golden fireflies trace a route after 18 seconds without progress. Deep-water rescue still works with hints off. Open the pause menu to toggle hints or monsoon rain. The light changes from afternoon to dusk and back over four minutes.

## Points

Each point of damage dealt earns one point. Defeating a Jol-Pishach, Aleya, Mati-Rakkhosh or Shila-Bagh adds 100, 150, 250 or 1,000 bonus points respectively. Ringing the bell adds 50 and each shard adds 250. Your score appears below the shard counter and on the pause and results screens. Play Again resets it.

## Save and resume

**Continue** restores one automatic checkpoint in this browser. The game saves progress at milestones, when paused and every four seconds during play. Checkpoints include the ghat, the brass bell, each shard site and the open sanctum. The run keeps defeated guardians, petals, upgrades, potions, time and points. A failed boss fight restarts outside the arena with the tiger at full health and the failed attempt’s boss damage removed from the score.

Choose **Respawn at Checkpoint** to retry or **Restart Run** to start over. Victory records your best completion time. **Reset Save** asks for confirmation before deleting the run, best time and preferences from the game's own local storage key, `meghnara.v1`.

## Controls

Click **Play** to capture the mouse. Move it to turn and aim. The crosshair turns teal when aimed at a spirit. **Esc** pauses the game and releases the pointer. Click **Resume** to capture it again. If the browser blocks pointer lock, movement over the game canvas still steers the traveler.

| Action | Keys or mouse |
| --- | --- |
| Move forward, strafe and backpedal | WASD or arrows |
| Turn and aim | Move mouse |
| Sprint | Hold Shift |
| Jump | Space |
| Sword combo | Left click or F (hold either to chain) |
| Lotus-light bolt | Right click or Q |
| Talk, use shrine, board, disembark, ring bell or collect shard | E |
| Heal up to 50 HP | H |
| Lotus Shockwave, consumes full Mana and recharges in 18 seconds | R |
| Toggle photo mode | P or camera button |
| Dodge roll | C or Tab |
| Mute or unmute | M |
| Pause or resume | Esc |

On touchscreens or narrow windows, drag the left stick to move or steer, swipe the scene to aim and tap the action buttons. **Use** interacts, **Heal** uses a lotus and **Burst** unleashes the shockwave. Tap the camera to hide the HUD and freeze play. Tap the scene to return.

## Local development

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To type-check, bundle, and serve the production game locally, run

```sh
npm run build
npm run preview
```

Run `npm test` for browser verification. Use `CHROMIUM` to override the default executable at `/usr/bin/chromium` and `QA_DIR` to choose a screenshot directory. The suite starts a local Vite server and runs Playwright against the actual WebGL game. It steps the simulation at fixed intervals for repeatable combat, sets up individual scenarios and plays a complete route from the ghat to victory. It also exercises mouse and touch input, reloads saves and checks the browser console and network requests.

## How it works

TypeScript and Three.js drive the scene. Canvas textures, instanced plants and architecture, animated character rigs, and a reflective water shader are generated at runtime. Web Audio synthesizes the drone, instruments, ambience, and effects. Cinzel, Cormorant Garamond and Noto Sans Bengali are bundled locally through Fontsource.

- `src/main.ts` initializes the scene and render loop. `src/game.ts` owns input, progression and combat.
- `src/world/` builds the valley around one deterministic height function. `src/utils/` supplies collision, math and procedural materials.
- `src/entities/` contains the traveler, spirit state machines, guardian rig, and pooled projectiles.
- `src/audio/` and `src/ui/` handle sound and the responsive interface.

## Publishing

Select **GitHub Actions** under **Settings → Pages → Build and deployment**. Push to `main` or run **Deploy Meghnara to GitHub Pages** manually. The workflow builds and publishes `dist/`. Vite emits relative asset URLs so the same build works under a repository subpath.
