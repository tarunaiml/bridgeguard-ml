"use client";
import Link from "next/link";
import { useState } from "react";
import audit from "@/lib/inspectionCalibration.json";
import { support } from "@/lib/research";
import history from "@/lib/inspectionHistory.json";
import { calibrated, type Study } from "@/lib/inspectionRisk";
import { csv } from "@/components/Studio/field";
import "@/components/Studio/studio.css";

const fmt = (value: number) => (100 * value).toFixed(1) + "%";
const titles = {
  defect: "Girder defects",
  deterioration: "NH51 → NH54",
  reverse: "NH54 → NH51",
};
function Experiment({ id }: { id: Study }) {
  const m = audit[id],
    r = m.results,
    defect = id === "defect";
  const [index, pick] = useState(0);
  const record = m.test[index];
  const [age, setAge] = useState(String(record.age ?? ""));
  const [length, setLength] = useState(String(record.length));
  const [spans, setSpans] = useState(String(record.spans ?? ""));
  const [structure, setStructure] = useState<string>(record.structure);
  let result;
  try {
    result = calibrated(
      id,
      age === "" ? null : Number(age),
      Number(length),
      Number(spans),
      structure,
    );
  } catch {
    result = null;
  }
  const reasons = result
    ? support(result.outside, result.trainingExamples, result.imputedAge)
    : [];
  const bands = [0, 0.25, 0.5, 0.75].map((low) => ({
    low,
    rows: m.test.filter(
      (x) =>
        x.probability >= low && (low === 0.75 || x.probability < low + 0.25),
    ),
  }));
  return (
    <>
      <div
        className="bg-stats"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))" }}
      >
        {[
          ["Training bridges", m.train.length],
          ["Held out", r.n],
          ["Average prediction", fmt(r.mean)],
          [
            "Recorded findings",
            r.positives + " / " + r.n + " · " + fmt(r.positives / r.n),
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="bg-grid">
        <section className="bg-panel">
          <span className="bg-kicker">Probability check</span>
          <h3>
            {r.brier < r.constant
              ? "Lower error than baseline"
              : "Higher error than baseline"}
          </h3>
          <p>
            The Brier score averages the squared difference between the
            predicted probability and the recorded outcome. Lower is better. The
            baseline predicts {fmt(m.baseline)} for every bridge using the
            training rate.
          </p>
          {(
            [
              ["Calibrated", r.brier],
              ["Before calibration", m.raw.brier],
              ["Previous release", m.original.brier],
              ["Baseline", r.constant],
            ] as const
          ).map(([name, value]) => (
            <div key={name}>
              <div className="bg-row">
                <b>{name}</b>
                <b>{value.toFixed(3)}</b>
              </div>
              <progress max={1} value={value} />
            </div>
          ))}
          <small>
            Calibration used predictions made with each training site left out
            in turn ({m.sites} groups). No test labels were used to fit the
            adjustment.
          </small>
          <div className="bg-callout">
            <b>
              At a 50% cutoff · {r.n - r.fn - r.fp}/{r.n} matched
            </b>
            <p>
              {r.fp} false alarms · {r.fn} missed findings ·{" "}
              {m.test.filter((x) => x.outside).length} outside the training
              range
            </p>
          </div>
          <p>
            {defect
              ? "Western Railway inspections account for 16 tests. Four additional railway reports all describe damage, so they cannot test false alarms."
              : "The entire test highway was held out. Both highways come from the same survey. The opposite direction reuses these bridges, so results must stay separate."}
          </p>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  <th>Predicted range</th>
                  <th>Mean</th>
                  <th>Observed</th>
                </tr>
              </thead>
              <tbody>
                {bands.map(
                  ({ low, rows }) =>
                    rows.length > 0 && (
                      <tr key={low}>
                        <td>
                          {100 * low}–{100 * low + 25}%
                        </td>
                        <td>
                          {fmt(
                            rows.reduce((s, x) => s + x.probability, 0) /
                              rows.length,
                          )}
                        </td>
                        <td>
                          {rows.filter((x) => x.label).length} / {rows.length}
                        </td>
                      </tr>
                    ),
                )}
              </tbody>
            </table>
          </div>
          <small>
            These small samples cannot establish calibration. A value of 70%
            would need a finding in about seven out of ten comparable cases.
          </small>
        </section>
        <section className="bg-panel">
          <span className="bg-kicker">Research only</span>
          <h3>
            {defect ? "Recorded girder defect" : "Reported deterioration"}
          </h3>
          <p>
            {defect
              ? "The study counts material damage such as cracking or section loss. Other components can have separate defects."
              : "The label covers extensive aging or deterioration already described in the inspection, including cases without serious damage. Age uses the 2018 report year."}
          </p>
          <label>
            Held-out bridge
            <select
              value={index}
              onChange={(e) => {
                const i = Number(e.target.value);
                pick(i);
                if (i >= 0) {
                  const row = m.test[i];
                  setStructure(row.structure);
                  setAge(String(row.age ?? ""));
                  setLength(String(row.length));
                  setSpans(String(row.spans ?? ""));
                }
              }}
            >
              <option value={-1}>Custom dimensions</option>
              {m.test.map((x, i) => (
                <option key={x.bridge} value={i}>
                  {x.bridge}
                </option>
              ))}
            </select>
          </label>
          <label>
            {defect ? "Girder material" : "Superstructure"}
            <select
              value={structure}
              onChange={(e) => {
                pick(-1);
                setStructure(e.target.value);
              }}
            >
              {Object.keys(m.counts).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Age at inspection (years)
            <input
              type="number"
              min="0"
              value={age}
              onChange={(e) => {
                pick(-1);
                setAge(e.target.value);
              }}
            />
          </label>
          <label>
            Bridge length (m)
            <input
              type="number"
              min="0"
              step="any"
              value={length}
              onChange={(e) => {
                pick(-1);
                setLength(e.target.value);
              }}
            />
          </label>
          {defect && (
            <label>
              Span count
              <input
                type="number"
                min="1"
                value={spans}
                onChange={(e) => {
                  pick(-1);
                  setSpans(e.target.value);
                }}
              />
            </label>
          )}
          {result && reasons.length ? (
            <div className="bg-warn" role="status">
              <b>Individual estimate withheld</b>
              <p>{reasons.join(" · ")}</p>
              <small>
                Historical scores remain in the audit table below so difficult
                cases stay in the evaluation.
              </small>
            </div>
          ) : result ? (
            <div className="bg-callout">
              <div className="bg-row">
                <b>Calibrated estimate · research only</b>
                <strong style={{ fontSize: 24 }}>
                  {fmt(result.probability)}
                </strong>
              </div>
              <small>
                Previous model {fmt(result.previous)} · Before calibration{" "}
                {fmt(result.raw)} · {result.trainingExamples} training records
                for this form
              </small>
              <details>
                <summary>How the model reached this estimate</summary>
                <p>
                  Each term shifts the calibrated log odds relative to the
                  training mean. Positive terms raise the estimate. These
                  associations do not establish cause.
                </p>
                <div className="bg-row">
                  Intercept <b>{result.explanation.intercept.toFixed(3)}</b>
                </div>
                {result.explanation.contributions.map(
                  ({ feature, logOdds }) => (
                    <div className="bg-row" key={feature}>
                      {feature}
                      <b>
                        {logOdds > 0 ? "+" : ""}
                        {logOdds.toFixed(3)}
                      </b>
                    </div>
                  ),
                )}
                <small>
                  Apply the logistic function to the sum to recover the
                  probability.
                </small>
              </details>
              {result.imputedAge && (
                <small>
                  Missing age replaced with training median of{" "}
                  {Math.expm1(m.imputedLogAge).toFixed(1)} years.
                </small>
              )}
              {result.outside && <b>Outside the training range</b>}
              {record && (
                <>
                  <p>
                    {record.label
                      ? "Finding recorded"
                      : "No qualifying finding"}{" "}
                    · {record.note}
                  </p>
                  <a href={record.url} target="_blank" rel="noreferrer">
                    Inspection source · p. {record.page} ↗
                  </a>
                </>
              )}
            </div>
          ) : (
            <p role="alert">Check age, length and any required span count.</p>
          )}
          <small>
            The model uses dimensions, structural form and age. This result
            cannot estimate future failure, change an alert or certify a bridge.
          </small>
        </section>
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Unseen bridge results</h3>
          <button onClick={() => csv(id + "-test.csv", m.test)}>
            Download results
          </button>
        </div>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                <th>Bridge and source</th>
                <th>Group</th>
                <th>Form</th>
                <th>Previous</th>
                <th>Before calibration</th>
                <th>Calibrated</th>
                <th>Finding</th>
                <th>At 50%</th>
              </tr>
            </thead>
            <tbody>
              {m.test.map((x) => (
                <tr key={x.bridge}>
                  <td>
                    <a href={x.url} target="_blank" rel="noreferrer">
                      {x.bridge} ↗
                    </a>
                  </td>
                  <td>{x.cohort}</td>
                  <td>{x.structure}</td>
                  <td>{fmt(x.previous)}</td>
                  <td>{fmt(x.raw)}</td>
                  <td>
                    {fmt(x.probability)} {x.outside ? "*" : ""}
                  </td>
                  <td>{x.label ? "Yes" : "No"}</td>
                  <td>
                    {Number(x.probability >= 0.5) === x.label
                      ? "Match"
                      : x.label
                        ? "Miss"
                        : "False alarm"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          * Outside the training range. Missing ages use the training median.
          Several records share a corridor or report. Prior project work
          examined some of these sites.
        </small>
        <button onClick={() => csv(id + "-train.csv", m.train)}>
          Download training records
        </button>
      </section>
      {m.additional.length > 0 && (
        <section className="bg-panel">
          <h3>Additional checks outside the comparison</h3>
          <p>
            All these reports contain findings. They cannot measure false alarms
            and are excluded from the comparison above.
          </p>
          {m.additional.map((x) => (
            <div key={x.bridge}>
              <a href={x.url} target="_blank" rel="noreferrer">
                {x.bridge} ↗
              </a>{" "}
              · {fmt(x.probability)} · {x.probability < 0.5 ? "Miss" : "Match"}
              {x.outside ? " · Outside training range" : ""}
              {x.age === null ? " · Age imputed" : ""}
              <small>{x.note}</small>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
export default function Page() {
  const [id, select] = useState<Study>("defect");
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">India / Inspection evidence</span>
          <h1>Defects and deterioration</h1>
        </div>
        <Link href="/research">Validation lab ↗</Link>
        <Link href="/materials">Field measurements ↗</Link>
        <Link href="/">Bridge workspace ↗</Link>
      </div>
      <p>
        These experiments test whether a finding was recorded at inspection.
        Future deterioration probabilities remain unverified. The workspace
        score uses a separate model.
      </p>
      <div className="bg-tabs">
        {(Object.keys(titles) as Study[]).map((k) => (
          <button key={k} onClick={() => select(k)} aria-pressed={id === k}>
            {titles[k]}
          </button>
        ))}
      </div>
      <p className="bg-warn">
        {id === "defect"
          ? "The updated model still has higher probability error than the constant baseline. Five false alarms and four misses remain."
          : "These models overestimate deterioration on NH54 and underestimate it on NH51. Calibration does not establish reliable individual risks."}
      </p>
      <Experiment key={id} id={id} />
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Repeat observations</h3>
          <button onClick={() => csv("inspection-history.csv", history)}>
            Download history
          </button>
        </div>
        <p>
          Earlier inspections, repairs and follow-ups are grouped by site. Dates
          and components vary. These reports cannot support an annual
          deterioration rate and are excluded from model inputs.
        </p>
        {Array.from(new Set(history.map((r) => r.site))).map((site) => (
          <details key={site}>
            <summary>{site}</summary>
            {history
              .filter((r) => r.site === site)
              .map((r) => (
                <article key={r.period}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.period} · {r.kind} ↗
                  </a>
                  <p>{r.observation}</p>
                </article>
              ))}
          </details>
        ))}
      </section>
    </section>
  );
}
