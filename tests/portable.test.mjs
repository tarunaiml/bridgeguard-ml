import assert from "node:assert/strict";
import test from "node:test";
import {
  assess,
  coverage,
  traffic,
  allSites,
  families,
  signalSummary,
  waveform,
} from "../src/lib/portable.ts";
const g = families.geometry,
  v = families.vibration;
test("survey and traffic sites excluded from all geometry fitting", () => {
  assert.equal(g.train, 17);
  assert.equal(allSites.length, 32);
  assert.equal(
    new Set([...g.sites, ...allSites.map((r) => r.bridge)]).size,
    49,
  );
  for (const r of allSites)
    assert.equal(assess("geometry", r).prediction, r.prediction);
  for (const group of [g.traffic, g.survey, g.regional, g.additional, g.fresh, v.yAxis, v.xAxis]) {
    const m = group.metrics;
    assert.equal(
      m.correct,
      group.rows.filter((r) => r.label === r.prediction).length,
    );
    assert.equal(
      m.fn,
      group.rows.filter((r) => r.label && !r.prediction).length,
    );
    assert.equal(
      m.fp,
      group.rows.filter((r) => !r.label && r.prediction).length,
    );
    assert.equal(m.n, group.rows.length);
  }
});
test("proxy cases never count as verified and metadata cannot affect predictions", () => {
  assert.equal(coverage.length, 132);
  assert.equal(coverage.filter((r) => r.verified).length, 0);
  assert.equal(coverage.filter((r) => r.proxy_rows).length, 5);
  for (const r of traffic) {
    assert.deepEqual(
      assess("geometry", r),
      assess("geometry", {
        ...r,
        vehicles: 0,
        label: 1 - r.label,
        scenario: "SCN_132",
      }),
    );
    if (r.scenario) assert.equal(coverage.find(s => s.id === r.scenario).proxy_correct, Number(r.label === r.prediction));
  }
});
test("reserved channels and seconds match sklearn without device-specific units", () => {
  for (const r of [...v.xAxis.rows, ...v.yAxis.rows]) {
    assert.ok(!v.axes.includes(r.axis) && r.second >= 33);
    assert.equal(assess("vibration", r).prediction, r.prediction);
    assert.equal(
      assess("vibration", {
        rms: r.rms * 100,
        ambient: r.ambient * 100,
        peak: r.peak * 100,
      }).prediction,
      r.prediction,
    );
  }
});
test("single-axis preprocessing centers offsets and rejects malformed windows", () => {
  const wave = Array.from(
    { length: 600 },
    (_, i) => 100 + Math.sin((i * Math.PI) / 10),
  );
  assert.ok(Math.abs(signalSummary(wave).rms - Math.SQRT1_2) < 1e-9);
  assert.equal(
    waveform(wave, 0.25).prediction,
    waveform(
      wave.map((x) => x - 100),
      0.25,
    ).prediction,
  );
  assert.throws(() => signalSummary(wave.slice(1)));
  assert.throws(() => signalSummary(wave.map(() => 1)));
  assert.throws(() => assess("geometry", { age: 1, spans: 2.1, metres: 22 }));
  assert.throws(() => assess("vibration", { rms: 2, peak: 1, ambient: 1 }));
  assert.throws(() => assess("vibration", { rms: 2, peak: 3, ambient: 0 }));
  assert.throws(() => assess("other", {}));
});
test("separate new cases and preserve the timing holdout boundary", () => {
  assert.equal(g.additional.metrics.n, 5);
  assert.equal(g.additional.metrics.correct, 1);
  assert.equal(g.additional.baseline.correct, 3);
  assert.equal(v.train, 288);
  for (const d of [v.xAxis, v.yAxis]) {
    assert.equal(d.metrics.fp, 1);
    assert.equal(d.metrics.fn, 0);
    assert.equal(d.baseline.correct, 15);
  }
  assert.equal(assess("geometry", g.additional.rows[0]).path.length, 5);
});
test("disagreements are deferred, never classified as negatives", () => {
  let deferred = 0, alarms = 0, misses = 0;
  for (const r of allSites) {
    const result = assess("geometry", r);
    assert.equal(result.secondOpinion, r.secondOpinion);
    assert.equal(result.disposition === "review", r.prediction !== r.secondOpinion);
    if (result.reviewRequired) deferred++;
    else if (result.prediction !== r.label) r.label ? misses++ : alarms++;
  }
  assert.deepEqual([deferred, alarms, misses], [14, 3, 3]);
  assert.deepEqual([g.studio.correct, g.studio.n, g.studio.fp, g.studio.fn], [21, 31, 5, 5]);
  assert.equal(g.fresh.rows.length, 3);
  assert.equal(assess("vibration", v.yAxis.rows[0]).secondOpinion, null);
});
