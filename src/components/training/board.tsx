import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import {
  ArrowUpRight,
  Circle,
  Copy,
  FlipHorizontal2,
  MousePointer2,
  RotateCw,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  KIT,
  KITS,
  PITCH,
  type ArrowKind,
  type BoardItem,
  type Drill,
  type Kit,
  type PitchKind,
} from "@/lib/training";
import { Items, PitchLines, scaleFor, viewBox } from "./diagram";

/**
 * The drawing board. Eight tools in one row; the options for the chosen tool (bib colour, cone or pole, pass or
 * run…) and the actions for a selected item share a single row under it, so the screen never shows more than
 * the coach is working on.
 */

type Tool = "sel" | "p" | "cone" | "goal" | "zone" | "arrow" | "ball" | "txt";
const r2 = (v: number) => Math.round(v * 100) / 100;

const GoalIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width={20}
    height={20}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 18V7h18v11" />
    <path d="M3 11h18M9 7v11M15 7v11" strokeWidth={1} />
  </svg>
);
const PlayerIcon = () => (
  <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
    <circle cx={12} cy={12} r={6.5} fill="currentColor" />
  </svg>
);
const BallIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width={20}
    height={20}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    aria-hidden="true"
  >
    <circle cx={12} cy={12} r={7} />
    <circle cx={12} cy={12} r={2.4} fill="currentColor" />
  </svg>
);

const TOOLS: { id: Tool; label: string; icon: React.ReactNode }[] = [
  { id: "sel", label: "Move", icon: <MousePointer2 size={20} /> },
  { id: "p", label: "Player", icon: <PlayerIcon /> },
  { id: "cone", label: "Cone", icon: <Triangle size={20} /> },
  { id: "goal", label: "Goal", icon: <GoalIcon /> },
  { id: "zone", label: "Zone", icon: <Square size={20} strokeDasharray="3 2" /> },
  { id: "arrow", label: "Arrow", icon: <ArrowUpRight size={20} /> },
  { id: "ball", label: "Ball", icon: <BallIcon /> },
  { id: "txt", label: "Text", icon: <Type size={20} /> },
];

const HINT: Record<Tool, string> = {
  sel: "Drag anything to move it. Tap it for more.",
  p: "Tap the pitch to place players.",
  cone: "Tap to place.",
  goal: "Tap to place. Turn it once placed.",
  zone: "Drag to draw a zone.",
  arrow: "Drag from player to player.",
  ball: "Tap to place a ball.",
  txt: "Tap to place a label.",
};

type Drag = {
  m: "move" | "h";
  i: number;
  h?: "s" | "e";
  p0: { x: number; y: number };
  o: BoardItem;
  mv?: boolean;
  create?: boolean;
  fresh?: boolean;
};

function Opt({
  on,
  onClick,
  children,
  label,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "tap flex items-center gap-1.5 border px-3 text-[13px] font-semibold transition-colors",
        on
          ? "border-cream bg-surface-3 text-text-bright"
          : "border-wire text-text-dim hover:text-text",
      )}
    >
      {children}
    </button>
  );
}

function Dot({ kit, on, onClick }: { kit: Kit; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={KIT[kit].name}
      aria-pressed={on}
      onClick={onClick}
      className={cn("tap flex items-center justify-center rounded-full")}
    >
      <span
        className={cn(
          "block h-7 w-7 rounded-full border-2",
          on ? "border-cream outline outline-2 outline-offset-2 outline-accent-sea" : "border-wire",
        )}
        style={{ background: KIT[kit].fill }}
      />
    </button>
  );
}

export function Board({
  drill,
  onChange,
}: {
  drill: Drill;
  onChange: (patch: Partial<Drill>) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>("sel");
  const [kit, setKit] = useState<Kit>("y");
  const [zoneKit, setZoneKit] = useState<Kit>("w");
  const [coneKind, setConeKind] = useState<"cone" | "pole">("cone");
  const [goalKind, setGoalKind] = useState<"goal" | "mini">("goal");
  const [zoneKind, setZoneKind] = useState<"rect" | "circ">("rect");
  const [arrowKind, setArrowKind] = useState<ArrowKind>("pass");
  const [sel, setSel] = useState<number | null>(null);
  const [narrow, setNarrow] = useState(false);
  const drag = useRef<Drag | null>(null);
  const undo = useRef<{ items: BoardItem[]; pitch: PitchKind }[]>([]);
  const items = drill.items;
  const { W, H } = PITCH[drill.pitch];

  // a new drill starts with a clean slate
  useEffect(() => {
    undo.current = [];
    setSel(null);
  }, [drill.id]);

  // on a phone the markers are drawn bigger so a thumb can grab them
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 600));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const boost = narrow ? 1.4 : 1;

  const snap = () => {
    undo.current.push({
      items: JSON.parse(JSON.stringify(items)) as BoardItem[],
      pitch: drill.pitch,
    });
    if (undo.current.length > 80) undo.current.shift();
  };
  const set = (next: BoardItem[]) => onChange({ items: next });
  const doUndo = () => {
    const u = undo.current.pop();
    if (!u) return;
    setSel(null);
    onChange({ items: u.items, pitch: u.pitch });
  };
  const del = () => {
    if (sel == null) return;
    snap();
    set(items.filter((_, i) => i !== sel));
    setSel(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && sel != null) {
        e.preventDefault();
        del();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        doUndo();
      } else if (e.key === "Escape") {
        setTool("sel");
        setSel(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pt = (e: RPointerEvent) => {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: r2(p.x), y: r2(p.y) };
  };

  const place = (p: { x: number; y: number }): BoardItem | null => {
    if (tool === "p") return { t: "p", x: p.x, y: p.y, c: kit, n: "" };
    if (tool === "cone") return { t: coneKind, x: p.x, y: p.y };
    if (tool === "goal") return { t: goalKind, x: p.x, y: p.y, r: 0 };
    if (tool === "ball") return { t: "ball", x: p.x, y: p.y };
    if (tool === "txt") return { t: "txt", x: p.x, y: p.y, s: "Label" };
    return null;
  };

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.button > 0) return;
    e.preventDefault();
    const p = pt(e);
    const target = e.target as Element;
    const h = target.closest("[data-h]");
    const hitEl = target.closest("[data-i]");
    const hi = hitEl ? Number(hitEl.getAttribute("data-i")) : null;
    const hit = hi != null ? items[hi] : undefined;
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* some browsers refuse capture on synthetic events */
    }
    if (h) {
      const i = Number(h.getAttribute("data-i"));
      snap();
      drag.current = {
        m: "h",
        i,
        h: h.getAttribute("data-h") as "s" | "e",
        p0: p,
        o: items[i]!,
        fresh: true,
      };
      return;
    }
    if (tool === "zone" || tool === "arrow") {
      snap();
      const it: BoardItem =
        tool === "arrow"
          ? { t: "arr", x1: p.x, y1: p.y, x2: p.x, y2: p.y, k: arrowKind }
          : zoneKind === "rect"
            ? { t: "rect", x: p.x, y: p.y, w: 0, h: 0, c: zoneKit }
            : { t: "circ", x: p.x, y: p.y, r: 0, c: zoneKit };
      const next = [...items, it];
      set(next);
      setSel(next.length - 1);
      drag.current = { m: "h", i: next.length - 1, h: "e", p0: p, o: it, create: true };
      return;
    }
    // In a placing tool, tapping a player or cone moves it; tapping a zone or an arrow still places on top of it.
    if (hit && hi != null && (tool === "sel" || !["rect", "circ", "arr"].includes(hit.t))) {
      snap();
      setSel(hi);
      drag.current = { m: "move", i: hi, p0: p, o: hit, fresh: true };
      return;
    }
    const it = place(p);
    if (it) {
      snap();
      const next = [...items, it];
      set(next);
      setSel(next.length - 1);
      drag.current = { m: "move", i: next.length - 1, p0: p, o: it };
      return;
    }
    setSel(null);
  };

  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = pt(e);
    const dx = p.x - d.p0.x,
      dy = p.y - d.p0.y;
    if (Math.hypot(dx, dy) > 0.3) d.mv = true;
    if (!d.mv) return;
    const o = d.o as Record<string, unknown> & BoardItem;
    let n: BoardItem;
    if (d.m === "move") {
      const c = { ...o } as Record<string, number>;
      for (const [a, b] of [
        ["x", "y"],
        ["x1", "y1"],
        ["x2", "y2"],
      ] as const) {
        if (a in c) {
          c[a] = r2((o as unknown as Record<string, number>)[a]! + dx);
          c[b] = r2((o as unknown as Record<string, number>)[b]! + dy);
        }
      }
      n = c as unknown as BoardItem;
    } else if (o.t === "arr") {
      n = d.h === "e" ? { ...o, x2: p.x, y2: p.y } : { ...o, x1: p.x, y1: p.y };
    } else if (o.t === "rect") {
      n = { ...o, w: r2(o.w + dx), h: r2(o.h + dy) };
    } else if (o.t === "circ") {
      n = { ...o, r: r2(Math.max(0.6, Math.hypot(p.x - o.x, p.y - o.y))) };
    } else return;
    set(items.map((it, i) => (i === d.i ? n : it)));
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    let it = items[d.i];
    if (!it) return;
    if (d.create && !d.mv) {
      if (it.t === "rect") {
        const w = r2(W * 0.3),
          h = r2(H * 0.3);
        it = { ...it, w, h, x: r2(it.x - w / 2), y: r2(it.y - h / 2) };
      } else if (it.t === "circ") it = { ...it, r: r2(H * 0.15) };
      else if (it.t === "arr") it = { ...it, x2: r2(it.x1 + W * 0.15) };
    }
    if (it.t === "rect") {
      let { x, y, w, h } = it;
      if (w < 0) {
        x = r2(x + w);
        w = -w;
      }
      if (h < 0) {
        y = r2(y + h);
        h = -h;
      }
      it = { ...it, x, y, w: Math.max(0.8, w), h: Math.max(0.8, h) };
    }
    if (it.t === "arr" && Math.hypot(it.x2 - it.x1, it.y2 - it.y1) < 1)
      it = { ...it, x2: r2(it.x1 + W * 0.15), y2: it.y1 };
    it = clamp(it, drill.pitch);
    if (d.fresh && !d.mv) undo.current.pop();
    set(items.map((x, i) => (i === d.i ? it! : x)));
  };

  const selected = sel != null ? items[sel] : undefined;
  const update = (patch: Partial<BoardItem>) => {
    if (sel == null || !selected) return;
    set(items.map((x, i) => (i === sel ? ({ ...x, ...patch } as BoardItem) : x)));
  };

  const pickTool = (t: Tool) => {
    setTool((cur) => (cur === t && t !== "sel" ? "sel" : t));
    setSel(null);
  };

  const pickKit = (c: Kit) => {
    if (selected ? selected.t === "rect" || selected.t === "circ" : tool === "zone") setZoneKit(c);
    else setKit(c);
    if (selected && "c" in selected) {
      snap();
      update({ c } as Partial<BoardItem>);
    }
  };

  const k = scaleFor(drill.pitch, boost);
  const handle = (h: "s" | "e", x: number, y: number) => (
    <circle
      key={h}
      data-i={sel!}
      data-h={h}
      cx={x}
      cy={y}
      r={r2(Math.max(1.1 * k, 0.55))}
      fill="#6fa8ff"
      stroke="#fff"
      strokeWidth={0.22}
      style={{ cursor: "pointer" }}
    />
  );
  const outline = {
    fill: "none",
    stroke: "#6fa8ff",
    strokeWidth: r2(0.25 * Math.max(k, 0.6)),
    strokeDasharray: "0.8 0.5",
    pointerEvents: "none" as const,
  };

  return (
    <div className="flex flex-col">
      {/* tools */}
      <div className="flex items-stretch border-b border-wire">
        <div
          role="toolbar"
          aria-label="Drawing tools"
          className="flex min-w-0 flex-1 overflow-x-auto"
        >
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tool === t.id}
              onClick={() => pickTool(t.id)}
              className={cn(
                "flex min-h-[56px] w-[50px] shrink-0 flex-col sm:w-[60px] items-center justify-center gap-1 border-r border-wire text-[11px] font-semibold transition-colors",
                tool === t.id
                  ? "bg-surface-3 text-text-bright shadow-[inset_0_-2px_0_var(--accent)]"
                  : "text-text-dim hover:bg-surface-2 hover:text-text",
              )}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={doUndo}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className="flex w-[60px] shrink-0 flex-col items-center justify-center gap-1 border-l border-wire text-[11px] font-semibold text-text-dim hover:bg-surface-2 hover:text-text"
        >
          <Undo2 size={20} />
          <span>Undo</span>
        </button>
      </div>

      {/* one context row: the selected item's actions, or the chosen tool's options */}
      <div className="flex min-h-[60px] flex-wrap items-center gap-2 border-b border-wire px-3 py-2">
        {selected ? (
          <>
            {selected.t === "p" && (
              <>
                {KITS.map((c) => (
                  <Dot key={c} kit={c} on={selected.c === c} onClick={() => pickKit(c)} />
                ))}
                <input
                  aria-label="Shirt number or letter"
                  placeholder="No."
                  maxLength={3}
                  value={selected.n}
                  onFocus={snap}
                  onChange={(e) => update({ n: e.target.value.trim() })}
                  className="tap w-16 border border-wire bg-surface-2 px-2 text-[16px] text-text"
                />
              </>
            )}
            {(selected.t === "rect" || selected.t === "circ") &&
              KITS.map((c) => (
                <Dot key={c} kit={c} on={selected.c === c} onClick={() => pickKit(c)} />
              ))}
            {selected.t === "txt" && (
              <input
                aria-label="Label text"
                autoFocus
                maxLength={40}
                value={selected.s}
                onFocus={(e) => {
                  snap();
                  e.currentTarget.select();
                }}
                onChange={(e) => update({ s: e.target.value })}
                className="tap w-48 border border-wire bg-surface-2 px-2 text-[16px] text-text"
              />
            )}
            {(selected.t === "goal" || selected.t === "mini") && (
              <Opt
                on={false}
                onClick={() => {
                  snap();
                  update({ r: ((selected.r || 0) + 90) % 360 });
                }}
              >
                <RotateCw size={15} /> Turn
              </Opt>
            )}
            {selected.t === "arr" && (
              <>
                {(["pass", "run", "drib"] as const).map((a) => (
                  <Opt
                    key={a}
                    on={selected.k === a}
                    onClick={() => {
                      snap();
                      update({ k: a });
                    }}
                  >
                    {a === "pass" ? "Pass" : a === "run" ? "Run" : "Dribble"}
                  </Opt>
                ))}
                <Opt
                  on={false}
                  label="Flip direction"
                  onClick={() => {
                    snap();
                    update({ x1: selected.x2, y1: selected.y2, x2: selected.x1, y2: selected.y1 });
                  }}
                >
                  <FlipHorizontal2 size={15} />
                </Opt>
              </>
            )}
            <span className="ml-auto flex gap-2">
              <Opt
                on={false}
                label="Duplicate"
                onClick={() => {
                  snap();
                  const c = JSON.parse(JSON.stringify(selected)) as Record<string, number>;
                  for (const [a, b] of [
                    ["x", "y"],
                    ["x1", "y1"],
                    ["x2", "y2"],
                  ] as const)
                    if (a in c) {
                      c[a] = r2(c[a]! + 2);
                      c[b] = r2(c[b]! + 2);
                    }
                  const next = [...items, c as unknown as BoardItem];
                  set(next);
                  setSel(next.length - 1);
                }}
              >
                <Copy size={15} />
              </Opt>
              <Opt on={false} label="Delete" onClick={del}>
                <Trash2 size={15} className="text-reaction-bad" />
              </Opt>
            </span>
          </>
        ) : (
          <>
            {(tool === "p" || tool === "zone") &&
              KITS.map((c) => (
                <Dot
                  key={c}
                  kit={c}
                  on={(tool === "zone" ? zoneKit : kit) === c}
                  onClick={() => pickKit(c)}
                />
              ))}
            {tool === "cone" && (
              <>
                <Opt on={coneKind === "cone"} onClick={() => setConeKind("cone")}>
                  Cone
                </Opt>
                <Opt on={coneKind === "pole"} onClick={() => setConeKind("pole")}>
                  Pole
                </Opt>
              </>
            )}
            {tool === "goal" && (
              <>
                <Opt on={goalKind === "goal"} onClick={() => setGoalKind("goal")}>
                  Full goal
                </Opt>
                <Opt on={goalKind === "mini"} onClick={() => setGoalKind("mini")}>
                  Mini goal
                </Opt>
              </>
            )}
            {tool === "zone" && (
              <>
                <Opt
                  on={zoneKind === "rect"}
                  label="Square zone"
                  onClick={() => setZoneKind("rect")}
                >
                  <Square size={15} />
                </Opt>
                <Opt
                  on={zoneKind === "circ"}
                  label="Round zone"
                  onClick={() => setZoneKind("circ")}
                >
                  <Circle size={15} />
                </Opt>
              </>
            )}
            {tool === "arrow" &&
              (["pass", "run", "drib"] as const).map((a) => (
                <Opt key={a} on={arrowKind === a} onClick={() => setArrowKind(a)}>
                  {a === "pass" ? "Pass" : a === "run" ? "Run" : "Dribble"}
                </Opt>
              ))}
            <span className="text-[13px] text-text-faint">{HINT[tool]}</span>
          </>
        )}
      </div>

      <div className="flex justify-center p-2 md:p-3" style={{ background: "#152a20" }}>
        <svg
          ref={svgRef}
          viewBox={viewBox(drill.pitch)}
          className="block h-auto max-h-[64vh] w-full select-none"
          style={{ touchAction: "none", cursor: tool === "sel" ? "default" : "crosshair" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label={`${drill.name} — drawing board`}
        >
          <PitchLines pitch={drill.pitch} />
          <Items items={items} pitch={drill.pitch} live boost={boost} />
          {selected &&
            (selected.t === "arr" ? (
              <>{[handle("s", selected.x1, selected.y1), handle("e", selected.x2, selected.y2)]}</>
            ) : selected.t === "rect" ? (
              <>
                <rect
                  x={selected.x}
                  y={selected.y}
                  width={selected.w}
                  height={selected.h}
                  {...outline}
                />
                {handle("e", r2(selected.x + selected.w), r2(selected.y + selected.h))}
              </>
            ) : selected.t === "circ" ? (
              <>
                <circle cx={selected.x} cy={selected.y} r={selected.r} {...outline} />
                {handle("e", r2(selected.x + selected.r), selected.y)}
              </>
            ) : (
              <circle
                cx={selected.x}
                cy={selected.y}
                r={r2(
                  selected.t === "goal"
                    ? 4.6
                    : selected.t === "mini"
                      ? 2.2
                      : (selected.t === "txt" ? 3 : 2.4) * k,
                )}
                {...outline}
              />
            ))}
        </svg>
      </div>
    </div>
  );
}

function clamp(it: BoardItem, pitch: PitchKind): BoardItem {
  const { W, H } = PITCH[pitch];
  const cx = (v: number) => r2(Math.min(W + 2.5, Math.max(-2.5, v)));
  const cy = (v: number) => r2(Math.min(H + 2.5, Math.max(-2.5, v)));
  const c = { ...it } as unknown as Record<string, number>;
  for (const [a, b] of [
    ["x", "y"],
    ["x1", "y1"],
    ["x2", "y2"],
  ] as const) {
    if (a in c) {
      c[a] = cx(c[a]!);
      c[b] = cy(c[b]!);
    }
  }
  return c as unknown as BoardItem;
}

export function clampAll(items: BoardItem[], pitch: PitchKind) {
  return items.map((it) => clamp(it, pitch));
}
