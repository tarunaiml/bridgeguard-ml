"use client";

import { useState } from "react";
import windows from "@/lib/ponneriReplay.json";
import { PredictionCard } from "./PredictionCard";
import { ShapExplanation } from "./ShapExplanation";

export function PassageExplorer() {
  const [index, setIndex] = useState(0);
  const recording = windows[index];
  return (
    <section aria-label="Passage explorer" className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="source" className="font-semibold text-slate-900">Input source</label>
          <select id="source" className="rounded-lg border border-slate-300 p-2 text-sm text-slate-900"
            value={recording ? "recorded" : "demo"}
            onChange={event => setIndex(event.target.value === "demo" ? -1 : 0)}>
            <option value="recorded">Ponneri recording · 8 am</option>
            <option value="demo">Dashboard simulation / manual input</option>
          </select>
        </div>
        {recording && (
          <div className="space-y-2 text-sm text-slate-700">
            <div className="flex flex-wrap justify-between gap-2">
              <label htmlFor="window">Window {recording.second}–{recording.second + 1} s</label>
              <span>Timing label · <strong>{recording.label ? "Train passage" : "Ambient"}</strong></span>
            </div>
            <input id="window" type="range" className="w-full accent-blue-600" min={0}
              max={windows.length - 1} value={index} aria-valuetext={recording.second + " seconds"}
              onChange={event => setIndex(Number(event.target.value))} />
            <div className="flex justify-between text-xs text-slate-500">
              <span>33 s</span><span>Passage ends at 38 s</span><span>52 s</span>
            </div>
          </div>
        )}
      </div>
      <PredictionCard recording={recording} />
      <ShapExplanation recording={recording} />
    </section>
  );
}
