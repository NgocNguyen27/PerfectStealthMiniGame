export type Side = 0 | 1;
export const weapons = {
  ability: [0, 0],
  gun: [10, 310],
  arrow: [150, 950],
  plasma: [150, 680],
  bomb: [700, 2350],
  rocket: [500, 1550],
  meteor: [850, 2100],
  pulse: [400, 2000],
  player: [1000, 400],
} as const;
export const strikeDamage = weapons.player[0].toLocaleString("en-US");
export type Kind = keyof typeof weapons;
export type Hit = {
  at: number;
  kind: Kind;
  side?: Side;
  direction?: number;
  skill?: Skill;
  cleared?: number;
};
export type Result = {
  at: number;
  winner?: Side;
  reason: string;
  reactionMs?: number;
  leadMs?: number;
};
export const keys = ["A", "L"];
export const names = ["Blue", "Red"];
export const warnings: Partial<Record<Kind, number>> = {
  bomb: 850,
  rocket: 700,
  meteor: 800,
};

export const eventBoss = 5;
export const bosses = [
  { name: "Storm Titan", hp: 6000, tip: "Watch the arrows and rockets" },
  {
    name: "Magma Golem",
    hp: 7500,
    tip: "Fire Pulse destroys airborne projectiles",
  },
  { name: "Frost Guardian", hp: 7000, tip: "White armor takes damage first" },
  { name: "Void Serpent", hp: 8000, tip: "Shots miss inside the portal" },
  {
    name: "Celestial Dragon",
    hp: 9000,
    tip: "Watch for healing and invulnerability",
  },
  {
    name: "Nimbus Sovereign",
    hp: 9000,
    tip: "Cloud Shield · Time your hit for Nimbus’s return",
  },
];
export function lineup(best: number, booth = false) {
  const opener = booth ? eventBoss : 0;
  if (best === 1) return [opener];
  return best === 5 ? [opener, 1, 2, 3, 4] : [opener, 1, 4];
}

export const cooldown = 3000;
// Keyboards report keys in steps of several milliseconds. A smaller gap says
// more about the hardware than about the players, so it counts as a tie.
export const tieWindow = 8;
// Early casts can move the opening anywhere in a wave. The arena cannot take
// the last hit until a player with a ready cast has had time to use it.
export const stealGrace = 900;
export type Skill = "fire" | "ice" | "void" | "heal" | "immune" | "cloud";
export const powers = {
  cloud: { label: "Cloud Shield", duration: 1500 },
  fire: { label: "Fire pulse", duration: 600 },
  ice: { label: "Ice armor", duration: 660 },
  void: { label: "Void shift", duration: 1850 },
  heal: { label: "Renewal", duration: 850 },
  immune: { label: "Invulnerable", duration: 1250 },
};
const dodges = new Set<Skill>(["void", "immune", "cloud"]);
export const shieldValue = 380,
  healValue = 420;
export type Power = Hit & { skill: Skill };
// All random choices happen before GO. Store the resulting timeline in the replay.
export function wave(tie = 0, random = Math.random, boss = 0): Hit[] {
  let seed = Math.floor(random() * 4294967296) >>> 0;
  const range = (min: number, max: number) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return min + Math.floor((seed / 4294967296) * (max - min + 1));
  };
  if (tie) return [{ at: range(2050, 2950), kind: "pulse" }];
  const direction = () => (range(0, 1) ? 1 : -1);
  // Reject waves that can skip the steal window. A bounded fallback uses the
  // same validation below, even when the caller supplies a constant RNG.
  for (let attempt = 0; attempt <= 256; attempt++) {
    if (attempt === 256) seed = 1; // known playable schedule if random candidates fail
    const events: Hit[] = [];
    let at = range(400, 870);
    while (at < 18000) {
      const side = direction();
      for (let i = range(4, 10); i > 0; i--) {
        events.push({ kind: "gun", at, direction: side });
        at += range(80, 150);
      }
      at += range(260, 830);
    }
    for (const [kind, min, max] of [
      ["arrow", 700, 1800],
      ["plasma", 1500, 3500],
    ] as const) {
      for (let t = range(1100, 2300); t < 18000; t += range(min, max))
        events.push({ at: t, kind, direction: direction() });
    }
    const heavy: Hit[] = [];
    for (const [kind, min, max] of [
      ["rocket", 2500, 5000],
      ["bomb", 3000, 6000],
      ["meteor", 4000, 7000],
    ] as const) {
      const first = weapons[kind][1] + warnings[kind]! + range(380, 5100);
      for (let t = first; t < 18000; t += range(min, max))
        heavy.push({ kind, at: t, direction: direction() });
    }
    heavy.sort((a, b) => a.at - b.at);
    const accepted: Hit[] = [];
    for (const e of heavy) {
      if (boss === 1 && e.kind !== "bomb") {
        // Alternate rockets and meteors, even when a bomb separates them.
        const previous = [...accepted].reverse().find((h) => h.kind !== "bomb");
        if (previous?.kind === e.kind) continue;
      }
      const start = e.at - weapons[e.kind][1] - warnings[e.kind]!;
      // Two simultaneous warnings are readable if they occupy different channels.
      if (
        accepted.some(
          (h) =>
            e.at - h.at < 1310 ||
            (h.kind !== "rocket" && e.kind !== "rocket" && start < h.at),
        )
      )
        continue;
      if (accepted.filter((h) => h.at > start).length >= 2) continue;
      accepted.push(e);
      events.push(e);
    }

    if (boss === 1) {
      // Concentrate damage around heavy arrivals, with quieter gaps.
      for (const h of accepted) {
        for (let j = 0; j < 3; j++)
          events.push({
            kind: j === 0 ? "arrow" : "plasma",
            at: h.at + 120 + j * 165,
            direction: direction(),
          });
      }
    } else if (boss >= 2) {
      for (let t = range(1300, 1900); t < 16800; t += range(1050, 1550)) {
        events.push(
          { kind: "arrow", at: t, direction: -1 },
          { kind: "plasma", at: t + range(110, 340), direction: 1 },
        );
        if (boss === 3 || boss === 4 || boss === eventBoss)
          events.push({ kind: "arrow", at: t + 480, direction: direction() });
      }
    }

    if (boss) {
      for (let t = range(2700, 4300); t < 14400; t += range(4400, 5700)) {
        const skill: Skill =
          boss === 1
            ? "fire"
            : boss === eventBoss
              ? "cloud"
              : boss === 2
                ? "ice"
                : boss === 3
                  ? "void"
                  : range(0, 1)
                    ? "heal"
                    : "immune";
        events.push({ kind: "ability", at: t, skill });
      }
      if (boss === 1 || boss === 3)
        for (let t = range(1500, 2400); t < 16400; t += range(800, 1310))
          events.push({ kind: "plasma", direction: direction(), at: t });
    }
    events.sort((a, b) => a.at - b.at);

    // Validate against the exact same shields, dispels and phase changes as live play.
    const probe = new Battle(0, events, boss);
    probe.advance(18000);
    const open = probe.damage.find((d) => d.hp <= weapons.player[0])?.at;
    const end = probe.result!.at;
    if (
      !open ||
      open < 8900 ||
      open > 15500 ||
      end - open < 680 ||
      end > 17800 ||
      probe.hp > 0
    )
      continue;
    if (
      probe.skills.some(
        (p) => p.at > open && p.at < open + 680 && p.skill !== "fire",
      )
    )
      continue;
    if (
      new Set(accepted.filter((h) => h.at <= open).map((h) => h.kind)).size !==
      3
    )
      continue;
    const playable = events.filter((e) => e.at <= end);
    // A pulse needs an existing projectile with time to enter the arena.
    if (
      boss === 1 &&
      playable.some(
        (p) =>
          p.skill === "fire" &&
          !playable.some(
            (e) =>
              !e.skill &&
              e.at >= p.at &&
              e.at - weapons[e.kind][1] + 100 <= p.at,
          ),
      )
    )
      continue;
    return playable;
  }
  throw new Error("Invalid wave configuration");
}

export class Battle {
  damage: { at: number; loss: number; hp: number }[] = [];
  max: number;
  hp: number;
  events: Hit[];
  shots: (Hit | undefined)[] = [];
  lastStrike = [-Infinity, -Infinity];
  early = [0, 0];
  cursor = 0;
  result?: Result;
  limit: number;
  boss: number;
  missed = ["", ""];

  armor = 0;
  lethalHP = 0;
  private inRangeSince?: number;
  get inRangeAt() {
    return this.inRangeSince;
  }
  private trackRange(at: number) {
    if (this.effective > weapons.player[0]) this.inRangeSince = undefined;
    else if (this.hp > 0) this.inRangeSince ??= at;
  }
  healed = 0;
  skills: Power[];
  get effective() {
    return this.hp + this.armor;
  }
  // Lock the seat from the accepted press through impact and the full cooldown.
  remaining(i: number, t: number) {
    const shot = this.shots[i];
    return shot
      ? Math.max(
          0,
          Math.round(shot.at * 1000) + cooldown * 1000 - Math.round(t * 1000),
        ) / 1000
      : 0;
  }
  blocked(t: number) {
    const phase = this.skills.find(
      (p) =>
        dodges.has(p.skill) && p.at <= t && t < p.at + powers[p.skill].duration,
    );
    return phase ? phase.at + powers[phase.skill].duration - t : 0;
  }
  private guarded(at: number, landed = at) {
    if (this.inRangeSince === undefined) return false;
    // Count from the moment someone can act: after the opening, after a dodge
    // and once either cast is back. Read casts from the event list, because a
    // replay already knows shots that had not been fired at this point.
    let from = this.inRangeSince;
    for (const p of this.skills)
      if (dodges.has(p.skill) && p.at < at)
        from = Math.max(from, p.at + powers[p.skill].duration);
    const ready = [0, 0];
    for (const e of this.events)
      if (e.side !== undefined && e.at < landed)
        ready[e.side] = Math.max(ready[e.side], e.at + cooldown);
    return at < Math.max(from, Math.min(...ready)) + stealGrace;
  }
  private take(amount: number, spare = false) {
    if (spare) amount = Math.min(amount, this.effective - 1);
    const absorbed = Math.min(this.armor, amount);
    this.armor -= absorbed;
    this.hp = Math.max(0, this.hp - (amount - absorbed));
  }
  constructor(tie = 0, events?: Hit[], boss = 0) {
    this.boss = boss;
    events ??= wave(tie, Math.random, boss);
    this.max = this.hp = tie ? 1200 : bosses[boss].hp;
    this.limit = tie ? 5000 : 18000;
    this.skills = tie ? [] : events.filter((e): e is Power => !!e.skill);
    const pulses = this.skills.filter((p) => p.skill === "fire");
    this.events = events.map((e) => {
      if (e.side !== undefined) {
        this.shots[e.side] = e;
        return e;
      }
      if (e.skill) return e;
      const pulse = pulses.find(
        (p) => e.at - weapons[e.kind][1] <= p.at && p.at <= e.at,
      );
      return pulse ? { ...e, cleared: pulse.at } : e;
    });
  }
  fire(side: Side, ms: number) {
    if (
      ms < 0 ||
      this.result ||
      this.remaining(side, Math.round(ms * 1000) / 1000) > 0 ||
      ms >= this.limit
    )
      return false;
    const hit: Hit = {
      kind: "player",
      side,
      at: Math.round(ms * 1000) / 1000 + weapons.player[1],
    };
    this.shots[side] = hit;
    this.missed[side] = "";
    this.early[side] = 0;
    this.events.push(hit);
    this.events.sort((a, b) => a.at - b.at);
    return true;
  }
  advance(now: number) {
    while (!this.result && this.cursor < this.events.length) {
      const at = this.events[this.cursor].at;
      if (at > Math.min(now, this.limit)) break;
      const group: Hit[] = [];
      while (this.events[this.cursor]?.at === at)
        group.push(this.events[this.cursor++]);

      for (const e of group) {
        if (e.skill === "ice") this.armor = shieldValue;
        if (e.skill === "heal") {
          this.healed = Math.min(this.max - this.hp, healValue);
          this.hp += this.healed;
        }
      }
      this.trackRange(at);
      const active = group.filter((e) => !e.skill && !e.cleared);
      if (!active.length) continue;
      if (this.blocked(at)) {
        for (const e of active)
          if (e.side !== undefined)
            this.missed[e.side] =
              this.boss === eventBoss
                ? "DODGED"
                : this.boss === 3
                  ? "MISSED"
                  : "IMMUNE";
        continue;
      }
      const before = this.hp;
      for (const e of active)
        if (e.side === undefined) {
          this.take(weapons[e.kind][0], this.guarded(at));
          this.trackRange(at);
        }
      if (!this.hp) this.result = { at, reason: "Fleet took the kill" };
      else {
        const shots = active.filter((e) => e.side !== undefined);
        const before = this.effective;
        for (const shot of shots) this.lastStrike[shot.side!] = at;
        this.take(shots.length * weapons.player[0]);
        if (!this.hp) {
          this.lethalHP = before;
          const winner = shots[0].side!;
          const rival = this.shots[1 - winner];
          // Compare scheduled impacts at input precision, independent of FPS.
          const delta = rival ? Math.round((rival.at - at) * 1000) / 1000 : 0;
          const inbound = this.events
            .slice(this.cursor)
            .reduce(
              (d, e) =>
                d +
                (e.at <= at + delta &&
                !e.cleared &&
                !this.blocked(e.at) &&
                e.side === undefined
                  ? weapons[e.kind][0]
                  : 0),
              0,
            );
          const viable =
            delta > 0 &&
            delta < 400 &&
            (inbound < before || this.guarded(at + delta, at)) &&
            at + delta <= this.limit &&
            !this.blocked(at + delta) &&
            !this.skills.some((p) => p.at > at && p.at <= at + delta);
          // Never round a qualifying lead up to the excluded 400 ms.
          const leadMs = viable ? Math.min(399, Math.floor(delta)) : undefined;
          this.result =
            shots.length === 2 || (viable && delta < tieWindow)
              ? { at, reason: "Simultaneous hit" }
              : {
                  at,
                  winner,
                  leadMs,
                  reason:
                    leadMs === undefined
                      ? before + " HP before impact"
                      : leadMs + " ms ahead",
                  reactionMs: Math.round(at - (this.inRangeSince ?? at)),
                };
        } else if (shots.length) {
          this.trackRange(at);
          for (const s of shots) this.early[s.side!] = this.effective;
        }
      }
      this.hp = Math.max(0, this.hp);
      if (before > this.hp)
        this.damage.push({ at, loss: before - this.hp, hp: this.hp });
    }
    if (!this.result && now >= this.limit)
      this.result = { at: this.limit, reason: "Time expired" };
  }
}
