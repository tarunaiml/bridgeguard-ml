import study from "./portableStudy.json" with { type: "json" };
import catalog from "./passageScenarios.json" with { type: "json" };

export const families = {
  geometry: study.geometry,
  vibration: study.vibration,
};
export type Task = keyof typeof families;
export type Fields = Record<string, number>;
export const names = {
  geometry: ["age", "metres", "spans"],
  vibration: ["rms", "peak", "ambient"],
};
export const traffic = study.geometry.traffic.rows;
export const allSites = [
  ...traffic,
  ...study.geometry.survey.rows,
  ...study.geometry.regional.rows,
  ...study.geometry.additional.rows,
  ...study.geometry.fresh.rows,
];
export const coverage = catalog.map((s) => {
  const examples = traffic.filter((r) => r.scenario === s.scenario_id);
  return {
    id: s.scenario_id,
    form: s.bridge_type,
    traffic: s.traffic_level,
    environment: s.environmental_condition,
    sites: examples.map((r) => r.bridge).join(", "),
    proxy_rows: examples.length,
    proxy_correct: examples.filter(r => r.label === r.prediction).length,
    evidence: examples.length ? "Different dates or approximate exposure" : "No linked observation",
    sources: examples.map(r => r.source).join(" "),
    verified: false,
  };
});

export function assess(task: Task, input: Fields) {
  if (task !== "geometry" && task !== "vibration")
    throw Error("Choose geometry or vibration.");
  if (
    !input ||
    names[task].some((k) => !Number.isFinite(input[k]) || input[k] <= 0)
  )
    throw Error("Provide three positive numbers.");
  const { age, metres, spans, rms, peak, ambient } = input;
  if (
    task === "geometry" &&
    (!Number.isInteger(age) ||
      !Number.isInteger(spans) ||
      !Number.isSafeInteger(spans) ||
      !Number.isSafeInteger(age))
  )
    throw Error("Age and spans must be whole numbers.");
  if (task === "vibration" && (peak < rms || peak / rms > Math.sqrt(600)))
    throw Error("Check peak against the RMS of the same one-second window.");
  const raw =
    task === "geometry"
      ? [age, Math.log(metres / spans), Math.log(spans)]
      : [rms / ambient, Math.log(peak / rms)];
  if (!raw.every(Number.isFinite)) throw Error("Invalid ratios.");
  const { low, high, mean, scale, model, name } = families[task];
  const labels =
    task === "geometry"
      ? ["Age", "Mean span", "Span count"]
      : ["RMS ratio", "Peak / RMS"];
  const outside = raw.flatMap((v, i) =>
    v < low[i] - 1e-10 || v > high[i] + 1e-10 ? [labels[i]] : [],
  );
  const x = raw.map((v, i) => (v - mean[i]) / scale[i]);
  const weights: number[] = model.weights;
  const trees: number[][][] = model.trees;
  const path: string[] = [];
  const votes = trees.map((nodes) => {
    let node = nodes[0];
    while (node[0] !== -1) {
      const i = node[2],
        left = Math.fround(x[i]) <= node[3],
        z = node[3] * scale[i] + mean[i];
      const cutoff = i === 0 ? z : Math.exp(z);
      if (trees.length === 1)
        path.push(labels[i] + (left ? " ≤ " : " > ") + cutoff.toFixed(3));
      node = nodes[node[left ? 0 : 1]];
    }
    return node[4];
  });
  const score = weights.reduce((s, w, i) => s + w * x[i], model.bias);
  if (!trees.length) {
    if (!Number.isFinite(score)) throw Error("Invalid model score.");
    path.push("Intercept " + model.bias.toFixed(3));
    weights.forEach((w, i) => path.push(labels[i] + " " + (w * x[i]).toFixed(3)));
    path.push("Total " + score.toFixed(3));
  }
  const prediction = Number(
    trees.length
      ? votes.reduce((a, b) => a + b, 0) / trees.length > 0.5
      : score > 0,
  );
  const check = study.geometry.review;
  const secondOpinion = task === "geometry"
    ? Number(check.model.weights.reduce((sum, w, i) =>
        sum + w * ((raw[i] - check.mean[i]) / check.scale[i]), check.model.bias) > 0)
    : null;
  const reviewRequired = secondOpinion !== null && secondOpinion !== prediction;
  return {
    task,
    secondOpinion,
    reviewRequired,
    disposition: reviewRequired ? "review" : prediction ? "flag" : "no_flag",
    model: name,
    prediction,
    path,
    outside,
    experimental: true,
    meaning:
      task === "geometry"
        ? reviewRequired
          ? "Review needed"
          : prediction
          ? "Girder defect flagged"
          : "No flag"
        : prediction
          ? "Train passage"
          : "Ambient",
  };
}

export function signalSummary(samples: number[]) {
  if (
    !Array.isArray(samples) ||
    samples.length !== 600 ||
    !samples.every(Number.isFinite)
  )
    throw Error("Expected 600 numeric samples from a single axis at 600 Hz.");
  const mean = samples.reduce((a, b) => a + b, 0) / 600;
  const ac = samples.map((a) => Math.abs(a - mean));
  const rms = Math.sqrt(ac.reduce((a, b) => a + b * b, 0) / 600);
  if (
    !Number.isFinite(rms) ||
    rms <= Number.EPSILON * Math.max(1, Math.abs(mean)) * 32 ||
    samples.every((x) => x === samples[0])
  )
    throw Error("Flat or invalid waveform.");
  return { peak: Math.max(...ac), rms };
}

export function waveform(samples: number[], ambient: number) {
  const summary = signalSummary(samples);
  return { ...assess("vibration", { ...summary, ambient }), ...summary };
}
