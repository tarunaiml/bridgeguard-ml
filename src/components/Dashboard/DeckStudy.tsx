"use client";

import { useState } from "react";
import study from "@/lib/deckStudy.json";
import { deckScore } from "@/lib/deckScore";

const cases = study.records.filter(r => r.site === "Tamil Nadu");
const m = study.external;
const crri = "https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf";
const delhi = "https://delhiassembly.delhi.gov.in/sites/default/files/dlas/question/us-134-20220328.pdf";

export function DeckStudy() {
  const [index, setIndex] = useState(0);
  const row = cases[index];
  const value = deckScore(row.velocity, row.rebound);
  const flag = value >= study.model.threshold;
  const correct = Number(flag) === row.target;
  return (
    <section id="deck-study" className="scroll-mt-28 overflow-hidden rounded-2xl border border-slate-200 bg-white text-sm leading-6 text-slate-700 shadow-sm">
      <div className="grid gap-6 bg-slate-900 p-6 text-white md:grid-cols-[1fr_0.75fr] sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">Field measurements · Research replay</p>
          <h2 className="mt-2 text-xl font-semibold">Deck crack screening</h2>
          <p className="mt-2 text-slate-300">A model trained on Nand Nagri flyover panels in Delhi scores measurements from the Thamirabarani crossing in Tamil Nadu.</p>
          <label className="mt-5 block font-medium" htmlFor="deck-span">Held-out span and carriageway</label>
          <select id="deck-span" value={index} onChange={e => setIndex(Number(e.target.value))}
            className="mt-1 w-full max-w-sm rounded-lg bg-white px-3 py-2 font-medium text-slate-900">
            {cases.map((r,i) => <option key={r.unit} value={i}>{r.unit.slice(0,-2)} · {r.unit.endsWith("L") ? "Left" : "Right"}</option>)}
          </select>
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
            <div><dt className="text-slate-300">Ultrasonic velocity</dt><dd className="text-lg font-semibold">{row.velocity.toFixed(3)} km/s</dd></div>
            <div><dt className="text-slate-300">Rebound number</dt><dd className="text-lg font-semibold">{row.rebound.toFixed(2)}</dd></div>
          </dl>
        </div>
        <div aria-live="polite" className="rounded-xl bg-slate-800 p-5">
          <div className="text-slate-300">Wide-crack model score</div>
          <div className="mt-2 text-4xl font-semibold tabular-nums">{(100*value).toFixed(1)} <span className="text-base text-slate-300">/ 100</span></div>
          <div className="relative my-4 h-2 rounded-full bg-slate-600">
            <div className="h-full rounded-full bg-blue-400" style={{width: (100*value)+"%"}} />
            <div className="absolute -top-1 left-1/2 h-4 border-l-2 border-white"/>
          </div>
          <p>Model at 50 · {flag ? "Wide crack flagged" : "Below cutoff"}</p>
          <p>Inspection · {row.finding === "wide" ? "Wide and hairline cracks" : "Hairline cracks"}</p>
          <p className={correct ? "font-semibold text-teal-300" : "font-semibold text-amber-300"}>{correct ? "Match" : flag ? "False positive" : "Missed wide crack"}</p>
          <a className="text-blue-200 underline" href={crri+"#page="+row.inspection}>Inspection page {row.inspection}</a>
        </div>
      </div>
      <div className="p-6 sm:p-7">
        <p className="rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-amber-950">Every test span has reported cracks. A low score can still accompany spalling or exposed steel. Whole-bridge health and failure risk remain unknown. Do not use this study for access or maintenance decisions.</p>
        <h3 className="mt-5 font-semibold text-slate-950">Independent site test · Tamil Nadu</h3>
        <dl className="my-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[[m.correct+" / "+m.n,"Correct"],[m.baseline+" / "+m.n,"Always predict hairline"],[m.tp+" / "+(m.tp+m.fn),"Wide cracks found"],[m.fp,"False positives"]].map(([v,k]) =>
            <div key={k} className="flex flex-col-reverse"><dt className="text-xs text-slate-600">{k}</dt><dd className="text-xl font-semibold text-slate-900">{v}</dd></div>)}
        </dl>
        <p>Accuracy fell below the majority baseline. Balanced accuracy was {(m.balanced*100).toFixed(1)}% versus 50% for a constant prediction. These 15 spans share one crossing.</p>
        <details className="mt-4 border-t border-slate-200 pt-3">
          <summary className="cursor-pointer font-semibold text-blue-800">How the model learned and where it failed</summary>
          <p className="mt-3">We matched ultrasonic and rebound hammer readings to visual inspection entries for 28 panels. We held out each Delhi span in turn and matched {study.development.correct} of 28 panel labels. We then fitted class-balanced logistic regression on all Delhi panels. All Tamil Nadu data stayed outside fitting and threshold selection.</p>
          <p className="mt-2">The model learns the Delhi distinction between major cracks and minor or no distress. The external test compares wide and hairline crack descriptions. The reports use different terminology, probe spacing and sampling locations. We average within a panel or span, so individual probe points may be away from the crack.</p>
          <p className="my-3 font-mono text-xs">z = {study.model.intercept.toFixed(4)} − {Math.abs(study.model.weights[0]).toFixed(4)} × velocity − {Math.abs(study.model.weights[1]).toFixed(4)} × rebound<br/>Score = 100 / (1 + exp(−z))</p>
          <p>Selected span references use PDF page / table row. Velocity · {row.velocity_refs}. Rebound · {row.rebound_refs}.</p>
          <div className="my-3 flex flex-wrap gap-x-5 text-blue-700 underline">
            <a href={delhi+"#page=38"}>Delhi survey</a><a href={crri+"#page=119"}>CRRI test tables</a><a href="/api/deck-study">All records and scores</a>
          </div>
          {cases.map((r,i) => <button type="button" key={r.unit} onClick={() => setIndex(i)} className="grid w-full grid-cols-3 gap-2 border-t border-slate-100 py-2 text-left hover:bg-slate-50">
            <span className="text-blue-700">{r.unit}</span><span>{r.finding}</span><span>{Number(r.score>=.5)===r.target ? "Match" : r.target ? "Miss" : "False positive"}</span>
          </button>)}
        </details>
      </div>
    </section>
  );
}
