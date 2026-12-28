"use client";
import Link from "next/link";
import { useState } from "react";
import m from "@/lib/railRounds.json";
import { csv } from "@/components/Studio/field";
import "@/components/Studio/studio.css";
const rows = m.bridges.flatMap(({ visits, ...b }) =>
  visits.map((v) => ({ ...b, ...v, report: m.report })),
);
export default function FollowUp() {
  const [index, set] = useState(
    m.bridges.findIndex((b) => b.bridge === "SER 84 DN"),
  );
  const b = m.bridges[index];
  const cite = (p: string) => m.report + "#page=" + p.split("-")[0];
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">BridgeGuard ML / Indian Railways</span>
          <h1>Dated bridge measurements</h1>
        </div>
        <Link href="/crack-history">Crack history ↗</Link>
        <Link href="/transfer">Unseen bridge results ↗</Link>
      </div>
      <div className="bg-warn">
        Future deterioration risk unavailable. None of these histories confirms
        both an untreated interval and a later assessment of deterioration. A
        missing outcome does not mean zero risk.
      </div>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>
            {m.measurements} readings · {m.bridges.length} bridges
          </h3>
          <p>
            The Ministry of Railways recorded peak longitudinal force at
            bearings under train loading. We matched measurement rounds to
            observation months using the railway zone, bridge number and span.
          </p>
          <p>
            {m.bridges.filter((r) => r.changedReference).length} bridges had
            changes in the reference force. Train loading can change the
            readings. We cannot interpret a rise as damage or a fall as
            recovery.
          </p>
          <div className="bg-callout">
            For SER 84 DN, measured force rose from 20 to 29.9 T. Engineers
            reported no significant condition change between the first two
            quarters. There was no separate outcome after those two readings.
          </div>
        </section>
        <section className="bg-panel">
          <h3>Inspect a measurement history</h3>
          <label>
            Railway bridge
            <select value={index} onChange={(e) => set(Number(e.target.value))}>
              {m.bridges.map((r, i) => (
                <option key={r.bridge} value={i}>
                  {r.bridge} · {r.span_m} m span
                </option>
              ))}
            </select>
          </label>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  <th>Round</th>
                  <th>Month</th>
                  <th>Reference (T)</th>
                  <th>Measured (T)</th>
                </tr>
              </thead>
              <tbody>
                {b.visits.map((v) => (
                  <tr key={v.round}>
                    <td>{v.round}</td>
                    <td>{v.date}</td>
                    <td>{v.theoretical}</td>
                    <td>
                      <strong>{v.measured}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>{b.review}.</p>
          <p>Repair history unknown · No verified subsequent outcome</p>
          <p>
            <a href={cite(b.force_pages)}>Force p. {b.force_pages} ↗</a> ·{" "}
            <a href={cite(b.date_page)}>Schedule p. {b.date_page} ↗</a> ·{" "}
            <a href={cite(b.review_page)}>Review p. {b.review_page} ↗</a>
          </p>
        </section>
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Bridge register</h3>
          <button onClick={() => csv("rdso-measurements.csv", rows)}>
            Download measurements
          </button>
        </div>
        <p>
          RDSO BS-108, May 2010 · <a href={m.report}>Original report ↗</a> ·{" "}
          <a href={m.archive}>Archive listing ↗</a>. The original link may be
          unavailable. References use printed page numbers. Bridge-level maxima
          may come from different bearings. Gaps indicate omitted or undated
          rounds.
        </p>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                <th>Bridge</th>
                <th>Span (m)</th>
                <th>First</th>
                <th>Last</th>
                <th>Rounds included</th>
                <th>Reference varied</th>
              </tr>
            </thead>
            <tbody>
              {m.bridges.map((r) => (
                <tr key={r.bridge}>
                  <td>{r.bridge}</td>
                  <td>{r.span_m}</td>
                  <td>{r.visits[0].date}</td>
                  <td>{r.visits[r.visits.length - 1].date}</td>
                  <td>{r.visits.map((v) => v.round).join(", ")}</td>
                  <td>{r.changedReference ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="bg-panel">
        <h3>What would qualify for a one-year forecast?</h3>
        <p>
          The proposed study needs two crack-width readings at the same marked
          location using the same method, an engineer’s assessment of worsening
          or stability about a year after the second reading, and records
          confirming no repairs through that assessment. The force measurements
          above cannot substitute for crack widths.
        </p>
        <p>
          Training, probability calibration and external validation use separate
          bridge sites. The evaluation compares probability error against the
          training event rate. No new risk model has been fitted.
        </p>
        <a download href="/untreated-followup.csv">
          Download the empty study template ↓
        </a>
      </section>
    </section>
  );
}
