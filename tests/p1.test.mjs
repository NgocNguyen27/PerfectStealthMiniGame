import test from "node:test";
import assert from "node:assert/strict";
import { lineup } from "../src/battle.ts";
import { reign, rank } from "../src/venue.ts";
import { emptyStats, completeMatch, currentStats } from "../src/eventStats.ts";
import { finishEvents } from "../src/finish.ts";

test("Express and series use the selected arena opener", () => {
  for (const booth of [true, false]) {
    const first = booth ? 5 : 0;
    assert.deepEqual(lineup(1, booth), [first]);
    assert.deepEqual(lineup(3, booth), [first, 1, 4]);
    assert.deepEqual(lineup(5, booth), [first, 1, 2, 3, 4]);
  }
});

test("station daily totals reset independently of the last 60 minutes", () => {
  const day = completeMatch(emptyStats("Mon"), "Mon", 1000, 15100, 9, false);
  const night = completeMatch(day, "Mon", 2000, 16900, 1, true);
  assert.deepEqual(night, {
    day: "Mon",
    matches: 2,
    duration: 32000,
    streak: 9,
    shutdowns: 1,
    recent: [1000, 2000],
  });
  assert.deepEqual(currentStats(night, "Tue", 3601000), {
    ...emptyStats("Tue"),
    recent: [2000],
  });
  assert.deepEqual(currentStats(night, "Tue", 3602000), emptyStats("Tue"));
});

test("nine Express defenses count as one reign and can be shut down", () => {
  let crown;
  for (let i = 0; i < 9; i++) crown = reign(crown, "Mon", 0, "Ace", 53).crown;
  assert.equal(crown.wins, 9);
  assert.equal(rank([{ board: "hill-1", value: crown.wins }])[0].value, 9);
  const next = reign(crown, "Mon", 1, "Rival", 20);
  assert.equal(next.shutdown, true);
  assert.equal(next.crown.wins, 1);
});

test("replay distinguishes prediction from reaction and only labels valid opponents", () => {
  const b = {
    result: { at: 2000, winner: 1, leadMs: 123 },
    inRangeAt: 1980,
    shots: [{ at: 2123 }, { at: 2000 }],
  };
  assert.deepEqual(
    finishEvents(b).map((e) => [e.label, e.at]),
    [
      ["Red cast", 1600],
      ["Blue cast", 1723],
      ["≤ 1,000 HP", 1980],
      ["Impact", 2000],
    ],
  );
  delete b.result.leadMs;
  assert.ok(!finishEvents(b).some((e) => e.kind === "rival"));
  assert.deepEqual(finishEvents({ result: { at: 900 } }), []);
});
