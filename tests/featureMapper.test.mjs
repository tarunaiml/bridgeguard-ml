import test from "node:test";
import assert from "node:assert/strict";
import { buildPonneriFeatureVector } from "../src/lib/featureMapper.ts";

test("dashboard fields drive a single channel in model units", () => {
  const sample = { rms: 0.4, peakAccel: 1, stdDev: 0.25 };
  assert.deepEqual(buildPonneriFeatureVector(sample), {
    A1_Acc_1_Y_rms: 0.0004,
    A1_Acc_1_Y_peak: 0.001,
    A1_Acc_1_Y_var: 0.00025 ** 2,
  });
  assert.throws(() => buildPonneriFeatureVector({ ...sample, rms: undefined }));
  assert.throws(() => buildPonneriFeatureVector({ ...sample, peakAccel: -1 }));
});
