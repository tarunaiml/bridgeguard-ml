"use client";
import { useState } from "react";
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
  const c = cases[index];
  const rows = [
    { model: "Training prevalence", ...c.prior },
    ...c.rows.map((pair) => {
      const [label, value] = pair as [string, typeof c.prior];
      return { model: label, ...value };
    }),
  ];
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
            onClick={() => choose(i)}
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
      <a href={c.href} target="_blank" rel="noreferrer">
        Open inspection source ↗
      </a>
    </section>
  );
}
