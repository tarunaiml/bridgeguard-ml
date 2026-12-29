import { useState } from "react";
import Papa from "papaparse";
import { columns, parseExternal } from "@/lib/externalReview";
import { calibrated, type Study } from "@/lib/inspectionRisk";
import { support, summarize } from "@/lib/research";
import models from "@/lib/inspectionCalibration.json";
import { download, csv } from "@/components/Studio/field";

function evaluate(id: Study, table: string[][]) {
  const rows = parseExternal(id, table).map((r) => {
    const p = calibrated(id, r.age, r.length, r.spans, r.structure);
    return {
      ...r,
      study: id,
      probability: p.probability,
      outside: p.outside,
      review: support(p.outside, p.trainingExamples, false).join(" / "),
      baseline: models[id].baseline,
    };
  });
  return { rows, score: summarize(rows, models[id].baseline, 0.5) };
}
export default function External({ id }: { id: Study }) {
  const [result, set] = useState<ReturnType<typeof evaluate> | null>(null);
  const [error, warn] = useState("");
  async function load(f: File) {
    set(null);
    warn("");
    try {
      if (f.size > 2000000) throw Error("Choose a CSV under 2 MB.");
      const parsed = Papa.parse<string[]>(await f.text(), {
        delimiter: ",",
        skipEmptyLines: "greedy",
      });
      if (parsed.errors.length)
        throw Error("Check CSV delimiters and quoting.");
      set(evaluate(id, parsed.data));
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not read the file.");
    }
  }
  return (
    <section className="bg-panel">
      <h3>Test a new inspection cohort</h3>
      <p>
        Use one Indian bridge per site. Run the frozen model locally in this
        browser at a fixed 50% threshold. Nothing is uploaded or used to train a
        model. Include all eligible sites regardless of score.
      </p>
      <details>
        <summary>Column guide and independence checks</summary>
        <p>
          Set study to <b>{id}</b>, country to IN and structure to{" "}
          {Object.keys(models[id].counts).join(" / ")}. Use canonical site IDs,
          inspection date YYYY-MM-DD, whole years of age, total length in metres
          and positive integer spans. Use a source page or report ID.
        </p>
        <p>
          Label 1 means{" "}
          {id === "defect"
            ? "a documented material girder defect"
            : "documented superstructure deterioration at inspection"}
          . Label 0 requires a verified negative. Omit unknown outcomes. The
          checker rejects matching IDs and names from the calibration bundle.
          Manually check aliases, shared corridors, label definitions and source
          independence before claiming external validation.
        </p>
      </details>
      <div className="bg-inline">
        <button
          onClick={() => download("inspection-cohort.csv", columns + "\n")}
        >
          Download template
        </button>
        <label>
          Local inspection CSV
          <input
            type="file"
            accept=".csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void load(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div aria-live="polite">
          <b>
            {result.score.n} sites · Brier {result.score.brier?.toFixed(3)} ·
            constant {result.score.constant?.toFixed(3)}
          </b>
          <p>
            {result.score.fp} false alarms · {result.score.fn} misses ·{" "}
            {result.rows.filter((r) => r.review).length} flagged for review. All
            rows count in these retrospective metrics. Evidence quality requires
            manual review.
          </p>
          <div className="bg-inline">
            <button onClick={() => csv(id + "-external.csv", result.rows)}>
              Export audit CSV
            </button>
            <button onClick={() => set(null)}>Clear results</button>
          </div>
        </div>
      )}
    </section>
  );
}
