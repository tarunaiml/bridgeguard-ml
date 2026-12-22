"use client";

import { SensorInputs } from "@/components/Dashboard/SensorInputs";
import { VibrationChart } from "@/components/Charts/VibrationChart";
import { SimulationControls } from "@/components/Simulation/SimulationControls";
import { PredictionCard } from "@/components/Dashboard/PredictionCard";
import { ShapExplanation } from "@/components/Dashboard/ShapExplanation";
import { HealthTrend } from "@/components/Charts/HealthTrend";
import { SystemStatus } from "@/components/Dashboard/SystemStatus";
import { HealthScore } from "@/components/Dashboard/HealthScore";
import { KPIs } from "@/components/Dashboard/KPIs";
import { ConditionStudy } from "@/components/Dashboard/ConditionStudy";
import { DeckStudy } from "@/components/Dashboard/DeckStudy";
import { Overview } from "@/components/Dashboard/Overview";
import { PageIntro } from "@/components/Layout/PageIntro";

import { ModelComparison } from "@/components/Dashboard/ModelComparison";
import { DatasetCaseStudy } from "@/components/Dashboard/DatasetCaseStudy";
import { ScenarioCoverage } from "@/components/Dashboard/ScenarioCoverage";

export default function Dashboard() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-12">
      <PageIntro eyebrow="BridgeGuard ML" title="Bridge condition studies" description="Compare historical engineer ratings with model predictions from concrete radar, rebound hammer and ultrasonic measurements across India." />
      <ConditionStudy />
      <DeckStudy />
      <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <summary className="cursor-pointer font-semibold text-slate-900">Open the sensor simulator and rule-based demo scores</summary>
        <div className="mt-5 space-y-6">
          <p className="text-sm text-slate-700">Simulated and manual inputs use illustrative health and risk formulas. These values are separate from the field model.</p>
      <Overview />
      <div className="grid gap-6 xl:grid-cols-[290px_1fr]">
        <HealthScore />
        <KPIs />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,.85fr)]">
        <VibrationChart />
        <SimulationControls />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,.8fr)]">
        <HealthTrend />
        <PredictionCard />
      </div>
      <ShapExplanation />
        </div>
      </details>
      <ModelComparison />
      <ScenarioCoverage />
      <DatasetCaseStudy />
      <SensorInputs />
      <SystemStatus />
      <div className="border-t border-slate-200 pt-6 text-center text-xs leading-5 text-slate-500">SHAP indicates model-feature contribution, not structural causality. Review data and methodology before drawing engineering conclusions.</div>

    </div>
  );
}
