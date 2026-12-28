import { FieldValidation } from "@/components/Dashboard/FieldValidation";
import { ScenarioRouter } from "@/components/Dashboard/ScenarioRouter";
import { RepairEvidence } from "@/components/Dashboard/RepairEvidence";
import Link from "next/link";
import { FieldChecks } from "@/components/Dashboard/FieldChecks";
import { DamageValidation } from "@/components/Dashboard/DamageValidation";
import { FieldEvidence } from "@/components/Dashboard/FieldEvidence";
import { ChambalStudy } from "@/components/Dashboard/ChambalStudy";
import { PassageExplorer } from "@/components/Dashboard/PassageExplorer";
import { ModelComparison } from "@/components/Dashboard/ModelComparison";
import { ScenarioCoverage } from "@/components/Dashboard/ScenarioCoverage";
import { PageIntro } from "@/components/Layout/PageIntro";

export default function PredictionPage() {
  return (
    <div className="mx-auto max-w-[1100px] space-y-6 pb-12">
      <PageIntro eyebrow="Model output" title="Damage study and train passage detection" description="Compare predictions with published inspection findings, explore the Chambal pier study and replay train passage at Ponneri." />
      <Link href="/portable" className="block font-semibold text-blue-700 underline">Portable screening · Geometry and single-axis models ↗</Link>
      <a href="#independent" className="block font-semibold text-blue-700 underline">Independent validation and Indian vibration data ↓</a>
      <Link href="/#deck-study" className="block font-semibold text-blue-700 underline">Explore the independent ultrasonic and rebound hammer study</Link>
      <Link href="/#condition" className="block font-semibold text-blue-700 underline">Compare engineer ratings and condition predictions</Link>
      <ScenarioRouter />
      <FieldValidation />
      <RepairEvidence />
      <FieldChecks />
      <DamageValidation />
      <FieldEvidence />
      <ChambalStudy />
      <h2 className="text-lg font-semibold text-slate-950">Ponneri Bridge · Original fixed classifier</h2>
      <PassageExplorer />
      <ModelComparison />
      <ScenarioCoverage />
      
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-6 text-sm font-semibold text-slate-950">Simulation rules for health scores (separate from the classifier)</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 bg-white p-5">
            <div className="font-bold tracking-wide text-emerald-700">HEALTHY</div><div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Score: 76–100</div><div className="mt-3 text-xs text-slate-600">Routine operational state with baseline vibration.</div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-5">
            <div className="font-bold tracking-wide text-amber-700">MINOR DAMAGE</div><div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Score: 51–75</div><div className="mt-3 text-xs text-slate-600">Slight deviation in structural response.</div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-orange-500 bg-white p-5">
            <div className="font-bold tracking-wide text-orange-700">MODERATE</div><div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Score: 31–50</div><div className="mt-3 text-xs text-slate-600">Noticeable stress and vibration variation.</div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-red-500 bg-white p-5">
            <div className="font-bold tracking-wide text-red-700">SEVERE</div><div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Score: 0–30</div><div className="mt-3 text-xs text-slate-600">Critical prototype threshold or excessive tilt.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
