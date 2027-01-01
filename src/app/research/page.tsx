"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, Printer, FlaskConical } from "lucide-react";
import models from "@/lib/inspectionCalibration.json";
import audit from "@/lib/researchAudit.json";
import catalog from "@/lib/passageScenarios.json";
import { classify, summarize, support } from "@/lib/research";
import { csv, download } from "@/components/Studio/field";
import "@/components/Studio/studio.css";
import { FusionEvidence } from "./FusionEvidence";
import { FieldEvidence } from "./FieldEvidence";
import External from "./External";
import "./research.css";

const titles = {
  defect: "Girder defects",
  deterioration: "NH51 → NH54",
  reverse: "NH54 → NH51",
};
type Study = keyof typeof titles;
const pct = (x: number | null) =>
  x === null ? "—" : (100 * x).toFixed(1) + "%";
const num = (x: number | null) => (x === null ? "—" : x.toFixed(3));
const signed = (x: number) => (x > 0 ? "+" : "") + num(x);
const proxy = catalog.filter((r) => r.has_real_data).length;

export default function Research() {
  const [id, select] = useState<Study>("defect");
  const [threshold, setThreshold] = useState(50);
  const [screen, setScreen] = useState(false);
  const [errors, setErrors] = useState(false);
  const m = models[id],
    study = audit.studies[id],
    cut = threshold / 100;
  const records = m.test.map((r) => {
    const reasons = support(
      r.outside,
      (m.counts as Record<string, number>)[r.structure],
      r.age === null,
    );
    return {
      ...r,
      review: reasons.join(" / "),
      outcome: classify(r.label, r.probability, cut),
      threshold: cut,
      baseline: m.baseline,
    };
  });
  const kept = records.filter((r) => !screen || !r.review);
  const view = kept.filter(
    (r) => !errors || ["Miss", "False alarm"].includes(r.outcome),
  );
  const score = summarize(kept, m.baseline, cut);
  const filtered = records.filter((r) => !r.review).length;
  const diff = study.difference;
  const report = {
    project: "BridgeGuard ML",
    study: id,
    target:
      id === "defect"
        ? "Recorded girder defect"
        : "Recorded deterioration at inspection",
    futureRisk: null,
    threshold: cut,
    screen,
    score,
    screenEligible: filtered,
    allRows: records,
    fullSampleAudit: study,
    seed: audit.seed,
    repeats: audit.repeats,
    versions: audit.versions,
    inputSha256: audit.inputSha256,
    limits:
      "Retrospective. Highway experiments reuse sites in reverse. Intervals conditional on fixed models. No future safety inference.",
  };
  return (
    <section className="bg-studio lab mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">BridgeGuard ML / Research</span>
          <h1>Validation lab</h1>
        </div>
        <div className="bg-inline actions">
          <button
            onClick={() =>
              download(
                id + "-audit.json",
                JSON.stringify(report, null, 2),
                "application/json",
              )
            }
          >
            <Download size={16} />
            Audit JSON
          </button>
          <button onClick={() => window.print()}>
            <Printer size={16} />
            Print / PDF
          </button>
        </div>
      </div>
      <p>
        Compare recorded findings on held-out Indian bridges. These experiments
        measure current condition. Future deterioration risk remains unverified.
      </p>
      <div className="bg-tabs">
        {(Object.keys(titles) as Study[]).map((k) => (
          <button
            key={k}
            aria-pressed={id === k}
            onClick={() => {
              select(k);
              setScreen(false);
              setErrors(false);
              setThreshold(50);
            }}
          >
            {titles[k]}
          </button>
        ))}
      </div>
      <section className="lab-summary">
        <div>
          <span className="bg-kicker">{titles[id]} · All test records</span>
          <h2>
            {diff > 0
              ? "Baseline has lower error"
              : diff < 0
                ? "Model has lower error"
                : "Equal probability error"}
          </h2>
          <p>
            {m.train.length} training bridges across {study.trainingSites}{" "}
            sites. {m.test.length} test bridges across {study.testSites}{" "}
            separate sites.
          </p>
          <p>
            Paired Brier difference <strong>{signed(diff)}</strong> · 95%
            interval{" "}
            <strong>
              {signed(study.interval[0])} to {signed(study.interval[1])}
            </strong>
          </p>
        </div>
        <div>
          {(
            [
              ["Training prevalence", m.results.constant],
              ["Previous model", m.original.brier],
              ["Before calibration", m.raw.brier],
              ["Calibrated", m.results.brier],
            ] as const
          ).map(([label, v]) => (
            <div className="loss" key={label}>
              <span>{label}</span>
              <i>
                <b style={{ width: (100 * v) / 0.4 + "%" }} />
              </i>
              <strong>{num(v)}</strong>
            </div>
          ))}
          <small>Brier error · lower is better · axis 0–0.40</small>
        </div>
      </section>
      <p>
        We resampled whole test sites {audit.repeats.toLocaleString("en-US")}{" "}
        times with the models fixed. Negative differences favor the model. Small
        samples make these intervals uncertain. The highway tests swap the same
        two roads and cannot be pooled.
      </p>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>Threshold experiment</h3>
          <label htmlFor="cut" className="bg-row bg-inline">
            Flag a finding at or above <b>{threshold}%</b>
          </label>
          <input
            id="cut"
            type="range"
            min="1"
            max="99"
            value={threshold}
            onChange={(e) => setThreshold(+e.target.value)}
          />
          <label className="bg-inline">
            <input
              type="checkbox"
              checked={screen}
              onChange={(e) => setScreen(e.target.checked)}
            />{" "}
            Apply the evidence screen ({filtered} of {records.length} eligible)
          </label>
          <p>
            The screen withholds individual estimates for missing age, inputs
            outside training ranges or forms with fewer than two training
            examples. This is an exploratory rule. The full comparison above
            always includes every test bridge.
          </p>
          <button
            onClick={() => {
              setScreen(false);
              setThreshold(50);
              setErrors(false);
            }}
          >
            Reset experiment
          </button>
        </section>
        <section className="bg-panel" aria-live="polite">
          <h3>
            Classification at {threshold}% · {score.n} bridges
          </h3>
          <div className="lab-matrix">
            {(
              [
                ["Hits", score.tp],
                ["False alarms", score.fp],
                ["Misses", score.fn],
                ["Correct negatives", score.tn],
              ] as const
            ).map(([name, v]) => (
              <div key={name}>
                {name}
                <b>{v}</b>
              </div>
            ))}
          </div>
          <div className="bg-row">
            {(
              [
                ["Recall", score.sensitivity],
                ["Specificity", score.specificity],
                ["Precision", score.precision],
                ["Accuracy", score.accuracy],
              ] as const
            ).map(([name, v]) => (
              <div key={name}>
                <small>{name}</small>
                <b>{pct(v)}</b>
              </div>
            ))}
          </div>
          <small>
            Selected sample Brier {num(score.brier)} · baseline{" "}
            {num(score.constant)}. A dash means no eligible observations for the
            metric. Changing the threshold does not retrain the model.
          </small>
        </section>
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Bridge review · {view.length} records</h3>
          <label className="bg-inline">
            <input
              type="checkbox"
              checked={errors}
              onChange={(e) => setErrors(e.target.checked)}
            />{" "}
            Errors only
          </label>
          <button
            disabled={!view.length}
            onClick={() => csv(id + "-review.csv", view)}
          >
            Export visible CSV
          </button>
        </div>
        {!view.length ? (
          <p>No records match these filters.</p>
        ) : (
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Bridge / source",
                    "Recorded",
                    "Model",
                    "Decision",
                    "Screen",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {view.map((r) => (
                  <tr key={r.bridge}>
                    <td>
                      <a href={r.url} target="_blank" rel="noreferrer">
                        {r.bridge} ↗
                      </a>
                    </td>
                    <td>{r.label ? "Finding" : "No finding"}</td>
                    <td>{pct(r.probability)}</td>
                    <td>{r.outcome}</td>
                    <td>{r.review || "Eligible"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>
            <FlaskConical size={19} />
            Feature removal
          </h3>
          <p>
            Each row refits and recalibrates without one input group. Positive
            changes mean the omitted features helped on this sample.
          </p>
          <table>
            <thead>
              <tr>
                <th>Excluded</th>
                <th>Brier</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {study.ablations.map((a) => (
                <tr key={a.excluded}>
                  <td>{a.excluded}</td>
                  <td>{num(a.brier)}</td>
                  <td>{signed(a.brier - study.brier)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            Exploratory only. No production weights were changed. Repeated
            testing on these bridges cannot replace fresh evaluation.
          </small>
          <Link href="/inspection-risk">
            Explore individual feature contributions →
          </Link>
        </section>
        <section className="bg-panel">
          <h3>Evidence still needed</h3>
          <p>
            The passage selector covers {catalog.length} scenarios. {proxy} have
            proxy evidence and {catalog.length - proxy} default to fallback.
            None has independent validation across new crossings in this audit.
          </p>
          <Link href="/prediction">Review model selection →</Link>
          <p>
            For a one-year forecast, match two measurements of the same crack
            with complete repair logs and a later engineer assessment. Keep each
            site in only one split.
          </p>
          <div className="bg-inline">
            <Link href="/crack-history">Check a local CSV →</Link>
            <Link href="/lumding">Railway sources →</Link>
          </div>
        </section>
      </div>
      <FusionEvidence />
      <FieldEvidence />
      <External key={id} id={id} />
      <details className="bg-panel">
        <summary>Reproduce this report</summary>
        <p>
          Run python ml/research_audit.py then node --test
          tests/research.test.mjs. Training folds hold out entire sites. The
          comparison uses training prevalence, squared probability error and
          percentile limits from paired site resampling with seed {audit.seed}.
        </p>
        <small>Inspection calibration SHA-256 · {audit.inputSha256}</small>
      </details>
    </section>
  );
}
