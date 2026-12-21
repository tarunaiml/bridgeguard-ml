import { useEffect, useState } from 'react';
import { useSimulation } from '@/context/SimulationContext';
import { buildPonneriFeatureVector } from '@/lib/featureMapper';

export type Recording = { features: Record<string, number> };
type Sample = Recording | NonNullable<ReturnType<typeof useSimulation>['currentData']>;
type Prediction = {
  status: string;
  message?: string;
  prediction?: number;
  probability?: number | null;
  model_name?: string;
  contribution_units?: string;
  base_value?: number;
  contributions?: { feature: string; contribution: number }[];
};

const requests = new WeakMap<Sample, Promise<Prediction>>();

async function predict(sample: Sample): Promise<Prediction> {
  try {
    const response = await fetch('/api/explanation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ features: 'features' in sample ? sample.features : buildPonneriFeatureVector(sample) }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await response.json();
    if (response.ok && data.status === 'EXPLAINABILITY_READY' &&
        (data.prediction === 0 || data.prediction === 1)) return data;
    return { status: 'ERROR', message: data.message };
  } catch {
    return { status: 'ERROR', message: 'Prediction service unavailable.' };
  }
}

export function usePassagePrediction(recording?: Recording) {
  const simulation = useSimulation();
  const currentData = recording ?? simulation.currentData;
  const [result, setResult] = useState<{ sample: Sample; prediction: Prediction }>();
  useEffect(() => {
    if (!currentData) return;
    let active = true;
    const pending = requests.get(currentData) ?? predict(currentData);
    requests.set(currentData, pending);
    pending.then(prediction => {
      if (active) setResult({ sample: currentData, prediction });
      if (prediction.status === 'ERROR') requests.delete(currentData);
    });
    return () => { active = false; };
  }, [currentData]);

  const prediction = result?.sample === currentData ? result?.prediction : undefined;
  return { prediction, loading: !!currentData && !prediction };
}
