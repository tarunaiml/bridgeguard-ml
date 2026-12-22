import study from "@/lib/conditionStudy.json";

export function conditionCases() {
  const { weights, intercept, medianHammer } = study.bridges.model;
  return study.bridges.records.map(row => {
    if (row.score === null) return { ...row, score: null };
    const z = intercept + weights[0] * row.coverMean + weights[1] * (row.reboundMean ?? medianHammer);
    const score = 1 / (1 + Math.exp(-z));
    if (Math.abs(row.score - score) > 1e-8) throw new Error("Condition replay mismatch");
    return { ...row, score };
  });
}
