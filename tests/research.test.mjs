import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { support, summarize, classify } from "../src/lib/research.ts";
import { calibrated } from "../src/lib/inspectionRisk.ts";
import audit from "../src/lib/researchAudit.json" with { type: "json" };
import models from "../src/lib/inspectionCalibration.json" with { type: "json" };

test("audit identifies the exact calibrated inputs", () => {
  const source = readFileSync(
    new URL("../src/lib/inspectionCalibration.json", import.meta.url),
    "utf8",
  ).replaceAll("\r\n", "\n");
  assert.equal(
    createHash("sha256").update(source).digest("hex"),
    audit.inputSha256,
  );
});
for (const [key, m] of Object.entries(models)) {
  test(
    key +
      " / metrics, site independence, explanations and threshold invariance",
    () => {
      const report = audit.studies[key],
        s = summarize(m.test, m.baseline, 0.5);
      assert.equal(report.testSites, s.sites);
      assert.equal(
        report.trainingSites,
        new Set(m.train.map((r) => r.site)).size,
      );
      assert.ok(m.test.every((r) => !m.train.some((t) => r.site === t.site)));
      assert.equal(s.fp, m.results.fp);
      assert.equal(s.fn, m.results.fn);
      assert.ok(Math.abs(s.constant - m.results.constant) < 1e-10);
      assert.ok(Math.abs(s.brier - report.brier) < 1e-10);
      assert.equal(s.brier, summarize(m.test, m.baseline, 0.8).brier);
      assert.ok(Math.abs(s.brier - s.constant - report.difference) < 1e-10);
      assert.equal(report.ablations.length, 3);
      for (const row of m.test) {
        const { explanation: e } = calibrated(
          key,
          row.age,
          row.length,
          row.spans,
          row.structure,
        );
        const z = e.contributions.reduce((a, t) => a + t.logOdds, e.intercept);
        assert.ok(Math.abs(1 / (1 + Math.exp(-z)) - row.probability) < 1e-10);
      }
    },
  );
}
test("screen and missing denominators never imply zero risk", () => {
  assert.deepEqual(support(false, 2, false), []);
  assert.equal(support(true, 1, true).length, 3);
  assert.equal(classify(0, 0.5, 0.5), "False alarm");
  assert.equal(summarize([], 0, 0.5).brier, null);
  assert.equal(
    summarize([{ site: "x", label: 1, probability: 0.1 }], 0.4, 0.5)
      .specificity,
    null,
  );
  assert.throws(() => summarize([], 0, NaN));
  assert.throws(() => summarize([{ label: 2, probability: 0 }], 0.4, 0.5));
});
