# Perfect Steal

**Category 3 · Event Mini Game**

## Elevator pitch

Two fans, two keys, one last hit. Predict a boss’s final 1,000 HP, settle the closest finishes in slow motion and defend your seat against the next fan.

## Inspiration

The loudest moment in an esports watch party can be the instant a team steals an objective. Could two people in a booth line get that same feeling without knowing a champion, an item build or a single key combination?

In Perfect Steal, one fan takes A and the other takes L. Both can see the same boss, the same incoming attacks and the same danger zone. They have to decide when to commit.

## What it does

Each player has one spell. Stormcall deals 1,000 damage and takes 400 milliseconds to land. An incoming missile might put the boss in range while your spell is in flight. Press too early and your rival can take the last hit during your cooldown. Wait too long and the arena itself can finish the boss.

Booth Mode shows the CLOUD9 FAN EVENT label beside Settings and opens on Nimbus Sovereign. Its Cloud Shield can make every incoming strike miss. Six bosses change the timing problem through different attacks, defenses and arenas. Players can choose an Express duel, a best-of-three or best-of-five series, or a solo run against a computer opponent with ten difficulty levels.

King of the Hill keeps the winner in their seat. The next challenger enters a name on the other side. Fans watching on a second monitor can follow the score and the local Top 10. When nobody is playing, a silent demo invites the next pair to join.

## How we built it

The simulation runs in TypeScript. Babylon.js renders the bosses, and the browser handles input, sound, replay and local scoring. The game generates its own attack patterns. It needs no account, match dataset or runtime AI service.

The simulation timestamps launches and impacts. Before accepting an attack pattern, it runs the encounter without player actions to check that there is a playable finishing window. The replay reconstructs the same events at a slower speed. IndexedDB stores the board on the station. A second browser window receives updates through BroadcastChannel.

## Challenges

How do you settle an argument about a close finish? A second player can press a key just after the winner, yet their shot might have missed because the boss disappeared or another attack would have landed first. The game checks those conditions before showing a lead under 400 milliseconds.

The replay answers two separate questions. In the [captured match](gallery/03-replay.jpg), Blue beat Red by **103 ms**. Blue’s strike landed **412 ms** after the boss entered the steal zone. The first number compares players. The second measures the winning strike against the opening.

## What we’re proud of

The [winner handoff](gallery/04-handoff.jpg) takes one new name. A moderator can export scores, view recent match counts and reset the local board. After a local build is installed, the booth computer can serve the game without venue Wi-Fi.

The automated checks include 37 simulation and scoring tests and 100 accelerated best-of-five matches. The browser checks also exercise the tutorial, replay, challenger handoff, spectator window and storage recovery. Accelerated checks verify game flow. Performance on the event hardware still needs a live test.

## What we learned

A clock that starts at the button press misses the skill we want to reward. A player can predict the moment a projectile will open the steal zone and land a strike almost exactly then. Measuring the impact against that opening makes a predicted steal visible on replay.

## What’s next

Test the game with first-time visitors at a real booth. Measure how quickly they can start without help and how long a complete seat change takes. Use that feedback to tune the tutorial and the first empty leaderboard.

## Built with

TypeScript, Babylon.js, WebGL 2, Web Audio, IndexedDB, BroadcastChannel, Vite, Node.js and Playwright.

## Testing instructions for judges

1. Open the demo in desktop Chrome or Edge with WebGL 2 enabled. Click once for audio if prompted. No account is required.
2. Choose **Tutorial**. Press **A**, let the bomb hit and press **A** again. Choose **Back to Menu**.
3. Choose **King of the Hill → Express BO1**. Enter two different names. Select **Start match**. Blue uses **A** and Red uses **L**. On a touch display, use the two player panels.
4. Wait for Nimbus to return from Cloud Shield. For a first attempt, press as HP reaches the striped zone. To try a predictive steal, cast just before an incoming hit brings the boss to 1,000 effective HP or less.
5. Watch the replay. Choose **Results** or press Space. The winner stays. Enter another name and select **Start challenge**. In a longer series, **Next Game** advances an unfinished match.
6. Optional second screen — open `/?display=1` on the same host, port and browser profile, then return focus to the game. Use `/?booth=1` for a direct booth launch.
7. Optional operator check — from the main menu open **Settings → Moderator settings**. The default demo PIN is `0909`. Try **Export JSON**. Reset records clears local data.

## Source and media

The source code is available under the [MIT License](../LICENSE). See [distribution notices](../public/licenses/README.md) and [art and audio credits](../public/fx/CREDITS.md). We used OpenAI image generation to create the backgrounds for all six arenas (`forest.png`, `arenas.png` and `sky.png`). Two short announcer lines were synthesized locally with Qwen3-TTS. The game uses its own boss models.
