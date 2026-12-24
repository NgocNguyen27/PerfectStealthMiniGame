# Perfect Steal

Two fans, two keys, one last hit. Perfect Steal is a browser mini game for event booths, built for Category 3 (Event Mini Game) of the Cloud9 × JetBrains hackathon.

A boss loses health to a storm of incoming attacks. Each player has one attack, **Stormcall**. Whoever lands the last hit steals the win.

**[Play it in your browser](https://perfect-steal-906626861006.us-central1.run.app)** · no account, nothing to install

![The menu with the special event boss, Nimbus Sovereign](docs/gallery/menu.jpg)

| Steal the last hit                                            | See who was faster                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ![The Steal Now prompt during a duel](docs/gallery/steal.jpg) | ![A slow-motion replay of the winning Stormcall](docs/gallery/replay.jpg) |

## Run it

You need Node.js 22.18+ or 24 LTS, and a desktop browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL that Vite prints. In WebStorm, open the folder and use the Run icon next to **dev** in `package.json`. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

## Try it in two minutes

1. Choose **Tutorial**. Press A, watch the bomb open the steal zone, and press A again. The fight then rewinds. This time, press A as the bomb timer reads 0.4 s.
2. Choose **King of the Hill**. Enter two names or keep the suggested ones. Blue uses A and Red uses L. On a touch screen, tap your panel.
3. Watch the replay and choose **Results**. The winner keeps the seat. **Save card** makes a score card.
4. Open `/?display=1` in a second window of the same browser for the spectator screen. Click the game again before you play.
5. From the menu, open **Settings → Moderator settings**. The demo PIN is `0909`.

## How a round works

- **Stormcall** deals 1,000 damage. It lands 0.4 s after you press and is ready again 3 s after it lands.
- **Cast early** to speed up the round, then save the next cast for the last hit. Bombs, missiles and meteors show a warning on the side they come from.
- The **steal zone** opens at 1,000 effective HP, which includes armor. The first Stormcall to land there wins.
- The arena cannot take the last hit until a player with a ready cast has had 0.9 s to use it. After that, it can.
- Stormcalls that land less than 8 ms apart are a tie, because keyboards are not more precise than that. Ties, timeouts and arena kills lead to sudden death.
- **Steal timing** runs from the opening of the zone to your impact, so a predicted Stormcall can reach 0 ms. The grades are Perfect Steal (up to 25 ms), Incredible (75), Excellent (150), Great (300) and Secured.

| Boss             | What to watch                                                      |
| ---------------- | ------------------------------------------------------------------ |
| Storm Titan      | No ability. A clean test of timing.                                |
| Magma Golem      | Fire Pulse clears projectiles in flight. Stormcall still lands.    |
| Frost Guardian   | White armor adds up to 380 HP.                                     |
| Void Serpent     | Stormcall misses while it is inside its portal for 1.85 s.         |
| Celestial Dragon | Heals 420 HP or becomes invulnerable for 1.25 s.                   |
| Nimbus Sovereign | The 9,000 HP event boss. Cloud Shield dodges everything for 1.5 s. |

**Modes.** King of the Hill keeps the winner in the seat. Custom Duel is a single match. Both offer best of 1, 3 or 5. Solo vs AI is an endless run against a CPU that gets faster over ten levels.

## Run a booth

**Booth mode** is on by default. Change it in Settings, or open `/?booth=1` or `/?booth=0`.

- Matches start as best of 1. An empty name field uses the suggested name, so nobody has to type.
- An idle menu starts a silent demo after 15 s, with a countdown ring for the last 5 s. An abandoned lobby returns to the menu after 60 s, or 120 s when a champion holds the seat. A countdown warns first, and any key cancels it.
- After a round, the next game starts by itself after 11 s. The outline around the button shows the time left.
- Leaving a match or a reign takes two presses of Escape or **Back to Menu**.
- A filter rejects common abusive names. Moderators can remove a single entry under **Manage names**, export both boards as JSON, or reset them.
- The spectator screen replays the same events as the game, so it shows the live fight, the winning Stormcall and the Top 10.
- Scores stay in this browser. There is no account and no server. Reloading the page ends the current reign.

**Score cards.** On a hosted game, the card shows a QR code that opens the same card on a phone. The card data is part of the link and is not uploaded. A phone cannot open a `localhost` address. To offer codes from a local booth, set `VITE_PUBLIC_URL` to the address of the hosted game before you build.

**Moderator PIN.** Set `VITE_MODERATOR_PIN` to 4–8 digits before you build. The PIN prevents accidents, not attacks. It is visible in the built files, so do not reuse a private code.

**Slow graphics card.** Try Balanced or Performance under **Settings → Graphics**.

## Host it

`npm run build` writes a static site to `dist/`. Serve it over HTTP, or run `npm run preview` on the booth computer to play without internet. Keep the address and port the same to keep the scores.

The Dockerfile builds the site and serves it with nginx on `PORT` (8080 by default):

```sh
docker build -t perfect-steal .
docker run --rm -p 8080:8080 perfect-steal
```

## How it is built

TypeScript, Babylon.js, Web Audio, IndexedDB and Vite. The bosses are procedural 3D models.

| Part                                                   | Files                                                                   |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| Rules, deterministic and independent of the frame rate | `src/battle.ts`, `src/cpu.ts`, `src/practice.ts`                        |
| Game flow                                              | `src/main.ts`                                                           |
| Spectator screen                                       | `src/display.ts`                                                        |
| 3D scene and effects                                   | `src/arena.ts`, `src/guardians.ts`, `src/fracture.ts`, `src/impacts.ts` |
| Health bar, controls and prompts                       | `src/healthbar.ts`, `src/hud.ts`                                        |
| Scores, names and cards                                | `src/venue.ts`, `src/names.ts`, `src/card.ts`                           |

A round is a list of timed events. The replay and the spectator screen run the same list again, so they always agree with the result.

## Tests

| Command                   | Checks                                                                            |
| ------------------------- | --------------------------------------------------------------------------------- |
| `npm test`                | Rules, timing, tutorial, names and scores                                         |
| `npm run test:booth`      | 100 accelerated best-of-5 matches, handoffs, timeouts, storage and moderation     |
| `npm run test:event`      | The built game in real time: touch, settings, fullscreen and the spectator screen |
| `node tests/arenas.mjs`   | All six arenas, replay seeking and reduced motion                                 |
| `npm run test:perf`       | Frame times on this computer                                                      |
| `npm run test:soak -- 30` | 30 minutes of the demo loop                                                       |

The browser tests need Google Chrome. Run `npm run build` before `test:event`, `test:perf` and `test:soak`.

## License

The code is under the [MIT License](LICENSE). Media, fonts and libraries have their own terms: see the [distribution notices](public/licenses/README.md) and the [art and audio credits](public/fx/CREDITS.md). The arena backgrounds were generated with OpenAI image generation. The two announcer lines were synthesized with Qwen3-TTS.
