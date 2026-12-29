import models from "./inspectionCalibration.json" with { type: "json" };
type Key = keyof typeof models;
export const columns =
  "study,site_id,bridge,country,inspection_date,age_years,length_m,spans,structure,label,source_ref";
function canonical(v: string) {
  return v
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}
const known = new Set(
  Object.values(models).flatMap((m) =>
    [...m.train, ...m.test, ...m.additional].flatMap((r) => [
      canonical(r.site),
      canonical(r.bridge),
    ]),
  ),
);
export function parseExternal(key: Key, rows: string[][]) {
  const [header, ...body] = rows;
  if (
    !header ||
    header.length !== 11 ||
    header.some((v, i) => v !== columns.split(",")[i])
  )
    throw Error("Use the original column names and order.");
  if (!body.length || body.length > 5000)
    throw Error("Supply 1 to 5,000 inspection records.");
  const ids = new Set<string>();
  const result = body.map((row, i) => {
    const [
      study,
      site,
      bridge,
      country,
      date,
      age,
      length,
      spans,
      structure,
      label,
      source,
    ] = row.map((v) => v.trim());
    function fail(msg: string): never {
      throw Error("Record " + (i + 1) + " · " + msg);
    }
    if (row.length !== 11 || row.some((v) => !v.trim()))
      fail("Complete every field.");
    if (study !== key || country !== "IN")
      fail("Expected " + key + " and country IN.");
    const keys = [canonical(site), canonical(bridge)];
    if (keys.some((x) => !x || known.has(x) || ids.has(x)))
      fail("Known, empty or repeated site or bridge identifier.");
    keys.forEach((x) => ids.add(x));
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      date.startsWith("0000") ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      Date.parse(date) > Date.now()
    )
      fail("Enter a valid inspection date in YYYY-MM-DD format.");
    if (
      !/^\d+$/.test(age) ||
      !Number.isSafeInteger(+age) ||
      +age > +date.slice(0, 4) ||
      !/^\d+(\.\d+)?$/.test(length) ||
      !Number.isFinite(+length) ||
      +length <= 0 ||
      !/^\d+$/.test(spans) ||
      +spans < 1 ||
      !Number.isSafeInteger(+spans)
    )
      fail("Check age, length and span count.");
    if (
      !Object.hasOwn(models[key].counts, structure) ||
      !/^[01]$/.test(label) ||
      /^(unknown|n\/a|na|none|-)$/i.test(source)
    )
      fail("Check structural form, binary label and evidence reference.");
    return {
      site,
      bridge,
      date,
      age: +age,
      length: +length,
      spans: +spans,
      structure,
      label: +label,
      source,
    };
  });
  if (new Set(result.map((r) => r.label)).size !== 2)
    throw Error(
      "Include verified positive and negative findings before comparing performance.",
    );
  return result;
}
