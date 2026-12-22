import upgrade from "@/lib/upgradeStudy.json";
import inventory from "@/lib/girderStudy.json";
import photos from "@/lib/photoStudy.json";

export type Study = "external" | "geographic" | "photo";

function score(model: { intercept: number; weights: number[] }, x: number[]) {
  const z = model.weights.reduce((value, w, i) => value + w * x[i], model.intercept);
  return 1 / (1 + Math.exp(-z));
}

export function validationCases(study: Study) {
  if (study === "photo") {
    return photos.records.filter(row => row.test).map(row => ({
      bridge: row.bridge, region: row.region, page: row.page,
      input: row.n + (row.n === 1 ? " photo" : " photos"),
      observation: row.crack ? "Crack" : "Concrete loss",
      target: row.crack, score: score(photos, row.features),
    }));
  }
  return inventory.records.filter(row => row.cohort === study).map(row => {
    const age = row.built === null ? inventory.model.medianAge : row.year - row.built;
    const meanSpan = row.length_m / row.spans;
    return {
      bridge: row.bridge, region: row.region, page: row.inspection_page,
      input: age + " yr · " + meanSpan.toFixed(1) + " m/span",
      observation: row.finding, target: row.defect,
      score: score(inventory.model, [age, Math.log(meanSpan)]),
    };
  });
}

export function comparison(study: Study) {
  const model = study === "photo" ? upgrade.photo : upgrade.girder;
  const metrics = study === "photo" ? upgrade.photo.results.photo : upgrade.girder.results[study];
  const cases = validationCases(study).map(row => {
    const record = model.records.find(r => r.cohort === study && r.bridge === row.bridge && r.page === row.page);
    if (!record || record.target !== row.target || record.inputs.length !== model.weights.length) {
      throw new Error("Misaligned evaluation record");
    }
    const value = model.link === "identity"
      ? model.weights.reduce((sum, w, i) => sum + w * record.inputs[i], model.intercept)
      : score(model, record.inputs);
    if (Math.abs(value - record.score) > 1e-8) throw new Error("Prediction mismatch");
    return { ...row, previousScore: row.score, score: value };
  });
  return { ...metrics, cases, threshold: model.threshold, model: model.kind };
}
