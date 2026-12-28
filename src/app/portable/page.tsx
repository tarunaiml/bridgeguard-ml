"use client";
import { useState } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { Activity, Landmark, TableProperties } from "lucide-react";
import {
  assess,
  signalSummary,
  coverage,
  traffic,
  allSites,
  families,
  names,
  type Task,
  type Fields,
} from "@/lib/portable";
import { csv, download } from "@/components/Studio/field";
import "@/components/Studio/studio.css";

const { geometry: g, vibration: v } = families;
const groups = [g.traffic, g.survey, g.regional, g.additional, g.fresh, v.yAxis, v.xAxis];
const headings = [
  "Traffic survey · 2013 inspections",
  "Separate survey · 2016",
  "Northeast and Varsova",
  "Mumbai and Vadodara",
  "Three case checks",
  "Ponneri · B3 Y",
  "Ponneri · B4 X",
];
const labels = {
  geometry: ["Age at inspection (years)", "Total length (m)", "Span count"],
  vibration: ["AC RMS", "Absolute AC peak", "Median ambient AC RMS"],
};
const proxy = traffic.filter((r) => r.scenario);
const totals = groups
  .slice(0, 5)
  .reduce(
    (a, d) => [
      a[0] + d.metrics.correct,
      a[1] + d.metrics.n,
      a[2] + d.baseline.correct,
    ],
    [0, 0, 0],
  );
const byId = "https://openjicareport.jica.go.jp/pdf/";
const pct = (p: number) => (100 * p).toFixed(1) + "%";
function Result({ task, input }: { task: Task; input: Fields }) {
  let r;
  try {
    r = assess(task, input);
  } catch (e) {
    return (
      <p className="bg-warn" role="alert">
        {String(e)}
      </p>
    );
  }
  return (
    <div className="bg-panel" aria-live="polite">
      <span className="bg-kicker">Experimental · {r.model}</span>
      <h3>{r.meaning}</h3>
      {task === "geometry" && (
        <div className={r.reviewRequired ? "bg-warn" : "bg-callout"}>
          <b>Original · {r.prediction ? "Flag" : "No flag"} / Balanced · {r.secondOpinion ? "Flag" : "No flag"}</b>
          {r.reviewRequired && <p>Inspect the source record. The models disagree, so the combined screen withholds its decision.</p>}
        </div>
      )}
      <p>
        {task === "geometry"
          ? "The target is a recorded girder defect at inspection. An unflagged bridge can still have defects."
          : "The target is the timing of a train crossing. This result says nothing about structural condition."}
      </p>
      {r.outside.length > 0 && (
        <p className="bg-warn">
          Extrapolation beyond training values · {r.outside.join(", ")}
        </p>
      )}
      <div className="bg-callout">
        <b>Decision path</b>
        {task === "geometry" && <small>Original classifier contributions</small>}
        {r.path.map((s, i) => (
          <p key={i}>
            {i + 1}. {s}
          </p>
        ))}
        <small>Rounded contributions to the model score. A positive total raises a flag.</small>
      </div>
      <small>
        {task === "geometry"
          ? "Both classifiers missed the Palarivattom and two Vadodara defects. Do not use for clearance or inspection decisions."
          : "Use one axis and consistent units. Transfer to another location or sampling rate remains unverified."}
      </small>
    </div>
  );
}

function Lab({ task }: { task: Task }) {
  const geometry = task === "geometry";
  const cases = geometry ? allSites : [...v.yAxis.rows, ...v.xAxis.rows];
  const [selected, pick] = useState(0);
  const [values, edit] = useState<string[]>(() =>
    names[task].map((k) => String((cases[0] as unknown as Fields)[k])),
  );
  const [error, warn] = useState("");
  const input = Object.fromEntries(
    names[task].map((k, i) => [k, Number(values[i])]),
  );
  const target = cases[selected];
  async function upload(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1200000) throw Error("Use a file smaller than 1.2 MB.");
      const raw = Papa.parse<string[]>(await file.text(), {
        delimiter: ",",
        skipEmptyLines: "greedy",
      });
      const rows = raw.data;
      if (
        raw.errors.length ||
        rows.shift()?.join(",") !== "acceleration" ||
        rows.length !== 12600 ||
        rows.some((r) => r.length !== 1 || !r[0].trim())
      )
        throw Error("Expected acceleration header and 12,600 samples.");
      const seconds = Array.from({ length: 21 }, (_, i) =>
        signalSummary(
          rows.slice(600 * i, 600 * i + 600).map((r) => Number(r[0])),
        ),
      );
      const ambient = seconds
        .slice(0, 20)
        .map((r) => r.rms)
        .sort((a, b) => a - b);
      pick(-1);
      edit(
        [seconds[20].rms, seconds[20].peak, (ambient[9] + ambient[10]) / 2].map(
          String,
        ),
      );
      warn("");
    } catch (e) {
      warn(String(e) + " Previous values retained.");
    }
  }
  return (
    <>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>
            {geometry ? <Landmark /> : <Activity />}
            {geometry ? "Bridge geometry" : "One vibration channel"}
          </h3>
          <p>
            {geometry
              ? "No sensor readings needed. Select a held-out Indian inspection or enter your own dimensions."
              : "No fixed channel names or eight-axis layout required. Use mean-centered acceleration from one second at 600 Hz and the median RMS from 20 quiet seconds."}
          </p>
          <label>
            Test record
            <select
              value={selected}
              onChange={(e) => {
                const i = Number(e.target.value);
                pick(i);
                warn("");
                edit(
                  i < 0
                    ? ["", "", ""]
                    : names[task].map((k) =>
                        String((cases[i] as unknown as Fields)[k]),
                      ),
                );
              }}
            >
              <option value={-1}>Custom input</option>
              {cases.map((r, i) => (
                <option key={i} value={i}>
                  {"bridge" in r
                    ? r.bridge + " · " + r.year
                    : r.axis + " · " + r.second + " s"}
                </option>
              ))}
            </select>
          </label>
          {names[task].map((k, i) => (
            <label key={k}>
              {labels[task][i]}
              <input
                type="number"
                step="any"
                min={0}
                value={values[i]}
                onChange={(e) => {
                  pick(-1);
                  warn("");
                  edit(values.map((v, j) => (i === j ? e.target.value : v)));
                }}
              />
            </label>
          ))}
          {target && (
            <div className="bg-callout">
              <small>Held-out label</small>
              <b>
                {geometry
                  ? target.label
                    ? "Girder defect recorded"
                    : "No qualifying defect recorded"
                  : target.label
                    ? "Passage"
                    : "Ambient"}
              </b>
            </div>
          )}
          {!geometry && (
            <details>
              <summary>Load a single-axis waveform</summary>
              <p>
                CSV with one column named acceleration. Supply 20 quiet seconds
                followed by one test second at 600 Hz. The app subtracts each
                second’s mean and calculates RMS and absolute peak locally.
              </p>
              <input
                type="file"
                aria-label="Waveform CSV"
                accept=".csv"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </details>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
        <div className="space-y-4">
          <Result task={task} input={input} />
          <section className="bg-panel">
            <h3>Training comparison</h3>
            <small>
              Balanced accuracy during model selection ·{" "}
              {geometry
                ? "One region held out at a time"
                : "Paired time blocks held out across all training axes"}
            </small>
            {Object.entries(families[task].cv).map(([name, p]) => (
              <div key={name}>
                <div className="bg-row">
                  <b>{name}</b>
                  <span>{pct(p)}</span>
                </div>
                <progress value={p} max={1} />
              </div>
            ))}
            <small>
              {geometry
                ? "The original uses 17 records. The second model adds Thamirabarani and gives both classes equal total weight. Its regional balanced accuracy was only 34.6%. Missing ages use the training median in each fold."
                : "Six channels from two instruments provide 288 overlapping windows. Both axes of the third instrument were excluded from training."}
            </small>
          </section>
        </div>
      </div>
      <section className="bg-panel">
        <h3>{geometry ? "Original geometry model · held-out results" : "Held-out results"}</h3>
        <div className="bg-callout">
          {geometry ? (
            <>
              <b>When the models disagree · 14 of 32 sent for review</b>
              <p>The original model raised 10 false alarms and missed 3 defects. The balanced model raised 3 false alarms but missed 10 defects. Each matched 19 of 32 records. Always flagging matched 18.</p>
              <p>Of 18 cases where both agreed, 3 were false alarms and 3 were missed defects. The 14 deferred cases split evenly between defects and other findings. A review is never counted as a correct prediction.</p>
              <details>
                <summary>Inspect three additional cases · original model matched 1 of 3</summary>
                {g.fresh.rows.map(r => (
                  <p key={r.bridge}>
                    <a href={r.source} target="_blank" rel="noreferrer">{r.bridge} ↗</a>
                    {" · "}{r.finding} · <a href={r.geometrySource} target="_blank" rel="noreferrer">Geometry ↗</a>
                    {" · "}{r.prediction !== r.secondOpinion ? "Review" : r.label === r.prediction ? "Matched" : r.label ? "Missed" : "False alarm"}
                  </p>
                ))}
                <small>Rudramata length uses ten nominal 16.8 m spans. A second report estimates 120 m overall. Palarivattom uses the 632 m design description. The Tilak case covers only one railway section.</small>
              </details>
              <details>
                <summary>Inspect five Mumbai and Vadodara records</summary>
                {g.additional.rows.map(r => (
                  <p key={r.bridge}>
                    <a href={byId + "12288031_01.pdf#page=" + r.page} target="_blank" rel="noreferrer">{r.bridge} ↗</a>
                    {" · "}{r.finding} · {r.prediction === r.label ? "Matched" : r.prediction ? "False alarm" : "Missed defect"}
                  </p>
                ))}
              </details>
            </>
          ) : (
            <>
              <b>Two false alarms across both axes, down from seven</b>
              <p>Both vibration versions were compared on the same previously reviewed crossing. The extra windows reuse the training signal. No independent crossing was available.</p>
              <a href="https://www.frontiersin.org/journals/built-environment/articles/10.3389/fbuil.2019.00148/full" target="_blank" rel="noreferrer">Ponneri study · 31 crossings, recordings available by author request ↗</a>
            </>
          )}
        </div>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Test set",
                  "Correct",
                  "Majority baseline",
                  "False alarms",
                  "Misses",
                  "Balanced accuracy",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map(
                (d, i) =>
                  (geometry ? i < 5 : i >= 5) && (
                    <tr key={i}>
                      <td>{headings[i]}</td>
                      <td>
                        {d.metrics.correct} / {d.metrics.n}
                      </td>
                      <td>
                        {d.baseline.correct} / {d.baseline.n}
                      </td>
                      <td>{d.metrics.fp}</td>
                      <td>{d.metrics.fn}</td>
                      <td>{pct(d.metrics.balanced)}</td>
                    </tr>
                  ),
              )}
            </tbody>
          </table>
        </div>
        <p>
          {geometry
            ? "The majority baseline always flags a defect. All test sites were excluded from fitting and candidate scoring. Previous results informed this redesign. Some records share a corridor. The regional reports describe major damage, so their negative labels are less specific."
            : "The two axes cover the same 20 seconds on the same Ponneri crossing. Each has five passage and fifteen ambient seconds. The baseline always predicts ambient. These are channel and time checks, not independent bridge tests."}
        </p>
        <button
          onClick={() =>
            csv(
              task + "-results.csv",
              geometry
                ? allSites.map((r) => ({
                    bridge: r.bridge,
                    year: r.year,
                    age: r.age,
                    metres: r.metres,
                    spans: r.spans,
                    finding: "finding" in r ? r.finding : "",
                    label: r.label,
                    prediction: r.prediction,
                    secondOpinion: r.secondOpinion,
                    disposition: r.prediction !== r.secondOpinion ? "review" : r.prediction ? "flag" : "no_flag",
                    extrapolation: assess("geometry", {
                      age: r.age,
                      metres: r.metres,
                      spans: r.spans,
                    }).outside.join(", "),
                  }))
                : [...v.yAxis.rows, ...v.xAxis.rows],
            )
          }
        >
          Download test predictions
        </button>
      </section>
    </>
  );
}

function Coverage() {
  const [filter, select] = useState("examples");
  const rows = coverage.filter(
    (r) =>
      filter === "all" ||
      (filter === "examples" ? r.proxy_rows > 0 : !r.proxy_rows),
  );
  return (
    <>
      <section className="bg-panel">
        <h3>
          <TableProperties />
          Traffic and exposure evidence
        </h3>
        <p>
          Eight bridges have 2013 inspection labels and one weekday of traffic
          counts from February 2014. Five have enough contextual evidence to
          illustrate a scenario. Each has just one observation, and the
          environmental and traffic categories are retrospective approximations.
        </p>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Bridge",
                  "Vehicles/day",
                  "Traffic band",
                  "Scenario proxy",
                  "Finding",
                  "Model",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {traffic.map((r) => (
                <tr key={r.bridge}>
                  <td>
                    <a
                      href={byId + "12150892_02.pdf#page=" + r.page}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {r.bridge} ↗
                    </a>
                  </td>
                  <td>{Number(r.vehicles).toLocaleString("en-IN")}</td>
                  <td>{r.level}</td>
                  <td>{r.scenario || "Unassigned"}</td>
                  <td>{r.label ? "Defect" : "No qualifying defect"}</td>
                  <td>{r.prediction !== r.secondOpinion ? "Review" : r.prediction ? "Flag" : "No flag"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          Project bands use fewer than 10,000 vehicles/day for light traffic,
          10,000–24,999 for moderate and 25,000 or more for heavy. Neither
          traffic nor exposure enters the model.
        </small>
        {proxy.map((r) => (
          <article key={r.bridge}>
            <a href={r.source} target="_blank" rel="noreferrer">
              {r.scenario} · {r.bridge} ↗
            </a>
            <b>
              {r.form} · {r.exposure}
            </b>
            <p>
              {r.basis}. One held-out case ·{" "}
              {r.prediction !== r.secondOpinion ? "Review" : r.label === r.prediction
                ? "Matched"
                : r.prediction
                  ? "False alarm"
                  : "Missed defect"}{" "}
              · {assess("geometry", {age:r.age, metres:r.metres, spans:r.spans}).outside.length ? "Outside training range." : "Within individual training ranges."}
            </p>
          </article>
        ))}
        <a
          href={byId + "12150884_01.pdf#page=63"}
          target="_blank"
          rel="noreferrer"
        >
          JICA traffic counts · Table 4.2.3 ↗
        </a>
        <button onClick={() => csv("traffic-study.csv", traffic)}>
          Export linked traffic records
        </button>
      </section>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>132-scenario matrix</h3>
          <button onClick={() => csv("portable-coverage.csv", coverage)}>
            Export all 132
          </button>
        </div>
        <select
          aria-label="Scenario coverage"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="examples">Contextual examples ({proxy.length})</option>
          <option value="missing">No matching example ({coverage.filter((r) => !r.proxy_rows).length})</option>
          <option value="all">Every scenario (132)</option>
        </select>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                {["ID", "Structure", "Traffic", "Environment", "Example"].map(
                  (x) => (
                    <th key={x}>{x}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.form}</td>
                  <td>{r.traffic}</td>
                  <td>{r.environment}</td>
                  <td>{r.sites || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default function Portable() {
  const [tab, go] = useState(0);
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">India / Research models</span>
          <h1>Portable screening</h1>
        </div>
        <Link href="/prediction#selector">Original model selector ↗</Link>
      </div>
      <p>
        Choose the data you have. Geometry screens for a recorded girder defect.
        One-axis measurements classify train passage. Neither result measures
        the probability of failure.
      </p>
      <div
        className="bg-stats"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(135px,1fr))" }}
      >
        {[
          ["Original geometry matches", totals[0] + " / " + totals[1]],
          ["Baseline matches", totals[2] + " / " + totals[1]],
          ["Scenario examples", proxy.length + " / 132"],
          ["Verified scenarios", "0 / 132"],
        ].map(([title, v]) => (
          <div key={title}>
            <small>{title}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="bg-tabs">
        {["Geometry", "Single axis", "Scenarios"].map((x, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => go(i)}>
            {x}
          </button>
        ))}
      </div>
      {tab === 2 ? (
        <Coverage />
      ) : (
        <Lab key={tab} task={tab === 0 ? "geometry" : "vibration"} />
      )}
      <details className="bg-panel">
        <summary>Data and limitations</summary>
        <p>
          All sources are Indian field reports or measurements. The models use
          different endpoints. No source provided enough paired damping,
          temperature and frequency readings with comparable labels. Those
          measurements remain available as field evidence.
        </p>
        <Link href="/prediction#independent">
          Field summaries and original test protocol →
        </Link>
        {[
          [byId + "12150892_02.pdf", "2013 bridge inspections"],
          [byId + "12288031_01.pdf#page=93", "2016 road and railway survey"],
          [
            byId + "12309035_01.pdf#page=203",
            "Northeast survey · report year used for age",
          ],
          [
            "https://irc.nic.in/admnis/admin/showimg.aspx?ID=691#page=19",
            "Varsova · IRC paper 673",
          ],
          [
            "https://data.mendeley.com/datasets/hh52mhtndg/2",
            "Ponneri · Benny Raphael, IIT Madras · CC BY 4.0",
          ],
        ].map(([url, name]) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            {name} ↗
          </a>
        ))}
        <button
          onClick={() =>
            download(
              "portable-study.json",
              JSON.stringify(families, null, 2),
              "application/json",
            )
          }
        >
          Download model and trial data
        </button>
      </details>
    </section>
  );
}
