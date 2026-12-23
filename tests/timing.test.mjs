import test from "node:test";
import assert from "node:assert/strict";
import { stealGrade } from "../src/timing.ts";

test("steal timing grades include both ends of each displayed interval", () => {
  for (const [start, end, grade] of [
    [0, 25, "Perfect Steal"],
    [26, 75, "Incredible"],
    [76, 150, "Excellent"],
    [151, 300, "Great"],
    [301, 18000, "Secured"],
  ]) {
    assert.equal(stealGrade(start), grade);
    assert.equal(stealGrade(end), grade);
  }
});
