"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, ScanLine } from "lucide-react";
import { pct } from "./field";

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
async function infer(canvas: HTMLCanvasElement) {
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
  const [{ net, ort }, { default: study }] = await Promise.all([
    (ready ??= load()),
    import("@/lib/upgradeStudy.json"),
  ]);
  const tensor = new ort.Tensor("float32", x, [1, 3, 224, 224]);
  const outputs = await net.run({ [net.inputNames[0]]: tensor });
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
  const peak = Math.max(...cells),
    best = cells.indexOf(peak);
  const location =
    peak > 0
      ? String.fromCharCode(65 + (best % 7)) + (1 + Math.floor(best / 7))
      : "none";
  const label =
    (p >= m.threshold ? "Crack" : "Concrete loss") +
    " · crack score " +
    pct(p) +
    " · cutoff " +
    pct(m.threshold);
  return {
    label: label + " · strongest region " + location,
    cells: cells.map((v) => (peak > 0 ? Math.max(0, v / peak) : 0)),
  };
}

export function PhotoLab({
  save,
}: {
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
    run(true);
    fail("");
    show("");
    map([]);
    confirm(false);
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
          {cells.length > 0 && (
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
                  key={i}
                  style={{
                    background: "rgba(255,92,0," + v * 0.55 + ")",
                    border:
                      v === 1 ? "3px solid #fef08a" : "1px solid #ffffff22",
                  }}
                />
              ))}
            </div>
          )}
        </div>
        {cells.length > 0 && (
          <small>
            Orange marks regions supporting the predicted class. Yellow outlines
            the strongest positive region, if any. Columns A–G run left to right
            and rows 1–7 from top to bottom. These are model cues, not verified
            damage boundaries. The gallery saves the clean view and region ID.
          </small>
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
                    confirm(false);
                    adjust(crop.map((v, k) => (i === k ? +e.target.value : v)));
                    show("");
                    map([]);
                  }}
                />
              </label>
            ),
          )}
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
              show("");
              map([]);
            }}
          />
          I can see cracking or concrete loss in this region.
        </label>
        <button
          className="bg-primary"
          disabled={busy || !confirmed || !image}
          onClick={async () => {
            run(true);
            fail("");
            try {
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 224;
              canvas
                .getContext("2d")!
                .drawImage(preview.current!, 0, 0, 224, 224);
              const prediction = await infer(canvas);
              show(prediction.label);
              map(prediction.cells);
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
          }}
        >
          {busy ? "Processing…" : "Classify this region"}
        </button>
        {result && <p className="bg-callout">{result}</p>}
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
                result,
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
