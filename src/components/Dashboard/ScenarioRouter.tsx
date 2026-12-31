"use client";
import { useState } from "react";
import Papa from "papaparse";
import { Network } from "lucide-react";
import catalog from "@/lib/passageScenarios.json";
import replay from "@/lib/ponneriReplay.json";
import {
  featureNames,
  routePassage,
  type Measurements,
  type Reference,
} from "@/lib/routePassage";
import "../Studio/studio.css";

const options = [
  "bridge_type",
  "traffic_level",
  "environmental_condition",
] as const;
const fields = ["Bridge type", "Traffic level", "Environment"];
const call = (v: number) => (v ? "Passage" : "Ambient");
const modes = {
  proxy: "Ponneri proxy",
  transfer: "Experimental transfer",
  fallback: "Original fallback",
  reference: "Matched reference data",
};
const rationale = {
  proxy:
    "The catalog links this scenario to Ponneri. Light and heavy are proxies from the same crossing. The selector uses both classes and never takes traffic as a label.",
  transfer:
    "The selector uses Ponneri validation readings to rank models. This combination has no matching field validation. This is a research replay.",
  fallback:
    "No matching reference data. The original Logistic Regression stays active. Its performance in this scenario is unknown.",
  reference:
    "The selector ranks models on your matching reference rows. Confirm that the recordings are independent of training and the query. The app cannot verify their provenance.",
};
const evaluation = replay.map((r) => routePassage("SCN_001", r.features));
const correct = evaluation.filter(
  (r, i) => r.prediction === replay[i].label,
).length;
const original = evaluation.filter(
  (r, i) =>
    r.ranking.find((x) => x.name === "Logistic Regression")!.call ===
    replay[i].label,
).length;
const switches = evaluation.filter(
  (r) => r.selected !== "Logistic Regression",
).length;

function readFeatures(row: Record<string, string>) {
  const result: Measurements = {};
  for (const k of featureNames) {
    if (!row[k]?.trim()) throw Error("Missing " + k);
    result[k] = Number(row[k]);
  }
  return result;
}
function template(reference: boolean) {
  const keys = reference
    ? ["scenario_id", "recording", "label", ...featureNames]
    : featureNames;
  const a = document.createElement("a");
  a.href =
    "data:text/csv;charset=utf-8," +
    encodeURIComponent(keys.join(",") + "\r\n");
  a.download = reference ? "scenario-reference.csv" : "passage-window.csv";
  a.click();
}
export function ScenarioRouter() {
  const [scenario, choose] = useState(catalog[0]),
    [index, seek] = useState(0);
  const [transfer, allow] = useState(true),
    [refs, reference] = useState<Reference[]>([]),
    [custom, input] = useState<Measurements>(),
    [error, warn] = useState("");
  const id = scenario.scenario_id;
  const current = replay[index];
  const features = custom || current.features;
  let result,
    message = "";
  try {
    result = routePassage(id, features, transfer, refs);
  } catch (e) {
    message = String(e);
  }
  async function load(file: File | undefined, training: boolean) {
    if (!file) return;
    warn("");
    try {
      if (file.size > 1500000) throw Error("Maximum file size is 1.5 MB.");
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (h) => h.trim(),
      });
      const rows = parsed.data;
      if (
        parsed.errors.length ||
        !rows.length ||
        rows.length > (training ? 500 : 1)
      )
        throw Error("Check CSV headers and row count.");
      if (training) {
        const incoming = rows.map((r) => {
          if (
            !catalog.some((s) => s.scenario_id === r.scenario_id) ||
            !["0", "1"].includes(r.label) ||
            !r.recording?.trim()
          )
            throw Error("Check scenario ID, recording and binary label.");
          return {
            scenario_id: r.scenario_id,
            recording: r.recording.trim(),
            label: Number(r.label),
            features: readFeatures(r),
          };
        });
        for (const key of new Set(incoming.map((r) => r.scenario_id)))
          routePassage(key, features, false, incoming);
        reference(incoming);
      } else {
        const next = readFeatures(rows[0]);
        routePassage(id, next, false, refs);
        input(next);
        allow(false);
      }
    } catch (e) {
      warn(String(e) + " Previous inputs retained.");
    }
  }
  return (
    <section
      className="bg-studio scroll-mt-6"
      id="selector"
      aria-label="Dynamic model selector"
    >
      <div className="bg-panel">
        <div className="bg-row">
          <div>
            <span className="bg-kicker">Train passage · 132 scenarios</span>
            <h3>
              <Network />
              Dynamic model selection
            </h3>
          </div>
          <strong className="bg-callout">{id}</strong>
        </div>
        <p>
          Compare four classifiers on one second of vibration. This experiment
          distinguishes a train crossing from ambient vibration. It cannot
          determine damage or safety.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {options.map((key, i) => (
            <label key={key}>
              {fields[i]}
              <select
                value={scenario[key]}
                onChange={(e) => {
                  const target = { ...scenario, [key]: e.target.value };
                  choose(
                    catalog.find((s) =>
                      options.every((k) => s[k] === target[k]),
                    )!,
                  );
                  warn("");
                }}
              >
                {Array.from(new Set(catalog.map((s) => s[key]))).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="bg-grid">
          <div className="bg-panel">
            {custom ? (
              <>
                <b>Uploaded query · 24 measurements</b>
                <button
                  onClick={() => {
                    input(undefined);
                    allow(true);
                    warn("");
                  }}
                >
                  Return to Ponneri replay
                </button>
              </>
            ) : (
              <>
                <div className="bg-row">
                  <b>Ponneri · Tamil Nadu</b>
                  <span>
                    {current.second}–{current.second + 1} s
                  </span>
                </div>
                <input
                  style={{ width: "100%" }}
                  type="range"
                  aria-label="Selector replay second"
                  value={current.second}
                  min={33}
                  max={52}
                  onChange={(e) => seek(+e.target.value - 33)}
                />
                <small>
                  Held-out recording · Timing label {call(current.label)} ·
                  Changing scenario keeps this recording fixed.
                </small>
              </>
            )}
            {!scenario.has_real_data &&
              !refs.some((r) => r.scenario_id === id) && (
                <label className="bg-inline">
                  <input
                    type="checkbox"
                    checked={transfer}
                    onChange={(e) => allow(e.target.checked)}
                  />
                  Try Ponneri selection outside its observed setting
                </label>
              )}
            {result && (
              <>
                <div className="bg-callout">
                  <span className="bg-kicker">{modes[result.mode]}</span>
                  <h3>{result.selected}</h3>
                  <b>
                    {call(result.prediction)} · {result.consensus} of 4 models
                    agree
                  </b>
                </div>
                <p>{rationale[result.mode]}</p>
                <div className="bg-callout">
                  <b>
                    {result.mode === "fallback"
                      ? "Fixed fallback"
                      : result.ranking[0].score === result.ranking[1].score
                        ? "Tied reference scores"
                        : "Lead over " +
                          result.ranking[1].name +
                          " · " +
                          (
                            (result.ranking[0].score -
                              result.ranking[1].score) *
                            100
                          ).toFixed(2) +
                          " pp"}
                  </b>
                  <p>
                    {result.mode === "fallback"
                      ? "This scenario lacks matched evidence."
                      : result.consensus === 4
                        ? "All four candidates returned the same class."
                        : "Candidates disagree. Review the comparison below."}{" "}
                    Agreement and reference scores cannot quantify confidence on
                    this bridge.
                  </p>
                </div>
              </>
            )}
            {message && <p role="alert">{message}</p>}
          </div>
          <div className="bg-panel">
            <h3>Candidate comparison</h3>
            {result && (
              <>
                <small>
                  Balanced accuracy · {result.windows} reference windows ·{" "}
                  {result.mode === "fallback"
                    ? "unweighted"
                    : "weighted by similarity"}
                </small>
                {result.ranking.map((m, i) => (
                  <div key={m.name}>
                    <div className="bg-row">
                      <b>
                        {i + 1}. {m.name}
                      </b>
                      <span>
                        {call(m.call)} · {m.score.toFixed(3)}
                      </span>
                    </div>
                    <small>
                      Recall {(m.recall * 100).toFixed(1)}% · Specificity{" "}
                      {(m.specificity * 100).toFixed(1)}%
                    </small>
                    <progress value={m.score} max={1} />
                  </div>
                ))}
                <small>
                  Scores measure reference performance. A tie favors agreement
                  with the other predictions, then the original order. The
                  fallback always uses the original model.
                </small>
              </>
            )}
          </div>
        </div>
        <div
          className="bg-stats"
          style={{ gridTemplateColumns: "repeat(auto-fit,minmax(125px,1fr))" }}
        >
          {[
            ["Ponneri selector", correct + " / 20"],
            ["Original model", original + " / 20"],
            ["Different from original", switches + " / 20"],
            ["Real crossings", "1"],
            ["Independent sites", "0"],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <details>
          <summary>How the selector was tested</summary>
          <p>
            All four candidates trained on seconds 0–32. Each validation
            prediction held out its own block from seconds 21–32. The selector
            compares normalized readings using root mean square distance after
            an inverse hyperbolic sine transform. Closer examples get more
            weight. Passage and ambient accuracy count equally.
          </p>
          <p>
            The comparison above always uses the original Ponneri replay,
            seconds 33–52, and its timing labels. It includes five passage
            windows and fifteen ambient windows from the same event. Neither
            simulation rows nor the replay labels train the selector. No
            scenario has independent site validation.
          </p>
          <a
            href="https://data.mendeley.com/datasets/hh52mhtndg/2"
            target="_blank"
            rel="noreferrer"
          >
            Benny Raphael · IIT Madras · Ponneri data ↗
          </a>
        </details>
        <details>
          <summary>Use your own measurements or scenario references</summary>
          <p>
            CSV files stay in this tab. Use the same eight channels,
            orientation, units, sampling rate (600 Hz) and one-second windows as
            Ponneri. Every row requires RMS, absolute peak and variance for each
            channel. Other configurations are unsupported.
          </p>
          <div className="bg-grid mt-3">
            <div className="bg-panel">
              <button onClick={() => template(false)}>Query template</button>
              <label>
                One unlabeled reading
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    load(e.target.files?.[0], false);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div className="bg-panel">
              <button onClick={() => template(true)}>Reference template</button>
              <label>
                Labeled references
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    load(e.target.files?.[0], true);
                    e.target.value = "";
                  }}
                />
              </label>
              <small>
                Up to 500 rows. Use independent field recordings, label 0 for
                ambient and 1 for passage. Each scenario needs at least two
                recording IDs for each class. Keep query recordings separate.
                Each recording contributes equally per class.
              </small>
              {refs.length > 0 && (
                <button
                  onClick={() => {
                    reference([]);
                    warn("");
                  }}
                >
                  Clear {refs.length} reference rows
                </button>
              )}
            </div>
          </div>
        </details>
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
