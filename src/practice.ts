import { Battle, weapons, type Side } from "./battle.ts";

// Practice has its own Battle and never passes through record() or a CPU turn.
// Keep animating at 800 HP without further attacks while the player reads.
export function practice(boss: number) {
  const impact = 4300;
  const battle = new Battle(0, [], boss);
  battle.limit = Number.POSITIVE_INFINITY;
  battle.max = battle.hp = weapons.player[0] + weapons.bomb[0] + 800;
  let player: Side | undefined;
  let start = 0;
  let finish: number | undefined;

  function press(side: Side, now: number) {
    if (player === undefined) {
      start = now;
      player = side;
      battle.events.push({
        kind: "bomb",
        at: impact,
        direction: side ? -1 : 1,
      });
      return battle.fire(side, 0);
    }
    if (
      player !== side ||
      finish !== undefined ||
      battle.hp > weapons.player[0]
    )
      return false;
    if (!battle.fire(side, now - start)) return false;
    finish = battle.shots[side]!.at;
    return true;
  }

  function draw(now: number) {
    if (player === undefined)
      return { sim: -1, after: 0, cue: "action", title: "", tip: "" };
    const sim = Math.min(finish ?? Infinity, now - start);
    battle.advance(sim);
    const after = battle.result
      ? Math.min(2000, now - start - battle.result.at)
      : 0;
    const key = player ? "L" : "A";
    const message = (
      cue: "action" | "watch" | "cast" | "done",
      title: string,
      tip: string,
    ) => ({
      sim,
      after,
      cue,
      title,
      tip,
    });
    if (battle.result)
      return message(
        "done",
        "Steal secured!",
        "You landed the last hit. In a duel, beat the other player to it.",
      );
    if (finish !== undefined || sim < weapons.player[1])
      return message(
        "cast",
        "Casting lightning",
        "Your strike lands after 0.4 seconds.",
      );
    if (sim < impact)
      return message(
        "watch",
        "Watch the bomb",
        "Wait for the bomb to drop the boss to 800 HP.",
      );
    return message(
      "action",
      "Press " + key + " to steal!",
      "800 HP left. Cast now or tap your side to finish the boss.",
    );
  }
  function shift(ms: number) {
    start += ms;
  }
  return { battle, press, draw, shift };
}
