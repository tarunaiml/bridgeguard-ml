"use client";
import { useSyncExternalStore } from "react";
import { type Entry, type Bridge, score, pct } from "./field";
import audit from "@/lib/portableStudy.json";

function subscribeDay(refresh: () => void) {
  const timer = window.setInterval(refresh, 60000);
  window.addEventListener("focus", refresh);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", refresh);
  };
}

export function localDay() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function InspectionBrief({
  bridge,
  entries,
  print = false,
}: {
  bridge: Bridge;
  entries: Entry[];
  print?: boolean;
}) {
  const now = useSyncExternalStore(subscribeDay, localDay, () => "");
  const s = score(bridge);
  const past = entries.filter((e) => e.type !== "Reminder");
  const photos = entries.filter((e) => e.photo);
  const open = entries
    .filter((e) => e.type === "Reminder" && !e.done)
    .sort((a, b) => a.date.localeCompare(b.date));
  const late = open.filter((e) => e.date < now);
  const work = entries.reduce((total, e) => total + (e.cost ?? 0), 0);
  const stats = [
    [
      "Latest inspection",
      entries.find((e) => e.type === "Inspection")?.date ?? "None logged",
    ],
    [
      "Photos analysed",
      photos.filter((e) => e.result).length + " / " + photos.length,
    ],
    ["Open reminders", open.length + " · " + late.length + " overdue"],
    [
      "Repair costs",
      entries.some((e) => e.cost != null)
        ? "₹" + work.toLocaleString("en-IN")
        : "None logged",
    ],
  ];
  const evidence = audit.geometry.studio;
  const distance = s ? Math.abs(s.value - 0.5) * 100 : 0;
  return (
    <section className="bg-panel bg-brief">
      <div className="bg-row">
        <h3>Inspection summary</h3>
        <small>
          {past.length} saved records{now && " · " + now}
        </small>
      </div>
      <div className="bg-metrics">
        {stats.map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {open.length > 0 && (
        <p className={late.length ? "bg-warn" : "bg-callout"}>
          Next open reminder · {open[0].date} · {open[0].note}
        </p>
      )}
      {s && (
        <div>
          <div className="bg-row">
            <strong>Evidence for this score</strong>
            <b>
              {s.outside ? "Outside training range" : "Limited · uncalibrated"}
            </b>
          </div>
          <p>
            Assessment age {s.age} years and mean span {s.span.toFixed(1)} m
            give a score of {pct(s.value)}, {distance.toFixed(1)} percentage
            points {s.flag ? "above or at" : "below"} the review cutoff. Photos
            and log entries do not change this geometry score.
          </p>
          <p>
            On {evidence.n} held-out records the model matched{" "}
            {evidence.correct} findings, missed {evidence.fn} defects and raised{" "}
            {evidence.fp} false alarms. A flag on every record matched 18 of 31.
            Individual confidence is unknown.
          </p>
        </div>
      )}
      {!print && (
        <a href="/research#field-evidence">
          Compare field studies and baselines →
        </a>
      )}
    </section>
  );
}

export function ReviewGrid({ result }: { result?: string }) {
  const ids = result
    ?.match(/Review cells ([A-G][1-7](?:, [A-G][1-7])*)/)?.[1]
    .split(", ");
  if (!ids) return null;
  return (
    <div className="bg-review-grid" aria-label={"Model cues " + ids.join(", ")}>
      {ids.map((id) => (
        <b
          key={id}
          style={{ gridColumn: id.charCodeAt(0) - 64, gridRow: Number(id[1]) }}
        >
          {id}
        </b>
      ))}
    </div>
  );
}
