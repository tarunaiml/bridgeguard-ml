"use client";
import { useState } from "react";
import { Rotate3d, Expand, Shrink } from "lucide-react";
import type { Bridge } from "./field";
type P = [number, number, number];
export function BridgeScene({ bridge }: { bridge: Bridge }) {
  const [rotation, rotate] = useState(24),
    [large, expand] = useState(false);
  const a = (rotation * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  const project = ([x, y, z]: P) => [
    360 + (x * c - z * s) * 1.04,
    176 + (x * s + z * c) * 0.39 - y,
  ];
  const count = Math.min(bridge.spans, 12),
    width = 600 / count;
  const ids = Array.from({ length: count }, (_, i) => i);
  const poly = (points: P[], fill: string) => (
    <polygon
      fill={fill}
      points={points.map((p) => project(p).join(",")).join(" ")}
    />
  );
  function box(
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    colors: string[],
  ) {
    const X = x + w,
      Z = z + d,
      Y = y + h;
    return (
      <g>
        {poly(
          [
            [x, y, Z],
            [X, y, Z],
            [X, Y, Z],
            [x, Y, Z],
          ],
          colors[0],
        )}
        {poly(
          [
            [X, y, z],
            [X, y, Z],
            [X, Y, Z],
            [X, Y, z],
          ],
          colors[1],
        )}
        {poly(
          [
            [x, Y, z],
            [X, Y, z],
            [X, Y, Z],
            [x, Y, Z],
          ],
          colors[2],
        )}
      </g>
    );
  }
  const stone = ["#96b7c5", "#5a8199", "#e1eff5"],
    steel = ["#165587", "#0a365a", "#469ccd"],
    white = ["#cde4eb", "#8baaba", "#f6ffff"];
  function rail(z: number) {
    return (
      <g>
        {Array.from({ length: 41 }, (_, i) => (
          <g key={i}>{box(i * 15 - 301, z, 34, 1.6, 2, 8, white)}</g>
        ))}
        {box(-300, z, 42, 600, 2, 2, white)}
      </g>
    );
  }
  return (
    <div
      className={"bg-scene " + (large ? "bg-wide" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") expand(false);
      }}
    >
      <div className="bg-row">
        <span className="bg-kicker">Geometry preview</span>
        <button
          className="bg-icon"
          aria-label={large ? "Shrink view" : "Expand view"}
          onClick={() => expand(!large)}
        >
          {large ? <Shrink /> : <Expand />}
        </button>
      </div>
      <svg
        viewBox="0 0 720 335"
        aria-label="Illustrative three-dimensional girder bridge with rotatable view"
        role="img"
      >
        <defs>
          <linearGradient id="river" x2="0" y2="1">
            <stop stopColor="#acdce5" />
            <stop offset="1" stopColor="#6ec5d3" />
          </linearGradient>
          <pattern
            id="grid-bg"
            width="25"
            height="25"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1" fill="#5089a2" opacity=".25" />
          </pattern>
        </defs>
        <rect width="720" height="335" fill="url(#grid-bg)" />
        <path
          fill="#cce6e8"
          d="M0 150L70 110 152 151 273 125 385 171 458 136 535 167 661 115 720 148V296H0Z"
        />
        <path
          d="M0 161L80 141 153 178 292 153 400 182 528 159 630 170 720 143V335H0Z"
          fill="#a5d3d4"
        />
        <path d="M0 177 Q200 215 375 183 T720 174V335H0Z" fill="url(#river)" />
        {Array.from({ length: 54 }, (_, i) => (
          <path
            key={i}
            d={
              "M" +
              ((i * 71) % 720) +
              " " +
              (201 + ((i * 57) % 130)) +
              "h" +
              (8 + ((i * 13) % 49))
            }
            stroke="white"
            opacity=".45"
          />
        ))}
        <g opacity=".14">
          {poly(
            [
              [-285, -82, -39],
              [315, -82, -39],
              [315, -82, 44],
              [-285, -82, 44],
            ],
            "#104967",
          )}
        </g>
        {[...ids, count].map((i) => {
          const x = i * width - 300;
          return (
            <g key={i}>
              {box(x - 12, -40, -67, 24, 80, 10, stone)}
              {[-28, 12].map((z) => (
                <g key={z}>{box(x - 7, z, -57, 14, 16, 56, stone)}</g>
              ))}
              {box(x - 12, -40, -4, 24, 80, 10, stone)}
              {box(x - 7, -34, 6, 14, 68, 5, ["#243e55", "#142c49", "#4e6d82"])}
            </g>
          );
        })}
        {[-31, -11, 9, 29].map((z) => (
          <g key={z}>
            {ids.map((i) => (
              <g key={i}>
                {box(-300 + i * width, z, 11, width - 0.6, 5, 16, steel)}
                {box(-300 + i * width, z - 1, 11, width - 0.6, 7, 3, [
                  "#2676a5",
                  "#0d496e",
                  "#418bb5",
                ])}
              </g>
            ))}
          </g>
        ))}
        {box(-300, -40, 27, 600, 80, 6, white)}
        {box(-300, -36, 33, 600, 72, 1, ["#4b7291", "#2c4965", "#48657b"])}
        {rail(-39)}
        {[-32, 32].map((z) => (
          <g key={z}>{box(-300, z, 34, 600, 1.2, 0.2, white)}</g>
        ))}
        {Array.from({ length: 26 }, (_, i) => (
          <g key={i}>
            {box(-297 + i * 23, 0, 34, 12, 1.4, 0.3, [
              "#fff",
              "#fff",
              "#ffda78",
            ])}
          </g>
        ))}
        {[-185, -82, 115, 211].map((x, i) => (
          <g key={x}>
            {box(
              x,
              i % 2 ? 12 : -22,
              35,
              21,
              11,
              5,
              i % 2 ? white : ["#ed7c39", "#b75521", "#ffb45b"],
            )}
            {box(x + 5, i % 2 ? 13 : -21, 40, 12, 9, 4, [
              "#16354a",
              "#213548",
              i % 2 ? "#e2f0f8" : "#ffb45b",
            ])}
          </g>
        ))}
        {rail(38)}
      </svg>
      <div className="bg-row">
        <label className="bg-inline">
          <Rotate3d size={16} />{" "}
          <input
            aria-label="Rotate bridge"
            type="range"
            min="5"
            max="37"
            value={rotation}
            onChange={(e) => rotate(+e.target.value)}
          />
        </label>
        <small>{count} spans shown · Illustrative</small>
      </div>
    </div>
  );
}
