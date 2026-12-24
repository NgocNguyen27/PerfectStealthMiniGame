import { Battle, weapons, type Side } from "./battle.ts";
import { stealGrade } from "./timing.ts";

type Cue = "action" | "watch" | "cast" | "done" | "retry";
export type Step = {
  sim: number;
  after: number;
  cue: Cue;
  title: string;
  tip: string;
  // The fight at an earlier moment, while the lesson plays backwards.
  rewind?: Battle;
  // Set once the prediction lesson should begin.
  next?: Side;
};
const hold = 3200;
const reverse = 1700;
const bombAt = 4300;
// The rewind stops here, once the first cast has landed.
const resume = 1000;
const cast = weapons.player[1];

// Practice has its own Battle and never passes through record() or a CPU turn.
// Lesson one spends an early cast, then waits at 800 HP for the steal.
// Lesson two passes a side and asks for a Stormcall that lands with the bomb.
// It starts at the exact moment of lesson one that the rewind returns to.
export function practice(boss: number, predict?: Side) {
  const impact = predict === undefined ? bombAt : bombAt - resume;
  const battle = new Battle(0, [], boss);
  battle.limit = Number.POSITIVE_INFINITY;
  battle.max = weapons.player[0] + weapons.bomb[0] + 800;
  battle.hp = predict === undefined ? battle.max : weapons.bomb[0] + 800;
  const full = battle.hp;
  // The first cast already broke some armor. Keep it broken.
  const earlier =
    predict === undefined
      ? []
      : [{ at: cast - resume, loss: weapons.player[0], hp: full }];
  battle.damage.push(...earlier);
  let player = predict;
  let start: number | undefined;
  let finish: number | undefined;

  function begin(side: Side, now: number) {
    start = now;
    player = side;
    battle.events.push({
      kind: "bomb",
      at: impact,
      direction: side ? -1 : 1,
    });
  }
  function press(side: Side, now: number) {
    if (player === undefined) {
      begin(side, now);
      return battle.fire(side, 0);
    }
    if (player !== side || finish !== undefined || start === undefined)
      return false;
    if (predict === undefined && battle.hp > weapons.player[0]) return false;
    if (!battle.fire(side, now - start)) return false;
    finish = battle.shots[side]!.at;
    return true;
  }

  // Play the round backwards to the start of the prediction lesson.
  function rewound(progress: number) {
    const from = Math.max(finish!, impact) + 2000;
    const to = predict === undefined ? resume : 0;
    const eased = progress ** 2 * (3 - 2 * progress);
    const time = from + (to - from) * eased;
    const end = Math.max(finish!, impact);
    const sim = Math.min(time, end);
    const past = new Battle(0, battle.events, boss);
    past.limit = battle.limit;
    past.max = battle.max;
    past.hp = full;
    past.damage.push(...earlier);
    past.advance(sim);
    return { rewind: past, sim, after: time - sim };
  }
  function draw(now: number, still = false): Step {
    if (predict !== undefined && start === undefined) begin(predict, now);
    if (start === undefined || player === undefined)
      return { sim: -1, after: 0, cue: "action", title: "", tip: "" };
    const missed =
      predict !== undefined && finish !== undefined && finish < impact;
    const sim = Math.min(missed ? impact : (finish ?? Infinity), now - start);
    battle.advance(sim);
    const key = player ? "L" : "A";
    const message = (cue: Cue, title: string, tip: string): Step => ({
      sim,
      after:
        battle.result || (missed && sim === impact)
          ? Math.min(2000, now - start! - sim)
          : 0,
      cue,
      title,
      tip,
    });
    const predictText = [
      "This time, predict it",
      `Stormcall takes 0.4 s to land. Press ${key} when the bomb timer reads 0.4 s.`,
    ] as const;
    const over = missed
      ? sim >= impact
      : battle.result && predict === undefined;
    const ended = over ? now - start - sim : 0;
    if (ended >= hold + reverse)
      return { ...message("watch", ...predictText), next: player };
    if (ended >= hold)
      return {
        ...message("watch", ...predictText),
        ...(still ? {} : rewound((ended - hold) / reverse)),
      };
    if (missed && sim >= finish!)
      return message(
        "retry",
        "Too early",
        "Your Stormcall landed " +
          Math.ceil(impact - finish!) +
          " ms before the bomb. Watch the timer and try again.",
      );
    if (battle.result) {
      if (predict === undefined)
        return message(
          "done",
          "Steal secured!",
          "Stormcall takes 0.4 s to land. Cast it before the zone opens to hit first.",
        );
      const ms = battle.result.reactionMs!;
      return message(
        "done",
        stealGrade(ms) + " · " + ms + " ms",
        ms < cast
          ? "You cast before the zone opened. That beats any reaction."
          : "You waited for the zone. Cast as the bomb timer reads 0.4 s to go faster.",
      );
    }
    if (finish !== undefined || (predict === undefined && sim < cast))
      return message(
        "cast",
        "Casting Stormcall",
        "It lands 0.4 s after you press.",
      );
    if (sim < impact)
      return predict === undefined
        ? message(
            "watch",
            "Watch the bomb",
            "It opens the steal zone at 1,000 HP.",
          )
        : message("watch", ...predictText);
    return message(
      "action",
      "Press " + key + " to steal!",
      battle.hp + " HP left. Stormcall takes 0.4 s to land, so don’t wait.",
    );
  }
  function shift(ms: number) {
    if (start !== undefined) start += ms;
  }
  return { battle, press, draw, shift };
}
