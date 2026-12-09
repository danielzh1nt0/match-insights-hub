import { useId, type ReactNode } from "react";
import { KIT, PITCH, type BoardItem, type PitchKind } from "@/lib/training";

/**
 * A drill drawing: the pitch in true proportions (105:68 for a full pitch) and what the coach put on it.
 * The same drawing is used live on the board, as a library thumbnail and on the printed sheet, so what the
 * coach drew is what the players see.
 */

const INK = "#0c0b12";
const CHALK = "rgba(255,255,255,.85)";
const ARROW = "#efe8da";
const LAYER: Record<BoardItem["t"], number> = {
  rect: 0,
  circ: 0,
  arr: 1,
  goal: 2,
  mini: 2,
  cone: 3,
  pole: 3,
  p: 4,
  ball: 5,
  txt: 6,
};
const r2 = (v: number) => Math.round(v * 100) / 100;

export function viewBox(pitch: PitchKind) {
  const { W, H } = PITCH[pitch];
  return `-3 -3 ${W + 6} ${H + 6}`;
}

export function PitchLines({ pitch, paper = false }: { pitch: PitchKind; paper?: boolean }) {
  const { W, H } = PITCH[pitch];
  const stripes: ReactNode[] = [];
  const n = 10;
  const step = (pitch === "half" ? H : W) / n;
  for (let i = 0; i < n; i += 2) {
    stripes.push(
      pitch === "half" ? (
        <rect
          key={i}
          x={-3}
          y={i * step}
          width={W + 6}
          height={step}
          fill={paper ? "#e3eee6" : "#21412f"}
        />
      ) : (
        <rect
          key={i}
          x={i * step}
          y={-3}
          width={step}
          height={H + 6}
          fill={paper ? "#e3eee6" : "#21412f"}
        />
      ),
    );
  }
  const line = paper ? "#5d7a66" : CHALK;
  const sw = pitch === "area" ? 0.14 : 0.24;
  return (
    <g>
      <rect x={-3} y={-3} width={W + 6} height={H + 6} fill={paper ? "#edf5ef" : "#1d3a2c"} />
      {stripes}
      <g fill="none" stroke={line} strokeWidth={sw}>
        {pitch === "full" && (
          <>
            <rect x={0} y={0} width={105} height={68} />
            <line x1={52.5} y1={0} x2={52.5} y2={68} />
            <circle cx={52.5} cy={34} r={9.15} />
            <rect x={0} y={13.84} width={16.5} height={40.32} />
            <rect x={0} y={24.84} width={5.5} height={18.32} />
            <path d="M16.5 26.69A9.15 9.15 0 0 1 16.5 41.31" />
            <rect x={88.5} y={13.84} width={16.5} height={40.32} />
            <rect x={99.5} y={24.84} width={5.5} height={18.32} />
            <path d="M88.5 26.69A9.15 9.15 0 0 0 88.5 41.31" />
            <line x1={35} y1={0} x2={35} y2={68} strokeOpacity={0.4} />
            <line x1={70} y1={0} x2={70} y2={68} strokeOpacity={0.4} />
          </>
        )}
        {pitch === "half" && (
          <>
            <rect x={0} y={0} width={68} height={52.5} />
            <rect x={13.84} y={0} width={40.32} height={16.5} />
            <rect x={24.84} y={0} width={18.32} height={5.5} />
            <path d="M26.69 16.5A9.15 9.15 0 0 0 41.31 16.5" />
            <path d="M24.85 52.5A9.15 9.15 0 0 1 43.15 52.5" />
            <line x1={0} y1={35} x2={68} y2={35} strokeOpacity={0.4} />
          </>
        )}
        {pitch === "area" && (
          <>
            {Array.from({ length: Math.floor((W - 1) / 5) }, (_, i) => (
              <line
                key={`v${i}`}
                x1={(i + 1) * 5}
                y1={0}
                x2={(i + 1) * 5}
                y2={H}
                strokeOpacity={0.16}
              />
            ))}
            {Array.from({ length: Math.floor((H - 1) / 5) }, (_, i) => (
              <line
                key={`h${i}`}
                x1={0}
                y1={(i + 1) * 5}
                x2={W}
                y2={(i + 1) * 5}
                strokeOpacity={0.16}
              />
            ))}
            <rect x={0} y={0} width={W} height={H} strokeOpacity={0.7} />
          </>
        )}
      </g>
      {pitch === "full" && (
        <g fill={line}>
          <circle cx={52.5} cy={34} r={0.35} />
          <circle cx={11} cy={34} r={0.3} />
          <circle cx={94} cy={34} r={0.3} />
        </g>
      )}
      {pitch === "half" && (
        <g fill={line}>
          <circle cx={34} cy={11} r={0.3} />
          <circle cx={34} cy={52.5} r={0.35} />
        </g>
      )}
    </g>
  );
}

function wave(x1: number, y1: number, x2: number, y2: number, z: number) {
  const dx = x2 - x1,
    dy = y2 - y1,
    L = Math.hypot(dx, dy) || 1,
    ux = dx / L,
    uy = dy / L;
  const step = 1.1 * z,
    amp = 0.55 * z;
  let d = `M${x1} ${y1}`,
    s = 1;
  for (let t = step; t < L - 2 * step; t += step) {
    d += ` L${r2(x1 + ux * t - uy * amp * s)} ${r2(y1 + uy * t + ux * amp * s)}`;
    s = -s;
  }
  return `${d} L${r2(x2 - ux * step)} ${r2(y2 - uy * step)} L${x2} ${y2}`;
}

/** One thing on the pitch. `k` scales markers to the pitch so a player looks the same size on any pitch. */
export function Item({
  it,
  k,
  ids,
  live,
  index,
}: {
  it: BoardItem;
  k: number;
  ids: { arrow: string; net: string };
  live: boolean;
  index: number;
}) {
  const z = Math.max(k, 0.5);
  const hit = live ? { "data-i": index, style: { cursor: "grab" } } : {};
  switch (it.t) {
    case "p": {
      const dark = it.c === "k" || it.c === "b";
      return (
        <g {...hit}>
          <circle
            cx={it.x}
            cy={it.y}
            r={1.5 * k}
            fill={KIT[it.c]?.fill ?? KIT.y.fill}
            stroke={it.c === "k" ? "#fff" : INK}
            strokeWidth={0.22 * k}
          />
          {it.n && (
            <text
              x={it.x}
              y={r2(it.y + 0.5 * k)}
              fontSize={r2(1.4 * k)}
              textAnchor="middle"
              fontWeight={700}
              fontFamily="Hanken Grotesk, sans-serif"
              fill={dark ? "#fff" : "#141019"}
              pointerEvents="none"
            >
              {it.n}
            </text>
          )}
        </g>
      );
    }
    case "cone":
      return (
        <g {...hit}>
          <circle cx={it.x} cy={it.y} r={1.7 * k} fill="transparent" />
          <polygon
            points={`${it.x},${r2(it.y - k)} ${r2(it.x + 0.9 * k)},${r2(it.y + 0.7 * k)} ${r2(it.x - 0.9 * k)},${r2(it.y + 0.7 * k)}`}
            fill="#ff9f1c"
            stroke={INK}
            strokeWidth={0.14 * k}
          />
        </g>
      );
    case "pole":
      return (
        <g {...hit}>
          <circle cx={it.x} cy={it.y} r={1.7 * k} fill="transparent" />
          <line
            x1={it.x}
            y1={r2(it.y - 2.4 * k)}
            x2={it.x}
            y2={it.y}
            stroke="#f4c542"
            strokeWidth={0.45 * k}
          />
          <circle
            cx={it.x}
            cy={it.y}
            r={0.55 * k}
            fill={INK}
            stroke="#f4c542"
            strokeWidth={0.16 * k}
          />
        </g>
      );
    case "ball":
      return (
        <g {...hit}>
          <circle cx={it.x} cy={it.y} r={1.6 * k} fill="transparent" />
          <circle
            cx={it.x}
            cy={it.y}
            r={0.75 * k}
            fill="#fff"
            stroke={INK}
            strokeWidth={0.15 * k}
          />
          <circle cx={it.x} cy={it.y} r={0.28 * k} fill={INK} />
        </g>
      );
    case "goal":
    case "mini": {
      const big = it.t === "goal";
      const w = big ? 7.32 : 3,
        dp = big ? 2 : 1.2;
      return (
        <g {...hit} transform={`rotate(${it.r || 0} ${it.x} ${it.y})`}>
          <rect
            x={r2(it.x - w / 2)}
            y={r2(it.y - dp)}
            width={w}
            height={dp}
            fill={`url(#${ids.net})`}
            stroke="#fff"
            strokeWidth={big ? 0.3 : 0.22}
          />
          <line
            x1={r2(it.x - w / 2)}
            y1={it.y}
            x2={r2(it.x + w / 2)}
            y2={it.y}
            stroke="#fff"
            strokeWidth={big ? 0.55 : 0.4}
          />
          <rect
            x={r2(it.x - w / 2)}
            y={r2(it.y - dp)}
            width={w}
            height={dp + 1}
            fill="transparent"
          />
        </g>
      );
    }
    case "rect":
    case "circ": {
      const c = KIT[it.c]?.fill ?? "#fff";
      const common = {
        fill: c,
        fillOpacity: 0.13,
        stroke: c,
        strokeWidth: r2(0.28 * z),
        strokeDasharray: `${r2(1.2 * z)} ${r2(0.7 * z)}`,
      };
      return (
        <g {...hit}>
          {it.t === "rect" ? (
            <rect
              x={r2(Math.min(it.x, it.x + it.w))}
              y={r2(Math.min(it.y, it.y + it.h))}
              width={r2(Math.abs(it.w))}
              height={r2(Math.abs(it.h))}
              {...common}
            />
          ) : (
            <circle cx={it.x} cy={it.y} r={it.r} {...common} />
          )}
        </g>
      );
    }
    case "arr": {
      const sw = r2(0.32 * z);
      return (
        <g {...hit}>
          <line
            x1={it.x1}
            y1={it.y1}
            x2={it.x2}
            y2={it.y2}
            stroke="transparent"
            strokeWidth={2.2 * z}
          />
          {it.k === "drib" ? (
            <path
              d={wave(it.x1, it.y1, it.x2, it.y2, z)}
              fill="none"
              stroke={ARROW}
              strokeWidth={sw}
              strokeLinejoin="round"
              markerEnd={`url(#${ids.arrow})`}
            />
          ) : (
            <line
              x1={it.x1}
              y1={it.y1}
              x2={it.x2}
              y2={it.y2}
              stroke={ARROW}
              strokeWidth={sw}
              strokeDasharray={it.k === "pass" ? `${r2(0.9 * z)} ${r2(0.6 * z)}` : undefined}
              markerEnd={`url(#${ids.arrow})`}
            />
          )}
        </g>
      );
    }
    case "txt":
      return (
        <g {...hit}>
          <text
            x={it.x}
            y={it.y}
            fontSize={r2(2.3 * k)}
            fontWeight={700}
            fontFamily="Hanken Grotesk, sans-serif"
            textAnchor="middle"
            fill="#fff"
            stroke={INK}
            strokeWidth={r2(0.45 * k)}
            paintOrder="stroke"
          >
            {it.s}
          </text>
        </g>
      );
  }
}

export function scaleFor(pitch: PitchKind, boost = 1) {
  return (PITCH[pitch].W / 105) * boost;
}

/** The items, drawn bottom-up: zones, arrows, goals, cones, players, ball, labels. */
export function Items({
  items,
  pitch,
  live = false,
  boost = 1,
}: {
  items: BoardItem[];
  pitch: PitchKind;
  live?: boolean;
  boost?: number;
}) {
  const raw = useId().replace(/:/g, "");
  const ids = { arrow: `ah${raw}`, net: `net${raw}` };
  const k = scaleFor(pitch, boost);
  const order = items
    .map((it, i) => [it, i] as const)
    .sort((a, b) => LAYER[a[0].t] - LAYER[b[0].t]);
  return (
    <>
      <defs>
        <marker
          id={ids.arrow}
          viewBox="0 0 10 10"
          refX={7}
          refY={5}
          markerWidth={4.2}
          markerHeight={4.2}
          orient="auto"
        >
          <path d="M0 0L10 5L0 10z" fill={ARROW} />
        </marker>
        <pattern id={ids.net} width={0.7} height={0.7} patternUnits="userSpaceOnUse">
          <path d="M0 0L.7 .7M.7 0L0 .7" stroke="rgba(255,255,255,.4)" strokeWidth={0.07} />
        </pattern>
      </defs>
      {order.map(([it, i]) => (
        <Item key={i} it={it} k={k} ids={ids} live={live} index={i} />
      ))}
    </>
  );
}

/** A finished drawing, for thumbnails and the printed sheet. */
export function DrillDiagram({
  items,
  pitch,
  className,
  label,
}: {
  items: BoardItem[];
  pitch: PitchKind;
  className?: string;
  label?: string;
}) {
  return (
    <svg
      viewBox={viewBox(pitch)}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label={label ?? "Drill diagram"}
    >
      <PitchLines pitch={pitch} />
      <Items items={items} pitch={pitch} />
    </svg>
  );
}
