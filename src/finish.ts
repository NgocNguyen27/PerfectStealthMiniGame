import { keys, names, strikeDamage, weapons, type Battle } from "./battle.ts";

// Times are anchored to the adjudicated battle, not to the slow-motion clock.
export function finishEvents(battle: Battle) {
  const r = battle.result;
  if (r?.winner === undefined) return [];
  const events = [
    {
      kind: "cast",
      label: names[r.winner] + " cast",
      at: r.at - weapons.player[1],
    },
    {
      kind: "range",
      label: `≤ ${strikeDamage} HP`,
      at: battle.inRangeAt ?? r.at,
    },
    { kind: "impact", label: "Impact", at: r.at },
  ];
  if (r.leadMs !== undefined) {
    const side = 1 - r.winner;
    const rival = battle.shots[side];
    if (rival)
      events.push({
        kind: "rival",
        label: names[side] + " cast",
        at: rival.at - weapons.player[1],
      });
  }
  return events.sort((a, b) => a.at - b.at);
}

export function finishTrack(host: HTMLElement) {
  const line = document.createElement("div");
  const cursor = document.createElement("b");
  host.setAttribute("role", "img");
  host.append(line);
  let span = 1000;
  return {
    show(b: Battle) {
      const events = finishEvents(b);
      const at = b.result!.at;
      span = Math.max(1000, at - events[0].at);
      host.setAttribute(
        "aria-label",
        events
          .map((e) => e.label + " at " + (e.at / 1000).toFixed(3) + "s")
          .join(", "),
      );
      line.replaceChildren(cursor);
      const winner = b.result!.winner!;
      for (const event of events) {
        const mark = document.createElement("i");
        mark.className = event.kind;
        const position = 100 * (1 + (event.at - at) / span) + "%";
        if (event.kind === "cast")
          line.style.setProperty("--cast-at", position);
        mark.style.setProperty("--at", position);
        if (event.kind === "cast" || event.kind === "rival") {
          mark.textContent = keys[event.kind === "cast" ? winner : 1 - winner];
        }
        line.append(mark);
      }
    },
    seek(offset: number) {
      cursor.style.transform =
        "scaleX(" + Math.min(1, Math.max(0, 1 + offset / span)) + ")";
    },
  };
}
