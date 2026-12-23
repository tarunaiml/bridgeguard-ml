import evidence from "../../../public/repair-evidence.json";

const paired = evidence.records.filter(r => r.kind === "paired readings");
const aggregates = evidence.records.filter(r => r.kind === "aggregate");
const period = evidence.records.find(r => r.kind === "monitoring window")!;

export function RepairEvidence() {
  return (
    <section id="repairs" className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 shadow-sm sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Field evidence · India</p>
      <h2 className="mt-2 text-xl font-semibold text-slate-950">How did the bridges respond to repairs?</h2>
      <p className="mt-2 max-w-3xl">Three projects measured structural response around strengthening work. None supplies a dated sequence of engineer ratings for the same measured components. These records are excluded from model fitting and validation.</p>
      <h3 className="mt-6 font-semibold text-slate-950">Nakdi River · Western Railway</h3>
      <p>Engineers tested a cracked girder in span 2 before and after carbon fibre strengthening. An uncracked girder in span 1 served as a reference.</p>
      <div className="my-4 overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left tabular-nums">
          <thead className="bg-slate-50 text-xs"><tr>{["Measurement","Reference","Before","After","Change"].map(t => <th key={t} className="p-3">{t}</th>)}</tr></thead>
          <tbody>{paired.map(r => <tr key={r.metric} className="border-b border-slate-100">
            <th className="p-3 font-medium">{r.metric} ({r.unit})</th>
            <td className="p-3">{r.reference}</td><td className="p-3">{r.before}</td><td className="p-3">{r.after}</td>
            <td className="p-3 font-semibold">{r.change_pct! > 0 ? "+" : ""}{r.change_pct!.toFixed(2)}%</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="text-xs leading-5">Change is relative to the pre-repair reading. The paper also reports a different measure, the share of excess deflection removed relative to span 1. <a className="text-blue-700 underline" href={paired[0].source}>Read the girder test tables</a></p>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-5">
          <h3 className="font-semibold text-slate-950">Karal Junction · Navi Mumbai</h3>
          <p className="mt-1">The team monitored 14 spans. The paper gives project-level changes after strengthening.</p>
          <dl className="my-3">{aggregates.map(r => <div key={r.metric} className="flex justify-between border-t border-slate-200 py-1">
            <dt>{r.metric}</dt><dd className="font-semibold tabular-nums">{r.change_pct}%</dd>
          </div>)}</dl>
          <a className="text-blue-700 underline" href={aggregates[0].source}>Karal study · section 4.1</a>
        </div>
        <div className="rounded-xl bg-slate-50 p-5">
          <h3 className="font-semibold text-slate-950">Old Pamban bridge · Tamil Nadu</h3>
          <p className="my-2">Researchers compared over 1,000 train passages across two {period.before}-day windows in March–July 2021 and March–July 2022. The bridge underwent a retrofit between windows.</p>
          <p className="mb-2">A change in vibration across these periods includes the effects of intervention. Individual train passages cannot serve as independent bridge outcomes.</p>
          <a className="text-blue-700 underline" href={period.source}>Acceleration study</a> · <a className="text-blue-700 underline" href="https://icandsr.iitm.ac.in/icsr-docs/files/pdf/IITM_Coffee_Table_Book_2026.pdf#page=118">IIT Madras monitoring history</a>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <span className="font-medium">Eligible deterioration intervals · {evidence.forecastEligiblePairs}</span>
        <a className="text-blue-700 underline" href="/repair-evidence.json" download>Download data and sources (JSON)</a>
      </div>
    </section>
  );
}
