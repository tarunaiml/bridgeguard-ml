import { medianRate, checkTrend } from "@/lib/inspectionRisk";
import { useState } from "react";
import calibration from "@/lib/girderCalibration.json";
import { pct, score, type Entry, type Bridge } from "./field";

export function adjusted(p: number) {
  return (
    1 /
    (1 +
      Math.exp(-calibration.offset - calibration.slope * Math.log(p / (1 - p))))
  );
}
function series(entries: Entry[], point: string) {
  const since =
    entries
      .filter((x) => x.type === "Repair")
      .map((x) => x.date)
      .sort()
      .at(-1) || "";
  const readings = entries
    .filter(
      (e) =>
        e.type === "Inspection" &&
        e.point === point &&
        e.width != null &&
        e.date > since,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const days = new Map<string, number[]>();
  for (const e of readings)
    days.set(e.date, [...(days.get(e.date) || []), e.width!]);
  return Array.from(days, ([date, v]) => ({
    date,
    time: Date.parse(date) / 86400000,
    width: v.reduce((a, b) => a + b, 0) / v.length,
  }));
}
export function Outlook({
  bridge,
  entries,
}: {
  bridge: Bridge;
  entries: Entry[];
}) {
  const points = Array.from(
    new Set(entries.map((e) => e.point).filter((x): x is string => !!x)),
  );
  const [selected, select] = useState("");
  const point = points.includes(selected) ? selected : points[0] || "";
  const measurements = series(entries, point);
  const last = measurements.at(-1);
  const duration = last ? last.time - measurements[0].time : 0;
  const days = Math.min(365, Math.floor(duration / 2));
  const rate = medianRate(measurements);
  const replay = checkTrend(measurements);
  const s = score(bridge);
  return (
    <div className="bg-grid">
      <section className="bg-panel">
        <span className="bg-kicker">Girder · Research estimate</span>
        <h3>Calibration and age scenarios</h3>
        <a href="/inspection-risk">Check predictions on unseen bridges ↗</a>
        {s && !s.outside ? (
          <>
            <div className="bg-callout bg-row">
              <span>Experimental defect estimate</span>
              <strong style={{ fontSize: 24 }}>{pct(adjusted(s.value))}</strong>
            </div>
            {[0, 1, 3, 5].map((n) => {
              const future = score({ ...bridge, year: bridge.year + n })!;
              return (
                <div key={n}>
                  <div className="bg-row">
                    <b>
                      {bridge.year + n} · age {future.age}
                    </b>
                    <span>
                      {future.outside
                        ? "Outside range"
                        : pct(adjusted(future.value))}
                    </span>
                  </div>
                  {!future.outside && (
                    <progress value={adjusted(future.value)} max={1} />
                  )}
                </div>
              );
            })}
            <small>
              Only age changes. These are comparisons across ages, not measured
              deterioration or failure forecasts. The original score still
              controls alerts.
            </small>
          </>
        ) : (
          <p>Calibration withheld for missing age or out-of-range inputs.</p>
        )}
        <details>
          <summary>Calibration quality across India</summary>
          <p>
            Logistic calibration used predictions made with each of{" "}
            {calibration.sites} training sites left out in turn. Lower Brier
            error is better. The additional set got worse. These samples are too
            small to establish general reliability.
          </p>
          {Object.entries(calibration.results).map(([key, r]) => (
            <div className="bg-row" key={key}>
              <span>
                {key} · {r.n}
              </span>
              <b>
                {r.raw.toFixed(3)} → {r.calibrated.toFixed(3)}
              </b>
            </div>
          ))}
        </details>
      </section>
      <section className="bg-panel">
        <span className="bg-kicker">Deterioration · Inspection history</span>
        <h3>Crack width forecast</h3>
        {points.length > 0 && (
          <label>
            Measurement point
            <select value={point} onChange={(e) => select(e.target.value)}>
              {points.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        {measurements.slice(-5).map((x) => (
          <div className="bg-row" key={x.date}>
            <span>{x.date}</span>
            <b>{x.width.toFixed(3)} mm</b>
          </div>
        ))}
        {last && measurements.length >= 3 && duration >= 60 ? (
          <div className="bg-callout">
            <b>
              {new Date((last.time + days) * 86400000)
                .toISOString()
                .slice(0, 10)}{" "}
              · {Math.max(0, last.width + rate * days).toFixed(3)} mm
            </b>
            <p>
              Projected {days} days after the last visit at{" "}
              {(rate * 365).toFixed(3)} mm/year.
            </p>
          </div>
        ) : (
          <p className="bg-callout">
            Add measured crack widths in the logbook at the same point on three
            dates spanning at least 60 days after the latest repair.
          </p>
        )}
        {replay && (
          <div className="bg-callout">
            <b>Earlier forecasts checked against {replay.n} later visits</b>
            <p>Mean absolute error · {replay.mae.toFixed(3)} mm for the trend and {replay.constant.toFixed(3)} mm for carrying forward the last reading.</p>
            <small>Only earlier readings from this point are used for each prediction. Checks stay within the forecast horizon.</small>
          </div>
        )}
        <small>
          Exploratory trend only. Same-day readings are averaged. The median
          rate between visits is extended by half the observed period, up to one
          year. No independent longitudinal validation is available.
        </small>
        <p>
          Repair can change the trend. At Nakdi River, measured static
          deflection fell from 3.9656 to 3.08 mm after strengthening. This
          example is separate from crack width.
        </p>
        <a
          href="https://www.dgc24.com/technical-papers/5.pdf"
          target="_blank"
          rel="noreferrer"
        >
          Read the Indian repair study ↗
        </a>
      </section>
    </div>
  );
}
