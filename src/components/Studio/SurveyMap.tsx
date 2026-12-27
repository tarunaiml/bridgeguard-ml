"use client";
import { useEffect, useRef, useState } from "react";
import type { Bridge } from "./field";
import { pct, score } from "./field";
import "leaflet/dist/leaflet.css";
export function SurveyMap({
  items,
  select,
}: {
  items: Bridge[];
  select: (b: Bridge) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const [error, fail] = useState(false);
  const choose = useRef(select);
  useEffect(() => {
    choose.current = select;
  }, [select]);
  useEffect(() => {
    let dead = false,
      cleanup = () => {};
    import("leaflet")
      .then((L) => {
        if (dead || !node.current) return;
        const map = L.map(node.current, { scrollWheelZoom: false }).setView(
          [22, 81],
          4,
        );
        cleanup = () => map.remove();
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        })
          .on("tileerror", () => {
            if (!dead) fail(true);
          })
          .addTo(map);
        const bounds = L.latLngBounds([]);
        const groups = new Map<string, Bridge[]>();
        for (const r of items)
          if (r.lat != null && r.lon != null) {
            const key = r.lat + "," + r.lon;
            groups.set(key, [...(groups.get(key) || []), r]);
          }
        for (const list of groups.values()) {
          const pt: [number, number] = [list[0].lat!, list[0].lon!];
          bounds.extend(pt);
          const panel = document.createElement("div");
          for (const b of list) {
            const btn = document.createElement("button"),
              v = score(b);
            btn.textContent =
              b.name + " · " + (v ? pct(v.value) : "No score") + " ↗";
            btn.style.cssText =
              "display:block;padding:8px;color:#075baa;cursor:pointer";
            btn.onclick = () => choose.current(b);
            panel.append(btn);
          }
          L.circleMarker(pt, {
            radius: 8,
            fillColor: list.some((b) => score(b)?.flag) ? "#dc6825" : "#1263be",
            color: "#fff",
            weight: 2,
            fillOpacity: 0.95,
          })
            .bindPopup(panel)
            .addTo(map);
        }
        if (bounds.isValid())
          map.fitBounds(bounds, { padding: [28, 28], maxZoom: 12 });
      })
      .catch(() => fail(true));
    return () => {
      dead = true;
      cleanup();
    };
  }, [items]);
  return (
    <div>
      <div className="bg-map" ref={node} />
      {error && (
        <p>
          Some map tiles were unavailable. Use the register below for locations.
        </p>
      )}
      <small>
        Orange marks scores ≥ 50%. Map shows{" "}
        {items.filter((b) => b.lat != null).length} survey or user locations.
        Shared coordinates are grouped. Verify survey positions before use.
      </small>
    </div>
  );
}
