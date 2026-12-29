"use client";
import Link from "next/link";
import { useState } from "react";
import d from "@/lib/lumding.json";
import { csv, download } from "@/components/Studio/field";
import "@/components/Studio/studio.css";
export default function Lumding() {
  const [site, setSite] = useState("All");
  const [index, setIndex] = useState(0);
  const office = d.agency[index];
  const rows = d.evidence.filter(
    (r) => site === "All" || r.scope.split(", ").includes(site),
  );
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">BridgeGuard ML / Assam</span>
          <h1>Lumding–Silchar railway</h1>
        </div>
        <Link href="/crack-history">Crack history ↗</Link>
      </div>
      <div className="bg-warn">
        Deterioration risk unavailable. The published review covers three
        bridges, but no complete untreated crack history with a later assessment
        was located.
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Monitoring and works records</h3>
          <button onClick={() => csv("lumding-sources.csv", d.evidence)}>
            Download all records
          </button>
        </div>
        <label>
          Filter by bridge
          <select value={site} onChange={(e) => setSite(e.target.value)}>
            {["All", "230", "267", "365"].map((v) => (
              <option key={v} value={v}>
                {v === "All" ? "All records" : "Bridge " + v}
              </option>
            ))}
          </select>
        </label>
        <p>
          Each row links to a published source. The monitoring period is a study
          window. It does not date individual readings.
        </p>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                <th>Period</th>
                <th>Scope</th>
                <th>Evidence</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.kind}>
                  <td>{r.period}</td>
                  <td>{r.scope}</td>
                  <td style={{ whiteSpace: "normal", minWidth: 260 }}>
                    {r.note}
                  </td>
                  <td>
                    <a href={r.url} title={r.source}>
                      {r.kind} ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>Section repair spending</h3>
          <p>
            The Ministry of Railways reported no expenditure during the two full
            financial years covering the monitoring period. This cannot
            establish that a particular wall was untreated.
          </p>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  <th>Year</th>
                  <th>₹ crore</th>
                  <th>Coverage</th>
                </tr>
              </thead>
              <tbody>
                {d.spending.map((r) => (
                  <tr key={r.year}>
                    <td>{r.year}</td>
                    <td>{r.crore.toFixed(2)}</td>
                    <td>{r.period}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <a href={d.spending[0].url}>Rajya Sabha question 443 ↗</a>
          </p>
          <button onClick={() => csv("section-spending.csv", d.spending)}>
            Download spending
          </button>
        </section>
        <section className="bg-panel">
          <h3>What would enable validation?</h3>
          <p>
            For Bridge 365, the two reported changes could describe separate
            locations. We need the original gauge IDs, absolute widths,
            measurement dates and later observations of each marked crack.
          </p>
          <p>
            Maintenance registers need to cover both readings through the later
            engineering assessment. A planned repair cannot establish an
            intervention date.
          </p>
          <div className="bg-callout">
            Even complete records for these three bridges would fall short of
            the current study design. Each of three separate groups needs at
            least one stable and one worsening site. Six sites is a minimum for
            the code to run, not evidence of reliable calibration.
          </div>
          <p>
            <Link href="/crack-history">Check a study CSV ↗</Link>
          </p>
        </section>
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Request the original records</h3>
          <button
            onClick={() =>
              download(
                "lumding-" + office.id + ".txt",
                office.draft,
                "text/plain;charset=utf-8",
              )
            }
          >
            Download draft
          </button>
        </div>
        <label>
          Records office
          <select value={index} onChange={(e) => setIndex(+e.target.value)}>
            {d.agency.map((v, i) => (
              <option key={v.id} value={i}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <p>
          These are unsent drafts. Review the selected office’s{" "}
          <a href={office.url}>information request page ↗</a> for submission
          details.
        </p>
        <details>
          <summary className="cursor-pointer py-2">Preview request</summary>
          <p style={{ whiteSpace: "pre-wrap" }}>{office.draft}</p>
        </details>
      </section>
    </section>
  );
}
