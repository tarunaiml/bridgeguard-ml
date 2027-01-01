"use client";
import { useState } from "react";
import { audit } from "@/lib/fieldAudit";
import sets from "@/lib/fieldHoldouts.json";
import study from "@/lib/fieldValidation.json";
import { csv } from "@/components/Studio/field";

const cases = [
  {
    name: "Girder measurements",
    group: "4 bridges · Assam and Goa",
    rows: [
      ["Cover and strength", study.bridge.levels.score],
      ["With reading variation", study.bridge.variation.score],
      ["Variation only", study.bridge.spread.score],
    ],
    prior: study.bridge.variation.baseline,
    note: "Two bridges had recorded defects. Both comparison bridges had offsets. None of the four verified clean sites had matching cover and strength. Each fold withheld one state. All four cases exceeded the training range on at least one feature.",
    href: "https://openjicareport.jica.go.jp/pdf/12150892_03.pdf#page=80",
  },
  ...(["paired", "zone"] as const).map((key) => {
    const s = study.span[key];
    const row = (r: typeof s.prior) => ({
      brier: r.brier,
      fp: r.false_alerts,
      fn: r.missed,
    });
    return {
      name: key === "paired" ? "Span pairs" : "Contiguous zones",
      group: "Thamirabarani · 26 sections",
      rows: [
        ["Rebound hammer", row(s.hammer)],
        ["Ultrasound", row(s.ultrasound)],
        ["Combined", row(s.combined)],
      ],
      prior: row(s.prior),
      note:
        (key === "paired"
          ? "Both sides of a span were held out together."
          : "Entire contiguous groups of spans were held out.") +
        " The target was the most severe inspection category, recorded for 10 sections. All sections came from one bridge. The other 16 also had distress.",
      href: "https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf#page=135",
    };
  }),
] as const;
export function FieldEvidence() {
  const [index, choose] = useState(0);
  const [method, select] = useState(2);
  const [tenths, adjust] = useState(500);
  const c = cases[index];
  const rows = [
    { model: "Training prevalence", ...c.prior },
    ...c.rows.map((pair) => {
      const [label, value] = pair as [string, typeof c.prior];
      return { model: label, ...value };
    }),
  ];
  const cutoff = tenths / 1000;
  const result = audit(sets[index], method, cutoff);
  const baseline = audit(sets[index], 0, cutoff);
  const target = index === 0 ? "Recorded defect" : "Category 1";
  return (
    <section className="bg-panel" id="field-evidence">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">Research only · Fixed cutoff 50%</span>
          <h2>Field measurement comparisons</h2>
        </div>
        <button
          onClick={() =>
            csv(
              "BridgeGuard-ML-field-" + index + ".csv",
              rows.map((r) => ({
                study: c.name,
                sample: c.group,
                cutoff: 0.5,
                ...r,
                source: c.href,
                limits: c.note,
              })),
            )
          }
        >
          Export comparison
        </button>
      </div>
      <div className="bg-tabs">
        {cases.map((item, i) => (
          <button
            key={item.name}
            aria-pressed={i === index}
            onClick={() => { choose(i); adjust(500); select(2); }}
          >
            {item.name}
          </button>
        ))}
      </div>
      <h3 aria-live="polite">
        {c.name} · {c.group}
      </h3>
      <p>{c.note}</p>
      <div className="bg-scroll">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>Brier ↓</th>
              <th>False alarms</th>
              <th>Misses</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.model}>
                <td>{r.model}</td>
                <td>{r.brier.toFixed(4)}</td>
                <td>{r.fp}</td>
                <td>{r.fn}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Lower Brier scores mean smaller probability errors. The baseline assigns
        every case the training share of positives.{" "}
        {index === 0
          ? "Variation alone narrowly improved Brier but missed one defect and raised both false alarms."
          : "Every method scored worse than the baseline."}
      </p>
      <details key={index}>
        <summary style={{ cursor: "pointer", paddingBlock: 12 }}>
          Explore cutoffs and inspect held-out cases
        </summary>
        <p>
          Positive label (1) means {target.toLowerCase()}. A comparison label (0)
          does not establish that the structure is healthy. These scores are
          uncalibrated. Exploring them changes neither the fixed study above
          nor live predictions.
        </p>
        <div className="bg-row">
          <label>Method{" "}
            <select value={method} onChange={e => select(Number(e.target.value))}>
              {rows.map((r, i) => <option key={r.model} value={i}>{r.model}</option>)}
            </select>
          </label>
          <label>Flag scores at or above {(tenths / 10).toFixed(1)}%
            <input type="range" min="0" max="1000" step="1" value={tenths}
              aria-valuetext={(tenths / 10).toFixed(1) + "%"}
              onChange={e => adjust(Number(e.target.value))} />
          </label>
          <button onClick={() => adjust(500)}>Reset to 50%</button>
        </div>
        <p aria-live="polite">
          <strong>{result.fp} of {result.negatives} false alarms · {result.fn} of {result.positives} positives missed</strong>
          {" "}· At the same cutoff the baseline gives {baseline.fp} false alarms and {baseline.fn} misses.
        </p>
        <div className="bg-scroll" style={{ maxHeight: 320 }}>
          <table>
            <thead><tr>
              <th>Case</th><th>Held-out group</th><th>{target}</th><th>Score</th><th>Outcome</th>
            </tr></thead>
            <tbody>
              {result.cases.map(r => (
                <tr key={r.id}>
                  <td>{r.id}</td><td>{r.fold}</td><td>{r.label}</td>
                  <td>{(100 * r.score).toFixed(3)}%</td>
                  <td>{r.outcome === "Missed" || r.outcome === "False alarm"
                    ? <strong>{r.outcome}</strong> : r.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Decisions use unrounded scores. A cutoff chosen after viewing these cases needs testing on new bridges.</p>
        <button onClick={() => csv("BridgeGuard-ML-holdouts-" + index + ".csv",
          result.cases.map((r, i) => ({
            study: c.name, sample: c.group, method: rows[method].model,
            target, cutoff, ...r, baseline_score: baseline.cases[i].score,
            baseline_outcome: baseline.cases[i].outcome, source: c.href,
            limits: "Exploratory uncalibrated scores. " + c.note,
          })))}>
          Export held-out cases
        </button>
      </details>
      <a href={c.href} target="_blank" rel="noreferrer">
        Open inspection source ↗
      </a>
    </section>
  );
}
