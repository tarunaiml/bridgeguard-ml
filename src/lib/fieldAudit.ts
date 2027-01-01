type Observation = { id: string; fold: string; label: number; scores: number[] };

export function audit(rows: Observation[], method: number, cutoff: number) {
  if (!rows.length || !(cutoff >= 0 && cutoff <= 1)) throw new Error("Invalid study or cutoff");
  let fp = 0, fn = 0, positives = 0, loss = 0;
  const cases = rows.map(({ id, fold, label, scores }) => {
    const score = scores[method];
    if (!(score >= 0 && score <= 1) || ![0, 1].includes(label)) throw new Error("Invalid observation");
    const flagged = score >= cutoff;
    positives += label;
    loss += (score - label) ** 2;
    if (flagged && !label) fp++;
    if (!flagged && label) fn++;
    const outcome = label ? (flagged ? "Detected" : "Missed") : (flagged ? "False alarm" : "Correct negative");
    return { id, fold, label, score, outcome };
  });
  return { cases, fp, fn, positives, negatives: rows.length - positives, brier: loss / rows.length };
}
