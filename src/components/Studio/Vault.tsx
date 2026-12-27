import { useState } from "react";
import { seeds, validDeck, validateBridge, type Workspace } from "./field";
const max = 40 * 1024 * 1024,
  codec = new TextEncoder();
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey(
    "raw",
    codec.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function seal(data: Workspace, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const raw = codec.encode(
    JSON.stringify({ ...data, bridges: data.bridges.filter((x) => !x.source) }),
  );
  if (raw.length + 48 > max) throw Error();
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(pass, salt),
    raw,
  );
  return new Blob(["BGM1", salt, iv, encrypted], {
    type: "application/octet-stream",
  });
}
async function unpack(file: Blob, pass: string) {
  if (file.size > max || (await file.slice(0, 4).text()) !== "BGM1")
    throw Error();
  const buf = await file.arrayBuffer();
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: buf.slice(20, 32) },
    await key(pass, new Uint8Array(buf.slice(4, 20))),
    buf.slice(32),
  );
  const data: Workspace = JSON.parse(new TextDecoder().decode(raw));
  const ids = new Set(seeds.map((b) => b.id)),
    entries = new Set<string>();
  const str = (x: unknown) => typeof x === "string" && x.length <= 1500;
  for (const b of data.bridges) {
    validateBridge(b);
    if (!str(b.id) || ids.has(b.id) || b.source || b.finding || b.group)
      throw Error();
    ids.add(b.id);
  }
  if (!ids.has(data.current)) throw Error();
  for (const e of data.entries) {
    if (
      !str(e.id) ||
      entries.has(e.id) ||
      !ids.has(e.bridge) ||
      !["Photo", "Inspection", "Repair", "Reminder", "Deck test"].includes(
        e.type,
      ) ||
      !str(e.note) ||
      !str(e.date) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(e.date) ||
      new Date(e.date).toISOString().slice(0, 10) !== e.date ||
      (e.type === "Deck test" && !validDeck(e.velocity!, e.rebound!)) ||
      [e.velocity, e.cost, e.width, e.rebound].some(
        (x) => x != null && (!Number.isFinite(x) || x < 0),
      ) ||
      [e.result, e.point].some((x) => x != null && !str(x)) ||
      (e.photo != null &&
        (typeof e.photo !== "string" ||
          !/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(e.photo)))
    )
      throw Error();
    entries.add(e.id);
  }
  return { ...data, bridges: [...seeds, ...data.bridges] };
}
type Picker = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
  }) => Promise<FileSystemFileHandle>;
};
export function Vault({
  data,
  restore,
}: {
  data: Workspace;
  restore: (w: Workspace) => Promise<boolean>;
}) {
  const [pass, password] = useState(""),
    [url, link] = useState(""),
    [msg, status] = useState(""),
    [busy, set] = useState(false);
  async function run(
    mode: "save" | "read" | "upload" | "download",
    file?: File,
  ) {
    set(true);
    status("Working…");
    try {
      const online = mode === "upload" || mode === "download";
      if (online && new URL(url).protocol !== "https:") throw Error();
      const opts: RequestInit = {
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(60000),
      };
      if (mode === "save" || mode === "upload") {
        const name = "BridgeGuard-" + Date.now() + ".bgml";
        const picker = (window as Picker).showSaveFilePicker;
        if (
          online &&
          !confirm(
            "Write an encrypted snapshot to " +
              new URL(url).hostname +
              "? This can replace an existing object.",
          )
        ) {
          status("Cancelled.");
          return;
        }
        const handle =
          !online && picker
            ? await picker.call(window, { suggestedName: name })
            : null;
        const blob = await seal(data, pass);
        if (online) {
          const response = await fetch(url, {
            ...opts,
            method: "PUT",
            body: blob,
          });
          if (!response.ok) throw Error();
          status(
            "Cloud storage accepted the encrypted snapshot. Verify it with a signed GET link.",
          );
        } else if (handle) {
          const stream = await handle.createWritable();
          await stream.write(blob);
          await stream.close();
          status("Snapshot saved. Check your sync provider for cloud status.");
        } else {
          const a = document.createElement("a");
          a.download = name;
          a.href = URL.createObjectURL(blob);
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
          status("Download requested. Move the file to your synced folder.");
        }
      } else {
        let blob: Blob | undefined = file;
        if (online) {
          const response = await fetch(url, opts);
          if (
            !response.ok ||
            Number(response.headers.get("content-length")) > max
          )
            throw Error();
          blob = await response.blob();
        }
        if (!blob) throw Error();
        const next = await unpack(blob, pass);
        if (
          !confirm(
            "Replace local records with this verified snapshot of " +
              next.entries.length +
              " entries and " +
              (next.bridges.length - seeds.length) +
              " personal bridges? Export current changes first.",
          )
        ) {
          status("Restore cancelled.");
          return;
        }
        if (!(await restore(next))) throw Error();
        status("Snapshot restored.");
      }
    } catch (error) {
      status(
        error instanceof DOMException && error.name === "AbortError"
          ? "Cancelled."
          : "Could not finish. Check the passphrase, file size, storage permissions or signed link and CORS.",
      );
    } finally {
      set(false);
      link("");
    }
  }
  const disabled = busy || pass.length < 12;
  return (
    <div className="bg-grid">
      <section className="bg-panel">
        <h3>Encrypted inspection backup</h3>
        <p>
          {data.entries.length} entries · {data.bridges.length - seeds.length}{" "}
          personal bridges · Includes saved photos and repairs. Backups are
          manual snapshots up to 40 MB.
        </p>
        <label>
          Backup passphrase
          <input
            type="password"
            autoComplete="new-password"
            value={pass}
            disabled={busy}
            onChange={(e) => password(e.target.value)}
          />
        </label>
        <small>
          Use at least 12 characters. Keep the passphrase separately. It cannot
          be recovered here.
        </small>
        <button
          className="bg-primary"
          disabled={disabled}
          onClick={() => run("save")}
        >
          Save encrypted file
        </button>
        <p>
          Choose a folder synced by OneDrive or Google Drive. Your sync client
          handles upload. On another device, select the saved file below.
        </p>
        <label>
          Restore encrypted file
          <input
            type="file"
            accept=".bgml"
            disabled={disabled}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) run("read", f);
            }}
          />
        </label>
        {msg && (
          <p className="bg-callout" role="status">
            {msg}
          </p>
        )}
      </section>
      <section className="bg-panel">
        <h3>Direct cloud storage</h3>
        <p>
          Use your private S3-compatible bucket. Generate a short-lived signed
          PUT link for backup or GET link for restore. Allow the app origin,
          the requested method and Content-Type in bucket CORS.
        </p>
        <label>
          Signed HTTPS link
          <input
            type="password"
            autoComplete="off"
            disabled={busy}
            value={url}
            onChange={(e) => link(e.target.value)}
          />
        </label>
        <button disabled={disabled || !url} onClick={() => run("upload")}>
          Upload encrypted snapshot
        </button>
        <button disabled={disabled || !url} onClick={() => run("download")}>
          Restore from cloud
        </button>
        <small>
          Only the encrypted snapshot goes to the selected host. This site does
          not store your link or passphrase. Never enter account credentials
          here.
        </small>
      </section>
    </div>
  );
}
