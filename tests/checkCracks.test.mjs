import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fields, checkRecords } from "../src/lib/checkCracks.ts";
const one =
  "mock1,unit,IN,train,2000-01-01,2000-05-01,1,1,yes,yes,2001-05-01,stable,mock,mock,mock,point,gauge,2000-01-01,2001-05-01".split(
    ",",
  );
test("template matches checker", () => {
  assert.equal(
    fields.join(","),
    readFileSync("public/untreated-followup.csv", "utf8").trim(),
  );
  assert.throws(() => checkRecords([fields]));
});
test("repeated bridges excluded in both cohorts", () => {
  const r = checkRecords([
    fields,
    one,
    one.with(0, " MOCK1 ").with(3, "external"),
  ]);
  assert.ok(r.checks.every((x) => x.issues.includes("Repeated")));
});
test("require valid calendar, repair coverage and outcome", () => {
  for (const [i, v] of [
    [4, "2000-02-30"],
    [6, "NaN"],
    [8, "no"],
    [10, "2001-08-01"],
    [11, "unknown"],
    [15, ""],
    [17, "2000-01-02"],
    [18, "2001-04-30"],
  ])
    assert.ok(checkRecords([fields, one.with(i, v)]).checks[0].issues);
});
test("format eligibility needs two classes in all cohorts", () => {
  let rows = ["train", "calibrate", "external"].flatMap((k) =>
    ["stable", "worse"].map((v) =>
      one
        .with(0, k + v)
        .with(3, k)
        .with(11, v),
    ),
  );
  assert.equal(checkRecords([fields, ...rows]).blocked, false);
  assert.equal(checkRecords([fields, ...rows.slice(1)]).blocked, true);
});
