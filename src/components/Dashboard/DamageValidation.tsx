"use client";

import { useState } from "react";
import { comparison, validationCases, type Study } from "@/lib/validation";
import photos from "@/lib/photoStudy.json";
import inventory from "@/lib/girderStudy.json";

const panels = {
  photo: {
    title: "Damage photographs",
    heading: "Cracking or concrete loss?",
    summary: "A model trained on 25 inspection sheets from 12 bridges was tested on 13 sheets from six other bridges in Uttar Pradesh and Himachal Pradesh. It uses texture from 92 photos across the two groups.",
    limit: "All sheets show reported damage. Each label describes a whole sheet. The model cannot tell whether an intact bridge is damaged. Three of the four errors came from Swan River Bridge.",
    metrics: photos.result, unit: "sheets", positive: "Crack", negative: "Concrete loss", baseline: "crack",
  },
  external: {
    title: "Separate survey",
    heading: "Girder defects in the 2016 survey",
    summary: "A model trained on 18 bridges inspected in 2013 used bridge age and mean span length to flag reported girder material defects. Nine different bridges from a later railway survey were reserved for testing.",
    limit: "The model missed both Vasai Creek bridges. Five railway bridges share the same input values, and the two negative cases have cable issues. The score cannot establish present condition or safety.",
    metrics: inventory.results.external, unit: "bridges", positive: "Flagged", negative: "Unflagged", baseline: "flagged",
  },
  geographic: {
    title: "Himachal Pradesh",
    heading: "Transfer to a different state",
    summary: "All seven Himachal Pradesh bridges were withheld from the 2013 training set. The same age and span model ran without retraining. Defects include cracks, honeycombing, spalling and exposed reinforcement.",
    limit: "The model flagged every bridge, including both with no recorded girder material defect. It could not distinguish the two groups here.",
    metrics: inventory.results.geographic, unit: "bridges", positive: "Flagged", negative: "Unflagged", baseline: "flagged",
  },
};

export function DamageValidation() {
  const [key, setKey] = useState<Study>("photo");
  const [errors, setErrors] = useState(false);
  const current = panels[key];
  const [original, setOriginal] = useState(false);
  const revised = comparison(key);
  const threshold = original ? 0.5 : revised.threshold;
  const m = original ? current.metrics : revised.current;
  const summary = original ? current.summary : key === "photo"
    ? "MobileNetV2 features from 106 Indian inspection photographs. We trained on 32 groups and tested on 13 sheets from six separate bridges in Uttar Pradesh and Himachal Pradesh."
    : "We retrained on 20 structures, including both Thamirabarani carriageways at one site. Age and mean span performed best in training-region checks. Accuracy tied the majority baseline on both tests.";
  const rows = (original ? validationCases(key) : revised.cases).filter(r => !errors || Number(r.score >= threshold) !== r.target);
  const source = "https://openjicareport.jica.go.jp/pdf/" + (key === "external" ? "12288031_01" : "12150884_02") + ".pdf";
  return (
    <section id="validation" className="scroll-mt-32 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-slate-900 p-5 text-white sm:p-7">
        <div className="mb-4 flex flex-wrap justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-blue-200">
          <span>Held-out evaluation · India</span><span>Research only</span>
        </div>
        <div className="mb-5 flex flex-wrap gap-2">
          {(Object.keys(panels) as Study[]).map(id => (
            <button type="button" key={id} aria-pressed={key === id}
              onClick={() => { setKey(id); setErrors(false); }}
              className={"rounded-lg px-3 py-2 text-sm font-medium " + (key === id ? "bg-white text-slate-900" : "bg-slate-700 hover:bg-slate-600")}>
              {panels[id].title}
            </button>
          ))}
        </div>
        <h2 className="text-xl font-semibold">{current.heading}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{summary}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <button type="button" aria-pressed={original} className="rounded-lg border border-slate-500 px-3 py-2 hover:bg-slate-700"
            onClick={() => { setOriginal(!original); setErrors(false); }}>
            {original ? "Show updated models" : "Show original models"}
          </button>
          <span className="text-slate-200">{original ? "Original" : "Updated"} · Cutoff {threshold} · Balanced accuracy {(100*m.balanced).toFixed(1)}%</span>
        </div>
        {!original && <p className="mt-3 text-sm text-blue-200">
          Original → updated · Correct {current.metrics.correct} → {m.correct} · False positives {current.metrics.fp} → {m.fp} · Misses {current.metrics.fn} → {m.fn}
        </p>}
        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[[m.correct + " / " + m.n,"Correct " + current.unit], [m.baseline + " / " + m.n,"Always " + current.baseline],
            [m.tp + " / " + (m.tp + m.fn), key === "photo" ? "Crack sheets found" : "Defects flagged"],
            [m.fp,"False positives"]].map(([v,label]) => <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-slate-300">{label}</dt><dd className="text-2xl font-semibold tabular-nums">{v}</dd>
            </div>)}
        </dl>
      </div>
      <div className="p-5 sm:p-7">
        <p className="rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-sm leading-6 text-amber-950">{!original && key === "photo"
          ? "The remaining false crack call was a Swan River concrete-loss sheet. Every sheet shows reported damage. This test cannot measure false alarms on intact bridges."
          : current.limit}</p>
        <div className="my-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <h3 aria-live="polite" className="font-semibold text-slate-900">Test records · {rows.length} of {m.n}</h3>
          <label className="flex items-center gap-2"><input type="checkbox" checked={errors} onChange={e => setErrors(e.target.checked)} />Show errors only</label>
        </div>
        <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="sticky top-0 bg-slate-100 text-xs">
              <tr>{["Bridge","Inputs","Inspection","Prediction","Result","JICA PDF"].map(label => <th className="p-3" key={label}>{label}</th>)}</tr>
            </thead>
            <tbody>{rows.map(r => {
              const positive = r.score >= threshold;
              const correct = Number(positive) === r.target;
              return <tr key={r.bridge+r.page} className="border-t border-slate-100">
                <th className="p-3 font-medium text-slate-900">{r.bridge}<span className="block text-xs text-slate-500">{r.region}</span></th>
                <td className="whitespace-nowrap p-3">{r.input}</td>
                <td className="p-3">{r.observation}</td><td className="p-3">{positive ? current.positive : current.negative}</td>
                <td className={"p-3 font-medium " + (correct ? "text-teal-700" : "text-amber-800")}>{correct ? "Match" : positive ? "False positive" : "Miss"}</td>
                <td className="p-3"><a className="whitespace-nowrap text-blue-700 underline" href={source+"#page="+r.page} target="_blank" rel="noreferrer">Page {r.page}</a></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <details className="mt-4 text-sm leading-6 text-slate-600">
          <summary className="cursor-pointer font-semibold">How the tests work</summary>
          <p className="mt-2">The updated models use separate training sets. We selected inputs and cutoffs by leaving one training region out at a time. The photo classifier averages normalized image features by caption group. The girder model uses age and log mean span, with missing ages filled from the training median. We reused earlier test cohorts, so these comparisons still need fresh independent replication.</p>
          <p className="mt-2">Additional training evidence comes from the <a className="text-blue-700 underline" href="https://openjicareport.jica.go.jp/pdf/12288031_01.pdf#page=70">JICA survey</a> for photographs and the <a className="text-blue-700 underline" href="https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf#page=12">CRRI inspection</a> for both studies.</p>
          <p className="mt-2">Original methods · Each model uses logistic regression with a fixed 0.5 cutoff. No bridge in a test set contributed to fitting that model. The photo model averages six grayscale texture measures per sheet. The inventory model uses age and the logarithm of length divided by span count. Labels come from published inspection entries, including documented repairs. Individual test cases can be correlated.</p>
          <p className="mt-2">The baseline always chooses the most common training label. These are small retrospective tests. Neither model should guide maintenance or access decisions.</p>
          <a className="text-blue-700 underline" href="/api/damage-validation">View test predictions and confusion counts (JSON)</a>
        </details>
      </div>
    </section>
  );
}
