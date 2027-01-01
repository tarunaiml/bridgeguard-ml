"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, ScanLine } from "lucide-react";
import { focusAreas, photoReview } from "@/lib/photoReview";
import { pct, type Bridge } from "./field";
import { screenGirder, screeningNote, type Screen } from "@/lib/fusion";
import { GirderScreen } from "./GirderScreen";

type Output = { data: Float32Array };
type Session = {
  inputNames: string[];
  outputNames: string[];
  run: (args: Record<string, unknown>) => Promise<Record<string, Output>>;
};
type Ort = {
  Tensor: new (type: string, data: Float32Array, shape: number[]) => unknown;
  env: { wasm: { numThreads: number; wasmPaths: string } };
  InferenceSession: { create: (url: string, opts: object) => Promise<Session> };
};
let ready: Promise<{ net: Session; ort: Ort }> | undefined;
async function load() {
  const win = window as Window & { ort?: Ort };
  if (!win.ort)
    await new Promise<void>((ok, no) => {
      const script = document.createElement("script");
      script.src = "/vision/ort.wasm.min.js";
      script.onload = () => ok();
      script.onerror = no;
      document.head.append(script);
    });
  const ort = win.ort!;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = "/vision/";
  const net = await ort.InferenceSession.create("/vision/regions.onnx", {
    executionProviders: ["wasm"],
  });
  return { net, ort };
}
async function encode(canvas: HTMLCanvasElement) {
  const rgb = canvas.getContext("2d")!.getImageData(0, 0, 224, 224).data;
  const n = 224 * 224,
    x = new Float32Array(n * 3);
  let avg = 0,
    sq = 0;
  for (let i = 0; i < n; i++) {
    const y = (rgb[4 * i] + rgb[4 * i + 1] + rgb[4 * i + 2]) / 3;
    avg += y;
    sq += y * y;
    for (let k = 0; k < 3; k++)
      x[k * n + i] =
        (rgb[4 * i + k] / 255 - [0.485, 0.456, 0.406][k]) /
        [0.229, 0.224, 0.225][k];
  }
  if (sq / n - (avg / n) ** 2 < 16)
    throw Error("Too little contrast. Try a clearer photograph.");
  const { net, ort } = await (ready ??= load());
  const tensor = new ort.Tensor("float32", x, [1, 3, 224, 224]);
  const outputs = await net.run({ [net.inputNames[0]]: tensor });
  return outputs;
}

async function infer(canvas: HTMLCanvasElement) {
  const [outputs, { default: study }] = await Promise.all([
    encode(canvas),
    import("@/lib/upgradeStudy.json"),
  ]);
  const z = outputs["472"].data,
    spatial = outputs["463"].data;
  const norm = Math.hypot(...z),
    m = study.photo;
  if (!norm || z.length !== m.weights.length)
    throw Error("Feature dimension mismatch.");
  const logit = m.weights.reduce(
    (sum, w, i) => sum + (w * z[i]) / norm,
    m.intercept,
  );
  const p = 1 / (1 + Math.exp(-logit));
  // Linear head over global average pooling. Each cell contributes to the
  // same logit as the original classifier, before the intercept.
  const sign = p >= m.threshold ? 1 : -1;
  const cells = Array.from({ length: 49 }, (_, i) =>
    m.weights.reduce(
      (a, w, k) => a + (sign * w * spatial[49 * k + i]) / norm,
      0,
    ),
  );
  const peak = Math.max(...cells);
  if (!Number.isFinite(p) || !Number.isFinite(peak))
    throw Error("Invalid photo output.");
  const label =
    (p >= m.threshold ? "Crack" : "Concrete loss") +
    " · crack score " +
    pct(p) +
    " · cutoff " +
    pct(m.threshold);
  return {
    label,
    score: p,
    crack: p >= m.threshold,
    threshold: m.threshold,
    cells: cells.map((v) => (peak > 0 ? Math.max(0, v / peak) : 0)),
  };
}

export function PhotoLab({
  save, bridge,
}: {
  bridge: Bridge;
  save: (photo: string, result: string, note: string) => Promise<void>;
}) {
  const [image, set] = useState<ImageBitmap>(),
    [busy, run] = useState(false),
    [confirmed, confirm] = useState(false),
    [result, show] = useState(""),
    [error, fail] = useState(""),
    [note, annotate] = useState("");
  const [cells, map] = useState<number[]>([]);
  const [crop, adjust] = useState([1, 50, 50]);
  const [overlay, toggle] = useState(true);
  const areas = focusAreas(cells);
  const [screen, setScreen] = useState<Screen>();
  async function reviewBridge() {
    if (!image || busy) return;
    setScreen(undefined);
    fail("");
    run(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 224;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, 224, 224);
      const [outputs, {default: model}] = await Promise.all([
        encode(canvas), import("@/lib/fusionModel.json"),
      ]);
      setScreen(screenGirder(model, outputs["472"].data, bridge.length, bridge.spans));
    } catch (err) {
      ready = undefined;
      fail(err instanceof Error ? err.message : "Screen unavailable.");
    } finally {
      run(false);
    }
  }
  async function classify() {
    run(true);
    fail("");
    map([]);
    show("");
    toggle(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 224;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(preview.current!, 0, 0, 224, 224);
      const first = await infer(canvas);
      ctx.setTransform(-1, 0, 0, 1, 224, 0);
      ctx.drawImage(preview.current!, 0, 0, 224, 224);
      const flipped = await infer(canvas);
      const same = first.crack === flipped.crack;
      const review = photoReview(first.cells, flipped.cells, same);
      const margin = Math.abs(first.score - first.threshold) * 100;
      show(
        first.label +
          " · " +
          margin.toFixed(1) +
          " pp from cutoff · mirrored score " +
          pct(flipped.score) +
          (same
            ? " · Both views agree"
            : " · Views disagree — review manually") +
          " · Review cells " +
          (review.areas.map((a) => a.id).join(", ") || "none") +
          " · Crop " +
          crop[0] +
          "× (" +
          crop[1] +
          "%, " +
          crop[2] +
          "%)",
      );
      map(review.cells);
    } catch (err) {
      ready = undefined;
      fail(
        err instanceof Error
          ? err.message
          : "Model unavailable. Retry with a network connection.",
      );
    } finally {
      run(false);
    }
  }
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!image || !preview.current) return;
    const canvas = preview.current,
      ctx = canvas.getContext("2d")!;
    const w = image.width / crop[0],
      h = image.height / crop[0];
    canvas.width = Math.round((880 * w) / Math.max(w, h));
    canvas.height = Math.round((880 * h) / Math.max(w, h));
    ctx.drawImage(
      image,
      ((image.width - w) * crop[1]) / 100,
      ((image.height - h) * crop[2]) / 100,
      w,
      h,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }, [image, crop]);
  useEffect(() => () => image?.close(), [image]);
  async function upload(file?: File) {
    if (!file) return;
    setScreen(undefined);
    set(undefined);
    run(true);
    fail("");
    show("");
    map([]);
    confirm(false);
    annotate("");
    set(undefined);
    adjust([1, 50, 50]);
    try {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 10 * 1024 * 1024
      )
        throw Error();
      const bitmap = await createImageBitmap(file);
      if (
        Math.min(bitmap.width, bitmap.height) < 96 ||
        bitmap.width * bitmap.height > 32000000 ||
        Math.max(bitmap.width, bitmap.height) >
          6 * Math.min(bitmap.width, bitmap.height)
      ) {
        bitmap.close();
        throw Error();
      }
      set(bitmap);
    } catch {
      fail(
        "Choose a readable JPEG, PNG or WebP, 96 px minimum per side, up to 10 MB and 32 MP.",
      );
    } finally {
      run(false);
    }
  }
  return (
    <div className="bg-grid">
      <div className="bg-panel">
        <h3>
          <ImagePlus /> Add an inspection photo
        </h3>
        <p>
          Processed on this device. Save a view to the bridge record or select a
          region to classify.
        </p>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => upload(e.target.files?.[0])}
        />
        <div style={{ position: "relative", maxWidth: 480 }} hidden={!image}>
          <canvas
            ref={preview}
            className="bg-photo"
            style={{ display: "block" }}
          />
          {overlay && cells.length > 0 && (
            <div
              aria-label="Class activation map"
              style={{
                position: "absolute",
                inset: 0,
                display: "grid",
                gridTemplateColumns: "repeat(7,1fr)",
                gridTemplateRows: "repeat(7,1fr)",
              }}
            >
              {cells.map((v, i) => (
                <span
                  title={
                    String.fromCharCode(65 + (i % 7)) + (1 + Math.floor(i / 7))
                  }
                  key={i}
                  style={{
                    background: "rgba(255,92,0," + v * 0.55 + ")",
                    border: areas.some((a) => a.x + 7 * a.y === i)
                      ? "2px solid #fef08a"
                      : "1px solid #ffffff22",
                    color: "white",
                    fontWeight: 800,
                    fontSize: 12,
                    textShadow: "0 1px 3px black",
                    overflow: "hidden",
                  }}
                >
                  {areas.find((a) => a.x + 7 * a.y === i)?.id}
                </span>
              ))}
            </div>
          )}
        </div>
        {cells.length > 0 && (
          <>
            <button type="button" onClick={() => toggle(!overlay)}>
              {overlay ? "Show clean photo" : "Show review cells"}
            </button>
            <small>
              Orange shows model support. Outlines mark up to three separated
              peaks on a 7 × 7 grid. Columns A–G run left to right, rows 1–7 top
              to bottom. These cues cannot measure cracks. The gallery stores
              the clean crop and review coordinates.
            </small>
          </>
        )}
        {image &&
          ["Zoom", "Horizontal position", "Vertical position"].map(
            (label, i) => (
              <label key={label}>
                {label}
                <input
                  type="range"
                  min={i ? 0 : 1}
                  max={
                    i
                      ? 100
                      : Math.min(4, Math.min(image.width, image.height) / 96)
                  }
                  step={i ? 1 : 0.1}
                  disabled={busy}
                  value={crop[i]}
                  onChange={(e) => {
                    setScreen(undefined);
                    confirm(false);
                    adjust(crop.map((v, k) => (i === k ? +e.target.value : v)));
                    show("");
                    map([]);
                  }}
                />
              </label>
            ),
          )}
        <hr />
        <span className="bg-kicker">Research only · Concrete girders</span>
        <h3>Photo + inspection record</h3>
        <p>{bridge.name} · {bridge.length} m · {bridge.spans} spans</p>
        <p>Use a side or underside view of this concrete bridge. The model screens for a recorded girder defect across the bridge. It uses the full photo, length and span count.</p>
        <p className="bg-warn">It flagged all three comparison sites with no recorded girder defect. Do not use this score to make safety decisions.</p>
        <button disabled={!image || busy || crop[0] !== 1} onClick={reviewBridge}>
          Run multimodal screen
        </button>
        {crop[0] !== 1 && <small>Return zoom to 1× to screen the full photo.</small>}
        {screen && <GirderScreen result={screen} />}
        <a href="/research#multimodal">See held-out bridges and model comparisons ↗</a>
      </div>
      <div className="bg-panel">
        <h3>
          <ScanLine /> Damage type
        </h3>
        <p className="bg-warn">
          Use only for confirmed concrete damage. The model assigned damage to
          all four intact Delhi controls. It cannot establish whether a bridge
          is safe.
        </p>
        <label className="bg-inline">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy || !image}
            onChange={(e) => {
              confirm(e.target.checked);
              if (e.target.checked) void classify();
              show("");
              map([]);
            }}
          />
          I can see cracking or concrete loss in this region. Check to analyse
          automatically.
        </label>
        <button
          className="bg-primary"
          disabled={busy || !confirmed || !image}
          onClick={classify}
        >
          {busy ? "Processing…" : "Classify this region"}
        </button>
        {result && (
          <>
            <p role="status" className="bg-callout">
              {result}
            </p>
            <small>
              Scores reflect the two damage types. We compare the crop with its
              mirror and combine maps only when the labels agree. Agreement does
              not establish accuracy.
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <label>
          Inspection notes
          <textarea
            maxLength={1200}
            value={note}
            onChange={(e) => annotate(e.target.value)}
          />
        </label>
        <button
          disabled={!image || busy}
          onClick={async () => {
            run(true);
            try {
              await save(
                preview.current!.toDataURL("image/jpeg", 0.86),
                [result, screen && screeningNote(screen, bridge.length, bridge.spans)].filter(Boolean).join(" · "),
                note,
              );
            } finally {
              run(false);
            }
          }}
        >
          Save view to gallery
        </button>
        <small>
          First analysis loads the MobileNetV2 encoder and ONNX Runtime. The
          original study used groups of photos. Single crops may give different
          results.
        </small>
      </div>
    </div>
  );
}
