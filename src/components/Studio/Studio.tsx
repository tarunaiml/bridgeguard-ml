"use client";
import { useState, useEffect, useMemo } from "react";
import audit from "@/lib/portableStudy.json";
import { Vault } from "./Vault";
import { Outlook } from "./Outlook";
import Image from "next/image";
import {
  Cloud,
  Plus,
  Printer,
  MapPinned,
  ScanLine,
  BookOpen,
  ChartNoAxesCombined,
  LayoutGrid,
  Rows3,
  ArrowUpRight,
} from "lucide-react";
import {
  initial,
  seeds,
  connect,
  storage,
  score,
  pct,
  deck,
  validDeck,
  uid,
  validateBridge,
  csv,
  parseTests,
  download,
  template,
  type Bridge,
  type Entry,
  type Workspace,
} from "./field";
import { SurveyMap } from "./SurveyMap";
import { BridgeScene } from "./BridgeScene";
import { InspectionBrief, ReviewGrid, localDay as today } from "./InspectionBrief";
import { PhotoLab } from "./PhotoLab";
import "./studio.css";
const tabs = [
  "Overview",
  "Register",
  "Deck tests",
  "Logbook",
  "Photo lab",
  "Cloud",
];
const icons = [
  LayoutGrid,
  Rows3,
  ChartNoAxesCombined,
  BookOpen,
  ScanLine,
  Cloud,
];

function result(e: Entry) {
  const v = deck(e);
  return v === null ? e.result || "" : pct(v) + " wide-crack score";
}
function summary(b: Bridge) {
  const s = score(b);
  return s ? pct(s.value) + (s.outside ? " *" : "") : "Unavailable";
}
function TestDesk({
  b,
  data,
  add,
}: {
  b: Bridge;
  data: Workspace;
  add: (entries: Entry[]) => Promise<boolean>;
}) {
  const [v, V] = useState(""),
    [h, H] = useState(""),
    [rows, preview] = useState<Entry[]>([]),
    [error, warn] = useState("");
  const ready = validDeck(+v, +h);
  return (
    <div className="bg-grid">
      <section className="bg-panel">
        <h3>Wide-crack screening</h3>
        <p>
          Use a paired measurement from one concrete panel. All test spans had
          cracks. A low score can still accompany other damage.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (ready)
              await add([
                {
                  id: uid(),
                  bridge: b.id,
                  date: String(f.get("date")),
                  type: "Deck test",
                  velocity: +v,
                  rebound: +h,
                  note: String(f.get("note")),
                },
              ]);
          }}
        >
          <label>
            Test date
            <input name="date" required type="date" max={today()} />
          </label>
          <label>
            Ultrasonic velocity (0.988–3.632 km/s)
            <input
              type="number"
              required
              step="any"
              min=".988"
              max="3.632"
              value={v}
              onChange={(e) => V(e.target.value)}
            />
          </label>
          <label>
            Rebound number (28–58)
            <input
              type="number"
              step="any"
              required
              min="28"
              max="58"
              value={h}
              onChange={(e) => H(e.target.value)}
            />
          </label>
          <label>
            Panel and notes
            <input name="note" maxLength={1200} />
          </label>
          <div className="bg-callout" aria-live="polite">
            {ready
              ? result({ velocity: +v, rebound: +h } as Entry)
              : "Enter both measurements within range."}
          </div>
          <button className="bg-primary" disabled={!ready}>
            Save deck test
          </button>
        </form>
      </section>
      <section className="bg-panel">
        <h3>Batch assessment</h3>
        <p>
          Export the register to look up IDs. Enter up to 500 rows with ISO
          dates (YYYY-MM-DD). Duplicate measurements on the same day are
          blocked.
        </p>
        <button
          onClick={() => download("deck-template.csv", template + "\r\n")}
        >
          Download CSV template
        </button>
        <p>
          Current ID · <b>{b.id}</b>
        </p>
        <label>
          Preview CSV
          <input
            type="file"
            accept=".csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              warn("");
              preview([]);
              if (!file) return;
              try {
                if (file.size > 1000000)
                  throw Error("Choose a file below 1 MB.");
                preview(parseTests(await file.text(), data.bridges));
              } catch (err) {
                warn(String(err));
              }
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {!!rows.length && (
          <>
            <div className="bg-scroll">
              {rows.map((r) => (
                <p key={r.id}>
                  {r.bridge} · {r.date} · {result(r)}
                </p>
              ))}
            </div>
            <button onClick={() => add(rows)}>
              Import {rows.length} tests
            </button>
          </>
        )}
        <a href="#deck-study">Explore the original validation study ↓</a>
      </section>
    </div>
  );
}
export function Studio() {
  const [data, set] = useState(initial),
    [db, open] = useState<IDBDatabase>(),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false);
  const [tab, go] = useState(0),
    [query, search] = useState(""),
    [filter, limit] = useState("All"),
    [map, toggle] = useState(false),
    [other, compare] = useState(""),
    [type, kind] = useState("Inspection");
  useEffect(() => {
    let dead = false;
    let connection: IDBDatabase | undefined;
    connect()
      .then(async (d) => {
        if (dead) {
          d.close();
          return;
        }
        connection = d;
        const saved = await storage(d);
        if (!dead) {
          if (saved)
            set({
              ...saved,
              bridges: [...seeds, ...saved.bridges.filter((b) => !b.source)],
            });
          open(d);
        }
      })
      .catch(() => tell("Local storage unavailable. Saving is disabled."));
    return () => {
      dead = true;
      connection?.close();
    };
  }, []);
  const { entries, bridges, current } = data;
  const b = bridges.find((x) => x.id === current) || bridges[0],
    s = score(b);
  const c =
    bridges.find((x) => x.id === other && x !== b) ||
    bridges.find((x) => x !== b)!;
  const list = entries
    .filter((e) => e.bridge === b.id)
    .sort((x, y) => y.date.localeCompare(x.date));
  const visible = useMemo(
    () =>
      bridges
        .filter(
          (x) =>
            (x.name + " " + x.region + " " + x.id)
              .toLowerCase()
              .includes(query.trim().toLowerCase()) &&
            (filter === "All" ||
              (filter === "Local" && !x.source) ||
              (filter === "Flagged" && score(x)?.flag) ||
              (filter === "Missing year" && !x.built)),
        )
        .sort((a, b) => (score(b)?.value ?? -1) - (score(a)?.value ?? -1)),
    [bridges, query, filter],
  );
  function move(n: number) {
    go(n);
    tell("");
  }
  async function save(next: Workspace, page = tab) {
    if (!db || busy) {
      tell("Local storage is not ready.");
      return false;
    }
    wait(true);
    try {
      await storage(db, next);
      set(next);
      go(page);
      tell("Saved on this device.");
      return true;
    } catch {
      tell("Save failed. Check available browser storage.");
      return false;
    } finally {
      wait(false);
    }
  }
  async function add(rows: Entry[]) {
    searchLog("");
    if (
      rows.some(
        (r) =>
          r.velocity &&
          entries.some(
            (x) =>
              x.bridge === r.bridge &&
              x.date === r.date &&
              x.velocity === r.velocity &&
              x.rebound === r.rebound,
          ),
      )
    ) {
      tell("Duplicate deck test detected. No rows added.");
      return false;
    }
    return save(
      { ...data, current: rows[0].bridge, entries: [...rows, ...entries] },
      3,
    );
  }
  function select(x: Bridge) {
    searchLog("");
    set({ ...data, current: x.id });
    move(0);
  }
  const options = bridges.map((x) => (
    <option key={x.id} value={x.id}>
      {x.name} · {x.year}
      {x.source ? "" : " · Local"}
    </option>
  ));
  const upcoming = entries
    .filter((e) => e.type === "Reminder" && !e.done)
    .sort((x, y) => x.date.localeCompare(y.date));
  const info =
    "Model score for a recorded girder defect. It cannot estimate collapse probability or certify safety.";
  const [logSearch, searchLog] = useState("");
  const matches = list.map((e) =>
    [e.date, e.type, e.point, e.note, result(e)]
      .join(" ")
      .toLowerCase()
      .includes(logSearch.trim().toLowerCase()),
  );
  const timeline = list.map((e) => (
    <article key={e.id}>
      <div className="bg-row">
        <b>
          {e.type} · {e.date}
          {e.done ? " · Complete" : ""}
        </b>
        <div className="bg-inline bg-actions">
          {e.type === "Reminder" && (
            <button
              onClick={() =>
                save({
                  ...data,
                  entries: entries.map((x) =>
                    x === e ? { ...x, done: !e.done } : x,
                  ),
                })
              }
            >
              {e.done ? "Reopen" : "Complete"}
            </button>
          )}
          <button
            onClick={() =>
              confirm("Delete this entry?") &&
              save({ ...data, entries: entries.filter((x) => x !== e) })
            }
          >
            Delete
          </button>
        </div>
      </div>
      {e.photo && (
        <div className="bg-saved-view">
          <Image
            alt={"Saved view of " + b.name}
            width={260}
            height={260}
            unoptimized
            src={e.photo}
            loading="eager"
          />
          <ReviewGrid result={e.result} />
        </div>
      )}
      {e.width != null && (
        <p>
          {e.point} · {e.width} mm
        </p>
      )}
      {e.velocity && (
        <p>
          {e.velocity} km/s · rebound {e.rebound}
        </p>
      )}
      {e.cost != null && <p>₹{e.cost.toLocaleString("en-IN")}</p>}
      <strong>{result(e)}</strong>
      <p>{e.note}</p>
    </article>
  ));
  return (
    <section className="bg-studio">
      <div className="bg-row">
        <div>
          <span className="bg-kicker">India / Software only</span>
          <h1>Bridge workspace</h1>
        </div>
        <div className="bg-inline">
          <a href="/inspection-risk">Inspection evidence ↗</a>
          <a href="/portable">Portable screening ↗</a>
          <a href="/prediction#selector">Model selector ↗</a>
          <button onClick={() => window.print()}>
            <Printer />
            Print / PDF
          </button>
          <button className="bg-primary" onClick={() => move(5)}>
            <Plus />
            Add bridge
          </button>
        </div>
      </div>
      <div className="bg-tabs">
        {tabs.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              aria-pressed={tab === (i === 5 ? 7 : i)}
              onClick={() => move(i === 5 ? 7 : i)}
            >
              <Icon />
              {t}
            </button>
          );
        })}
      </div>
      {tab !== 1 && tab < 5 && (
        <div className="bg-row">
          <div>
            <select
              aria-label="Current bridge"
              className="bg-select"
              value={b.id}
              onChange={(e) => {
                searchLog("");
                set({ ...data, current: e.target.value });
                tell("");
              }}
            >
              {options}
            </select>
            <small>
              {b.region} · {b.source ? "Historical survey" : "User record"} ·{" "}
              {list.length} local entries
            </small>
          </div>
          <div className="bg-inline">
            <button onClick={() => move(6)}>
              {b.source ? "Make local copy" : "Edit bridge"}
            </button>
            {!b.source && (
              <button
                onClick={() =>
                  confirm("Delete this bridge and all its local entries?") &&
                  save(
                    {
                      current: initial.current,
                      bridges: bridges.filter((x) => x !== b),
                      entries: entries.filter((x) => x.bridge !== b.id),
                    },
                    0,
                  )
                }
              >
                Delete bridge
              </button>
            )}
          </div>
        </div>
      )}
      {msg && (
        <p className="bg-callout" role="status">
          {msg}
        </p>
      )}
      {tab === 0 && (
        <>
          <div className="bg-hero">
            <BridgeScene bridge={b} />
            <section className="bg-panel">
              <h3>Girder defect screening</h3>
              {s ? (
                <>
                  <div className="bg-inline">
                    <div
                      className="bg-dial"
                      style={{
                        background:
                          "conic-gradient(" +
                          (s.flag ? "#ea873e" : "#059f92") +
                          " " +
                          s.value * 360 +
                          "deg, var(--line) 0)",
                      }}
                    >
                      <strong>{pct(s.value)}</strong>
                    </div>
                    <div>
                      <b>{s.flag ? "Flagged for review" : "Below cutoff"}</b>
                      <small>50% flag threshold</small>
                    </div>
                  </div>
                </>
              ) : (
                <p>Construction year unknown. Score withheld.</p>
              )}
              <p>{info}</p>
              <details>
                <summary>How accurate is this score?</summary>
                <p>
                  At the 50% cutoff, the Studio model matched{" "}
                  {audit.geometry.studio.correct} of {audit.geometry.studio.n}{" "}
                  held-out inspection records. It raised{" "}
                  {audit.geometry.studio.fp} false alarms and missed{" "}
                  {audit.geometry.studio.fn} defects. Always flagging matched 18
                  of 31.
                </p>
                <p>
                  These retrospective cases include related bridges and
                  different inspection criteria. The percentage on the dial is
                  an uncalibrated score. No failure outcomes were tested.
                </p>
                <a href="/portable">Compare the separate geometry models ↗</a>
              </details>
              {s?.outside && (
                <p className="bg-warn">
                  Outside training range. Treat as extrapolation.
                </p>
              )}
              {b.source && (
                <div className="bg-callout">
                  <small>
                    Survey finding · {b.year} · {b.group}
                  </small>
                  <b>{b.finding}</b>
                  <a href={b.source} target="_blank" rel="noreferrer">
                    Open survey <ArrowUpRight />
                  </a>
                </div>
              )}
            </section>
          </div>
          <InspectionBrief bridge={b} entries={list} />
          <Outlook bridge={b} entries={list} key={b.id} />
          <div className="bg-stats">
            {[
              ["Built", b.built || "Unknown"],
              ["Assessment age", s ? s.age + " years" : "Unknown"],
              ["Length", b.length + " m"],
              ["Spans", b.spans],
              ["Mean span", (b.length / b.spans).toFixed(1) + " m"],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="bg-grid">
            <section className="bg-panel">
              <h3>What changes the score?</h3>
              {s && (
                <>
                  <p>
                    Change one input at a time. Differences are in percentage
                    points.
                  </p>
                  <div className="bg-row">
                    <span>One year younger</span>
                    <b>{(-100 * s.ageDelta).toFixed(2)} pp</b>
                  </div>
                  <div className="bg-row">
                    <span>10% longer mean span</span>
                    <b>{(100 * s.spanDelta).toFixed(2)} pp</b>
                  </div>
                </>
              )}
              <details>
                <summary>Model and validation</summary>
                <p>
                  The logistic model fitted on 20 records uses age and the
                  natural log of mean span. These associations cannot establish
                  cause. On the geographic check it matched 5 of 7 labels
                  (baseline 5). On separate checks it matched 7 of 9 labels
                  (baseline 7) and 7 of 7 (baseline 1). Samples are small and
                  the scores are uncalibrated.
                </p>
              </details>
              <a href="/prediction">View research evidence →</a>
            </section>
            <section className="bg-panel">
              <h3>Compare bridges</h3>
              <select
                aria-label="Compare with"
                value={c.id}
                onChange={(e) => compare(e.target.value)}
              >
                {options.filter((x) => x.key !== b.id)}
              </select>
              {[b, c].map((x) => (
                <div key={x.id}>
                  <div className="bg-row">
                    <span>
                      {x.name} · {x.year}
                    </span>
                    <b>{summary(x)}</b>
                  </div>
                  <progress max={1} value={score(x)?.value || 0} />
                </div>
              ))}
              <small>
                * Outside training range. Each score uses the displayed
                assessment year.
              </small>
            </section>
          </div>
          {upcoming.length > 0 && (
            <section className="bg-panel">
              <h3>Open reminders</h3>
              {upcoming.map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    set({ ...data, current: e.bridge });
                    move(3);
                  }}
                >
                  {e.date} · {bridges.find((x) => x.id === e.bridge)?.name} ·{" "}
                  {e.note}
                </button>
              ))}
            </section>
          )}
          <div className="bg-inline">
            <a href="#condition">Condition study ↓</a>
            <a href="#deck-study">Deck study ↓</a>
          </div>
        </>
      )}

      {tab === 1 && (
        <section className="bg-panel">
          <div className="bg-row">
            <h3>
              {visible.length} of {bridges.length} bridges
            </h3>
            <div className="bg-inline">
              <button onClick={() => toggle(!map)}>
                <MapPinned />
                {map ? "Hide map" : "Show map"}
              </button>
              <button
                disabled={!visible.length}
                onClick={() =>
                  csv(
                    "register.csv",
                    visible.map((x) => ({
                      bridge_id: x.id,
                      ...x,
                      girder_screen: summary(x),
                    })),
                  )
                }
              >
                Export register
              </button>
            </div>
          </div>
          <div className="bg-grid">
            <input
              placeholder="Search bridge, ID or region"
              aria-label="Search bridges"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Filter register"
              value={filter}
              onChange={(e) => limit(e.target.value)}
            >
              {["All", "Local", "Flagged", "Missing year"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {map && <SurveyMap items={visible} select={select} />}
          <small>
            Sorted by girder score · * Outside training range · Historical
            scores reflect the assessment year.
          </small>
          <div className="bg-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Bridge",
                    "Region",
                    "Year",
                    "Spans",
                    "Girder score",
                    "Entries",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <button onClick={() => select(x)}>{x.name}</button>
                    </td>
                    <td>{x.region}</td>
                    <td>{x.year}</td>
                    <td>{x.spans}</td>
                    <td>{summary(x)}</td>
                    <td>{entries.filter((e) => e.bridge === x.id).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {tab === 2 && <TestDesk key={b.id} b={b} data={data} add={add} />}
      {tab === 3 && (
        <div className="bg-grid">
          <section className="bg-panel">
            <h3>New entry</h3>
            <form
              key={b.id + type}
              onSubmit={async (e) => {
                e.preventDefault();
                const el = e.currentTarget,
                  f = new FormData(el);
                const point = String(f.get("point") || "").trim(),
                  width = f.get("width");
                if (!!point != !!width) {
                  tell(
                    "Enter both the crack location and width, or leave both empty.",
                  );
                  return;
                }
                if (
                  await add([
                    {
                      id: uid(),
                      type,
                      date: String(f.get("date")),
                      note: String(f.get("note")),
                      bridge: b.id,
                      point: point || undefined,
                      width: width ? Number(width) : undefined,
                      cost: f.get("cost") ? Number(f.get("cost")) : undefined,
                    },
                  ])
                )
                  el.reset();
              }}
            >
              <label>
                Record type
                <select value={type} onChange={(e) => kind(e.target.value)}>
                  {["Inspection", "Repair", "Reminder"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <input
                  required
                  type="date"
                  name="date"
                  max={type === "Reminder" ? undefined : today()}
                />
              </label>
              {type === "Inspection" && (
                <>
                  <label>
                    Crack location ID (optional)
                    <input
                      name="point"
                      maxLength={80}
                      placeholder="Pier 2 · north face · C1"
                    />
                  </label>
                  <label>
                    Measured width (mm)
                    <input
                      type="number"
                      name="width"
                      step="any"
                      min="0"
                      max="1000"
                    />
                  </label>
                  <small>
                    Use the same ID on each visit for the forecast in Overview.
                  </small>
                </>
              )}
              {type === "Repair" && (
                <label>
                  Cost (₹)
                  <input
                    name="cost"
                    type="number"
                    min="0"
                    step=".01"
                    max="100000000000"
                  />
                </label>
              )}
              <label>
                Notes
                <textarea name="note" required maxLength={1200} />
              </label>
              <button className="bg-primary" disabled={busy}>
                Save entry
              </button>
            </form>
            <button onClick={() => move(4)}>Add a photo</button>
          </section>
          <section className="bg-panel">
            <h3>History and gallery</h3>
            <p>
              Recorded repairs · ₹
              {list
                .reduce((a, x) => a + (x.cost || 0), 0)
                .toLocaleString("en-IN")}{" "}
              in logged costs
            </p>
            <button
              disabled={!list.length}
              onClick={() =>
                csv(
                  "logbook.csv",
                  list.map((x) => ({
                    ...x,
                    photo: x.photo ? "See local gallery" : "",
                    screen: result(x),
                  })),
                )
              }
            >
              Export log CSV
            </button>
            {list.length > 0 && (
              <label>
                Search this log
                <input
                  type="search"
                  value={logSearch}
                  onChange={(e) => searchLog(e.target.value)}
                  placeholder="Date, type, note or result"
                />
                <small>Exports and reports include the full log.</small>
              </label>
            )}
            {!list.length ? (
              <p>No local entries yet.</p>
            ) : matches.some(Boolean) ? (
              timeline.filter((_, i) => matches[i])
            ) : (
              <p role="status">
                No matching records.{" "}
                <button onClick={() => searchLog("")}>Clear search</button>
              </p>
            )}
          </section>
        </div>
      )}
      {tab === 4 && (
        <PhotoLab
          bridge={b}
          key={[b.id,b.length,b.spans].join(":")}
          save={async (photo, result, note) => {
            await add([
              {
                id: uid(),
                bridge: b.id,
                date: today(),
                type: "Photo",
                note,
                result,
                photo,
              },
            ]);
          }}
        />
      )}
      {tab === 7 && <Vault data={data} restore={(next) => save(next, 0)} />}
      {(tab === 5 || tab === 6) && (
        <section className="bg-panel">
          <h3>
            {tab === 5
              ? "Add bridge"
              : b.source
                ? "Copy survey to a local record"
                : "Edit bridge"}
          </h3>
          <form
            key={tab}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                edit = tab === 6 && !b.source;
              const x: Bridge = {
                id: edit ? b.id : uid(),
                name: String(f.get("name")).trim(),
                region: String(f.get("region")).trim(),
                year: Number(f.get("year")),
                built: Number(f.get("built")),
                length: Number(f.get("length")),
                spans: Number(f.get("spans")),
                lat: f.get("lat") ? Number(f.get("lat")) : undefined,
                lon: f.get("lon") ? Number(f.get("lon")) : undefined,
              };
              try {
                validateBridge(x);
                save(
                  {
                    ...data,
                    current: x.id,
                    bridges: edit
                      ? bridges.map((y) => (y === b ? x : y))
                      : [x, ...bridges],
                  },
                  0,
                );
              } catch (err) {
                tell(String(err));
              }
            }}
          >
            <div className="bg-grid">
              {Object.entries({
                name: "Bridge name",
                region: "State or region",
                year: "Assessment year",
                built: "Construction year",
                length: "Length (m)",
                spans: "Number of spans",
                lat: "Latitude (optional)",
                lon: "Longitude (optional)",
              }).map(([k, label], i) => (
                <label key={k}>
                  {label}
                  <input
                    name={k}
                    type={i < 2 ? "text" : "number"}
                    required={i < 6}
                    step="any"
                    defaultValue={tab === 6 ? (b[k as keyof Bridge] ?? "") : ""}
                  />
                </label>
              ))}
            </div>
            <div className="bg-inline">
              <button className="bg-primary" disabled={busy}>
                Save bridge
              </button>
              <button type="button" onClick={() => move(0)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      <small>
        Changes stay in this browser until you export or back up. Clearing site
        data removes them. Map tiles load from OpenStreetMap when requested.
      </small>
      <div className="bg-report">
        <h1>BridgeGuard ML · Inspection report</h1>
        <h2>
          {b.name} · {b.region} · {b.year}
        </h2>
        <p>
          Built {b.built || "unknown"} · {b.length} m · {b.spans} spans
        </p>
        <h3>Girder screening · {summary(b)}</h3>
        <p>{info} * Outside training range. Scores are uncalibrated.</p>
        <p>
          {b.finding} {b.source}
        </p>
        <InspectionBrief bridge={b} entries={list} print />
        <h2>Inspection history</h2>
        {list.some((e) => e.photo) && (
          <p>
            Outlined cells show where the classifier focused. Confirm each
            finding visually. The model assigns a damage type even on intact
            images.
          </p>
        )}
        {list.length ? timeline : <p>No local inspection entries.</p>}
        <p>
          BridgeGuard ML · Software screening only · Engineering review required
        </p>
      </div>
    </section>
  );
}
