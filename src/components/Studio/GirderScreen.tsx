import { drivers, signed, type Screen } from "@/lib/fusion";

export function GirderScreen({ result }: { result: Screen }) {
  return (
    <div className="bg-fusion" aria-live="polite">
      <div className="bg-row">
        <strong>Combined score {result.score.toFixed(3)}</strong>
        <span>{result.score >= 0.5 ? "Above or at" : "Below"} study cutoff 0.500</span>
      </div>
      <p>Starting score {result.reference.toFixed(3)} at the training averages</p>
      {drivers.map((name, i) => {
        const delta = result.effects[i];
        const size = Math.abs(delta) * 50 + "%";
        return (
          <div className="bg-driver" key={name}>
            <span>{name}</span>
            <span aria-hidden="true" className="bg-track">
              <i style={{ width: size, ...(delta >= 0 ? { left: "50%" } : { right: "50%" }) }} />
            </span>
            <b>{signed(delta)}</b>
          </div>
        );
      })}
      <small>Each change shows how an input moved the score from its reference, averaged over all input orders. These shifts describe the model only.</small>
      {result.outside && <p className="bg-warn">Outside training range. Training covered 5–21 spans with a mean span of 12.2–73.5 m.</p>}
      <p>Manual review required. The score does not estimate failure probability or clear a bridge for use.</p>
    </div>
  );
}
