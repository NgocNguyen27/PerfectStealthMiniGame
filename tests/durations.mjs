// Measure active time from first countdown to last impact. Excludes replay and lobby waits.
import { Battle, lineup, wave } from "../src/battle.ts";
let seed = 61;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (const booth of [false, true])
  for (const best of [1, 3, 5]) {
    const runs = [];
    for (let i = 0; i < 300; i++) {
      const score = [0, 0];
      let duration = 0;
      for (const id of lineup(best, booth)) {
        const events = wave(0, random, id);
        const probe = new Battle(0, events, id);
        probe.advance(18000);
        const open = probe.damage.find((d) => d.hp <= 1000).at;
        const live = new Battle(0, events, id);
        // Both sides time a cast for the first lethal window.
        live.fire(0, open - 400 + Math.floor(random() * 550));
        live.fire(1, open - 400 + Math.floor(random() * 550) + 0.5);
        live.advance(18000);
        duration += 3000 + live.result.at;
        // A tie leads to one pulse, which lands within about four seconds.
        if (live.result.winner === undefined) {
          duration += 3000 + 4000;
          live.result.winner = random() < 0.5 ? 0 : 1;
        }
        if (++score[live.result.winner] > best / 2) break;
      }
      runs.push(duration / 1000);
    }
    runs.sort((a, b) => a - b);
    console.log({
      booth,
      best,
      p10: runs[30],
      median: runs[150],
      p90: runs[270],
    });
  }
