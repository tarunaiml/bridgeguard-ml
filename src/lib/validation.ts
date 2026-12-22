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
