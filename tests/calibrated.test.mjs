import test from "node:test";
import assert from "node:assert/strict";
import studies from "../src/lib/inspectionCalibration.json" with { type: "json" };
import { calibrated } from "../src/lib/inspectionRisk.ts";
for (const [key, m] of Object.entries(studies))
  test(key + " calibration uses separate sites and matches Python", () => {
    const train = new Set(m.train.map((r) => r.site));
    assert.equal(train.size, m.sites);
    assert.ok(m.train.every((r) => Number.isFinite(r.outOfFoldLogit)));
    for (const r of [...m.test, ...m.additional]) {
      assert.ok(!train.has(r.site));
      const result = calibrated(key, r.age, r.length, r.spans, r.structure);
      for (const k of [
        "probability",
        "raw",
        ...(r.previous == null ? [] : ["previous"]),
      ])
        assert.ok(Math.abs(result[k] - r[k]) < 1e-10);
      assert.equal(result.outside, r.outside);
      assert.equal(result.futureRisk, null);
    }
    for (const [k, d] of [
      ["probability", m.results],
      ["raw", m.raw],
      ["previous", m.original],
    ])
      assert.ok(
        Math.abs(
          m.test.reduce((sum, r) => sum + (r[k] - r.label) ** 2, 0) /
            m.test.length -
            d.brier,
        ) < 1e-10,
      );
  });
test("unknown types do not default to concrete", () => {
  assert.throws(() => calibrated("defect", 20, 100, 5, "Slab"));
  assert.throws(() => calibrated("reverse", 20, 100, null, "constructor"));
  assert.throws(() => calibrated("defect", 20, 100, 5, null));
});
