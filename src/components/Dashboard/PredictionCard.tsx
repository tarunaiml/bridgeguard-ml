"use client";

import { BrainCircuit } from 'lucide-react';
import { usePassagePrediction, type Recording } from './usePassagePrediction';

export function PredictionCard({ recording }: { recording?: Recording }) {
  const { prediction, loading } = usePassagePrediction(recording);
  const isTrained = prediction?.status === "EXPLAINABILITY_READY";
  const isAnomaly = prediction?.prediction === 1;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-sm flex flex-col h-full">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <BrainCircuit className="w-5 h-5 text-[#2563EB]" />
            <h3 className="text-[#111827] font-bold uppercase text-xs tracking-widest">
              {recording ? 'RECORDED WINDOW' : 'SIMULATED PASSAGE DETECTION'}
            </h3>
          </div>
        <span className={`flex items-center text-[10px] font-bold uppercase tracking-widest border px-2.5 py-1 rounded w-fit ${isTrained ? (isAnomaly ? 'bg-red-50 text-red-600 border-red-200' : 'bg-green-50 text-green-600 border-green-200') : 'bg-[#F5F7FA] text-[#64748B] border-[#E2E8F0]'}`}>
          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${isTrained ? (isAnomaly ? 'bg-red-600' : 'bg-green-600') : 'bg-[#64748B]'}`}></span>
          {isTrained ? (isAnomaly ? 'TRAIN PASSAGE DETECTED' : 'AMBIENT') : loading ? 'PENDING' : 'UNAVAILABLE'}
        </span>
      </div>

      <div className="space-y-4 mb-6 flex-1">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-[#E2E8F0] pb-3 gap-1">
          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Condition</span>
          <span className={`text-sm font-bold ${isTrained ? (isAnomaly ? 'text-red-600' : 'text-green-600') : 'text-[#111827] opacity-50 italic'}`}>
            {isTrained ? (isAnomaly ? 'TRAIN PASSAGE' : 'AMBIENT') : 'No result'}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-[#E2E8F0] pb-3 gap-1">
          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Selected Model</span>
          <span className={`text-sm font-bold ${isTrained ? 'text-[#111827]' : 'text-[#111827] opacity-50 italic'}`}>
            {isTrained ? prediction?.model_name : 'Pending Comparison'}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-[#E2E8F0] pb-3 gap-1">
          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Passage score</span>
          <span className="text-sm font-bold text-[#111827] opacity-50 italic">
            {prediction?.probability !== undefined && prediction?.probability !== null ? `${(prediction.probability * 100).toFixed(1)}%` : 'N/A'}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center pt-1 gap-1">
          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Dataset</span>
          <span className="text-sm font-bold text-[#111827]">Ponneri Bridge SHM</span>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        {isTrained
          ? recording ? "All 24 features come from eight recorded channels. This score measures train passage only." : "This demo uses 3 proxy features and 21 ambient averages. This score cannot establish structural safety."
          : loading ? "Waiting for a prediction…" : prediction?.message || "No prediction available."}
      </p>
    </div>
  );
}
