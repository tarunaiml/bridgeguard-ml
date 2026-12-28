"use client";
import Link from "next/link";
import m from "@/lib/transferAudit.json";
import { csv } from "@/components/Studio/field";
import "@/components/Studio/studio.css";

const labels = {
  defect: "Girder defects",
  deterioration: "NH51",
  reverse: "NH54",
  pooled: "Pooled without age",
};
const keys = Object.keys(labels) as Array<keyof typeof labels>;
const pct = (x: number) => (x * 100).toFixed(1) + "%";
const rows = m.results.filter((r) => r.source === "Nagaland");
const direct = m.results.find((r) => r.source === "IJSEA")!;
const exportsData = m.results.map(({ scores, ...r }) => ({
  ...r,
  ...Object.fromEntries(
    keys.flatMap((k) => [
      [k, scores[k].p],
      [k + "_outside", scores[k].outside],
    ]),
  ),
}));
export default function Transfer() {
  return (
    <section className="bg-studio mx-auto max-w-[1160px] pb-10">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">BridgeGuard ML / Independent checks</span>
          <h1>Unseen bridge results</h1>
        </div>
        <Link href="/follow-up">Dated measurements ↗</Link>
        <Link href="/materials">Inspection measurements ↗</Link>
      </div>
      <div className="bg-warn">
        Current condition only. None of these records establish a future
        deterioration probability. The experimental model stays separate from
        operational scores.
      </div>
      <div className="bg-grid">
        <section className="bg-panel">
          <h3>Six Nagaland bridges</h3>
          <p>
            NHIDCL rated four girder superstructures poor and two good. We
            excluded fair ratings and culverts. A poor rating is a proxy for
            distress, with no specific girder defect confirmed by the rating
            alone.
          </p>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Brier ↓</th>
                  <th>Baseline</th>
                  <th>False alarms</th>
                  <th>Misses</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k}>
                    <td>{labels[k]}</td>
                    <td>{m.stats[k].brier.toFixed(3)}</td>
                    <td>{m.stats[k].baseline.toFixed(3)}</td>
                    <td>{m.stats[k].fp}</td>
                    <td>{m.stats[k].fn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Each baseline uses its training prevalence. Brier scores average
            squared errors. Counts use a 50% threshold.
          </p>
          <div className="bg-callout">
            The pooled model matched all six ratings, but all four poor bridges
            were shorter than both good bridges. On these girders, length alone
            determined its ranking.
          </div>
        </section>
        <section className="bg-panel">
          <h3>When the construction year is missing</h3>
          <p>
            The new model uses log length and slab or girder type across{" "}
            {m.candidate.n} northeast Indian records from{" "}
            {m.candidate.sites.length} sites. Calibration uses predictions made
            while each training site was held out.
          </p>
          <p>
            We also withheld each highway in turn and refitted the model. Lower
            error is better.
          </p>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  <th>Test road</th>
                  <th>Records</th>
                  <th>Original</th>
                  <th>Age hidden</th>
                  <th>New fit</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(m.corridors).map(([k, v]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td>{v.scores.length}</td>
                    <td>{v.previous.toFixed(3)}</td>
                    <td>{v.missing.toFixed(3)}</td>
                    <td>{v.p.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            The original approach won both highway checks, even when we replaced
            ages with training medians. The NH54 test uses one extra NH51
            training record in the new fit. These roads are development data for
            the pooled model.
          </p>
          <button
            onClick={() =>
              csv(
                "highway-holdouts.csv",
                Object.entries(m.corridors).flatMap(([road, v]) =>
                  v.scores.map((r) => ({ road, ...r })),
                ),
              )
            }
          >
            Download highway checks
          </button>
        </section>
      </div>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Independent ratings and source pages</h3>
          <button onClick={() => csv("external-screen.csv", exportsData)}>
            Download predictions
          </button>
        </div>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                <th>Bridge</th>
                <th>Length</th>
                <th>Rating</th>
                {keys.map((k) => (
                  <th key={k}>{labels[k]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.bridge}>
                  <td>
                    <a href={r.url}>{r.bridge} ↗</a>
                  </td>
                  <td>{r.length} m</td>
                  <td>{r.condition}</td>
                  {keys.map((k) => (
                    <td key={k}>
                      {pct(r.scores[k].p)}
                      {r.scores[k].outside ? " *" : ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          * Outside a training range. Ages were unavailable, so the original
          models used training medians. Single-span lengths stand in for overall
          length. We treated composite steel girders as steel in the defect
          model.
        </p>
        <h3>
          Direct defect check · <a href={direct.url}>Karal ROB ↗</a>
        </h3>
        <p>
          Engineers documented vertical and diagonal girder cracks near Navi
          Mumbai. The frozen girder model scored {pct(direct.scores.defect.p)}{" "}
          using 700 m and 36 spans, with the reinforced concrete classification
          for the affected portion. This mixed structure exceeds training
          bounds. One selected positive case cannot establish accuracy.
        </p>
        <p>
          At this length, even the pooled model scored only{" "}
          {pct(direct.scores.pooled.p)} despite documented distress. We exclude
          this extrapolation from the six ratings above.
        </p>
      </section>
      <section className="bg-panel">
        <div className="bg-row">
          <h3>Measurements before and after strengthening</h3>
          <button onClick={() => csv("retrofit-pairs.csv", m.pairs)}>
            Download pairs
          </button>
        </div>
        <p>
          Nine paired measurements across two studies. Changes are relative to
          the earlier reading. Each pair crosses a repair, so it cannot
          establish an untreated annual trend.
        </p>
        <div className="bg-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Study",
                  "Span",
                  "Measurement",
                  "Unit",
                  "Before",
                  "After",
                  "Change",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.pairs.map((r) => (
                <tr key={r.site + r.span + r.metric}>
                  <td>
                    <a href={r.url}>{r.site} ↗</a>
                  </td>
                  <td>{r.span}</td>
                  <td>{r.metric}</td>
                  <td>{r.unit}</td>
                  <td>{r.before}</td>
                  <td>{r.after}</td>
                  <td>{pct(r.change / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Ratlam is excluded from independent testing because its bridge
          identity may overlap earlier railway records. We used the reported
          endpoints, since some published differences disagree with them.
        </p>
        <h3>Follow-up inspections in Kerala</h3>
        <p>
          After the{" "}
          <a href="https://openjicareport.jica.go.jp/pdf/12150892_01.pdf#page=65">
            JICA survey ↗
          </a>
          , the{" "}
          <a href="https://nhai.gov.in/nhai/sites/default/files/2020/Volume%20I%20Main%20Report%20P2.pdf#page=126">
            2017 NHAI report ↗
          </a>{" "}
          rated Perumba and Valapattanam superstructures fair and documented
          strengthening underway at Valapattanam. The reports lack comparable
          measurements at the same locations. Both bridges already appear in
          earlier studies.
        </p>
      </section>
    </section>
  );
}
