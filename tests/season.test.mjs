import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  wave,
  bosses,
  shieldValue,
  healValue,
  eventBoss,
  powers,
} from "../src/battle.ts";
import {
  Cpu,
  stepCpu,
  soloBattle,
  soloLevel,
  reactionTargets,
  sampleReaction,
} from "../src/cpu.ts";
import { Venue, rank, reign } from "../src/venue.ts";
for (let id = 0; id < bosses.length; id++)
  test(bosses[id].name + " playable windows and frame-independent bots", () => {
    for (let i = 0; i < 150; i++) {
      const hits = wave(0, () => i / 151, id);
      const b = new Battle(0, hits, id);
      b.advance(18000);
      const open = b.damage.find((d) => d.hp <= 1000).at;
      assert.ok(
        open >= 8900 &&
          open <= 15500 &&
          b.result.at - open >= 680 &&
          b.hp === 0,
      );
      assert.equal(b.blocked(open + 679), 0);
      const simulate = (dt) => {
        const a = new Battle(0, hits, id),
          c = new Cpu(1 + (i % 10), (mean) => mean + (i % 21) - 10);
        for (let t = 0; t < 19000 && !a.result; t += dt) {
          stepCpu(c, a, 1, t);
          a.advance(t);
        }
        return [a.shots[1], a.result];
      };
      assert.deepEqual(simulate(33), simulate(250));
    }
  });

const skill = (skill, at = 3200) => ({ kind: "ability", skill, at });
test("ice absorbs a finite amount with same-tick overflow", () => {
  const b = new Battle(0, [skill("ice"), { at: 3200, kind: "arrow" }], 2);
  b.advance(3200);
  assert.equal(b.armor, shieldValue - 150);
  assert.equal(b.hp, b.max);
  b.fire(0, 3210);
  b.advance(3610);
  assert.equal(b.armor, 0);
  assert.equal(b.hp, b.max + shieldValue - 1150);
});
test("Cloud Shield dodges all incoming damage in live play and replay", () => {
  const b = new Battle(
    0,
    [
      skill("cloud"),
      ...["gun", "arrow", "plasma", "bomb", "rocket", "meteor", "pulse"].map(
        (kind, i) => ({ kind, at: 3200 + i * 200 }),
      ),
      { kind: "bomb", at: 4700 },
    ],
    eventBoss,
  );
  b.fire(0, 2800);
  b.advance(4200);
  b.fire(1, 4299);
  const replay = new Battle(0, b.events, eventBoss);
  for (const battle of [b, replay]) {
    battle.advance(4699);
    assert.equal(battle.hp, battle.max);
    assert.equal(battle.armor, 0);
    assert.equal(battle.missed[0], "DODGED");
    assert.equal(battle.missed[1], "DODGED");
    assert.ok(battle.remaining(0, 4699) > 0);
    battle.advance(4700);
    assert.equal(battle.hp, battle.max - 700);
  }
});
test("portal, cloud and invulnerability end exactly at their published times", () => {
  for (const [id, name, duration] of [
    [eventBoss, "cloud", powers.cloud.duration],
    [3, "void", 1850],
    [4, "immune", 1250],
  ]) {
    const b = new Battle(0, [skill(name), { at: 3200, kind: "rocket" }], id);
    b.fire(0, 2800);
    b.advance(3200);
    assert.equal(b.hp, b.max);
    assert.ok(b.missed[0]);
    b.fire(1, 2800 + duration);
    b.advance(5200);
    assert.equal(b.hp, b.max - 1000);
  }
});
test("pulse clears only airborne fleet shots and leaves lightning intact", () => {
  const b = new Battle(
    0,
    [
      skill("fire"),
      { at: 3200, kind: "arrow" },
      { at: 4080, kind: "rocket" },
      { at: 5000, kind: "arrow" },
    ],
    1,
  );
  b.fire(0, 2900);
  b.advance(5000);
  assert.equal(b.max - b.hp, 1150);
  assert.equal(b.events.filter((e) => e.cleared).length, 2);
});
test("dragon heal caps at max and can save an otherwise lethal hit", () => {
  const b = new Battle(0, [skill("heal", 100), skill("heal")], 4);
  b.advance(100);
  assert.equal(b.hp, b.max);
  b.hp = 700;
  b.fire(0, 2800);
  b.advance(3200);
  assert.equal(b.hp, healValue - 300);
  assert.equal(b.result, undefined);
});
test("CPU timing varies around the displayed mean without frame rerolls", () => {
  let seed = 87;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (const mean of reactionTargets) {
    const samples = Array.from({ length: 5000 }, () =>
      sampleReaction(mean, random),
    );
    const average = samples.reduce((a, b) => a + b) / samples.length;
    const rms = Math.sqrt(
      samples.reduce((sum, n) => sum + (n - mean) ** 2, 0) / samples.length,
    );
    const within = samples.filter((n) => Math.abs(n - mean) <= mean * 0.1);
    assert.ok(within.length / samples.length >= 0.94);
    assert.ok(Math.abs(average - mean) < 1.5);
    assert.ok(Math.abs(rms - Math.min(30, mean / 20)) < 1.5);
  }
  let calls = 0;
  const cpu = new Cpu(1, () => (++calls === 1 ? 970 : 1020));
  const b = new Battle(1, [{ kind: "pulse", at: 1800 }]);
  for (let t = 0; t <= 2800; t += 16) {
    stepCpu(cpu, b, 1, t);
    b.advance(t);
  }
  assert.equal(b.result.reactionMs, 970);
  assert.equal(calls, 1);
  assert.equal(cpu.reaction, 1020);
});

test("Solo CPU progresses from reactive to predictive and caps at level 10", () => {
  for (let wins = 0; wins <= 12; wins++) {
    const level = soloLevel(wins);
    assert.equal(level, Math.min(10, wins + 1));
    const b = new Battle(1, [{ kind: "pulse", at: 1800 }]);
    const c = new Cpu(level, (mean) => mean);
    stepCpu(c, b, 1, 1800 + reactionTargets[level - 1] - 401);
    assert.equal(b.shots[1], undefined);
    stepCpu(c, b, 1, 3000);
    b.advance(3000);
    assert.equal(b.result.reactionMs, reactionTargets[level - 1]);
    if (level === 1) assert.equal(b.shots[1].at, 2800);
    if (level === 10) assert.equal(b.result.reactionMs, 100);
  }
});
test("Solo AI ignores other inputs and unlaunched shots", () => {
  const b = new Battle(0, [{ kind: "gun", at: 400 }]);
  b.hp = 1010;
  b.fire(0, 0);
  const c = new Cpu(10, (mean) => mean);
  stepCpu(c, b, 1, 89);
  assert.equal(b.shots[1], undefined);
  stepCpu(c, b, 1, 99);
  assert.equal(b.shots[1], undefined);
  stepCpu(c, b, 1, 100);
  assert.equal(b.shots[1].at, 500);
});
test("Solo CPU respects cooldown after a predicted projectile is cleared", () => {
  const b = new Battle(
    0,
    [
      { kind: "ability", at: 1800, skill: "fire" },
      { kind: "rocket", at: 2000 },
      { kind: "arrow", at: 4800 },
    ],
    1,
  );
  b.hp = 1500;
  const c = new Cpu(10, (mean) => mean);
  stepCpu(c, b, 1, 6000);
  const shots = b.events.filter((e) => e.side === 1);
  assert.equal(shots.length, 2);
  assert.ok(shots[1].at - shots[0].at >= 3400);
});
test("one record per reign, shutdown, daily rollover and combined hill formats", () => {
  const v = new Venue();
  let old;
  for (let i = 1; i <= 3; i++) {
    old = reign(old, "day", 1, "Pilot 001", [120, 0, 85][i - 1]).crown;
    v.change({ ...old, value: i, board: "hill-3", at: i });
  }
  assert.equal(v.rows.length, 1);
  assert.equal(old.fastestMs, 0);
  assert.equal(reign(old, "day", 0, "A", 70).crown.fastestMs, 70);
  assert.equal(rank(v.rows)[0].value, 3);

  v.change({ id: "bo5", board: "hill-5", day: "day", value: 4, at: 10 });
  v.change({ id: "solo", board: "solo-5-1", day: "day", value: 1000, at: 5 });
  assert.deepEqual(
    rank(v.rows).map((r) => r.value),
    [4, 3],
  );

  v.change({
    id: "yesterday",
    board: "hill-3",
    day: "yesterday",
    value: 7,
    at: 0,
  });
  assert.deepEqual(
    rank(v.rows).map((r) => r.value),
    [7, 4, 3],
  );
  assert.ok(reign(old, "day", 0, "Pilot 002", 50).shutdown);
  assert.equal(reign(old, "tomorrow", 1, "Pilot 001", 50).crown.wins, 1);
});

test("200 mirrored launch pairs per boss preserve results", () => {
  const total = bosses.length * 200;
  for (let i = 0; i < total; i++) {
    const id = i % bosses.length;
    const events = wave(0, () => i / total, id);
    const ref = new Battle(0, events, id);
    ref.advance(18000);
    const at = ref.damage.find((d) => d.hp <= 1000).at - 400;
    const mirrored = [0, 1].map((side) => {
      const b = new Battle(0, events, id);
      b.fire(side, at + (i % 43) - 20);
      b.fire(1 - side, at + (i % 31) - 12);
      b.advance(18000);
      return b.result;
    });
    assert.equal(mirrored[0].at, mirrored[1].at);
    assert.equal(mirrored[0].reason, mirrored[1].reason);
    assert.equal(
      mirrored[0].winner,
      mirrored[1].winner === undefined ? undefined : 1 - mirrored[1].winner,
    );
  }
});
test("1000 HP threshold, simultaneous fleet and player, and final deadline", () => {
  for (const hp of [1, 1000, 1001]) {
    const b = new Battle(0, []);
    b.hp = hp;
    b.fire(0, 0);
    b.advance(400);
    assert.equal(b.result?.winner, hp <= 1000 ? 0 : undefined);
    assert.equal(b.hp, Math.max(0, hp - 1000));
  }
  const b = new Battle(0, [{ at: 18000, kind: "rocket" }]);
  b.hp = 1500;
  b.fire(0, 17600);
  b.advance(18000);
  assert.equal(b.result.winner, 0);
  const c = new Battle(0, [
    { at: 16000, kind: "plasma" },
    { at: 18000, kind: "rocket" },
  ]);
  c.hp = 600;
  c.fire(1, 17600);
  c.advance(18000);
  assert.equal(c.result.reason, "Fleet took the kill");
});

test("all fire pulses have a target and replay uses the same cleared shots", () => {
  for (let i = 0; i < 300; i++) {
    const b = new Battle(
      0,
      wave(0, () => i / 300, 1),
      1,
    );
    for (const skill of b.skills)
      assert.ok(b.events.some((e) => e.cleared === skill.at));
    b.fire(0, 85.005);
    assert.equal(b.fire(0, 3085.005), false);
    assert.ok(b.fire(0, 3485.005));
    b.advance(18000);
    const replay = new Battle(0, b.events, 1);
    replay.advance(18000);
    assert.deepEqual(replay.damage, b.damage);
    assert.deepEqual(replay.result, b.result);
  }
});

test("Reaction time ends at impact, including predicted same-tick steals", () => {
  for (const ms of [0, 37]) {
    const b = new Battle(1, [{ at: 2000, kind: "pulse" }]);
    b.fire(0, 1600 + ms);
    b.advance(5000);
    assert.equal(b.result.reactionMs, ms);
  }
  const duel = new Battle(0, []);
  duel.hp = 1800;
  duel.fire(0, 100);
  duel.fire(1, 375);
  duel.advance(900);
  assert.equal(duel.result.reactionMs, 275);
});
test("Armor resets the reaction window until the boss is in range again", () => {
  const b = new Battle(
    0,
    [{ at: 500, kind: "arrow" }, skill("ice", 600), { at: 950, kind: "bomb" }],
    2,
  );
  b.hp = 1050;
  b.fire(1, 600);
  b.advance(1200);
  assert.equal(b.result.reactionMs, 50);
});

test("Solo waves support all ten timing targets across bosses and fallback", () => {
  for (let boss = 0; boss < bosses.length; boss++) {
    for (const random of [() => 4 / 4294967296, () => 0, Math.random]) {
      const base = soloBattle(boss, random);
      reactionTargets.forEach((target, index) => {
        const b = new Battle(0, base.events, boss),
          cpu = new Cpu(index + 1, (mean) => mean);
        for (let t = 0; t <= b.limit && !b.result; t += 113) {
          stepCpu(cpu, b, 1, t);
          b.advance(t);
        }
        assert.equal(b.result.reactionMs, target);
      });
    }
  }
});
