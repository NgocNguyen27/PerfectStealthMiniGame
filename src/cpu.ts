import { cooldown, Battle, wave, type Side, weapons } from "./battle.ts";

// Target impact time after crossing the effective damage threshold.
export const reactionTargets = [
  1000, 820, 670, 550, 450, 365, 295, 225, 160, 100,
] as const;
export const soloLevel = (wins: number) =>
  Math.min(wins + 1, reactionTargets.length);
const spread = (mean: number) => Math.min(30, mean / 20);

// Box–Muller with a three-sigma cap to avoid extreme outliers.
export function sampleReaction(mean: number, random = Math.random) {
  const z =
    Math.sqrt(-2 * Math.log1p(-random())) * Math.cos(2 * Math.PI * random());
  return mean + Math.round(spread(mean) * Math.max(-3, Math.min(3, z)));
}

export class Cpu {
  next = 0;
  ready = 0;
  readonly target: number;
  private readonly sample: (mean: number) => number;
  private planned?: number;

  constructor(
    level: number,
    sample: (mean: number) => number = sampleReaction,
  ) {
    this.target = reactionTargets[level - 1];
    this.sample = sample;
  }

  // Keep one timing decision across frames and projectile updates.
  get reaction() {
    return (this.planned ??= this.sample(this.target));
  }

  onCast(impact: number) {
    this.ready = this.next = impact + cooldown;
    this.planned = undefined;
  }
}

// Observe launches and impacts at their exact timestamps even across slow frames.
// Future launches set wake-up times only. No opposing cast enters the forecast.
export function stepCpu(cpu: Cpu, b: Battle, side: Side, time: number) {
  let fired = false;
  const [damage, delay] = weapons.player;
  while (!b.result) {
    const t = Math.max(
      cpu.ready,
      Math.min(cpu.next, b.events[b.cursor]?.at ?? Infinity),
    );
    if (t > time || t >= b.limit) break;
    b.advance(t);
    if (b.result) break;
    let hp = b.effective;
    const safe = t + b.blocked(t);
    let open = hp <= damage ? (b.inRangeAt ?? t) : Infinity;
    let next = b.events[b.cursor]?.at ?? Infinity;
    if (cpu.reaction < delay && hp > damage) {
      for (let i = b.cursor; i < b.events.length; i++) {
        const hit = b.events[i];
        if (
          hit.skill ||
          hit.side !== undefined ||
          (hit.cleared && hit.cleared <= t)
        )
          continue;
        const launch = hit.at - weapons[hit.kind][1];
        if (launch > t) {
          next = Math.min(next, launch);
        } else if (hit.at >= safe) {
          hp -= weapons[hit.kind][0];
          if (hp <= damage) {
            open = hit.at;
            break;
          }
        }
      }
    }
    const cast = Math.max(t, safe - delay, open + cpu.reaction - delay);
    if (cast === t) {
      if (!b.fire(side, t)) break;
      fired = true;
      cpu.onCast(b.shots[side]!.at);
    } else {
      cpu.next = Math.min(next, cast);
    }
  }
  return fired;
}

const fastest = reactionTargets[reactionTargets.length - 1];
const slowest = reactionTargets[0];
const validationTimes = [
  fastest - Math.round(3 * spread(fastest)),
  ...reactionTargets,
  slowest + Math.round(3 * spread(slowest)),
];

// Keep the same pool for every level. A late gun launch or a canceled bomb
// can otherwise make the forecast impossible even without a human cast.
export function soloBattle(boss: number, random = Math.random) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const events = wave(0, random, boss);
    // Check both timing extremes as well as the means. Probes must never
    // roll a random reaction or they would reject almost every wave.
    const playable = validationTimes.every((target) => {
      const probe = new Battle(0, events, boss);
      stepCpu(new Cpu(1, () => target), probe, 1, probe.limit);
      return (
        probe.result?.reactionMs === target &&
        probe.events.filter((e) => e.side === 1).length === 1
      );
    });
    if (playable) return new Battle(0, events, boss);
  }
  // Seed 4 is validated for every boss in the timing tests.
  return new Battle(
    0,
    wave(0, () => 4 / 4294967296, boss),
    boss,
  );
}
