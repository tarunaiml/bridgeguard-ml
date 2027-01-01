import test from "node:test";
import assert from "node:assert/strict";
import { audit } from "../src/lib/fieldAudit.ts";
import sets from "../src/lib/fieldHoldouts.json" with { type: "json" };
import study from "../src/lib/fieldValidation.json" with { type: "json" };

const b = study.bridge;
const references = [
  [b.variation.baseline, b.levels.score, b.variation.score, b.spread.score],
  ...["paired", "zone"].map(k => ["prior", "hammer", "ultrasound", "combined"].map(m => study.span[k][m])),
];
sets.forEach((rows, i) => test("Reproduce held-out study " + i, () => {
  assert.equal(new Set(rows.map(r => r.id)).size, i ? 26 : 4);
  references[i].forEach((ref, m) => {
    const a = audit(rows, m, 0.5);
    assert.equal(a.fp, ref.fp ?? ref.false_alerts);
    assert.equal(a.fn, ref.fn ?? ref.missed);
    assert.ok(Math.abs(a.brier - ref.brier) < 1e-12);
    assert.equal(a.positives, i ? 10 : 2);
    for (const r of rows) {
      const train = rows.filter(t => t.fold !== r.fold);
      assert.equal(r.scores[0], train.reduce((n,t) => n+t.label,0)/train.length);
    }
  });
}));
test("Ties flag and exploring cutoffs leaves scores unchanged", () => {
  const rows = sets[0];
  assert.equal(audit(rows,0,0.5).fp,2);
  assert.equal(audit(rows,0,0.501).fn,2);
  assert.equal(audit(rows,0,0.501).brier,0.25);
  assert.throws(() => audit(rows,5,0.5));
  assert.throws(() => audit(rows,1,NaN));
});
