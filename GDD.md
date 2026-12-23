# PERFECT STEAL

**Game Design Document · v1.1 · Cloud9 × JetBrains 2026 · Category 3 — Event Mini Game**

*Time your strike. Land the last hit.*

| Decision | Direction |
| --- | --- |
| Audience | Esports fans and first-time players walking past a booth |
| Platform | Desktop browser, landscape, one shared screen, two physical buttons or one keyboard |
| Technology | Babylon.js, TypeScript, Vite, HTML/CSS HUD, Web Audio |
| Delivery | Public Google Cloud Run demo and the same web build served locally at events |
| Main format | Local 1v1, winner stays. Default Bo3 with Express Bo1 and Bo5 options. Solo vs AI always available |
| Session target | 45–75 seconds for a close Bo3 including replays. Aim for less than three minutes even with tiebreaks |
| Language | English UI, captions, documentation and demo |
| Status | Design specification. Numbers below are starting values for playtesting, not measured results |

## 1. The pitch

Two fans watch a giant storm creature take fire from attackers beyond the forest. A rocket is about to land. Blue shoots while the target still has too much health. Red waits for the health bar to drop. The rocket hits, Blue's shot arrives 37 milliseconds ahead of Red's, and the crowd sees the winning shot again in a close-up of the two lightning arcs.

**The skill is reading what is already airborne.** A player can win by firing before the health bar enters the kill zone. Spectators should be able to explain the winning decision after one replay.

### Design priorities

1. **One button per player.** Press to cast whenever ready. Decide whether to chip away at the boss or save the cooldown for the last hit.
2. **Visible causes.** Each loss of HP corresponds to a visible impact. Dangerous attacks have distinct shapes, sounds and travel times.
3. **A fair duel.** Both sides see the same information and use identical weapons. Neither side receives priority on a tie.
4. **A memorable finish.** The replay explains the result, then gets the next challenger playing quickly.
5. **A booth that runs itself.** No sign-in, no staff intervention between normal matches and no network dependency during a match.

### Scope for the judging build

| Must ship | Add after the core passes playtests | Outside this version |
| --- | --- | --- |
| Three original bosses, Bo3, local PvP, solo AI, one-button input | Five bosses and Bo5, optional arcade hardware profiles | Online matchmaking, accounts, cloud rankings |
| Projectile simulation, instant replay, clear round and match results | Additional cinematic shots, downloadable result card | Free movement, manual aiming, inventories, charge attacks |
| Attract loop, automatic reset, local streak board, public demo | Second-screen spectator view, operator export, offline reload via service worker | Paid APIs, match footage, GRID dependency, live-service backend |

## 2. From passerby to champion

### First ten seconds

The idle screen loops a short in-engine example. First a shot hits too early, leaving 120 HP. Then a rocket lands just ahead of the player's shot and the target falls. Display **“Time your strike. Land the last hit.”** Keep the controls visible throughout. Label the example **DEMO** and keep it out of the standings.

| State | What the player sees or does | Exit |
| --- | --- | --- |
| Attract | Animated example, the all-time record, **“A or L to join”** and visible solo / two-player buttons | First join input claims that side and unlocks audio |
| Join | **“Opponent, press L”** or mirrored prompt. Show **“Solo in 5”** and a Play CPU shortcut | Second side joins for PvP, otherwise fill with CPU. Lock seats at countdown |
| Ready | Boss name, round progress, both controls and **“3 s cooldown”** | Three-second countdown (3 → 2 → 1 → GO!). Restart the countdown if focus is lost during the intro. Accept fresh presses only after GO |
| Combat | Shared HP, lethal band, incoming attacks and two shot indicators | Lethal impact or round timeout |
| Resolve | Freeze on contact for 160 ms. Show the credited player or reason for a tie | Winning hit enters replay. An unresolved exchange enters sudden death |
| Replay | Winning trajectory, final HP before impact and result | Loop until Next Game or Space |
| Round result | Flash the winning side’s color on the current segment. Show the winning side, grade and replay timeline with casts, entry into the 1,000 HP zone and impact. Ryan announces only Incredible and Perfect Steal, once per win | Advance on Next Game. An unclaimed kill or tie triggers a three-second countdown to sudden death |
| Match result | Winner, final score, current streak and venue record | Hill winner stays indefinitely. Other modes offer a rematch for 10 s |
| Reset | Clear transient state and restore default camera, sound mix and HUD | Return to attract or reopen the vacant seat |

### Controls

| Action | Blue / left | Red / right |
| --- | --- | --- |
| Join, ready for another match, fire | A | L |
| Arcade cabinet | USB button mapped to A | USB button mapped to L |
| Browser pointer | Left on-screen button | Right on-screen button |

- Use physical key codes. Ignore auto-repeat, held keys across transitions and duplicate pointer / synthetic click events. Require release before rearming.
- Keyboard is the reference for two-player competition. Support independent pointer IDs on multitouch displays. A single mouse is suitable for solo play.
- Join presses never fire a shot. During replays, combat inputs are ignored. Show the outcome for each seat during replay.
- On focus loss, pause simulation and audio for both players. Resume with a shared countdown after a fresh press. After 30 seconds unattended, void the match, clear the incumbent and return to attract without awarding a win.
- Provide visible mute, reduced-motion and fullscreen controls. Fullscreen is optional. A staff menu can abort a stuck match without recording a result.

## 3. Combat rules

### Stormcall cooldown

Each player can cast **Stormcall** every **3,400 ms**. The **3,000 ms** cooldown starts when the cast finishes. A colored arc charges beside the target and lightning strikes for **1,000 HP** after **400 ms**. Each seat has an independent timer and refill bar. During cooldown, ignored inputs do not queue. A miss or an immune hit still uses the cooldown. A new exchange starts with both casts ready.

When timestamps coincide, resolve boss abilities first, then the fleet, then both player strikes together. The lethal band uses HP plus any remaining white armor. A nonlethal strike can help the opponent. If both fire too early, the exchange continues.

The fleet attacks independently. There is no continuous HP drain, hidden critical hit or random AI execution threshold. Environment fire can kill the target. The first lethal event ends combat. Later projectiles cannot change the outcome.

### Impact order and edge cases

| Situation | Ruling |
| --- | --- |
| One player delivers the first lethal hit | That side earns the round. Overkill and remaining HP do not change the award |
| One player fires early | Apply damage. The other side can wait or fire until the target dies |
| Both player shots arrive at the same simulation timestamp | Treat as a single simultaneous group. If combined damage is lethal, call a tie. Otherwise apply both and continue playing |
| Fleet and player hit at the same timestamp | Resolve the fleet group first. If it kills, neither side gets credit. Otherwise resolve player shots against the remaining HP |
| Fleet kills or 18 s expires | No pip. Show the reason and enter sudden death for this round |
| Deadline coincides with a hit | Resolve hits at the deadline before timing out. A projectile still airborne after the deadline misses |
| Neither human interacts for two consecutive exchanges | End the unattended match without a result. A CPU action does not count as human participation |

**Sudden death.** Reset both cooldowns and suspend boss skills. Show a cracked core at 1,200 HP. A clearly marked 400-damage pulse arrives after 2–3 s. Both players still have a 400 ms cast time. The first hit that finishes the core wins. Early hits still deal damage. Stop after 5 s. If unresolved, repeat once with a fresh pulse time. After two failed tiebreaks declare the match a draw, preserve completed records, award no win and release both seats. A draw never breaks a tie by seat order or coin flip.

**King of the Hill.** The winner keeps the seat. Show the current streak and introduce the defending champion during the next countdown.

**Match scoring.** Express Bo1 ends on the first round win. First to two pips wins Bo3. First to three wins Bo5. Tiebreaks belong to the current round. End the match immediately when the required wins are reached. Example: Blue wins Storm Titan, Red wins Magma Golem, Blue wins Celestial Dragon in sudden death. The final score is 2–1.

### Worked example for QA and the replay director

Both players still have a shot. At 9.000 s the target has 2,100 HP. No other impacts occur in this interval.

| Time | Event | HP after event |
| --- | --- | ---: |
| 9.400 s | Missile hits for 500 | 1,600 |
| 10.300 s | Arrow hits for 150 | 1,450 |
| 10.520 s | Blue fires, due at 10.920 | 1,450 |
| 10.557 s | Red fires, due at 10.957 | 1,450 |
| 10.900 s | Bomb hits for 700 | 750 |
| 10.920 s | Blue hits for 1,000 and wins | 0 |
| 10.957 s | Red's scheduled arrival, shown only as a comparison | 0 |

Display **“Blue faster by 37ms”** on the finish medal and result banner for eligible leads strictly under 400 ms. A Blue shot arriving at 10.899 instead would leave 450 HP. The bomb would then kill the boss, forcing sudden death. Include both cases as automated fixtures.

## 4. Weapons and encounter design

### Fleet attack vocabulary

| Source | Damage | Flight | Visual and audio cue | Role |
| --- | ---: | ---: | --- | --- |
| Machine gun | 10 | 310 ms | Alternating continuous tracer fire at 80–150 ms intervals | Background pressure |
| Arrow | 150 | 950 ms | Curved path and a swish | Predictable step |
| Energy | 150 | 680 ms | Random side and launch time, luminous trail | Break up the rhythm |
| Super bomb | 700 | 2,350 ms | 850 ms advance alarm, edge timer and accelerating red ground pulse | Slow arc to the ground |
| Missile | 500 | 1,550 ms | 700 ms advance alert, directional badge, smoke and horizontal blast | Rapid heavy strike |
| Meteor | 850 | 2,100 ms | 800 ms advance rumble and amber landing circle | Falling area attack |
| Stormcall | 1,000 | 400 ms | Split charge ring, rising tone and forked lightning | The decisive input |

All fleet attacks enter from beyond the viewport. Only heavy attacks have pre-launch warnings. Their edge badges display damage and time to impact. Use the impact clock for the reticle, explosion and replay.

### Authoring a fair wave

- Build each round from a seeded sequence of authored volleys. Vary launch offsets within tested bounds. Keep damage and flight time constant per weapon.
- Target a first decisive window around 10–15 seconds. At most two large threats (500+ damage) should approach together. Keep their trails separate from player lanes.
- Validate every pattern by simulating the fleet alone. Find all impact times where a 1,000-damage shot would win, then subtract 400 ms to obtain valid launch windows. Reject schedules with no feasible launch.
- Starting target for the widest valid launch window: at least 650 ms on round one, 450 ms on round two and 300 ms on round three. These are design budgets to test with novices.
- Telegraph the final heavy hit before it can remove the entire remaining health bar. Disable late random additions once the volley is committed. Never adjust damage based on who is winning.
- Mark the 1,000-HP band permanently. Near the end, enlarge HP digits and show a small incoming-damage icon on heavy projectiles. Avoid a prompt revealing the exact firing instant.

### Boss roster

| Round | Target and starting HP | Signature pattern | What the player learns |
| --- | --- | --- | --- |
| 1 | **Storm Titan · 6,000** | A moss-covered stone guardian in a forest clearing. Sustained tracers, arcing arrows, energy strikes and telegraphed heavy attacks | Read individual impacts and learn the travel delay |
| 2 | **Magma Golem · 7,500** | A basalt creature above a caldera. Alternating meteors and rockets can be cleared by Fire Pulse | Anticipate a large drop while HP is still high |
| 3 | **Celestial Dragon · 9,000** | A winged serpent above a storm front. Overlapping projectiles, healing and temporary invulnerability | Combine multiple incoming hits under pressure |
| Bo5 extension | **Frost Guardian · 7,000** | A white armor segment absorbs up to 380 damage | Add armor and current HP before casting |
| Booth opener | **Nimbus Sovereign · 9,000** | Cloud Shield hides Nimbus for 1.5 seconds. All fleet and player hits during this time miss. Replaces Storm Titan in the opening PvP round at events | Time Stormcall to land as the clouds part. Missed casts still trigger cooldown |
| Bo5 extension | **Void Serpent · 8,000** | A portal hides the target for 1.85 s. An outline and return timer remain visible. Impacts during absence miss | Predict the return time |

For Bo5, insert Frost Guardian and Void Serpent between Magma Golem and Celestial Dragon. Roll the first skill at 2.7–4.3 s and subsequent skills 4.4–5.7 s apart, before 14.4 s. Warn players 850 ms ahead. Save every activation in the replay.

- **Magma** destroys all fleet shots in flight at the pulse, including shots about to hit. Future launches and Stormcall remain valid. At 75%, 50% and 25% HP the shoulder spines, fists and chest plates drop with embers.
- **Frost** refreshes white armor to 380, without stacking. Any remaining damage carries through to HP. The outer and lower ice spikes break in two stages before the chest plates fall.
- **Void** pulls its body through a portal for 1.85 s. All impacts during absence miss. An outline and countdown mark the return. Scales and dorsal spikes drop in three groups from tail to head.
- **Celestial** rolls either a 420 HP heal capped at maximum HP or 1.25 s of invulnerability. The wing crests, shoulder guards and horned crown fall in order. Use the first crossing of each threshold so healing cannot restore armor or repeat a break.

**Storm Titan wave director.** Roll a new schedule before GO and keep every timestamp and direction for replay. Fire 4–10 bullets at 80–150 ms intervals plus a 260–830 ms rest. Roll arrows every 0.7–1.8 s and plasma every 1.5–3.5 s. Candidate intervals are 3–6 s for bombs, 2.5–5 s for missiles and 4–7 s for meteors. Skip a conflicting heavy attack to keep impacts at least 1.31 s apart, cap active warnings at two and avoid overlapping ground markers. Each normal wave includes every heavy type before or at the first lethal window. With no player damage, HP must first enter 1–1,000 at 8.9–15.5 s and stay there for at least 680 ms. Player hits can change that window.

**Impact feedback.** The missile reticle contracts over the core and turns gold at 400 ms remaining. Actual HP drops immediately. A gold trail waits 195 ms and eases down over 475 ms. Stronger hits produce brighter red flashes and a larger health bar shake. Reduced motion disables shake. At 75% HP, shoulder crystals detach. At 50%, the arm on screen left breaks off. At 25%, the chest plates fall. At zero, the head, torso and remaining arm fall as intact rigid assemblies, with smaller stone chips scattered around them. The perspective camera looks down at 28 degrees onto an XZ ground plane. Use mesh support points to settle each piece and soften its contact shadow as it lifts off the ground. Use recorded damage timestamps for all stages. The replay retains 1.45 s of collapse simulation after contact.

## 5. Solo opponent

The CPU uses the same input command, projectile and damage rules as a human. Expose only visible HP, launched projectiles, public weapon properties and elapsed time to the decision system. Keep the seed, unlaunched events and future human inputs private.

Solo is always BO1. A run begins at level 1 with a random boss. Each win updates the same Solo leaderboard entry, draws a new random boss and raises the level by one, capped at 10. Ties use the same boss for sudden death. A loss or unresolved draw ends the run.

Target times from 1,000 effective HP to impact are 1,000, 820, 670, 550, 450, 365, 295, 225, 160 and 100 ms on average. Each cast uses a normal timing variation capped at three standard deviations. The standard deviation is 5% of the mean, up to 30 ms. About 95% or more of planned strikes fall within 10% of the displayed average. The CPU panel shows the expected time for its level. For sampled times below the 400 ms cast time, the CPU forecasts the crossing from visible projectiles. Otherwise it waits for the threshold. Solo waves are validated against all ten levels before play. Human damage may shift the actual timing. CPU matches never claim a PvP crown. Make the CPU label visible on every solo screen.

## 6. King of the Hill and venue operations

**Winner stays.** Lock the winner’s name and physical seat. Clear the other name, wait indefinitely for a challenger, then start on explicit confirmation. Retire returns to the menu.

- A first PvP win starts a streak at 1. A defending win adds one. A successful challenger starts at 1 and receives a **SHUTDOWN** callout if the incumbent had at least three wins.
- Fastest is the minimum steal timing across the champion’s won rounds in the matches of that reign.
- Enter distinct display names up to 16 characters before starting King of the Hill. Other modes use generated aliases.
- Rank each reign by consecutive PvP wins, then earliest time achieved. Update a single row per reign. Combine Bo3 and Bo5 on one all-time board and exclude CPU, demo, void and unfinished matches.
- Record an earned win once at match resolution, before the result animation. A draw or retirement keeps the best completed record. Refreshing the page ends any active reign but preserves the all-time board.
- Group by venue-local calendar day and format. Start a new board at the next match after midnight. Credit a match to its start date. Provide a confirmed staff action to reset the venue board.
- IndexedDB stores settings, event day, match IDs, reign ID, alias, format, wins and timestamp on the current browser profile and origin. If unavailable, show **Session only** and use memory. No shared standings across unrelated Cloud Run visitors.

**Optional spectator display.** A second tab on the same origin, opened with `?display=1`, subscribes through BroadcastChannel. Show current score, crown, all-time Top 10 and the last highlight. Send a full state snapshot on connection and recover after reload. The spectator view cannot issue commands or write scores. The main display works alone.

## 7. Presentation and replay

### Arena and HUD

Use original stylized 3D art. Frame a large boss in the middle, two opposing lightning arcs over the arena and directional warning badges along the outer edges. Use a hand-painted 2D forest clearing behind the live 3D actors. Align the guardian with the central stone dais and scale the background with the replay camera. Shade the canopy behind the HP bar. The center of the boss is a stable gameplay anchor even when the model recoils.

| Screen region | Persistent information |
| --- | --- |
| Top left / right | Alias, crown, round pips, blue diamond vs red chevron |
| Top center | Boss name, integer HP, proportional bar, marked 1,000-HP zone |
| Middle | Incoming projectiles, readable impact flashes and grouped damage text |
| Bottom corners | **A · CAST** and **L · CAST**, then cast feedback and a countdown until ready |
| Bottom center | Brief warnings, tiebreak cue, captions and result reason |

Use a fixed three-quarter view during play. Avoid camera movement, glare and large text covering projectiles during the last 2,000 HP. Preserve the playfield aspect ratio when resizing. Pair color with shape, labels and left/right placement. Reduced motion removes shake, rapid zooms and orbit shots. Every required audio cue has a visual equivalent.

### Replay direction

Each winning round loops from the gameplay angle. The boss and painted background zoom together to 1.3× at impact and return to 1× during the collapse. A red REC dot identifies replay playback. The bottom banner shows the winning seat, pilot, score, and timing or HP. Next Game and Space advance to the next round or open match results. The handoff timer starts when match results open.

| Time per loop | Playback |
| --- | --- |
| 0–0.16 s | Hold the current image |
| 0.16–0.68 s | Rewind to one second before impact |
| 0.68–1.28 s | Approach the winning cast at normal speed |
| 1.28–2.16 s | Slow the cast to about 0.32× |
| 2.16–4.16 s | Play the last 120 ms before impact and first 80 ms after impact at 0.1× |
| 4.16–5.80 s | Show the collapse and return to the wide view |

Only the first replay plays impact audio. Each rewind rebuilds the displayed battle from captured events. The live score remains fixed. Reduced motion keeps the result and advance button without camera moves or rewind effects.

**Honest comparisons.** Show a time margin only when both casts were charging at the kill and both would have been lethal at their respective arrivals against the fleet-only trajectory from that point. Use scheduled arrival difference, not render frame counts. Otherwise show **“650 HP before impact”**, **“Shot unused”** or **“Early by 120 HP”** as appropriate. An early miss is the HP left after that player's nonlethal hit. Never label an early hit as late.

### Sound

Create distinguishable launch, travel and impact sounds. Prioritize player fire and heavy warnings over the machine gun. Limit concurrent voices and avoid stacking identical impacts. Use short optional calls such as **“Steal!”**, **“Match point!”** and **“Shutdown!”** with captions. Keep attract mode silent by default. Test a full match muted in a noisy room.

## 8. Browser architecture

### Runtime boundaries

| Layer | Responsibility |
| --- | --- |
| TypeScript simulation | Seeded waves, timestamped inputs, HP, impact ordering, CPU, round and match state. No Babylon.js or browser dependencies |
| Babylon.js presentation | WebGL 2 scene, glTF / GLB meshes, skeletons, trails, particles, lighting, camera rig, replay views |
| Browser interface | HTML/CSS HUD and controls, audio unlock, keyboard and pointer adapters, focus and fullscreen handling |
| Venue services | IndexedDB, optional BroadcastChannel display and diagnostics. Failures here must not stop combat |
| Build and hosting | Vite production bundle, same-origin assets and a static HTTP server on Cloud Run |

### Timing contract

- Use a monotonic match clock with integer microsecond timestamps. Start with a 120 Hz fixed simulation step and interpolate for rendering. Resolve launches and impacts at their timestamps inside a step. Never round a shot to a display frame.
- Normalize both players' event timestamps to the same clock. Drain queued inputs in timestamp order before advancing simulation. Process same-time launches together. Apply the impact ordering in section 3.
- Evaluate paths from launch time and authored duration. Collision with the target occurs at the scheduled arrival. Cosmetic mesh intersections, slow motion and frame drops cannot alter damage.
- For a long stall, pause and rearm both players instead of silently skipping the decisive interval. Start with a 250 ms stall threshold. Test the actual booth keyboard for simultaneous A and L registration.
- Keep three seconds of timestamped snapshots and events in a ring buffer. Capture boss pose time, HP, active projectile IDs and paths, launch and arrival times, effects seeds, shot state and result. Freeze this history on resolution. Rebuild visuals from event time rather than storing video frames.
- Dispose match listeners, timers, audio and temporary effects on reset. Reuse meshes and particle pools. Keep shared assets loaded between rounds.

### Performance targets

Target recent desktop Chrome and Edge at 1920 × 1080, with a 1280 × 720 fallback. Check WebGL 2 at startup and show an actionable compatibility message if unavailable. Record the test machine and browser version with performance results.

- Aim for 60 FPS and a 95th percentile frame time below 20 ms on the booth machine after warm-up.
- Preload all required boss assets, audio, fonts and shaders before enabling competitive play. Show load progress, retry on failure and warm up the first explosion offscreen.
- Prefer compressed textures, baked lighting and pooled effects. Lower resolution, particle density, bloom and shadow quality before reducing gameplay visibility. Keep every damaging projectile and timing cue.
- Run at least 100 consecutive automated matches and a 30-minute browser soak. Check for accumulating observers, audio voices, GPU resources and duplicate score writes.

## 9. Demo and booth delivery

**First play.** Booth mode defaults to on. Tutorial opens a practice battle on the standard or event stage. The player chooses A or L for the first cast. A 1,000 damage strike reduces 2,500 HP to 1,500. One bomb deals 700 damage, leaving 800 HP. Wait for the player to cast on the same side and finish the boss. This path bypasses scoring, opponents and replay. How to play opens the written rules directly.

**Controls.** The single Settings button holds sound, fullscreen and reduced motion. The main menu also offers a persistent Booth mode switch and visible PIN-gated Moderator settings in both modes. The local PIN is a convenience guard against accidental changes. For deployment details and test commands, see [README](README.md).

**Cloud Run serves the build. The browser runs the match.** The public demo opens directly into the join screen with a clear solo action and two-player option. Watch demo starts silent attract mode with two slow-motion replays per boss and a Top 10 that switches between King of the Hill and Solo every six seconds. It also starts after 30 seconds on the main menu (20 seconds in booth mode). The same simulation and scoring rules apply in both.

1. Build the TypeScript project with Vite. Package the generated `dist/` directory and its assets in a lightweight static server container.
2. Configure the server to listen on `0.0.0.0` and the injected `PORT`. Serve the root page and static assets with correct content types. Use short cache lifetimes for HTML and versioned filenames for long-lived assets.
3. Deploy the demo as a public Google Cloud Run service. Check cold start, first visit, solo and PvP from a fresh browser profile without login or API keys. Keep the public URL available throughout judging.
4. For the venue, serve the same build from a local HTTP server at a stable localhost port. Bundle all assets locally. Test a fresh boot with Wi-Fi disabled. An already loaded cloud demo can finish matches offline, but a fresh remote page load requires connectivity unless offline caching is added.
5. Keep the venue board in the browser. Do not depend on instance-local Cloud Run files or server-side sessions. Switching from the public URL to localhost starts a separate board.

No deployment credentials, production service changes or external leaderboard are required to test the prototype. See the [Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract).

## 10. Production order and acceptance tests

### Milestones

| Stage | Deliverable | Exit condition |
| --- | --- | --- |
| 1. Timing prototype | Greybox arena, two lightning casts, one boss, authored wave, input log | Two humans can win by predicting an incoming hit. The worked example passes |
| 2. Complete match | Three bosses, solo AI, sudden death, Bo3 and end screen | Every match resolves or resets without staff help |
| 3. Spectacle | Original models, sound, readable effects and replay | Observers can identify the winner and explain the decisive impact |
| 4. Booth | Attract, seat retention, local records, offline venue build | Run a queue of new players and survive refresh, disconnect and idle tests |
| 5. Release | Cloud Run demo, public source, setup instructions, video | Fresh-profile smoke test and submission checklist pass |

If time is tight, cut Bo5, extra cameras and the secondary display first. Preserve the three playable encounters, local PvP, solo demo, decisive replay and clean reset.

### Test matrix

| Test | Expected result |
| --- | --- |
| Hit at 1,001, 1,000 and 1 HP | 1 HP remains in the first case. The other two award a win |
| Replay the 37 ms fixture at 30, 60 and 144 FPS | Same winner, same HP history and same measured margin |
| Swap P1 and P2 inputs across 1,000 seeded fixtures | Winners mirror exactly. Draws remain draws |
| Simultaneous lethal shots, fleet kill and both early | No arbitrary winner. Sudden death follows the defined rules |
| Hold join through GO, double-click and press during replay | No unintended shot or duplicate launch |
| Simulate every authored wave and allowed offset | At least one valid launch interval meets the target for that round |
| CPU test with identical visible history and different future events | Same decision until the visible histories diverge, given the same AI seed |
| Crown changes hands, champion retires, CPU wins, page reloads | One row per reign. No CPU crown or duplicate writes |
| Mute audio, enable reduced motion and resize | Controls, critical cues and outcome remain readable |
| Disable storage or disconnect spectator tab | Main match continues. Session-only board is labeled when needed |
| Lose focus during a close shot | Both sides pause. Resume preserves pending arrivals or voids after timeout |
| Start local build with network disabled | All three bosses, sounds, replays and local rankings work |

### Playtest questions

Run a first session with at least ten people unfamiliar with the prototype. Log anonymous observations locally. Use these as tuning goals, not claims about the current build.

- Can at least eight of ten start and fire without spoken instructions?
- Can at least seven explain why they won or lost after one replay?
- Does anyone intentionally fire above 1,000 HP by round two? If nobody does, improve the charge cue and attract example.
- Do players ask for another duel? Record rematch requests and reasons for leaving.
- Measure match length, queue turnover, missed shots, tiebreak frequency and side bias. If more than one in five rounds needs sudden death, widen valid windows before adding effects.

## 11. Hackathon delivery

Use [MINIGAME-RULES.md](./MINIGAME-RULES.md) for the local checklist. Verify final requirements against [Official Rules](https://cloud9.devpost.com/rules) and [Submission Specifics](https://cloud9.devpost.com/details/submission-specifics). The analytics project in HACKATHON.md is separate.

- Use an eligible JetBrains tool during development. WebStorm is the planned IDE. Document real examples such as debugging impact order and running simulation tests.
- Keep all names, artwork, models, sounds and UI original or appropriately licensed. Track source, license and redistribution rights for each third-party asset. No Riot game content is needed.
- Publish the source, permitted assets, open-source license, local run instructions, controls, methodology, testing notes and working demo link in English.
- Record a public YouTube demo under three minutes. Open with the close finish, show a full duel, explain one prediction, show the challenger handoff and local board, then demonstrate solo access and the actual JetBrains workflow.
- Submission deadline from the project checklist is **12 January 2027, 11:00 PST** or **13 January 2027, 02:00 ICT**. Keep the demo accessible through judging.

**Design review after the first playable build:** Decide whether 400 ms gives enough room for prediction, whether early hits helping the opponent feel fair, and whether the full replay should play on every win or only on close finishes. Change these values based on observed matches.


## Implementation notes for the local build

- Quick join selects King of the Hill when both seats join. Custom Duel remains available for a standalone match. Choose Bo3 or Bo5 inside either PvP mode.
- Solo and King of the Hill have separate all-time streak boards. Combine Bo3 and Bo5 for Hill. Moderator settings contains export and reset.
- The runtime advances between event timestamps and AI observation boundaries. Replays reconstruct the final second from the complete exchange timeline. Settings use localStorage. Scores use IndexedDB with a session fallback.
- The four extra arenas use an original generated background atlas and procedural Babylon.js actors. All five bosses shed armor in stages before collapsing. Detached pieces use the recorded HP history and stay visible through replay.
