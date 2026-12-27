import assert from "node:assert/strict";
import test from "node:test";
import { routePassage, featureNames } from "../src/lib/routePassage.ts";
import { evaluateIndependent } from "../src/lib/independent.ts";
import excluded from "../src/lib/ponneriExclusions.json" with { type: "json" };
import replay from "../src/lib/ponneriReplay.json" with { type: "json" };
import evidence from "../src/lib/indiaVibration.json" with { type: "json" };
const row = (i) => ({
  bridge_id: "fixture",
  recording_id: "session",
  country: "IN",
  source_url: "https://example.org/test",
  scenario_id: "SCN_132",
  rate_hz: "600",
  second: String(i),
  label: String(i % 2),
  ...Object.fromEntries(
    featureNames.map((name, j) => [name, String((i + j + 1) / 1000)]),
  ),
});
const check = (rows) => evaluateIndependent(rows, routePassage);
test("Reject original crossing even under changed metadata", () => {
  assert.equal(excluded.length, 53);
  for (const values of excluded)
    assert.throws(
      () =>
        check([
          {
            ...row(0),
            ...Object.fromEntries(
              featureNames.map((name, j) => [name, values[j].toPrecision(11)]),
            ),
          },
        ]),
      /overlaps/,
    );
  for (const r of replay)
    assert.throws(
      () => check([{ ...row(r.second), ...r.features }]),
      /overlaps/,
    );
});
test("Reject incompatible fields, recordings and duplicates", () => {
  for (const change of [
    { country: "US" },
    { rate_hz: "400" },
    { label: "2" },
    { second: "0.1" },
    { scenario_id: "SCN_150" },
    { [featureNames[1]]: "" },
    { source_url: "" },
  ])
    assert.throws(() => check([{ ...row(0), ...change }]));
  assert.throws(
    () => check([row(0), { ...row(1), second: "0" }]),
    /Repeated recording/,
  );
  assert.throws(
    () => check([row(0), { ...row(0), second: "2" }]),
    /Repeated measurement/,
  );
});
test("Site scores require both labels and test rows cannot tune selection", () => {
  const result = evaluateIndependent(
    [row(0), row(1), { ...row(2), bridge_id: "other" }],
    (id, x, transfer, refs) => {
      assert.equal(transfer, true);
      assert.deepEqual(refs, []);
      assert.deepEqual(Object.keys(x), featureNames);
      return routePassage(id, x, transfer, refs);
    },
  );
  assert.equal(result.length, 2);
  assert.equal(result[0].windows, 2);
  assert.equal(result[0].selector, (result[0].tp + result[0].tn) / 2);
  assert.equal(result[1].selector, null);
  assert.equal(result[1].original, null);
});
test("Field summaries stay out of the selector", () => {
  assert.deepEqual(
    evidence.mumbai.readings.map((r) => r.temperature_c),
    [27.06, 29.81],
  );
  assert.equal(evidence.arches.modes[1].transverse2_hz, 11.38);
  assert.equal(evidence.arches.alternate_541_transverse2_hz, 11.88);
  assert.throws(() => routePassage("SCN_001", evidence.mumbai.readings[0]));
});
