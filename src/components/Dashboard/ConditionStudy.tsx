"use client";

import Link from "next/link";
import { useState } from "react";
import { conditionCases } from "@/lib/conditionCases";
import study from "@/lib/conditionStudy.json";

const rows = conditionCases().filter(r => r.score !== null);
const base = "https://openjicareport.jica.go.jp/pdf/12150884_";
const crri = "https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf";
const { bridges, spans } = study;
const grade = (severe: boolean) => severe ? "Very serious" : "Repair indicated";
const display = (score: number) => (score * 100).toFixed(1);

export function ConditionStudy() {
  const [index, setIndex] = useState(0);
  const row = rows[index];
  const score = row.score!;
  const actual = row.rating === "very serious";
  const flagged = score >= .5;
  const m = bridges.results;
  return (
    <section id="condition" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 shadow-sm sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Indian bridge inspections · 2013–14</p>
      <h2 className="mt-2 text-xl font-semibold text-slate-950">Can field tests reproduce an engineer’s rating?</h2>
      <p className="mt-2 max-w-3xl">We trained on four bridges in Assam and Goa and tested on four different bridges in Kerala and Gujarat. All eight needed repairs. Explore the historical assessments below.</p>
      <div className="my-5 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-xl bg-slate-50 p-5">
          <label className="font-semibold text-slate-900" htmlFor="rated-bridge">Held-out bridge</label>
          <select id="rated-bridge" className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-2" value={index}
            onChange={e => setIndex(Number(e.target.value))}>
            {rows.map((r,i) => <option key={r.bridge} value={i}>{r.bridge} · {r.region}</option>)}
          </select>
          <dl className="my-4 grid grid-cols-2 gap-3">
            <div><dt>Mean radar cover</dt><dd className="text-lg font-semibold text-slate-950">{row.coverMean.toFixed(1)} mm</dd></div>
            <div><dt>Rebound number</dt><dd className="text-lg font-semibold text-slate-950">{(row.reboundMean ?? bridges.model.medianHammer).toFixed(1)} {row.range && <small>· imputed</small>}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-x-4 text-blue-700 underline">
            <a href={base+"02.pdf#page="+row.inspection}>Inspection p. {row.inspection}</a>
            <a href={base+"03.pdf#page="+row.radar_pages.split("-")[0]}>Radar pp. {row.radar_pages}</a>
            {row.hammer_pages && <a href={base+"03.pdf#page="+row.hammer_pages.split("-")[0]}>Hammer pp. {row.hammer_pages}</a>}
          </div>
        </div>
        <div aria-live="polite" className="rounded-xl bg-slate-900 p-5 text-white">
          <p className="text-slate-300">Evidence for the “very serious” label</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{display(score)} <span className="text-sm text-slate-300">/ 100</span></p>
          <p className="mt-3">Model at 50 · {grade(flagged)}</p>
          <p>Inspector · {grade(actual)}</p>
          <p className={actual === flagged ? "font-semibold text-teal-300" : "font-semibold text-amber-300"}>{actual === flagged ? "Match" : flagged ? "False positive" : "Missed severe rating"}</p>
          {row.range && <p className="mt-2 text-xs leading-5 text-slate-200">No hammer reading. Using the training median gives the score above. Substituting the lowest and highest training means gives {display(row.range[0])}–{display(row.range[1])}. {row.range[1] >= .5 && row.range[0] < .5 && "The classification can flip."}</p>}
        </div>
      </div>
      <p><b>Held-out results · {m.correct}/{m.n} correct.</b> Always predicting repair matched {m.baseline}/{m.n}. The model flagged Shetrunji correctly and overestimated Valapattanam. Holding out each state in turn gave {bridges.regionCV.correct}/{bridges.regionCV.n} correct in a separate check.</p>
      <p className="my-4 rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-amber-950"><b>Future deterioration risk is unavailable.</b> The model reconstructs earlier inspection labels from later tests. It cannot establish present health, failure probability or fitness for use. <Link href="/prediction#repairs" className="font-medium underline">Explore the before-and-after repair studies</Link></p>
      <details>
        <summary className="cursor-pointer font-semibold text-blue-800">Training data and limitations</summary>
        <p className="my-2">We averaged the reported radar cover values and direction-corrected rebound numbers for each bridge. Tests sampled different components. A class-balanced logistic regression learned the two inspection categories from just four examples, including one very serious case. Its score is uncalibrated. Two of the four test bridges lacked rebound measurements.</p>
        {bridges.records.filter(r => r.score === null).map(r => <div key={r.bridge} className="flex flex-wrap justify-between gap-2 border-t border-slate-100 py-2">
          <a className="text-blue-700 underline" href={base+"02.pdf#page="+r.inspection}>{r.bridge} · {r.region}</a>
          <span>{grade(r.rating==="very serious")}</span></div>)}
        <a className="text-blue-700 underline" href="/api/condition-study">All measurements, model coefficients and test results</a>
      </details>
      <details className="mt-3 border-t border-slate-200 pt-3">
        <summary className="cursor-pointer font-semibold text-blue-800">Thamirabarani · 30 section ratings and subsequent repairs</summary>
        <p className="my-3">CRRI assigned three distress grades, from 1 (most severe) to 3 (less severe). We used the mean and spread of {spans.measurements} horizontal web rebound values, holding out both sides of each span together. This single-site model matched {spans.results.correct}/30 ratings, equal to assigning grade 2 throughout.</p>
        <p>A <a className="text-blue-700 underline" href="https://www.newindianexpress.com/states/tamil-nadu/2026/Nov/05/vallanadu-bridge-to-be-repaired-for-rs-356-crore">2026 report</a> describes recurring deck problems following work in 2024. It gives no comparable follow-up grade for each span. We excluded it from the model.</p>
        <table className="mt-4 w-full text-left text-xs sm:text-sm">
          <thead><tr>{["Section","Rebound","CRRI grade","Model"].map(k => <th key={k} className="py-2">{k}</th>)}</tr></thead>
          <tbody>{spans.records.map(r => <tr key={r.span+r.side} className="border-t border-slate-100">
            <td className="py-2">{r.span} {r.side}</td><td>{r.mean.toFixed(1)}</td>
            <td><a className="text-blue-700 underline" href={crri+"#page="+r.inspection}>{r.rating} · p. {r.inspection}</a></td>
            <td>{r.predicted}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}
