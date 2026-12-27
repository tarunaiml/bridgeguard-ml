import bundle from "./passageCandidates.json" with { type: "json" };
import catalog from "./passageScenarios.json" with { type: "json" };

export type Measurements = Record<string, number>;
export type Reference = {
  scenario_id: string;
  recording: string;
  label: number;
  features: Measurements;
};
export const featureNames = bundle.features;
function vector(input: Measurements) {
  if (
    !input ||
    typeof input !== "object" ||
    Object.keys(input).length !== featureNames.length
  )
    throw Error("Provide exactly 24 measurements.");
  return featureNames.map((name, i) => {
    const v = input[name],
      z = (v - bundle.mean[i]) / bundle.std[i];
    if (
      typeof v !== "number" ||
      v < 0 ||
      !Number.isFinite(z) ||
      Math.abs(z) > 1e12
    )
      throw Error("Invalid reading for " + name);
    return z;
  });
}
function predict(x: number[]) {
  return bundle.models.map((model) => {
    if (model.trees.length) {
      const votes = model.trees.map((nodes) => {
        let node = nodes[0];
        while (node[0] !== -1)
          node = nodes[Math.fround(x[node[2]]) <= node[3] ? node[0] : node[1]];
        return node[4];
      });
      return Number(votes.reduce((a, b) => a + b, 0) / votes.length > 0.5);
    }
    const score = model.weights.reduce(
      (sum, w, j) => sum + w * x[j],
      model.bias,
    );
    return Number(score > 0);
  });
}
function distance(x: number[], y: number[]) {
  return Math.sqrt(
    x.reduce((sum, v, i) => sum + (Math.asinh(v) - Math.asinh(y[i])) ** 2, 0) /
      x.length,
  );
}
export function routePassage(
  id: string,
  features: Measurements,
  transfer = false,
  refs: Reference[] = [],
) {
  const scenario = catalog.find((s) => s.scenario_id === id);
  if (!scenario) throw Error("Unknown scenario.");
  if (
    !Array.isArray(refs) ||
    refs.length > 500 ||
    typeof transfer !== "boolean"
  )
    throw Error("Invalid selection options.");
  const x = vector(features),
    calls = predict(x);
  const matching = refs.filter((r) => r.scenario_id === id);
  const seen = new Set<string>();
  const local = matching.map((r) => {
    if (
      typeof r.recording !== "string" ||
      !r.recording.trim() ||
      ![0, 1].includes(r.label)
    )
      throw Error("Check recording and binary label.");
    const v = vector(r.features),
      key = JSON.stringify(v);
    if (seen.has(key) || distance(x, v) < 1e-8)
      throw Error(
        "Exclude duplicate readings and the query from reference data.",
      );
    seen.add(key);
    return {
      vector: v,
      calls: predict(v),
      label: r.label,
      recording: r.recording.trim(),
    };
  });
  const ready = [0, 1].every(
    (label) =>
      new Set(local.filter((r) => r.label === label).map((r) => r.recording))
        .size >= 2,
  );
  if (local.length && !ready)
    throw Error(
      "Each label needs at least two separate reference recordings for this scenario.",
    );
  const mode: "proxy" | "fallback" | "reference" | "transfer" = ready
    ? "reference"
    : scenario.has_real_data
      ? "proxy"
      : transfer
        ? "transfer"
        : "fallback";
  const rows = ready ? local : bundle.validation;
  const weights = rows.map((r) =>
    mode === "fallback" ? 1 : 1 / (1 + distance(x, r.vector)),
  );
  // Balance classes and give each reference recording equal mass per class.
  if (ready) {
    const totals = new Map<string, number>();
    local.forEach((r, i) => {
      const key = r.label + r.recording;
      totals.set(key, (totals.get(key) || 0) + weights[i]);
    });
    local.forEach((r, i) => {
      weights[i] /= totals.get(r.label + r.recording)!;
    });
  }
  function accuracy(index: number, label: number) {
    let mass = 0,
      correct = 0;
    rows.forEach((r, i) => {
      if (r.label === label) {
        mass += weights[i];
        if (r.calls[index] === label) correct += weights[i];
      }
    });
    return correct / mass;
  }
  const ranking = bundle.names.map((name, i) => {
    const recall = accuracy(i, 1),
      specificity = accuracy(i, 0);
    return {
      name,
      call: calls[i],
      recall,
      specificity,
      score: (recall + specificity) / 2,
      agreement: calls.filter((c) => c === calls[i]).length,
    };
  });
  // Ties prefer agreement, then the original candidate order. The frozen fallback never switches.
  ranking.sort(
    (a, b) =>
      b.score - a.score ||
      (mode === "fallback" ? 0 : b.agreement - a.agreement),
  );
  return {
    id,
    mode,
    windows: rows.length,
    ranking,
    selected: ranking[0].name,
    prediction: ranking[0].call,
    consensus: ranking[0].agreement,
    nearest: Math.min(...rows.map((r) => distance(x, r.vector))),
  };
}
export type Selection = ReturnType<typeof routePassage>;
