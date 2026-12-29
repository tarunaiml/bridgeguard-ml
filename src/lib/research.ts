export type Observation = {
  label: number;
  probability: number;
  site: string;
  outside: boolean;
  structure: string;
  age: number | null;
};
export function support(outside: boolean, examples: number, imputed: boolean) {
  const reasons: string[] = [];
  if (outside) reasons.push("Outside the observed feature ranges");
  if (examples < 2)
    reasons.push("Fewer than two training examples for this form");
  if (imputed) reasons.push("Missing inspection age");
  return reasons;
}
export function classify(label: number, p: number, cut: number) {
  return p >= cut
    ? label
      ? "Hit"
      : "False alarm"
    : label
      ? "Miss"
      : "Correct negative";
}
export function summarize(rows: Observation[], baseline: number, cut: number) {
  if (![baseline, cut].every((p) => Number.isFinite(p) && p >= 0 && p <= 1))
    throw Error("Invalid probability or threshold");
  let tp = 0,
    tn = 0,
    fp = 0,
    fn = 0,
    loss = 0,
    constant = 0;
  for (const r of rows) {
    if (
      ![0, 1].includes(r.label) ||
      !(r.probability >= 0 && r.probability <= 1)
    )
      throw Error("Invalid observation");
    switch (classify(r.label, r.probability, cut)) {
      case "Hit":
        tp++;
        break;
      case "Miss":
        fn++;
        break;
      case "False alarm":
        fp++;
        break;
      default:
        tn++;
    }
    loss += (r.probability - r.label) ** 2;
    constant += (baseline - r.label) ** 2;
  }
  const n = rows.length;
  const divide = (a: number, b: number) => (b ? a / b : null);
  return {
    n,
    sites: new Set(rows.map((r) => r.site)).size,
    tp,
    tn,
    fp,
    fn,
    accuracy: divide(tp + tn, n),
    sensitivity: divide(tp, tp + fn),
    specificity: divide(tn, tn + fp),
    precision: divide(tp, tp + fp),
    brier: divide(loss, n),
    constant: divide(constant, n),
  };
}
