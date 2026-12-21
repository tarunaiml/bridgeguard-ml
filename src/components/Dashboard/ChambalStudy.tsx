import study from "@/lib/chambalStudy.json";

export function ChambalStudy() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-950">Chambal Railway Bridge · India</h2>
        <span className="rounded-md bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
          Research only · One bridge
        </span>
      </header>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        Field investigators identified cracks on P-6 and used P-7 for comparison.
        The labels below come from their inspection.
      </p>
      <div className="my-5 grid gap-4 sm:grid-cols-2">
        {study.cases.map(pier => (
          <div key={pier.pier} className="rounded-xl bg-slate-50 p-4">
            <h3 className="font-medium text-slate-700">{pier.pier} · {pier.condition}</h3>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
              {pier.longitudinal.toFixed(2)} Hz
            </p>
            <p className="text-xs text-slate-600">Longitudinal mode</p>
            <p className="mt-3 text-xs text-slate-600">
              Transverse modes · {pier.transverse.map(x => x.toFixed(2)).join(" / ")} Hz
            </p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-6 text-slate-700">
        P-6 measured {Math.abs(study.change_pct[0]).toFixed(2)}% lower along the bridge.
        All four transverse frequencies matched at the reported precision.
        This difference does not measure damage severity.
      </p>
      <details className="mt-4 text-sm text-slate-700">
        <summary className="cursor-pointer font-semibold">Why there is no accuracy score</summary>
        <p className="mt-2 leading-6">
          A decision tree fitted to these two piers separated them by longitudinal frequency.
          With one example per class, no independent bridge remains for testing.
          The dashboard keeps this experiment separate from live predictions.
        </p>
      </details>
      <a href={study.source} className="mt-4 inline-block text-sm font-medium text-blue-700 underline">
        Ghosh et al. (2025) · Field measurements, tables 3 and 4
      </a>
    </section>
  );
}
