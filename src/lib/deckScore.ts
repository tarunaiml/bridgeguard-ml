import study from "@/lib/deckStudy.json";

export function deckScore(velocity: number, rebound: number) {
  const { intercept, weights } = study.model;
  const z = intercept + velocity * weights[0] + rebound * weights[1];
  return 1 / (1 + Math.exp(-z));
}
