import { type Battle, type Side } from "./battle.ts";

// Explain a lost round from the same timestamps that decided it.
export function lossReason(b: Battle, side: Side) {
  const r = b.result!;
  const shot = b.shots[side];
  if (!shot) return "never cast";
  if (shot.at > r.at) return "landed " + Math.ceil(shot.at - r.at) + " ms late";
  const left = b.remaining(side, r.at);
  if (!left) return "had a cast ready";
  const wait = (Math.ceil(left / 100) / 10).toFixed(1) + " s from ready";
  return (
    (b.missed[side] ? "missed the hidden boss" : "cast too early") +
    " · " +
    wait
  );
}
