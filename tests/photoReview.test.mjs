import test from "node:test";
import assert from "node:assert/strict";
import {
  focusAreas,
  mirrorCells,
  photoReview,
} from "../src/lib/photoReview.ts";
test("mirrored cue maps align and preserve separated peaks", () => {
  const a = Array(49).fill(0);
  a[0] = 1;
  a[1] = 0.95;
  a[48] = 0.9;
  a[24] = 0.8;
  assert.equal(mirrorCells(a)[6], 1);
  assert.deepEqual(
    photoReview(a, mirrorCells(a), true).areas.map((x) => x.id),
    ["A1", "G7", "D4"],
  );
  assert.deepEqual(photoReview(a, a, false).cells, a);
  assert.equal(focusAreas(Array(49).fill(0.25)).length, 0);
  assert.throws(() => mirrorCells([]));
});
