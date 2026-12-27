import inventory from "@/lib/girderStudy.json";
import checks from "@/lib/fieldChecks.json";
import { deckScore } from "@/lib/deckScore";
import locations from "./surveyLocations.json";
import Papa from "papaparse";

export type Bridge = {
  id: string;
  name: string;
  region: string;
  built: number | null;
  year: number;
  length: number;
  spans: number;
  lat?: number;
  lon?: number;
  source?: string;
  finding?: string;
  group?: string;
};
export type Entry = {
  id: string;
  bridge: string;
  date: string;
  type: string;
  note: string;
  velocity?: number;
  rebound?: number;
  photo?: string;
  result?: string;
  cost?: number;
  done?: boolean;
  width?: number;
  point?: string;
};
export type Workspace = {
  bridges: Bridge[];
  entries: Entry[];
  current: string;
};
const coords: Record<string, number[]> = locations;
export const seeds: Bridge[] = inventory.records.map((r) => ({
  id: "jica-" + r.bridge,
  name: r.bridge,
  region: r.region,
  year: r.year,
  built: r.built,
  length: r.length_m,
  spans: r.spans,
  lat: coords[r.bridge]?.[0],
  lon: coords[r.bridge]?.[1],
  group: r.cohort,
  source:
    "https://openjicareport.jica.go.jp/pdf/" +
    (r.year === 2013 ? "12150884_02" : "12288031_01") +
    ".pdf#page=" +
    r.inspection_page,
  finding: r.finding,
}));
export const model = checks.inventory.previous;
export const initial: Workspace = {
  bridges: seeds,
  current: "jica-Man Khad",
  entries: [],
};
export const uid = () => crypto.randomUUID();
export function score(b: Bridge) {
  if (!b.built || b.built >= b.year || b.length <= 0 || b.spans <= 0)
    return null;
  const age = b.year - b.built,
    span = b.length / b.spans;
  const [a, s] = model.weights;
  const risk = (years: number, metres: number) =>
    1 / (1 + Math.exp(-model.intercept - a * years - s * Math.log(metres)));
  const value = risk(age, span);
  return {
    value,
    age,
    span,
    flag: value >= 0.5,
    outside: age < 16 || age > 83 || span < 11.7 || span > 119.43,
    ageDelta: value - risk(age - 1, span),
    spanDelta: risk(age, span * 1.1) - value,
  };
}
export const pct = (p: number) =>
  p >= 0.9995 ? ">99.9%" : p < 0.0005 ? "<0.1%" : (100 * p).toFixed(1) + "%";
export const deck = (e: Entry) =>
  e.velocity && e.rebound ? deckScore(e.velocity, e.rebound) : null;
export function validDeck(v: number, h: number) {
  return (
    Number.isFinite(v) &&
    v >= 0.988 &&
    v <= 3.632 &&
    Number.isFinite(h) &&
    h >= 28 &&
    h <= 58
  );
}
export function download(
  name: string,
  body: string,
  type = "text/csv;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const csv = (name: string, rows: object[]) =>
  download(name, "\uFEFF" + Papa.unparse(rows, { escapeFormulae: true }));
export function validateBridge(b: Bridge) {
  if (
    !b.name.trim() ||
    !b.region.trim() ||
    b.name.length > 90 ||
    b.region.length > 80
  )
    throw Error("Enter a bridge name and region.");
  if (
    !Number.isInteger(b.year) ||
    b.year < 1800 ||
    b.year > new Date().getFullYear() ||
    !Number.isInteger(b.built) ||
    !b.built ||
    b.built < 1600 ||
    b.built >= b.year
  )
    throw Error(
      "Construction must precede the assessment year. Future years are unsupported.",
    );
  if (
    !Number.isFinite(b.length) ||
    b.length <= 0 ||
    b.length > 100000 ||
    !Number.isInteger(b.spans) ||
    b.spans < 1 ||
    b.spans > 5000
  )
    throw Error("Check the length in metres and the whole number of spans.");
  if (b.lat !== undefined || b.lon !== undefined) {
    if (
      !Number.isFinite(b.lat) ||
      !Number.isFinite(b.lon) ||
      b.lat! < 6 ||
      b.lat! > 38 ||
      b.lon! < 68 ||
      b.lon! > 98
    )
      throw Error(
        "Enter both coordinates within the Indian survey region or leave both blank.",
      );
  }
}
export const template = "bridge_id,date,velocity_km_s,rebound,note";
export function parseTests(raw: string, bridges: Bridge[]) {
  const parsed = Papa.parse<Record<string, string>>(raw, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (s) => s.trim().toLowerCase(),
  });
  if (
    parsed.errors.length ||
    !parsed.data.length ||
    parsed.data.length > 500 ||
    !template
      .split(",")
      .slice(0, 4)
      .every((k) => parsed.meta.fields?.includes(k))
  )
    throw Error("Use the template with 1–500 valid rows.");
  const seen = new Set<string>();
  return parsed.data.map((r, i) => {
    const id = r.bridge_id.trim(),
      date = r.date.trim(),
      v = Number(r.velocity_km_s),
      h = Number(r.rebound);
    const key = JSON.stringify([id, date, v, h]);
    if (
      !bridges.some((b) => b.id === id) ||
      !validDeck(v, h) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      Date.parse(date) > Date.now() ||
      seen.has(key) ||
      (r.note || "").length > 1200
    )
      throw Error(
        "Check bridge ID, date, duplicates and measurement ranges at row " +
          (i + 2) +
          ".",
      );
    seen.add(key);
    return {
      id: uid(),
      bridge: id,
      date,
      type: "Deck test",
      velocity: v,
      rebound: h,
      note: r.note || "",
    };
  });
}
export function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("bridgeguard-workspace", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("workspace");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export function storage(
  db: IDBDatabase,
  value?: Workspace,
): Promise<Workspace | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspace", value ? "readwrite" : "readonly"),
      s = tx.objectStore("workspace");
    const req = value ? s.put(value, "records") : s.get("records");
    tx.oncomplete = () => resolve(value || req.result);
    tx.onabort = () => reject(tx.error);
  });
}
