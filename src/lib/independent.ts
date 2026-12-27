import catalog from "./passageScenarios.json" with { type: "json" };
import known from "./ponneriExclusions.json" with { type: "json" };
import model from "./passageCandidates.json" with { type: "json" };
import type { routePassage } from "./routePassage";

export const headers = [
  "bridge_id",
  "recording_id",
  "country",
  "source_url",
  "scenario_id",
  "rate_hz",
  "second",
  "label",
  ...model.features,
];
const fingerprint = (v: number[]) => v.map((n) => n.toPrecision(6)).join(",");
const original = new Set(known.map(fingerprint));
const tag = (s: string) =>
  s
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
type Row = Record<string, string>;
function number(v: string | number) {
  if (
    (typeof v !== "number" && !v?.trim()) ||
    !Number.isFinite(Number(v)) ||
    Number(v) < 0
  )
    throw Error("Missing or invalid numeric field.");
  return Number(v);
}
export function evaluateIndependent(rows: Row[], predict: typeof routePassage) {
  if (!rows.length || rows.length > 5000)
    throw Error("Use 1–5,000 rows per file.");
  const seen = new Set<string>(),
    times = new Set<string>(),
    sites = new Map<string, string>();
  const groups = new Map<
    string,
    {
      site: string;
      scenario: string;
      recordings: Set<string>;
      tp: number;
      tn: number;
      fp: number;
      fn: number;
      fixedTP: number;
      fixedTN: number;
      changes: number;
    }
  >();
  for (const [i, row] of rows.entries()) {
    try {
      const site = tag(row.bridge_id),
        track = tag(row.recording_id),
        scenario = row.scenario_id;
      const spec = catalog.find((x) => x.scenario_id === scenario);
      if (
        !site ||
        !track ||
        !spec ||
        row.country !== "IN" ||
        !/^https:\/\/[^/]+/i.test(row.source_url) ||
        !new URL(row.source_url).hostname
      )
        throw Error(
          "Provide an Indian site, recording, HTTPS source and valid scenario ID.",
        );
      if (/ponneri|hh52mhtndg/i.test(site + track + row.source_url))
        throw Error("Ponneri is excluded from external testing.");
      if (
        number(row.rate_hz) !== 600 ||
        !Number.isInteger(number(row.second)) ||
        !["0", "1"].includes(row.label)
      )
        throw Error("Expected 600 Hz, whole seconds and label 0 or 1.");
      if (sites.has(site) && sites.get(site) !== spec.bridge_type)
        throw Error("Conflicting bridge types.");
      sites.set(site, spec.bridge_type);
      const key = JSON.stringify([site, track, Number(row.second)]);
      if (times.has(key)) throw Error("Repeated recording window.");
      times.add(key);
      const values = model.features.map((k) => number(row[k]));
      const signature = fingerprint(values);
      if (original.has(signature))
        throw Error("Window overlaps the original Ponneri recording.");
      if (seen.has(signature)) throw Error("Repeated measurement vector.");
      seen.add(signature);
      const features = Object.fromEntries(
        model.features.map((k, j) => [k, values[j]]),
      );
      // No uploaded labels, test rows or interactive references enter selection.
      const result = predict(scenario, features, true, []);
      const baseline = result.ranking.find(
        (m) => m.name === "Logistic Regression",
      )!.call;
      const positive = row.label === "1";
      const group = site + "-" + scenario;
      if (!groups.has(group))
        groups.set(group, {
          site: row.bridge_id,
          scenario,
          recordings: new Set(),
          tp: 0,
          tn: 0,
          fp: 0,
          fn: 0,
          fixedTP: 0,
          fixedTN: 0,
          changes: 0,
        });
      const g = groups.get(group)!;
      g.recordings.add(track);
      if (positive) g[result.prediction ? "tp" : "fn"]++;
      else g[result.prediction ? "fp" : "tn"]++;
      if (positive && baseline) g.fixedTP++;
      if (!positive && !baseline) g.fixedTN++;
      if (result.selected !== "Logistic Regression") g.changes++;
    } catch (e) {
      throw Error(
        "Row " +
          (i + 2) +
          " · " +
          (e instanceof Error ? e.message : "Invalid input"),
      );
    }
  }
  return Array.from(groups.values(), (g) => {
    const positives = g.tp + g.fn,
      negatives = g.tn + g.fp;
    const ba = (a: number, b: number) =>
      positives && negatives ? (a / positives + b / negatives) / 2 : null;
    return {
      ...g,
      recordings: g.recordings.size,
      windows: positives + negatives,
      selector: ba(g.tp, g.tn),
      original: ba(g.fixedTP, g.fixedTN),
    };
  });
}
