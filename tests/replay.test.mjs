import test from "node:test";
import assert from "node:assert/strict";
import { replayFrame as frame, cycle, impact } from "../src/replay.ts";
test("Rewind, slow motion and fixed-angle zoom follow the presentation clock", () => {
  assert.equal(frame(cycle).offset, 1450);
  assert.equal(frame(cycle + 680).offset, -1000);
  assert.equal(frame(400).reverse, true);
  assert.equal(frame(680).offset, -1000);
  assert.equal(frame(1280).offset, -400);
  assert.equal(frame(impact).offset, 0);
  assert.equal(frame(impact + 200).offset, 20);
  for (let lap = 0; lap < 4; lap++) {
    const at = (t) => frame(lap * cycle + t).zoom;
    assert.equal(at(0), 1);
    assert.equal(at(680), 1);
    assert.ok(at(2160) > 1 && at(2160) < at(impact));
    assert.equal(at(impact), 1.3);
    assert.equal(at(4160), at(impact));
    assert.ok(at(5000) < at(impact) && at(5000) > 1);
    assert.equal(at(cycle), 1);
  }
});
