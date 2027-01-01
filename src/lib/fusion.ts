type FusionModel = {
  weights: number[];
  imageCenter: number;
  geo: number[];
  geoCenter: number[];
  bias: number;
  bounds: number[][];
};

const logistic = (z: number) => 1 / (1 + Math.exp(-z));

export function screenGirder(
  model: FusionModel,
  embedding: Float32Array | number[],
  length: number,
  spans: number,
) {
  if (!(length > 0 && Number.isFinite(length) && Number.isSafeInteger(spans) && spans > 0))
    throw Error("Check the bridge length and number of spans.");
  const norm = Math.hypot(...embedding);
  if (embedding.length !== model.weights.length || !Number.isFinite(norm) || !norm)
    throw Error("Invalid bridge photo features.");
  const photo = model.weights.reduce((a, w, i) => a + w * embedding[i] / norm, 0) - model.imageCenter;
  const geometry = [length / spans, spans];
  const terms = [photo, ...geometry.map((v, i) => model.geo[i] * (Math.log(v) - model.geoCenter[i]))];
  const outside = geometry.some((v, i) =>
    v < model.bounds[0][i] - 1e-8 || v > model.bounds[1][i] + 1e-8);
  const score = logistic(terms.reduce((a,b) => a + b, model.bias));
  if (!Number.isFinite(score)) throw Error("Invalid model output.");
  // Exact contributions on the score scale. Average over every ordering
  // of the three inputs, substituting training means for absent inputs.
  const effects = [0,0,0];
  for (const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]) {
    let z = model.bias;
    for (const i of order) {
      effects[i] += (logistic(z + terms[i]) - logistic(z)) / 6;
      z += terms[i];
    }
  }
  return { score, reference: logistic(model.bias), effects, outside };
}

export type Screen = ReturnType<typeof screenGirder>;
export const drivers = ["Photo", "Mean span", "Span count"];
export function signed(v: number) {
  return (v > 0 ? "+" : "") + v.toFixed(3);
}

export function screeningNote(r: Screen, length: number, spans: number) {
  return [
    "Experimental girder screen v1",
    length + " m / " + spans + " spans",
    "Score " + r.score.toFixed(3) + " from " + r.reference.toFixed(3),
    ...drivers.map((name,i) => name + " " + signed(r.effects[i])),
    ...(r.outside ? ["Geometry outside training range"] : []),
    "All three controls flagged in testing. Uncalibrated. Manual review required.",
  ].join(" · ");
}
