"use client";
import { PairingCheck } from "./PairingCheck";
import { useState } from "react";
import { csv } from "@/components/Studio/field";
import study from "@/lib/fusionStudy.json";

import replication from "@/lib/fusionReplication.json";

const groups = ["Holdout", "External", "Replication"] as const;
const methods = ["prior", "photo", "record", "combined"] as const;
const labels = ["Training prevalence", "Photo only", "Record only", "Photo + record"];

export function FusionEvidence() {
  const [group, select] = useState<typeof groups[number]>("Holdout");
  const external = group === "External";
  const metrics = group === "Replication" ? replication.results : study.results[group];
  const rows: Array<typeof study.cases[number] & {source: string; side?: string; finding?: string; outside?: boolean}> = group === "Replication" ? replication.cases : study.cases
    .filter(r => r.group === group)
    .map(r => ({...r, source: external ? study.nhit : study.jica}));
  return (
    <section id="multimodal" className="bg-panel">
      <span className="bg-kicker">Research only · Fixed cutoff 0.50</span>
      <div className="bg-row">
        <h2>Do photos improve girder screening?</h2>
        <button onClick={() => csv("BridgeGuard-ML-fusion-" + group + ".csv",
          rows.map(r => ({
            ...r, cutoff: 0.5, flagged: r.combined >= 0.5,
            photoSource: r.source + r.page, inspectionSource: r.source + r.inspection,
            target: "Recorded concrete girder finding at inspection",
            limitation: "Uncalibrated site score. No pixel-level labels.",
          })))}>
          Export multimodal cases
        </button>
      </div>
      <p>We paired {study.photos + replication.cases.length} survey photos with inspection records and trained on {study.sites} Indian sites. The model combines MobileNetV2 photo features with mean span and span count. It never reads the inspector’s conclusion.</p>
      <div className="bg-tabs">
        {groups.map(g => <button key={g} aria-pressed={group === g} onClick={() => select(g)}>
          {g === "Holdout" ? "Kerala & Himachal Pradesh" : g === "External" ? "Maharashtra NH44" : "Four-state follow-up"}
        </button>)}
      </div>
      <p aria-live="polite">{metrics.combined.n} unseen sites · {metrics.combined.positive} with findings · {metrics.combined.n - metrics.combined.positive} without recorded girder defects</p>
      <div className="bg-scroll">
        <table>
          <thead><tr><th>Method</th><th>Brier ↓</th><th>False alarms</th><th>Misses</th></tr></thead>
          <tbody>{methods.map((key,i) => {
            const s = metrics[key];
            return <tr key={key}><td>{labels[i]}</td><td>{s.brier.toFixed(4)}</td>
              <td>{s.fp ?? "No controls"}</td><td>{s.miss}</td></tr>;
          })}</tbody>
        </table>
      </div>
      <p>Lower Brier means less squared error. The combined model flagged every test site.
        {group === "Replication"
          ? " These inspections from Madhya Pradesh, Gujarat, Rajasthan and West Bengal all reported damage. All methods caught all eight findings. Seven sites had fewer spans than the training minimum. Lower error here cannot establish fewer false alarms."
          : external
          ? " These cases were selected for known damage. False alarms cannot be measured here, and the baseline scored better."
          : " Its small score improvement over records alone removed no false alarms. All three sites without a recorded girder defect were flagged."}</p>
      {group === "Holdout" && <PairingCheck />}
      <details>
        <summary>Inspect individual scores and sources</summary>
        <p>The 1–6 panel number counts photos from the top left in reading order. Labels describe the inspected structure. A defect may be outside the selected view. Scores are uncalibrated.</p>
        <div className="bg-scroll">
          <table>
            <thead><tr><th>Bridge</th><th>Inspection</th><th>Score</th><th>Survey photo</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.site}>
              <td>{r.site}{r.finding && <small style={{display:"block"}}>{r.region} · {r.side} · {r.finding}{r.outside ? " · Outside training range" : ""}</small>}</td>
              <td><a href={r.source + r.inspection} target="_blank" rel="noreferrer">{r.label ? "Finding" : "None on girder"} · p. {r.inspection}</a></td>
              <td>{r.combined.toFixed(3)}</td>
              <td><a href={r.source + r.page} target="_blank" rel="noreferrer">p. {r.page} · panel {r.panel}</a></td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
