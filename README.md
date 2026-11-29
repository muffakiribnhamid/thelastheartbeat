# THE LAST HEARTBEAT

A first-person browser survival horror game about a research subject who returns to the operating table after cardiac arrest. Recover the security keycard, enter the restricted lab, start its backup generator, access the control room, release the emergency exit, and cross into Decontamination. Vent the pressure line to reach Surface Access, then board the surface lift. A blackout diverts the car to the underground maintenance level. Each unlocked exit advances the same run automatically.

## Run and build

You can Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
npm test
npm run build
```

`npm run preview` serves the production build. For itch.io, zip the **contents** of `dist/` with `index.html` at the archive root and upload it as an HTML game. All assets use relative URLs. The game requires WebGL 2.

## Controls and survival

| Action | Input |
| --- | --- |
| Move and look | WASD and mouse |
| Sprint | Hold Shift while stamina lasts |
| Crouch | Hold C or Ctrl |
| Toggle flashlight | F |
| Interact, enter or leave a locker | E |
| Pause | Esc or P |

Touchscreens have movement and action buttons and drag-to-look. Drag-to-look also works when pointer lock is unavailable.

Patient Zero can see a lit flashlight at greater range. Running carries farther than walking, and solid walls attenuate noise. The heartbeat rises with proximity and pursuit. Break sight around screens or crouch behind equipment before entering a linen locker. The service return links Recovery 01 to the isolation corridor. Starting the lab generator releases a second lab door. The ward lighting breaker remains an optional interaction.

| Arrest | Consequence for this run |
| --- | --- |
| 1 | Sprinting lost |
| 2 | Flashlight lost |
| 3 | Distorted vision and camera instability |
| 4 | Movement reduced and hearing muffled |
| 5 | Terminal flatline |

After a resurrection the subject wakes beside the treatment table on the current level with a short grace period. The keycard, door releases, and cumulative impairments carry between levels. Items, circuits and door releases persist through death. A new run or page reload resets the session.

## Level 4 · Into the Darkness

The B4 route map opens automatically. The mint arrow shows your position and heading. Follow the gold line to the diamond, then look for the matching diamond on the object itself. The map updates as you collect fuses, set switches and restore power.

Follow the emergency cable to Electrical Control. The transfer board’s service plate lists three spare ceramic fuses. Stores lies west of Control, the Sump is below Stores, and the old containment beds lie east of the flooded return. Both cross passages and the ribbed ventilation return reconnect to the central spine. Low reflectors remain visible after flashlight loss.

Use **E** on the service plate to fit the fuses. Read the cold-start diagram above the physical selectors, throw each branch to its marked feeder, and test the bus. An incorrect routing trips the board and attracts Patient Zero. Start the diesel at its handwheel, then survive the **52-second** startup. The timer advances during play and resumes after resurrection. Look for slotted service lockers after breaking line of sight.

The green elevator opens on backup power. Boarding triggers the lift sequence and automatically carries the subject into the receiving gallery of **Level 5 · The Final Pulse**. Puzzle state, carried items, and impairments survive the trip. The PA uses a local English speech voice when the browser provides one, with a chime and on-screen announcement on all systems.

## Level 5 · The Final Pulse

The maintenance elevator opens into Central Command. Authenticate with the ward card, collect master clearance from the assay lab, and recover the original admission file from east containment. West observation holds the paired implant transcript. The north return engine requests traces from the original carrier and your implant. Sample the east reference tank and the west lab wrist reader, bring the paired signal back to the engine, then override lockdown and choose whether to sever or preserve the implant. The terminal explains the consequence before either directive takes effect.

The command-sector map marks the next file, trace reader or terminal. During evacuation it recalculates the route as shutters close and marks the nearer relay by walking distance. The surface airlock needs 72 seconds to equalize. Release an inner relay, acknowledge an outer relay and pull the south exit bar. Each relay has east and west controls. Two shutters close in sequence while the central lane stays open. Isolation cabinets provide cover after breaking the patient’s sightline.

The discharge record shows the ending, active foreground time, distinct documents read, deaths, successful restarts, remaining abilities and implant stability. Completing the campaign without an arrest earns **Unbroken Heart**. Play Again clears the record and the full campaign state. Development team names remain placeholders in the credits.

## Atmosphere and accessibility

The operating theatre has a counterweighted surgical lamp, recovery has serial radiographs, and the restricted laboratory overlooks two perfusion tanks. Read charts, containment orders and the security terminal with **E**. Returning to a record after an arrest can reveal a different entry. Scenery events are one-shot within a run and cannot change door clearance or objectives.

Settings are available from the title and pause menus. **Adaptive** quality adjusts resolution to frame time. **High fidelity** keeps the full capped resolution. **Low resolution** also disables shadow maps. The analog filter adds vertex snapping, dithering, grain and tape distortion. **Reduce motion** suppresses head bob, camera instability, vertex snapping and the cinematic turn. **Steady lighting** suppresses flicker, emergency pulsation and the generator light dip. Both default on when the browser requests reduced motion. Master volume covers the whole mix. Effects volume controls the ward, creature and movement independently of the cardiac monitor. Preferences persist in browser storage when available.

## Implementation

- **World and rendering.** `src/world/` builds and batches the facility, equipment and procedural textures. `src/render/` owns the camera, flashlight, fog, lamp halos and GLSL composite. Resolution and post-processing passes are bounded.
- **Collision and perception.** The player and Patient Zero use the same active obstacles. Eye rays also use obstacle heights, so standing and crouching produce different sightlines. The monster's clearance grid updates when a sliding door clears its opening.
- **Patient Zero.** `src/monster/` separates navigation, the four-state behaviour controller, and an articulated placeholder model. Perception runs at a lower frequency than movement. Search follows the last seen or heard position. Contact requires a clear path and a sustained attack wind-up.
- **Run state.** `src/game/state.ts` owns progression and impairment. `survival.ts` coordinates pursuit, concealment, gates and the cardiac arrest sequence. The player controller enforces sprint and speed limits. Both keyboard and touch use the same game actions.
- **Sound.** `src/game/vitals.ts` supplies the pulse timing for the visual and audio envelopes. `src/audio/` synthesizes the monitor, directional breathing and footsteps, machinery, ventilation, doors and distant impacts. The fourth arrest applies a low-pass filter to the mix.
- **Verification.** `npm test` exercises perception, navigation, attacks, spawn protection, progression, cumulative losses, stamina, heartbeat recovery and restart. TypeScript checking runs as part of the production build.

All geometry, diagnostic plates, textures, and synthesis are local procedural assets. Environmental whispers use filtered noise. No externally licensed artwork, recorded dialogue or audio files are required. The game has no runtime dependency beyond Three.js.

In adaptive mode the renderer reduces internal resolution after sustained slow frames. Text and controls retain native resolution, and movement uses bounded simulation steps.
