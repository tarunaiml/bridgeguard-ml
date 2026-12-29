"use client";
import Link from "next/link";
import { useState } from "react";
import Papa from "papaparse";
import data from "@/lib/crackEvidence.json";
import { checkRecords } from "@/lib/checkCracks";
import { csv } from "@/components/Studio/field";
import "@/components/Studio/studio.css";
export default function Cracks() {
  const [index, set] = useState(0),
    [report, show] = useState<ReturnType<typeof checkRecords> | null>(null),
    [error, warn] = useState("");
  const b = data[index];
  async function inspect(file: File) {
    show(null);
    warn("");
    try {
      if (file.size > 2000000) throw Error("Use a CSV under 2 MB.");
      const parsed = Papa.parse<string[]>(await file.text(), {
        skipEmptyLines: "greedy",
        delimiter: ",",
      });
      if (parsed.errors.length)
        throw Error("Check CSV quoting and delimiters.");
      show(checkRecords(parsed.data));
    } catch (e) {
      warn(e instanceof Error ? e.message : "Cannot read that file.");
    }
  }
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">BridgeGuard ML / India</span>
          <h1>Crack history</h1>
        </div>
        <Link href="/lumding">Lumding–Silchar study ↗</Link>
        <Link href="/follow-up">Dated measurements ↗</Link>
      </div>
      <div className="bg-warn">
        One-year deterioration risk unavailable. None of the six reviewed bridge
        cases documents two comparable crack widths, an uninterrupted
        repair-free period and a later engineering outcome together.
      </div>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>What did engineers observe?</h3>
          <label>
            Bridge case
            <select value={index} onChange={(e) => set(+e.target.value)}>
              {data.map((v, i) => (
                <option key={v.bridge} value={i}>
                  {v.bridge}
                </option>
              ))}
            </select>
          </label>
          <p>
            {b.state} · {b.component}
          </p>
          <p>{b.period}</p>
          <div className="bg-callout">
            <strong>{b.observation}</strong>
            <p>{b.interpretation}</p>
          </div>
          <p>
            <strong>Still needed</strong> · {b.missing}
          </p>
          <a href={b.url}>{b.source} ↗</a>
        </section>
        <section className="bg-panel">
          <h3>Check an inspection CSV</h3>
          <p>
            This check runs locally in your browser. It flags duplicate sites,
            missing evidence, gaps in repair records and invalid follow-up
            dates. It cannot verify documents or identify every alias.
          </p>
          <p>
            <a href="/untreated-followup.csv" download>
              Download CSV template ↓
            </a>
          </p>
          <label>
            Inspection CSV
            <input
              style={{ maxWidth: "100%" }}
              type="file"
              accept=".csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void inspect(f);
                e.target.value = "";
              }}
            />
          </label>
          <div aria-live="polite">
            {error && <p className="bg-warn">{error}</p>}
            {report && (
              <>
                <div className={report.blocked ? "bg-warn" : "bg-callout"}>
                  {report.blocked
                    ? "Training blocked"
                    : "Format checks passed. Verify all sources before training."}{" "}
                  · {report.checks.filter((v) => v.issues).length} of{" "}
                  {report.checks.length} records flagged
                </div>
                {report.missing.length > 0 && (
                  <p>Missing outcomes · {report.missing.join(", ")}</p>
                )}
                {report.checks
                  .filter((v) => v.issues)
                  .slice(0, 3)
                  .map((r) => (
                    <p key={r.record}>
                      Record {r.record} · {r.issues}
                    </p>
                  ))}
                <button
                  onClick={() => csv("inspection-checks.csv", report.checks)}
                >
                  Download checks
                </button>
              </>
            )}
          </div>
        </section>
      </div>
      <section className="bg-panel">
        <h3>How to prepare the study</h3>
        <p>
          Use one marked crack per Indian bridge site. Enter IN, the same
          location and method for both readings, and absolute widths in mm. Use
          YYYY-MM-DD. The repair log must cover the first reading through the
          engineer’s assessment, with both verification fields set to yes.
        </p>
        <p>
          Record stable or worse relative to the second visit, 335–395 days
          later. Reserve different sites for train, calibrate and external. Each
          group needs both outcomes. This proposed study window is a research
          choice. The check does not calculate a safety score.
        </p>
      </section>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Sources reviewed</h3>
          <button onClick={() => csv("indian-crack-evidence.csv", data)}>
            Download evidence
          </button>
        </div>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                <th>Bridge</th>
                <th>Region</th>
                <th>Reported finding</th>
              </tr>
            </thead>
            <tbody>
              {data.map((v) => (
                <tr key={v.bridge}>
                  <td>
                    <a href={v.url}>{v.bridge} ↗</a>
                  </td>
                  <td>{v.state}</td>
                  <td>{v.observation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
