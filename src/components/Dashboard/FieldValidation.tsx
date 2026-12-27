"use client";
import { useState } from "react";
import Papa from "papaparse";
import study from "@/lib/indiaVibration.json";
import catalog from "@/lib/passageScenarios.json";
import { evaluateIndependent, headers } from "@/lib/independent";
import { routePassage } from "@/lib/routePassage";
import { download, csv } from "../Studio/field";
import "../Studio/studio.css";
const { mumbai, arches, leads } = study;
const [early, late] = mumbai.readings;
const score = (n: number | null) => (n == null ? "One class" : n.toFixed(3));
export function FieldValidation() {
  const [results, set] = useState<ReturnType<typeof evaluateIndependent>>([]),
    [error, warn] = useState("");
  const covered = new Set(
    results.filter((r) => r.selector != null).map((r) => r.scenario),
  );
  async function check(file?: File) {
    if (!file) return;
    set([]);
    warn("");
    try {
      if (file.size > 8000000) throw Error("Use a CSV under 8 MB.");
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        transformHeader: (s) => s.trim(),
        skipEmptyLines: "greedy",
      });
      if (
        parsed.errors.length ||
        parsed.meta.fields?.length !== headers.length ||
        headers.some((k) => !parsed.meta.fields?.includes(k))
      )
        throw Error("Use the exact template columns.");
      set(evaluateIndependent(parsed.data, routePassage));
    } catch (err) {
      warn(String(err));
    }
  }
  return (
    <section
      className="bg-studio scroll-mt-6"
      id="independent"
      aria-label="Independent Indian vibration evidence"
    >
      <div className="bg-panel">
        <div className="bg-row">
          <div>
            <span className="bg-kicker">Indian field evidence</span>
            <h3>Independent validation</h3>
          </div>
          <b className="bg-callout">0 of 132 scenarios verified</b>
        </div>
        <p>
          The published Ponneri data cover one crossing. A second repository
          version is the same event. These additional measurements describe
          different structures and operating conditions. None supplies the
          required eight-channel, 600 Hz train record with independently timed
          passages.
        </p>
        <div className="bg-grid">
          <div className="bg-panel">
            <span className="bg-kicker">{mumbai.location}</span>
            <h3>{mumbai.name}</h3>
            <small>14 December 2019 · Road traffic · {mumbai.rate_hz} Hz</small>
            <div className="bg-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Reading</th>
                    {mumbai.readings.map((r) => (
                      <th key={r.time}>{r.time}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries({
                    temperature_c: "Temperature °C",
                    frequency_hz: "Frequency Hz",
                    rms_g: "RMS g",
                    peak_g: "Peak g",
                    damping_pct: "Damping %",
                  }).map(([k, v]) => (
                    <tr key={k}>
                      <td>{v}</td>
                      {mumbai.readings.map((r) => (
                        <td key={r.time}>{r[k as keyof typeof r]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <small>
              RMS rose {((late.rms_g / early.rms_g - 1) * 100).toFixed(1)}%
              between samples while temperature rose{" "}
              {(late.temperature_c - early.temperature_c).toFixed(2)} °C. Two
              readings cannot isolate a temperature effect.
            </small>
            <a href={mumbai.source} target="_blank" rel="noreferrer">
              {mumbai.table} ↗
            </a>
          </div>
          <div className="bg-panel">
            <span className="bg-kicker">Masonry arches · Rail traffic</span>
            <h3>{arches.name}</h3>
            <small>Train-excited modes · Frequencies in Hz</small>
            <div className="bg-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Bridge</th>
                    <th>Transverse 1</th>
                    <th>Transverse 2</th>
                    <th>Vertical</th>
                  </tr>
                </thead>
                <tbody>
                  {arches.modes.map((r) => (
                    <tr key={r.bridge}>
                      <td>{r.bridge}</td>
                      <td>{r.transverse1_hz}</td>
                      <td>{r.transverse2_hz}</td>
                      <td>{r.vertical_hz}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Two papers give different second transverse frequencies for bridge
              541. The table keeps the paired study value. The separate study
              reports {arches.alternate_541_transverse2_hz} Hz. Neither value
              enters model selection.
            </p>
            <a href={arches.source} target="_blank" rel="noreferrer">
              Paired bridge study ↗
            </a>
            <a href={arches.alternate} target="_blank" rel="noreferrer">
              Bridge 541 study ↗
            </a>
          </div>
        </div>
        <details>
          <summary>Three additional monitoring studies</summary>
          {leads.map((l) => (
            <article key={l.site}>
              <a href={l.source} target="_blank" rel="noreferrer">
                {l.site} · {l.type} ↗
              </a>
              <p>{l.observations}</p>
            </article>
          ))}
        </details>
        <div className="bg-inline">
          <button
            onClick={() =>
              download(
                "india-field-evidence.json",
                JSON.stringify(study, null, 2),
                "application/json",
              )
            }
          >
            Download field evidence
          </button>
          <button
            onClick={() =>
              csv(
                "scenario-coverage.csv",
                catalog.map((s) => ({
                  scenario_id: s.scenario_id,
                  bridge_type: s.bridge_type,
                  traffic_level: s.traffic_level,
                  environment: s.environmental_condition,
                  ponneri_proxy: s.has_real_data,
                  independently_verified: false,
                  uploaded_two_class_sites: results.filter(
                    (r) => r.scenario === s.scenario_id && r.selector !== null,
                  ).length,
                })),
              )
            }
          >
            Export 132-scenario coverage
          </button>
        </div>
        <details>
          <summary>Evaluate held-out Indian recordings</summary>
          <p>
            Use one row per non-overlapping second with the same 24 features,
            units, sampling rate and channel layout as Ponneri. Use IN for
            country, the source HTTPS link, stable bridge and recording IDs,
            whole seconds and independently observed labels (0 ambient, 1
            passage). Assign each scenario using observed traffic and
            environment. Exclude tuning sites and simulated readings.
          </p>
          <p>
            Tests run locally with the frozen selector and original logistic
            model. The selector uses only Ponneri references, including
            experimental transfer outside the two proxies. The check blocks
            duplicate windows and known Ponneri features rounded to six
            significant digits. It cannot authenticate site IDs, labels or
            provenance. Uploaded results stay separate from verified coverage.
          </p>
          <div className="bg-inline mt-3">
            <button
              onClick={() =>
                download("independent-windows.csv", headers.join(",") + "\r\n")
              }
            >
              Test CSV template
            </button>
            <label>
              Held-out test CSV
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  check(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          {results.length > 0 && (
            <>
              <p className="bg-callout">
                {covered.size} scenarios with both classes in at least one
                uploaded bridge. Balanced accuracy is the mean of passage and
                ambient recall. Results are unverified.
              </p>
              <div className="bg-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Site",
                        "Scenario",
                        "Recordings",
                        "Windows",
                        "False alarms",
                        "Misses",
                        "Selector",
                        "Original",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.site + r.scenario}>
                        <td>{r.site}</td>
                        <td>{r.scenario}</td>
                        <td>{r.recordings}</td>
                        <td>{r.windows}</td>
                        <td>{r.fp}</td>
                        <td>{r.fn}</td>
                        <td>{score(r.selector)}</td>
                        <td>{score(r.original)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button onClick={() => csv("uploaded-results.csv", results)}>
                Export test results
              </button>
            </>
          )}
        </details>
      </div>
    </section>
  );
}
