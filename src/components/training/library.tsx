import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BLANK_DRILL, CATEGORIES, STARTER_DRILLS, type LibraryDrill } from "@/lib/training";
import { DrillDiagram } from "./diagram";

/**
 * The drill library: the starter drills plus the coach's own ("My drills"). Search reads the name, the
 * set-up text and the coaching points, so "press" finds a drill that never says "press" in its title.
 */
export function LibraryPanel({
  open,
  mine,
  onClose,
  onPick,
  onRemoveMine,
}: {
  open: boolean;
  mine: LibraryDrill[];
  onClose: () => void;
  onPick: (d: LibraryDrill) => void;
  onRemoveMine: (lib: string) => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => input.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const list = useMemo(() => {
    const words = q.trim().toLowerCase();
    const pool = cat === "Mine" ? mine : [...mine, ...STARTER_DRILLS];
    return pool.filter(
      (d) =>
        (cat === "All" || cat === "Mine" || d.cat === cat) &&
        (!words ||
          [d.name, d.cat, d.setup, d.points, d.players].join(" ").toLowerCase().includes(words)),
    );
  }, [q, cat, mine]);

  if (!open) return null;
  const chips = ["All", ...(mine.length ? ["Mine"] : []), ...CATEGORIES];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Drill library"
        className="flex h-full w-full max-w-[860px] flex-col border-l border-cream bg-surface"
      >
        <div className="flex flex-col gap-3 border-b border-wire p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="display-i text-[28px] leading-none text-text-bright">Add a drill</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="tap flex items-center justify-center text-text-dim hover:text-text"
            >
              <X size={20} />
            </button>
          </div>
          <label className="relative block">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint"
            />
            <input
              ref={input}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search — rondo, pressing, 4v4, finishing…"
              className="tap w-full border border-wire bg-surface-2 pl-9 pr-3 text-[16px] text-text placeholder:text-text-faint focus:border-cream/60"
            />
          </label>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4">
            {chips.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={cn("fchip shrink-0", cat === c && "fchip-active")}
              >
                {c === "Mine" ? "My drills" : c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 overflow-y-auto p-4">
          {cat === "All" && !q && (
            <button
              type="button"
              onClick={() => onPick(BLANK_DRILL)}
              className="flex min-h-[200px] flex-col items-center justify-center gap-1 border border-dashed border-wire text-center hover:border-cream/60"
            >
              <span className="text-[15px] font-semibold text-text-bright">Blank pitch</span>
              <span className="text-[13px] text-text-dim">Draw your own drill</span>
            </button>
          )}
          {list.map((d) => {
            const own = d.lib.startsWith("mine-");
            return (
              <article key={d.lib} className="flex flex-col border border-wire bg-surface-2">
                <button
                  type="button"
                  onClick={() => onPick(d)}
                  className="group flex flex-1 flex-col text-left"
                >
                  <div className="aspect-[105/68] bg-[#1d3a2c]">
                    <DrillDiagram
                      items={d.items}
                      pitch={d.pitch}
                      className="h-full w-full"
                      label={d.name}
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3">
                    <span className="label-xs text-accent-sea">
                      {own ? `My drill · ${d.cat}` : d.cat}
                    </span>
                    <span className="text-[15px] font-semibold leading-snug text-text-bright group-hover:underline">
                      {d.name}
                    </span>
                    <span className="num-flat text-[12.5px] text-text-dim">
                      {d.dur} min{d.players ? ` · ${d.players}` : ""}
                    </span>
                  </div>
                </button>
                {own && (
                  <button
                    type="button"
                    onClick={() => onRemoveMine(d.lib)}
                    className="tap border-t border-wire text-[12.5px] font-semibold text-text-faint hover:text-reaction-bad"
                  >
                    Remove from My drills
                  </button>
                )}
              </article>
            );
          })}
          {!list.length && (
            <p className="col-span-full py-10 text-center text-[14px] text-text-dim">
              Nothing matches “{q}”. Try a shorter word, or start from a blank pitch.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
