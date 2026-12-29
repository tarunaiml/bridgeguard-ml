import models from "./inspectionCalibration.json" with { type: "json" };
import audit from "./inspectionAudit.json" with { type: "json" };

export type Study = keyof typeof audit;

export function estimate(
  study: Study,
  age: number | null,
  length: number,
  spans?: number,
) {
  if (study !== "defect" && study !== "deterioration" && study !== "reverse")
    throw Error("Unknown experiment.");
  if (
    !Number.isFinite(length) ||
    length <= 0 ||
    (age !== null && (!Number.isSafeInteger(age) || age < 0))
  )
    throw Error("Check length and age.");
  if (
    study === "defect" &&
    (!Number.isSafeInteger(spans) || !spans || spans < 1)
  )
    throw Error("Enter the number of spans.");
  const model = audit[study];
  const x = [
    age ?? model.median,
    Math.log(length / (study === "defect" ? spans! : 1)),
  ];
  if (!x.every(Number.isFinite)) throw Error("Invalid measurements.");
  const z = model.weights.reduce(
    (sum, w, i) => sum + w * ((x[i] - model.mean[i]) / model.scale[i]),
    model.intercept,
  );
  return {
    study,
    probability: 1 / (1 + Math.exp(-z)),
    imputedAge: age === null,
    outside: x.some(
      (v, i) =>
        v < model.bounds[0][i] - 1e-10 || v > model.bounds[1][i] + 1e-10,
    ),
    target:
      study === "defect"
        ? "Recorded girder defect"
        : "Reported superstructure aging or deterioration",
    experimental: true,
    futureRisk: null,
  };
}

type Visit = { time: number; width: number };
export function medianRate(visits: Visit[]) {
  const slopes = visits
    .slice(1)
    .map((v, i) => (v.width - visits[i].width) / (v.time - visits[i].time))
    .sort((a, b) => a - b);
  const mid = Math.floor(slopes.length / 2);
  return !slopes.length
    ? 0
    : slopes.length % 2
      ? slopes[mid]
      : (slopes[mid - 1] + slopes[mid]) / 2;
}

// Replay each eligible later visit using only the earlier post-repair measurements.
export function checkTrend(visits: Visit[]) {
  const errors: number[] = [],
    unchanged: number[] = [];
  for (let i = 3; i < visits.length; i++) {
    const last = visits[i - 1],
      days = visits[i].time - last.time;
    const duration = last.time - visits[0].time;
    if (
      duration < 60 ||
      days <= 0 ||
      days > Math.min(365, Math.floor(duration / 2))
    )
      continue;
    const predicted = Math.max(
      0,
      last.width + days * medianRate(visits.slice(0, i)),
    );
    errors.push(Math.abs(visits[i].width - predicted));
    unchanged.push(Math.abs(visits[i].width - last.width));
  }
  const avg = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length;
  return errors.length
    ? { n: errors.length, mae: avg(errors), constant: avg(unchanged) }
    : null;
}

export function calibrated(
  study: Study,
  age: number | null,
  length: number,
  spans: number | undefined,
  structure: string,
) {
  const prior = estimate(study, age, length, spans);
  const m = models[study];
  if (typeof structure !== "string" || !Object.hasOwn(m.counts, structure))
    throw Error("Unsupported structural form");
  const logAge = age === null ? m.imputedLogAge : Math.log1p(age);
  const x =
    study === "defect"
      ? [
          logAge,
          Math.log(length / spans!),
          Math.log(spans!),
          Number(structure === "Steel"),
          Number(structure === "Prestressed"),
        ]
      : [logAge, Math.log(length), Number(structure === "Slab")];
  const z = m.weights.reduce(
    (sum, w, i) => sum + w * ((x[i] - m.mean[i]) / m.scale[i]),
    m.intercept,
  );
  const names =
    study === "defect"
      ? ["Log age", "Log mean span", "Log span count", "Steel", "Prestressed"]
      : ["Log age", "Log length", "Slab"];
  const contributions = m.weights.map((w, i) => ({
    feature: names[i],
    logOdds: m.slope * w * ((x[i] - m.mean[i]) / m.scale[i]),
  }));
  return {
    ...prior,
    explanation: { intercept: m.slope * m.intercept + m.bias, contributions },
    structure,
    previous: prior.probability,
    raw: 1 / (1 + Math.exp(-z)),
    probability: 1 / (1 + Math.exp(-(m.slope * z + m.bias))),
    outside: x.some(
      (v, i) => v < m.bounds[0][i] - 1e-10 || v > m.bounds[1][i] + 1e-10,
    ),
    calibration: "grouped-out-of-fold",
    trainingExamples: (m.counts as Record<string, number>)[structure],
  };
}
