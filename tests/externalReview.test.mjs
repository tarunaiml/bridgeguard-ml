import test from "node:test";
import assert from "node:assert/strict";
import { columns, parseExternal } from "../src/lib/externalReview.ts";
const row = [
  "defect",
  "ID-1",
  "Fixture A",
  "IN",
  "2020-02-29",
  "20",
  "35.4",
  "2",
  "Steel",
  "1",
  "Test page 4",
];
const next = [...row];
next[1] = "ID 2";
next[2] = "Fixture B";
next[9] = "0";
const parse = (r) => parseExternal("defect", [columns.split(","), row, r]);
test("new site checks accept both classes and retain source", () => {
  const rows = parse(next);
  assert.deepEqual(
    rows.map((r) => r.label),
    [1, 0],
  );
  assert.equal(rows[0].source, "Test page 4");
});
for (const [index, bad] of [
  [0, "reverse"],
  [1, "Id 1"],
  [1, "VASAI-CREEK"],
  [2, "Nand Nagri"],
  [2, "fixture a"],
  [3, "US"],
  [4, "2019-02-29"],
  [5, "-1"],
  [6, "Infinity"],
  [7, "2.1"],
  [8, "Slab"],
  [9, "1"],
  [9, ""],
  [10, "unknown"],
]) {
  test("reject invalid or reused field " + index + " " + bad, () => {
    const r = [...next];
    r[index] = bad;
    assert.throws(() => parse(r));
  });
}
