import study from "@/lib/fieldChecks.json";

const { previous, expanded } = study.inventory;
const photos = study.visual.cases;
const damaged = photos.filter(r => r.label !== "no visible distress");
const controls = photos.filter(r => r.label === "no visible distress");
const rows = previous.cases.filter(r => r.target !== null);
const source = "https://openjicareport.jica.go.jp/pdf/12309035_01.pdf";
const delhi = "https://delhiassembly.delhi.gov.in/sites/default/files/dlas/question/us-134-20220328.pdf";

export function FieldChecks() {
  return (
    <section id="field-checks" className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 shadow-sm sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">New reports · Independent of fitting</p>
      <h2 className="mt-2 text-xl font-semibold text-slate-950">How did the models handle new sites?</h2>
      <div className="my-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-5">
          <h3 className="font-semibold text-slate-900">Girder screening</h3>
          <p className="my-2 text-2xl font-semibold tabular-nums">{previous.results.new.correct} / {rows.length} reports matched</p>
          <p>Always flagging a defect matched {previous.results.new.baseline}. Always clearing matched {rows.filter(r => !r.target).length}. Only one report had a clear positive. Six said no major girder damage, which can still include minor defects.</p>
          <p className="mt-3">Adding two Vadodara sites to training reduced matches to {expanded.results.new.correct} of {rows.length}. We retained the 20-structure model. It still ties the majority baseline on both earlier tests.</p>
        </div>
        <div className="rounded-xl bg-amber-50 p-5 text-amber-950">
          <h3 className="font-semibold">Nand Nagri flyover · Delhi</h3>
          <p className="my-2 text-2xl font-semibold tabular-nums">{controls.length} / {controls.length} false damage calls</p>
          <p>The photo model must choose crack or concrete loss. It matched {damaged.filter(r => r.label === r.forced).length} of {damaged.length} damaged views. All four visually intact controls show abutments or piers on the same flyover.</p>
          <p className="mt-3">A trial similarity filter withheld {controls.filter(r => !r.accepted).length} control calls and {damaged.filter(r => !r.accepted).length} genuine damage cases. It remains disabled. Only use the classifier after damage has been confirmed.</p>
        </div>
      </div>
      <details>
        <summary className="cursor-pointer font-semibold text-slate-900">Inspect the girder records and formula</summary>
        <p className="my-3">The fitted logistic regression uses z = {previous.intercept.toFixed(4)} + {previous.weights[0].toFixed(4)} × age in years − {Math.abs(previous.weights[1]).toFixed(4)} × ln(mean span in metres). The score is 1 / (1 + exp(−z)). Scores of 0.5 or higher flag a reported defect. This score cannot estimate failure probability.</p>
        <p>Mean span is total length divided by span count. We used the 2018 report year as a proxy for the six northeastern records and 2016 for the Varsova crack. Moving the reference dates back three years leaves all seven decisions unchanged. Rongnabak and Mason had ambiguous deterioration descriptions and were excluded from accuracy.</p>
        <div className="my-3 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left tabular-nums">
            <thead><tr>{["Bridge","Age","Mean span","Report","Retained","Retrained"].map(t => <th key={t} className="p-2">{t}</th>)}</tr></thead>
            <tbody>{previous.cases.map((r,i) => <tr key={r.bridge} className="border-t border-slate-200">
              <th className="p-2 font-medium">{r.bridge}</th><td className="p-2">{r.age} yr</td><td className="p-2">{r.meanSpan.toFixed(1)} m</td>
              <td className="p-2">{r.target === null ? "Excluded" : r.target ? "Cracking" : "No major damage"}</td>
              {[r.score,expanded.cases[i].score].map((v,j) => <td className="p-2" key={j}>{v.toFixed(3)} · {v >= .5 ? "Flag" : "No flag"}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <p className="flex flex-wrap gap-4 text-blue-700 underline">
          <a href={source}>JICA tables 7.3-21 and 8.3-11</a>
          <a href="https://irc.nic.in/admnis/admin/showimg.aspx?ID=691#page=19">Varsova · IRC paper 673</a>
          <a href="https://openjicareport.jica.go.jp/pdf/12288031_01.pdf#page=97">Vadodara · pages 97–100</a>
        </p>
      </details>
      <details className="mt-3 border-t border-slate-200 pt-3">
        <summary className="cursor-pointer font-semibold text-slate-900">Inspect the eight photo decisions</summary>
        <p className="my-3">MobileNetV2 turns each image into 1,280 numbers. A logistic classifier uses the average normalized vector within each group to choose crack at 0.55 or above and concrete loss below. These new cases each use one photo. The girder model uses inventory data and cannot process photos.</p>
        {photos.map(r => <div key={r.photo} className="grid grid-cols-3 gap-2 border-t border-slate-100 py-2">
          <a className="text-blue-700 underline" href={delhi+"#page="+(r.photo.startsWith("31") ? 32 : r.photo.startsWith("3") && r.photo.length > 1 ? 34 : Number(r.photo) <= 2 ? 11 : 12)}>Photo {r.photo}</a>
          <span>{r.label}</span><span>Called {r.forced}</span>
        </div>)}
      </details>
    </section>
  );
}
