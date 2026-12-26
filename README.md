# Meghnara · The Lotus Shards

A third-person fantasy adventure through a river valley inspired by Bangladesh. Beneath the banyans of Bot-Gach Ghat, the lamps have been lit. Follow them into the mangroves, ring the bell at Panam, and climb the tea terraces before facing the spirit of the Royal Bengal Tiger.

**[Play on GitHub Pages](https://md-fahimul-islam-fahim.github.io/Game_Fahim/)** · [Deployment history](https://github.com/Md-Fahimul-Islam-Fahim/Game_Fahim/actions/workflows/deploy.yml)

Use a desktop browser with WebGL 2, hardware acceleration, a keyboard, and a mouse. Sound begins on the first gesture. Press **M** to toggle audio during play.

## Find the shards

- **Sundar Grove** lies west of the ghat. Look for the plank walkways and dodge the lunging Jol-Pishach.
- **Panam Bridge** lies to the east. Ring the brass bell on the left of the arch and watch for Aleya bolts.
- **Nilgiri Ridge** rises northwest of the sanctum. Leave the warning circle before a Mati-Rakkhosh brings its fists down.
- Clear the two guardians at each shrine, then collect the shard. Pick up pink healing lotuses by walking over them.
- Once all three pedestals glow, enter **Maha-Mandir** from the south. Dodge Shila-Bagh’s pounces and jump over the shockwave. Its armor reduces damage until its runes flare. Strike while **Exposed** for double damage. At half health the tiger becomes enraged, chaining three pounces and firing volleys at range.

The compass points toward the closest outstanding objective. You can tackle the three shrines in any order.

## Points

Each point of damage dealt earns one point. Defeating a Jol-Pishach, Aleya, Mati-Rakkhosh or Shila-Bagh adds 100, 150, 250 or 1,000 bonus points respectively. Ringing the bell adds 50 and each shard adds 250. Your score appears below the shard counter and on the pause and results screens. Play Again resets it.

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
| Ring bell or collect shard | E |
| Dodge roll | C or Tab |
| Mute or unmute | M |
| Pause or resume | Esc |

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

## How it works

TypeScript and Three.js drive the scene. Canvas textures, instanced plants and architecture, animated character rigs, and a reflective water shader are generated at runtime. Web Audio synthesizes the drone, instruments, ambience, and effects. Cinzel and Cormorant Garamond are bundled locally through Fontsource.

- `src/main.ts` initializes the scene and render loop. `src/game.ts` owns input, progression and combat.
- `src/world/` builds the valley around one deterministic height function. `src/utils/` supplies collision, math and procedural materials.
- `src/entities/` contains the traveler, spirit state machines, guardian rig, and pooled projectiles.
- `src/audio/` and `src/ui/` handle sound and the responsive interface.

## Publishing

Select **GitHub Actions** under **Settings → Pages → Build and deployment**. Push to `main` or run **Deploy Meghnara to GitHub Pages** manually. The workflow builds and publishes `dist/`. Vite emits relative asset URLs so the same build works under a repository subpath.
