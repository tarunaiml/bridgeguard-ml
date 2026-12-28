import test from "node:test";
import assert from "node:assert/strict";
import study from "../src/lib/inspectionAudit.json" with { type: "json" };
import { estimate, checkTrend } from "../src/lib/inspectionRisk.ts";

for (const [key, model] of Object.entries(study))
  test(key + " split, probability parity and baseline", () => {
    const ids = [...model.train, ...model.test].map((r) => r.bridge);
    assert.equal(ids.length, new Set(ids).size);
    assert.equal(
      model.train.reduce((s, r) => s + r.label, 0) / model.train.length,
      model.baseline,
    );
    let b = 0,
      c = 0;
    for (const r of model.test) {
      const p = estimate(key, r.age, r.length, r.spans);
      assert.ok(Math.abs(r.probability - p.probability) < 1e-10);
      assert.equal(p.outside, r.outside);
      assert.equal(p.futureRisk, null);
      b += (p.probability - r.label) ** 2;
      c += (model.baseline - r.label) ** 2;
    }
    assert.ok(Math.abs(model.results.brier - b / model.test.length) < 1e-10);
    assert.ok(Math.abs(model.results.constant - c / model.test.length) < 1e-10);
  });
test("whole corridors stay together and inputs are checked", () => {
  assert.deepEqual(
    [...new Set(study.deterioration.train.map((r) => r.cohort))],
    ["NH51"],
  );
  assert.deepEqual(
    [...new Set(study.deterioration.test.map((r) => r.cohort))],
    ["NH54"],
  );
  assert.equal(study.defect.test.length, 20);
  assert.equal(study.defect.train.length, 27);
  assert.throws(() => estimate("defect", 4, 35, 0));
  assert.throws(() => estimate("unknown", 4, 35, 1));
  assert.throws(() => estimate("reverse", 4, -1));
});
test("rolling errors exclude later readings and unsupported horizons", () => {
  const v = [0, 30, 60, 90].map((time, i) => ({
    time,
    width: [1, 2, 3, 6][i],
  }));
  assert.equal(checkTrend(v.slice(0, 3)), null);
  assert.deepEqual(checkTrend(v), { n: 1, mae: 2, constant: 3 });
  v[3].time = 91;
  assert.equal(checkTrend(v), null);
});
