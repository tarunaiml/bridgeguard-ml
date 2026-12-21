import type { SensorData } from '@/types/bridge';

// Illustrative single-channel proxy. The UI scale is not a sensor calibration.
export function buildPonneriFeatureVector({ rms, peakAccel, stdDev }: SensorData) {
  if (![rms, peakAccel, stdDev].every(value => Number.isFinite(value) && value >= 0)) {
    throw new Error('Expected finite, nonnegative vibration readings');
  }
  return {
    A1_Acc_1_Y_rms: rms / 1000,
    A1_Acc_1_Y_peak: peakAccel / 1000,
    A1_Acc_1_Y_var: (stdDev / 1000) ** 2,
  };
}
