"use client";

import { useState } from "react";
import cases from "@/lib/indiaInspections.json";
import study from "@/lib/chambalStudy.json";

const labels = Array.from(new Set(cases.map(row => row.label)));
const csv = [Object.keys(cases[0]), ...cases.map(row => Object.values(row))]
  .map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(",")).join("\r\n");

export function FieldEvidence() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const shown = cases.filter(row => (!filter || row.label === filter) &&
    [row.bridge, row.state, row.observation, row.reference, row.year].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" id="field-evidence">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-950">Indian bridge inspections</h2>
        <a className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700"
           download="BridgeGuard-ML-India-inspections.csv" href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}>
          Download all records
        </a>
      </div>
      <dl className="my-5 grid gap-3 sm:grid-cols-3">
        {[[cases.length,"Additional bridges reviewed"], [cases.filter(r => r.label === "Pier cracking").length,"Reports of pier cracks"],
          [study.cases.length,"Piers with all five modes · Chambal"]].map(([value, label]) =>
          <div key={label} className="flex flex-col-reverse rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium text-slate-600">{label}</dt>
            <dd className="text-2xl font-semibold text-blue-800">{value}</dd>
          </div>)}
      </dl>
      <div className="rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <strong>Independent validation pending.</strong> These historical records describe visible conditions.
        None supplies the five measured vibration modes for a matching pier. All are excluded from training and testing.
        A visual inspection alone cannot rule out hidden damage.
      </div>
      <div className="my-4 flex flex-wrap gap-3 text-sm">
        <input className="min-w-0 flex-1 rounded-lg border border-slate-300 p-2.5" type="search"
          aria-label="Search inspection records" placeholder="Search bridge, state or year" value={query} onChange={e => setQuery(e.target.value)} />
        <select className="rounded-lg border border-slate-300 p-2.5" aria-label="Filter finding" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All findings</option>
          {labels.map(label => <option key={label}>{label}</option>)}
        </select>
      </div>
      <p role="status" className="mb-2 text-xs text-slate-500">{shown.length} of {cases.length} records · Historical observations only</p>
      <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
        <table className="w-full text-left text-sm text-slate-700">
          <thead className="sticky top-0 bg-slate-100 text-xs text-slate-600">
            <tr>{["Bridge", "Finding", "Observation", "Source"].map(h => <th className="p-3" key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>{shown.map(row => <tr key={row.bridge} className="border-t border-slate-100">
            <th className="p-3 font-semibold text-slate-900">{row.bridge}<span className="block whitespace-nowrap text-xs font-normal text-slate-500">{row.state} · {row.year}</span></th>
            <td className="p-3">{row.label}</td><td className="min-w-48 p-3">{row.observation}</td>
            <td className="p-3"><a className="text-blue-700 underline" href={row.source} target="_blank" rel="noreferrer">{row.reference}</a></td>
          </tr>)}</tbody>
        </table>
        {!shown.length && <p className="p-5 text-sm">No matching inspections. Try another state or finding.</p>}
      </div>
    </section>
  );
}
