import { test } from "node:test";
import assert from "node:assert/strict";
import { practice } from "../src/practice.ts";
import { eventBoss } from "../src/battle.ts";

for (const side of [0, 1])
  test("guided steal with side " + side, () => {
    const lesson = practice(side ? eventBoss : 0);
    const b = lesson.battle;
    assert.equal(lesson.draw(9000).sim, -1);
    assert.equal(b.events.length, 0);
    assert.equal(lesson.press(side, 9000), true);
    assert.equal(b.events.filter((e) => e.kind === "bomb").length, 1);
    lesson.draw(9399);
    assert.equal(b.hp, 2500);
    lesson.draw(9400);
    assert.equal(b.hp, 1500);
    lesson.shift(4200);
    lesson.draw(17499);
    assert.equal(b.hp, 1500);
    assert.equal(lesson.press(side, 17499), false);
    lesson.draw(17500);
    assert.equal(b.hp, 800);
    assert.ok(lesson.draw(34321).sim > 4300);
    assert.equal(b.result, undefined);
    assert.equal(lesson.press(1 - side, 34321), false);
    assert.equal(lesson.press(side, 34321.2221), true);
    lesson.draw(34720);
    assert.equal(b.result, undefined);
    lesson.draw(34722);
    assert.equal(b.result.winner, side);
    assert.equal(b.hp, 0);
    assert.ok(lesson.draw(36000).after > 1000);
  });

for (const side of [0, 1])
  test("prediction lesson with side " + side, () => {
    const lesson = practice(eventBoss, side);
    lesson.draw(1000);
    assert.equal(lesson.battle.hp, 1500);
    // The bomb lands at 3,300 ms and a cast takes 400 ms.
    assert.equal(lesson.press(side, 1000 + 2900), true);
    const step = lesson.draw(1000 + 3301);
    assert.equal(step.cue, "done");
    assert.equal(lesson.battle.result.winner, side);
    assert.match(step.title, /Perfect Steal · 0 ms/);
  });
test("prediction lesson explains an early strike and a late one", () => {
  const early = practice(0, 0);
  early.draw(0);
  early.press(0, 300);
  assert.equal(early.draw(900).cue, "retry");
  assert.match(early.draw(5000).tip, /2600 ms before the bomb/);
  // It rewinds and starts the same lesson again.
  assert.equal(early.draw(3300 + 3200).rewind.hp, early.battle.hp);
  assert.equal(early.draw(3300 + 4899).rewind.hp, 1500);
  assert.equal(early.draw(3300 + 4900).next, 0);
  const late = practice(0, 1);
  late.draw(0);
  assert.equal(late.draw(3500).cue, "action");
  late.press(1, 3600);
  assert.match(late.draw(4100).tip, /waited/);
});
test("the first lesson rewinds into the start of the prediction lesson", () => {
  const lesson = practice(eventBoss);
  lesson.press(1, 0);
  lesson.press(1, 0);
  lesson.draw(4300);
  lesson.press(1, 5000);
  assert.equal(lesson.draw(5400).cue, "done");
  assert.equal(lesson.draw(5400 + 3199).rewind, undefined);
  let last = Infinity;
  for (let t = 3200; t < 4900; t += 50) {
    const step = lesson.draw(5400 + t);
    assert.equal(step.next, undefined);
    assert.ok(step.sim + step.after <= last);
    last = step.sim + step.after;
  }
  const end = lesson.draw(5400 + 4899.99);
  assert.ok(Math.abs(end.sim - 1000) < 1);
  assert.equal(end.rewind.hp, 1500);
  // Reduced motion keeps the last frame instead of playing backwards.
  assert.equal(lesson.draw(5400 + 4000, true).rewind, undefined);
  const { next } = lesson.draw(5400 + 4900);
  assert.equal(next, 1);
  const second = practice(eventBoss, next);
  second.draw(0);
  assert.equal(second.battle.hp, end.rewind.hp);
  // Same damage at the same age, so the boss does not change its pose.
  assert.deepEqual(
    second.battle.damage.map((d) => ({ ...d, at: d.at + 1000 })),
    end.rewind.damage,
  );
});
test("a strike just before the bomb still leads to another try", () => {
  const lesson = practice(0, 0);
  lesson.draw(0);
  lesson.press(0, 2800);
  assert.equal(lesson.draw(3301).cue, "retry");
  assert.equal(lesson.draw(3300 + 4900).next, 0);
});
