# Perfect Steal

A local browser game about stealing the final hit from a rival. Choose solo against a CPU, a two-player duel or a winner-stays competition on one machine. Babylon.js renders the actors and effects. The browser runs combat and keeps the local scores.

## Run in WebStorm

Use Node.js 22.18+ or 24 LTS. Open the project folder and run the following in the integrated terminal.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For subsequent sessions use the Run icon next to **dev** in package.json. On Windows, use npm.cmd if PowerShell blocks npm.ps1.

## Judge walkthrough

1. **Booth mode ON** is the default on first launch. Look for the CLOUD9 FAN EVENT label beside Settings and Nimbus Sovereign labeled SPECIAL EVENT BOSS. Change modes via Settings.
2. Choose **Tutorial**. Press A (blue) or L (red) to hit the boss. Watch a single bomb take it down to 800 HP. Use the same key again to steal. Practice never affects rankings.
3. Choose **Menu → King of the Hill**. Enter two names, play a series and challenge the winner. Watch the winning strike in slow motion. Try Save card at the end.
4. Choose **Settings → Moderator settings** on the main menu. Use `0909` on the default demo build. Export JSON is safe to try. Reset records clears local scores after confirmation.

## Play

- **Tutorial** uses a 2,500 HP training boss and the live arena. Tap a player panel or press a key. Choose **How to play** from the menu for the written guide.

- Select King of the Hill or Custom Duel, then choose Express BO1, Best of 3 or Best of 5. Setup shows the boss order, controls and estimated active time. Estimates cover the middle 80% of 300 seeded matches per format and mode, assuming both players aim for the first steal window. They include countdowns and exclude replay and lobby waits. Reproduce with `node --experimental-strip-types tests/durations.mjs`. Space opens Custom Duel setup. The boss carousel previews the roster. PvP starts on Storm Titan in standard mode and Nimbus Sovereign in booth mode.
- **Steal timing** measures the time from the latest drop to 1,000 effective HP or less (including armor) until the winning strike lands. A perfectly predicted strike can show 0 ms. The grades are Perfect Steal (0–25 ms), Incredible (26–75), Excellent (76–150), Great (151–300) and Secured (301+). Grades do not affect wins or records. With sound enabled, Ryan calls out Perfect Steal and Incredible once when the badge appears. Other grades have no voice line. Replays never repeat the callout.
- Solo vs AI is an endless run of BO1 games. Enter a display name or leave it blank for a generated alias. Each win draws another random boss and raises the CPU level up to 10. A loss ends the run. The CPU targets 1,000, 820, 670, 550, 450, 365, 295, 225, 160 and 100 ms from the 1,000 HP threshold to impact. The CPU panel shows the target for the current level. The CPU can anticipate incoming projectiles when its sampled time is below 400 ms, usually from level 6. A player can change the timing by damaging the boss early.
- For quick join, press A or L. A second player can claim the other side within five seconds to start King of the Hill. Otherwise the CPU takes the vacant side.
- The replay timeline shows the winning cast, entry into the 1,000 HP zone and impact in round time. A second cast and a lead appear only for valid finishes less than 400 ms apart. Watch the replay loop from a fixed angle with a gentle zoom on impact. In PvP, select **Next Game** between rounds or **Results** after a match win. Space performs the same action. Reduced motion shows a stationary camera instead.
- Blue uses A. Red uses L. Tap either on-screen panel to cast Stormcall.
- Stormcall deals 1,000 damage after 400 ms. Missiles deal 500 damage, bombs 700 and meteors 850. Cast again 3 seconds after the bolt lands (3.4 seconds between presses). The panel shows your remaining cooldown. Both players can keep attacking after an early hit. The first lethal impact wins, so anticipate incoming damage.
- The inner ring shows the 400 ms cast time. The outer ring and countdown show the three-second cooldown starting at impact. The top bar tracks the winners in order with blue B and red R markers.
- For a first test, press as HP enters the striped 1,000 zone. Then try predicting an incoming hit. When the missile reticle turns gold, its time to impact equals the 400 ms Stormcall cast time. Actual HP is red. The gold trail shows recent damage.
- If an incoming attack takes the last hit, time runs out or both players land the finishing strike together, the result banner counts down three seconds to sudden death. Watch for the pulse that takes the core from 1,200 to 800 HP. Two unresolved tiebreaks end in a draw.
- Escape or **Back to Menu** next to Settings exits the match. Escape inside Settings closes that dialog. Each round starts with 3 → 2 → 1 → GO! Losing focus restarts the intro on resume or pauses a live match. Press Space or tap to resume after a two-second countdown. Thirty seconds away or two exchanges without a human cast releases the seats.
- Best of 3 follows Storm Titan, Magma Golem and Celestial Dragon. Best of 5 inserts Frost Guardian and Void Serpent before the dragon. Bosses signal abilities 850 ms before activation. Sudden death resets the cooldowns and suspends boss abilities.

| Boss | What to watch |
| --- | --- |
| Magma Golem | Fire Pulse clears airborne projectiles. Lightning still lands. |
| Frost Guardian | The white segment is up to 380 additional HP. Count both white and red against your 1,000 damage. |
| Void Serpent | Time the end of the 1.85 s portal. Lightning can charge while the serpent is absent. |
| Celestial Dragon | Watch for 420 healing or 1.25 s of invulnerability. Healing leaves broken armor on the ground. |
| Nimbus Sovereign | A 9,000 HP sky raptor. Cloud Shield hides Nimbus for 1.5 seconds and dodges all damage. Cast during the last 0.4 seconds to hit on its return. |

- High scores shows separate all-time Top 10 tables for Solo and King of the Hill. Each win updates a single streak record with the best steal timing. Both PvP formats share the Hill board.

## Booth and spectator setup

The **Booth mode** switch saves your preference in this browser. Use `/?booth=1` to open directly in event mode or `/?booth=0` for standard mode. The switch clears this URL override when toggled. Event mode puts King of the Hill first, uses the sky arena for practice and the opening PvP round, and adds event styling to scorecards and the spectator screen. Solo draws from all six bosses.

Select Watch demo or leave the main menu idle for 30 seconds (20 seconds in booth mode). Silent attract mode cycles through all six bosses and replays each close finish twice. The Top 10 switches between King of the Hill and Solo every six seconds. Press A or L to join, or Esc to return to the menu. Demo matches never count toward records.

Enter two distinct display names (up to 16 characters each) to start King of the Hill. After each match, the winner keeps their name and seat with no countdown. Enter a new challenger’s name and choose Start challenge, or choose Retire. Fastest shows the lowest steal timing from rounds won by the champion during matches won in that streak. Older records without timing data show a dash. Defeating a champion with at least three wins triggers Shutdown. The next challenger sees the champion during the countdown.

For a second screen, open /?display=1 in another window on the same origin and browser profile. Return focus to the game before starting. The display receives live score updates and the all-time Hill Top 10 through BroadcastChannel. Use one active game window per station.

IndexedDB keeps records by local match start date. Each reign occupies a single row, sorted by wins and then earliest achievement. A refresh retires the active champion. Session only means records are in memory. Settings use localStorage. Moderator settings remain visible in both main menus. Export JSON downloads local Solo and Hill records. Reset records requires confirmation and clears every saved board and station statistics on that origin.

Moderator settings show completed matches in the last 60 minutes and today’s match count, average match duration, highest Hill streak and shutdowns. A Solo level counts as a match. Duration runs from the opening countdown through the deciding hit, including breaks between rounds. The daily summary uses the local completion date. These station statistics are anonymous and stored separately from the score export.

Each arena has its own weather, entrance and impact effects. Environmental intensity increases below 35% effective HP on standard boss waves and peaks in the steal zone. Reduced motion holds the weather still and skips entrance movement and arena shockwaves. Run `node tests/arenas.mjs` to verify all six arenas in Chrome, including replay seeks and restoring motion.

Settings → Graphics controls 3D resolution and particle density. Start with Native (100%). Try Balanced (85%) or Performance (70%) on a slower GPU. Text and controls stay at full resolution. After a production build, compare frame intervals with `node tests/performance.mjs 1 booth 100` and `node tests/performance.mjs 1 booth 70`.

Before opening the booth, listen on the actual speakers at audience distance with the crowd present. Confirm both rare callouts are intelligible over hits and music, countdown beeps remain clear and a replay never repeats the voice. Check the other three grades for silence from the announcer.

The local PIN discourages accidental changes. The code runs entirely in the browser and the PIN is visible in the bundle. Set `VITE_MODERATOR_PIN` to 4–8 digits before starting Vite or building to override the demo value. Use a separate demo code and never reuse a private credential.

## Serving the game

Build with npm run build and serve dist over HTTP. For an offline venue, run npm run preview on the booth computer after building. Keep its URL and port stable to retain the same board. All required assets ship with the build. A fresh load from a remote URL requires connectivity.

The Dockerfile builds the frontend and serves it with nginx on the injected PORT, defaulting to 8080. To test the container locally with a running Docker engine, run docker build -t perfect-steal . followed by docker run --rm -p 8080:8080 perfect-steal. Cloud Run can build from this project directory. Visitors have independent boards, with no account or shared backend.

## Checks

- `npm test` covers the simulation, tutorial, timing and scoring.
- `npm run test:event` exercises the built game in Chrome, including touch, settings, PIN, fullscreen, spectator mode and the event boss.
- `npm run test:soak -- 30` runs attract mode for 30 minutes, logs browser metrics and checks that a new player can join. Run after building.

After building, run `node tests/performance.mjs 1` and `node tests/performance.mjs 4` separately. Append `standard` to sample Storm Titan instead of the event opener. These sample real-time Chrome animation frames for a short duel at normal speed and with 4× CPU throttling. Raw timestamps and game events go to `.test-artifacts/frames-*.json`. Confirm performance on the venue GPU separately.

Run `npm test` for simulation checks, `npm run build` for type checking and static production output, and `npm run preview` to serve the built files locally.

Run npm run test:booth with desktop Chrome installed for 100 accelerated Bo5 matches in an isolated profile. The test paints the first match and skips drawing the rest. It checks handoff, shutdown, timeout, output files, reload and reset. This does not measure real-time GPU performance. See the [design document](GDD.md) for the full playtest checklist.

## Effects

Nimbus Sovereign is a procedural Babylon.js model with nine halo markers, animated wings and detachable plates. All six arenas use backgrounds generated with OpenAI image generation and stored in `public/forest.png`, `public/arenas.png` and `public/sky.png`. See the [arena artwork credits](public/fx/CREDITS.md#arena-artwork).

The heavy impacts use a Babylon.js volumetric shader, a moving point light, a shockwave and ballistic debris. Flight sprites and sampled audio are bundled locally. See [asset sources and licenses](public/fx/CREDITS.md). Heavy attacks have edge countdowns and advance sound cues. The red bomb and amber meteor rings close at impact. Machine gun, arrow and energy attacks arrive without advance warning.

## License

The original source code and documentation are under the [MIT License](LICENSE). The game’s media, third-party libraries, fonts and trademarks have separate terms. See the [distribution notices](public/licenses/README.md) and [art and audio credits](public/fx/CREDITS.md).
