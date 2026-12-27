import { routePassage } from "../src/lib/routePassage.ts";
import windows from "../src/lib/ponneriReplay.json" with { type: "json" };
import calls from "./passage_calls.json" with { type: "json" };
import catalog from "../src/lib/passageScenarios.json" with { type: "json" };
import assert from "node:assert/strict";
import test from "node:test";
test("all four sklearn predictions agree on every real replay", () => {
  assert.equal(windows.length, 20);
  const counts = {},
    errors = [];
  windows.forEach(({ features, second, label }, i) => {
    const r = routePassage("SCN_001", features);
    const names = [
      "Logistic Regression",
      "Decision Tree",
      "Random Forest",
      "Support Vector Machine",
    ];
    assert.deepEqual(
      names.map((n) => r.ranking.find((x) => x.name === n).call),
      calls[i],
    );
    assert.equal(r.mode, "proxy");
    counts[r.selected] = (counts[r.selected] || 0) + 1;
    if (r.prediction !== label) errors.push(second);
  });
  assert.ok(Object.keys(counts).length > 1);
  assert.deepEqual(errors, []);
  assert.deepEqual(counts, { "Decision Tree": 5, "Logistic Regression": 15 });
});
test("all scenarios resolve and preserve conservative defaults", () => {
  assert.equal(new Set(catalog.map((x) => x.scenario_id)).size, 132);
  for (const s of catalog) {
    const r = routePassage(s.scenario_id, windows[0].features);
    assert.equal(r.mode, s.has_real_data ? "proxy" : "fallback");
    if (!s.has_real_data) {
      assert.equal(r.selected, "Logistic Regression");
      assert.equal(
        routePassage(s.scenario_id, windows[0].features, true).mode,
        "transfer",
      );
    }
  }
});
test("reference readings remain isolated, with both classes and no duplicate queries", () => {
  const refs = windows.slice(0, 10).map((r, i) => ({
    ...r,
    scenario_id: "SCN_132",
    recording: "fixture-" + (i % 2),
  }));
  const q = windows[19].features;
  assert.equal(routePassage("SCN_132", q, false, refs).mode, "reference");
  assert.equal(routePassage("SCN_131", q, false, refs).mode, "fallback");
  assert.throws(() => routePassage("SCN_132", refs[0].features, false, refs));
  assert.throws(() => routePassage("SCN_132", q, false, refs.slice(0, 4)));
  assert.throws(() => routePassage("SCN_132", q, false, [...refs, refs[0]]));
  assert.throws(() => routePassage("SCN_000", q));
  assert.throws(() => routePassage("SCN_001", {}));
});
