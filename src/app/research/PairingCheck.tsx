"use client";
import { useState } from "react";
import check from "@/lib/photoPairing.json";
import study from "@/lib/fusionStudy.json";
import { csv } from "@/components/Studio/field";

const comparisons = check.blocks.flatMap(block =>
  block.sites.flatMap((site, i) => block.sites.map((photo, j) => ({
    region: block.region, record: site, photo, matched: site === photo,
    score: block.scores[i][j], original: block.scores[i][i],
    changed: (block.scores[i][j] >= 0.5) !== (block.scores[i][i] >= 0.5),
  }))));
const count = comparisons.filter(row => !row.matched).length;
const changed = comparisons.filter(row => row.changed).length;
const bridges = study.cases.filter(r => r.group === "Holdout");

export function PairingCheck() {
  const [site, select] = useState("Valapattanam");
  const cases = comparisons.filter(c => c.record === site)
    .sort((a,b) => Number(b.matched)-Number(a.matched));
  const bridge = bridges.find(r => r.site === site)!;
  return (
    <details id="photo-pairing">
      <summary>Would a different photo change the alert?</summary>
      <p>We held length and span count fixed for each of the 11 bridges.
        Replacing one photo with another from the same state changed <strong>{changed} of {count} alert decisions</strong> at the 0.50 cutoff.
        The three false alarms persisted.</p>
      <div className="bg-metrics">
        <div><small>Correct photos · Brier</small><strong>{check.actual.toFixed(4)}</strong></div>
        <div><small>All assignments · mean Brier</small><strong>{check.mean.toFixed(4)}</strong></div>
        <div><small>As good or better</small><strong>{(100*check.asGood/check.assignments).toFixed(1)}%</strong></div>
      </div>
      <p>Of {check.assignments.toLocaleString("en-US")} ways to assign each photo once within its state, {check.asGood.toLocaleString("en-US")} had error at or below the real pairing.
        That includes the original order. These are rearrangements of the same sample, not new inspections.</p>
      <div className="bg-row">
        <label>Fixed bridge record{" "}
          <select value={site} onChange={e => select(e.target.value)}>
            {bridges.map(r => <option key={r.site}>{r.site}</option>)}
          </select>
        </label>
        <button onClick={() => csv("BridgeGuard-ML-photo-pairing.csv",comparisons)}>
          Export photo comparisons
        </button>
      </div>
      <p aria-live="polite">{bridge.region} · {bridge.length} m · {bridge.spans} spans · {bridge.label ? "Girder defect recorded" : "No girder defect recorded"}</p>
      <div className="bg-scroll">
        <table>
          <thead><tr><th>Photo source</th><th>Score</th><th>Change</th><th>Decision</th></tr></thead>
          <tbody>{cases.map(r => {
            const source = bridges.find(b => b.site === r.photo)!;
            const delta = r.score-r.original;
            return <tr key={r.photo}>
              <td><a href={study.jica+source.page} target="_blank" rel="noreferrer">{r.photo}</a>{r.matched && " (original)"}</td>
              <td>{r.score.toFixed(3)}</td>
              <td>{r.matched ? "—" : (delta > 0 ? "+" : "") + delta.toFixed(3)}</td>
              <td>{r.score >= 0.5 ? "Flag" : "Below cutoff"}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <small>Only the first row is a real pairing. All other rows test the model with a deliberately mismatched photo. This check cannot establish whether a photo shows the defect.</small>
    </details>
  );
}
