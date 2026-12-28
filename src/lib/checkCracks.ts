export const fields =
  "site_id,component_id,country,split,first_date,second_date,width1_mm,width2_mm,same_location_method,untreated_through_assessment,assessment_date,engineer_change,measurement_source,repair_log_source,assessment_source,crack_id,measurement_method,repair_log_start,repair_log_end".split(
    ",",
  );
const cohorts = ["train", "calibrate", "external"];
function day(s: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(s) || s.startsWith("0000")) return NaN;
  const d = Date.parse(s + "T00:00:00Z");
  return Number.isFinite(d) && new Date(d).toISOString().slice(0, 10) === s
    ? d / 86400000
    : NaN;
}
export function checkRecords(table: string[][]) {
  const [header, ...body] = table;
  if (
    !header ||
    header.length !== fields.length ||
    fields.some((k, i) => header[i] !== k)
  )
    throw Error("Use the current template with its original column order.");
  if (!body.length) throw Error("The template has no inspection rows.");
  const ids = body.map((r) =>
    (r[0] || "").trim().replace(/\s+/g, " ").toLowerCase(),
  );
  const seen = new Set<string>(),
    duplicates = new Set<string>();
  ids.forEach((id) => {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  });
  const checks = body.map((r, i) => {
    const errors: string[] = [];
    const row = Object.fromEntries(fields.map((k, j) => [k, r[j] || ""]));
    if (r.length !== fields.length) errors.push("Wrong column count");
    const missing = fields.filter((k) =>
      /^(unknown|n\/a|na|none|-)?$/i.test(row[k].trim()),
    );
    if (missing.length) errors.push("Missing " + missing.join(", "));
    if (duplicates.has(ids[i])) errors.push("Repeated bridge site");
    if (row.country !== "IN" || !cohorts.includes(row.split))
      errors.push("Check country and split");
    if (
      row.same_location_method !== "yes" ||
      row.untreated_through_assessment !== "yes"
    )
      errors.push("Unverified measurement method, location or repair status");
    if (!["stable", "worse"].includes(row.engineer_change))
      errors.push("Missing engineer outcome");
    const [a, b, c, start, end] = [
      row.first_date,
      row.second_date,
      row.assessment_date,
      row.repair_log_start,
      row.repair_log_end,
    ].map(day);
    if (![a, b, c, start, end].every(Number.isFinite))
      errors.push("Invalid calendar date");
    else {
      if (b <= a || c - b < 335 || c - b > 395)
        errors.push("Check visit order and one-year window");
      if (start > a || end < c) errors.push("Incomplete repair-log coverage");
    }
    if (
      [row.width1_mm, row.width2_mm].some(
        (w) => !/^\d+(\.\d+)?$/.test(w) || !Number.isFinite(Number(w)),
      ) ||
      !Number.isFinite(((+row.width2_mm - +row.width1_mm) * 365) / (b - a))
    )
      errors.push("Check widths and measurement interval");
    return {
      record: i + 1,
      site: row.site_id,
      split: row.split,
      outcome: row.engineer_change,
      issues: errors.join(" · "),
    };
  });
  const missing = cohorts.flatMap((k) =>
    ["stable", "worse"]
      .filter(
        (v) =>
          !checks.some((r) => !r.issues && r.split === k && r.outcome === v),
      )
      .map((v) => k + " / " + v),
  );
  return {
    checks,
    missing,
    blocked: checks.some((r) => r.issues) || !!missing.length,
  };
}
