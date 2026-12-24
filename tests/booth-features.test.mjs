import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle } from "../src/battle.ts";
import { lossReason } from "../src/coach.ts";
import { nameAllowed, suggestName, tidyName } from "../src/names.ts";

const rot = (text) =>
  text.replace(/[a-z]/g, (c) =>
    String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97),
  );

test("names keep ordinary players and reject abuse", () => {
  for (const name of [
    "Linh",
    "Lan Anh",
    "Nguyễn Phúc",
    "Dickson",
    "Cassie",
    "Scunthorpe",
    "Hancock",
    "Essex",
    "Peacock",
    "Grape",
    "Assassin",
    "Shiitake",
    "Player 7",
    "山田",
    "Faker",
    "Raccoon",
    "Thérèse",
    "Class 5A",
  ])
    assert.ok(nameAllowed(name), name);
  for (const word of ["shpx", "fuvg", "nff", "avttre", "phag"]) {
    const bad = rot(word);
    for (const name of [
      bad,
      bad.toUpperCase(),
      bad.split("").join("."),
      "xx " + bad,
      bad.replace(/i/g, "1").replace(/s/g, "$").replace(/a/g, "4"),
    ])
      assert.ok(!nameAllowed(name), word + " / " + rot(name));
  }
  assert.equal(tidyName("  Lan   Anh "), "Lan Anh");
});
test("suggested names fit the field, pass the filter and stay unique", () => {
  const taken = [];
  for (let i = 0; i < 200; i++) {
    const name = suggestName(taken);
    assert.ok(name.length <= 16 && nameAllowed(name), name);
    assert.ok(!taken.includes(name));
    taken.push(name);
  }
});
test("a loss names its cause", () => {
  const lose = (rivalShots) => {
    const b = new Battle(0, []);
    b.hp = 800;
    for (const at of rivalShots) b.fire(1, at);
    b.fire(0, 5000);
    for (const at of rivalShots) if (at > 5000) b.fire(1, at);
    b.advance(6000);
    return b;
  };
  assert.equal(lossReason(lose([]), 0 + 1), "never cast");
  const late = new Battle(0, []);
  late.hp = 800;
  late.fire(0, 100);
  late.fire(1, 220);
  late.advance(1000);
  assert.equal(lossReason(late, 1), "landed 120 ms late");
  const early = new Battle(0, []);
  early.hp = 1900;
  early.fire(1, 0);
  early.advance(500);
  early.fire(0, 1000);
  early.advance(2000);
  assert.equal(early.result.winner, 0);
  assert.equal(lossReason(early, 1), "cast too early · 2.0 s from ready");
});
