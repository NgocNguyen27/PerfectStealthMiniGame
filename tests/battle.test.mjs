import test from "node:test";
import assert from "node:assert/strict";
import { Battle, wave, weapons, warnings } from "../src/battle.ts";

test("2000 waves have a playable window and bounded heavy warnings", () => {
  const seconds = new Set(),
    first = new Set();
  for (let i = 0; i < 2000; i++) {
    const b = new Battle(
      0,
      wave(0, () => i / 2000),
    );
    const heavy = b.events.filter((e) => warnings[e.kind]);
    first.add(heavy[0].kind);
    assert.equal(new Set(heavy.map((e) => e.kind)).size, 3);
    for (const e of heavy) {
      const start = e.at - weapons[e.kind][1] - warnings[e.kind];
      assert.ok(start >= 0);
      assert.ok(
        heavy.filter(
          (h) =>
            h.at > start &&
            h.at - weapons[h.kind][1] - warnings[h.kind] <= start,
        ).length <= 2,
      );
    }
    b.advance(18000);
    const open = b.damage.find((d) => d.hp <= 1000).at;
    seconds.add(Math.floor(open / 1000));
    assert.ok(open >= 8900 && open <= 15500);
    assert.ok(b.result.at - open >= 680 && b.result.at <= 17800);
    const replay = new Battle(0, b.events);
    replay.advance(18000);
    assert.deepEqual(replay.damage, b.damage);
  }
  assert.ok(seconds.size >= 6);
  assert.equal(first.size, 3);
});
test("first lethal impact wins across render rates, seats and replays", () => {
  const events = wave(0, () => 0.25);
  const ref = new Battle(0, events);
  ref.advance(18000);
  const at = ref.damage.find((d) => d.hp <= 1000).at + 20;
  for (const fps of [30, 60, 144])
    for (const side of [0, 1]) {
      const b = new Battle(0, events);
      b.fire(1 - side, at - 400 + 37);
      b.fire(side, at - 400);
      assert.equal(b.fire(side, at - 390), false);
      for (let t = 0; t < 18000; t += 1000 / fps) b.advance(t);
      assert.equal(b.result.winner, side);
      const r = new Battle(0, b.events);
      r.advance(18000);
      assert.deepEqual(r.result, b.result);
      assert.deepEqual(r.damage, b.damage);
    }
});
test("missile, bomb and meteor damage match in combat and replay", () => {
  const b = new Battle(0, [
    { kind: "rocket", at: 2000 },
    { kind: "bomb", at: 3500 },
    { kind: "meteor", at: 5000 },
  ]);
  for (const run of [b, new Battle(0, b.events)]) {
    run.advance(5000);
    assert.deepEqual(
      run.damage.map((hit) => hit.loss),
      [500, 700, 850],
    );
  }
});

test("close finishes require two viable casts less than 400 ms apart", () => {
  const finish = (gap, side = 0, events = []) => {
    const b = new Battle(0, events);
    b.hp = 800;
    b.fire(side, 100);
    if (gap !== undefined) b.fire(1 - side, 100 + gap);
    b.advance(1000);
    return b.result;
  };
  for (const side of [0, 1]) {
    assert.equal(finish(123, side).leadMs, 123);
    assert.equal(finish(399.999, side).leadMs, 399);
    for (const gap of [0, 400, 401, undefined])
      assert.equal(finish(gap, side).leadMs, undefined);
  }
  assert.equal(finish(0.2).reason, "<1 ms ahead");
  assert.equal(finish(0.9).leadMs, 0);
  assert.equal(finish(123, 0, [{ at: 550, kind: "meteor" }]).leadMs, undefined);
});

test("simultaneous hits, misses and sudden death", () => {
  const b = new Battle(1);
  const t = b.events[0].at - 400;
  b.fire(0, t);
  b.fire(1, t);
  b.advance(5000);
  assert.equal(b.result.reason, "Simultaneous hit");
  const c = new Battle();
  assert.ok(c.fire(0, 1));
  for (const t of [1, 2, 400, 401, 3001, 3400.999]) {
    assert.equal(c.fire(0, t), false);
  }
  assert.equal(c.remaining(0, 401), 3000);
  c.fire(1, 3);
  c.advance(500);
  assert.equal(c.result, undefined);
  assert.equal(c.fire(0, 3400.999), false);
  assert.equal(c.fire(0, 3401), true);
  assert.equal(c.fire(1, 3401), false);
  assert.equal(c.fire(1, 3403), true);
  c.advance(3810);
  assert.equal(c.events.filter((e) => e.side !== undefined).length, 4);
  const replay = new Battle(0, c.events);
  replay.advance(3810);
  assert.deepEqual(replay.damage, c.damage);
  const d = new Battle(1);
  d.fire(1, d.events[0].at - 400);
  d.advance(5000);
  assert.equal(d.result.winner, 1);
});
test("overkill never produces negative HP or a duplicate break", () => {
  const b = new Battle(1, [{ at: 900, kind: "pulse" }]);
  b.fire(0, 590);
  b.advance(989.999);
  assert.equal(b.hp, 800);
  b.advance(990);
  b.advance(5000);
  assert.deepEqual(b.damage, [
    { at: 900, loss: 400, hp: 800 },
    { at: 990, loss: 800, hp: 0 },
  ]);
});

test("Stormcall tags track only resolved hits, including simultaneous and lethal hits", () => {
  const b = new Battle(0, []);
  b.fire(0, 0);
  b.fire(1, 0);
  b.advance(399);
  assert.deepEqual(b.lastStrike, [-Infinity, -Infinity]);
  b.advance(400);
  assert.deepEqual(b.lastStrike, [400, 400]);
  for (const skill of ["immune", "void"]) {
    const blocked = new Battle(0, [{ kind: "ability", skill, at: 350 }]);
    blocked.fire(0, 0);
    blocked.advance(450);
    assert.equal(blocked.lastStrike[0], -Infinity);
  }
  const final = new Battle(0, []);
  final.hp = 800;
  final.fire(1, 0);
  final.fire(0, 10);
  final.advance(600);
  assert.deepEqual(final.lastStrike, [-Infinity, 400]);
});
