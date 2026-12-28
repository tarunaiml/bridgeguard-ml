"use client";
import Link from "next/link";
import { useState } from "react";
import m from "@/lib/materialStudy.json";
import { csv } from "@/components/Studio/field";
import "@/components/Studio/studio.css";

const pct = (x: number) => (100 * x).toFixed(1) + "%";
const sets = {
  constant: "Training prevalence",
  geometry: "Age and mean span",
  work: "Documented work alone",
  history: "Geometry + work",
  tests: "Geometry + strength and cover",
  combined: "All five inputs",
};
const exportRows = m.rows.map((r, i) => ({
  ...r,
  readings: r.readings.join(" "),
  ...Object.fromEntries(
    ["defect", "serious", "sensitivity"].flatMap((key) =>
      Object.entries(
        m[key as "defect" | "serious" | "sensitivity"].predictions[i],
      ).map(([name, x]) => [key + "_" + name, x]),
    ),
  ),
}));
export default function Materials() {
  const [index, set] = useState(0);
  const r = m.rows[index];
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">BridgeGuard ML / India</span>
          <h1>Inspection measurements</h1>
        </div>
        <Link href="/transfer">Unseen bridge checks ↗</Link>
        <Link href="/inspection-risk">Inspection evidence ↗</Link>
      </div>
      <div className="bg-warn">
        Research only · Eight bridges in four states from one JICA study. These
        retrospective scores cannot establish calibrated future risk or certify
        safety.
      </div>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>What changed the predictions?</h3>
          <p>
            Each state was excluded in turn during training. Lower Brier scores
            mean smaller average squared probability errors.
          </p>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  <th>Inputs</th>
                  <th>Girder defect</th>
                  <th>Very serious rating</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(sets) as Array<keyof typeof sets>).map((k) => (
                  <tr key={k}>
                    <td>{sets[k]}</td>
                    <td>{m.defect.scores[k].toFixed(3)}</td>
                    <td>{m.serious.scores[k].toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Documented work explained most of the improvement. Adding strength
            and cover to geometry and work lowered error by just{" "}
            {(m.defect.scores.history - m.defect.scores.combined).toFixed(4)}.
            Undocumented work may still have occurred.
          </p>
        </section>
        <section className="bg-panel">
          <h3>What the results mean</h3>
          <div className="bg-callout">
            At 50%, the combined model detected 5 of 5 reported girder defects
            with one false positive. Average prediction {pct(m.defect.mean)} ·
            observed {pct(m.defect.rate)}.
          </div>
          <p>
            Valapattanam had no girder defect recorded in the first survey.
            Later inspection found girder damage. Counting it as positive and
            repeating the study gives a Brier score of{" "}
            {m.sensitivity.scores.combined.toFixed(3)}.
          </p>
          <div className="bg-warn">
            The separate severity model missed both very serious ratings and
            raised two false alarms at 50%. It measures a current inspection
            rating. We did not use it for deterioration forecasts.
          </div>
          <p>
            Some tests came after visual inspection. Shared inspection methods
            and prior repairs can reveal earlier damage. A new cohort is needed
            to check generalization.
          </p>
        </section>
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Held-out predictions</h3>
          <button onClick={() => csv("state-holdouts.csv", exportRows)}>
            Download results
          </button>
        </div>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Bridge",
                  "Held-out state",
                  "Defect score",
                  "Girder finding",
                  "Severity score",
                  "Rating",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.rows.map((v, i) => (
                <tr key={v.bridge}>
                  <td>{v.bridge}</td>
                  <td>{v.region}</td>
                  <td>{pct(m.defect.predictions[i].combined)}</td>
                  <td>{v.defect ? "Reported" : "Unreported"}</td>
                  <td>{pct(m.serious.predictions[i].combined)}</td>
                  <td>{v.serious ? "Very serious" : "Repair"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <label>
          Bridge record
          <select value={index} onChange={(e) => set(Number(e.target.value))}>
            {m.rows.map((v, i) => (
              <option key={v.bridge} value={i}>
                {v.bridge}
              </option>
            ))}
          </select>
        </label>
        <p>
          {r.age} years · {r.length} m across {r.spans} spans · {r.cover} mm
          median cover
        </p>
        <p>
          {r.method} ·{" "}
          {r.strength === null
            ? "Strength unavailable. Training median used."
            : "Median rebound estimate " +
              r.strength +
              " MPa (" +
              r.readings.join(", ") +
              ")"}
        </p>
        <p>
          {r.work} · Corrosion evidence — {r.corrosion}
        </p>
        <p>
          <a href={r.visual}>Inspection ↗</a> · <a href={r.rating}>Rating ↗</a>{" "}
          · <a href={r.survey}>Work history ↗</a> ·{" "}
          <a href={r.radar}>Cover ↗</a>
          {r.hammer && (
            <>
              {" "}
              · <a href={r.hammer}>Strength ↗</a>
            </>
          )}
        </p>
      </section>
      <section className="bg-panel">
        <h3>Independent case · Birendra Sasmal Setu, West Bengal</h3>
        <p>
          The 2022 assessment documented severe girder damage. The existing
          defect model scored this unseen bridge at{" "}
          {pct(m.challenge.defect.probability)}. The two existing deterioration
          fits gave {pct(m.challenge.deterioration.probability)} and{" "}
          {pct(m.challenge.reverse.probability)}. Both extrapolate beyond
          training ages.
        </p>
        <p>
          One selected damaged case cannot measure false alarms or verify
          percentages. There was no comparable later outcome for checking
          forecast accuracy.
        </p>
      </section>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Component measurements and repair records</h3>
          <button onClick={() => csv("component-measurements.csv", m.field)}>
            Download measurements
          </button>
        </div>
        <p>
          Core tests and rebound estimates use different methods. Crack widths
          and corrosion findings lack consistent matched measurements across
          bridges, so they remain evidence only.
        </p>
        {Array.from(new Set(m.field.map((f) => f.bridge))).map((b) => (
          <details key={b}>
            <summary className="cursor-pointer py-3">{b}</summary>
            {m.field
              .filter((f) => f.bridge === b)
              .map((f, i) => (
                <p key={i}>
                  <a href={f.url}>
                    {f.location} · {f.measure} ↗
                  </a>{" "}
                  — {f.values} ({f.unit}). {f.qualification}
                </p>
              ))}
          </details>
        ))}
      </section>
    </section>
  );
}
