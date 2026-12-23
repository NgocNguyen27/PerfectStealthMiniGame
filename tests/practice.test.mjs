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
