import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Printer, Settings2, Trash2, X } from "lucide-react";
import { AppHeader, Screen } from "@/components/ip/chrome";
import { Segmented } from "@/components/ip/primitives";
import { Board, clampAll } from "@/components/training/board";
import { LibraryPanel } from "@/components/training/library";
import { comingIds, PlayersPanel } from "@/components/training/players";
import { fetchPlayers, type Player } from "@/lib/squad";
import { cn } from "@/lib/utils";
import {
  CATEGORIES,
  clock,
  deleteMyDrill,
  deleteSession,
  drillFrom,
  drillTimes,
  getSession,
  listMyDrills,
  PITCH,
  prettyDate,
  saveMyDrill,
  saveSession,
  toMinutes,
  totalMinutes,
  type Drill,
  type LibraryDrill,
  type PitchKind,
  type TrainingSession,
} from "@/lib/training";

export const Route = createFileRoute("/_authenticated/training/$sessionId")({
  validateSearch: (s: Record<string, unknown>): { add?: boolean } =>
    s["add"] ? { add: true } : {},
  head: () => ({
    meta: [
      { title: "Training session — Ipanema" },
      {
        name: "description",
        content:
          "Build a training session: drills in order, drawn on the pitch, with times, instructions and groups.",
      },
      { property: "og:title", content: "Training session — Ipanema" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Builder,
});

type Tab = "drills" | "players";
type SaveState = "saved" | "saving" | "error";

/**
 * The session builder. Two tabs only: the drills (in order, each drawn and explained) and the players (who is
 * coming, which group). Session details sit behind one button, printing behind another; nothing else competes
 * with the pitch.
 */
function Builder() {
  const { sessionId } = Route.useParams();
  const { add } = Route.useSearch();
  const navigate = useNavigate();
  const [s, setS] = useState<TrainingSession | null>(null);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState<Tab>("drills");
  const [cur, setCur] = useState<string | null>(null);
  const [libOpen, setLibOpen] = useState(!!add);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [mine, setMine] = useState<LibraryDrill[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>("saved");
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<TrainingSession | null>(null);

  useEffect(() => {
    getSession(sessionId)
      .then((x) => {
        if (!x) return setMissing(true);
        setS(x);
        latest.current = x;
        setCur(x.drills[0]?.id ?? null);
      })
      .catch(() => setMissing(true));
    listMyDrills()
      .then(setMine)
      .catch(() => {});
    fetchPlayers()
      .then(setPlayers)
      .catch((e: unknown) =>
        setPlayersError(e instanceof Error ? e.message : "Could not load the squad"),
      );
  }, [sessionId]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!latest.current) return;
    setSave("saving");
    try {
      await saveSession(latest.current);
      setSave("saved");
    } catch {
      setSave("error");
    }
  }, []);

  // save a moment after the last change, and before leaving
  const patch = useCallback(
    (p: Partial<TrainingSession>) => {
      setS((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...p };
        latest.current = next;
        return next;
      });
      setSave("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 700);
    },
    [flush],
  );
  useEffect(() => () => void flush(), [flush]);

  const flash = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(""), 2600);
  };

  if (missing)
    return (
      <>
        <AppHeader onBack={() => navigate({ to: "/training" })} />
        <Screen className="py-16 text-center">
          <h1 className="display-i text-[32px] text-text-bright">Session not found</h1>
          <Link to="/training" className="btn btn-secondary mt-6">
            All sessions
          </Link>
        </Screen>
      </>
    );
  if (!s)
    return (
      <>
        <AppHeader onBack={() => navigate({ to: "/training" })} />
        <Screen className="py-16 text-text-dim">Loading…</Screen>
      </>
    );

  const times = drillTimes(s);
  const start = toMinutes(s.start);
  const total = totalMinutes(s);
  const drill = s.drills.find((d) => d.id === cur) ?? s.drills[0] ?? null;
  const di = drill ? s.drills.indexOf(drill) : -1;
  const coming = comingIds(
    s,
    players.filter((p) => p.active),
  ).length;

  const setDrill = (p: Partial<Drill>) => {
    if (!drill) return;
    patch({ drills: s.drills.map((d) => (d.id === drill.id ? { ...d, ...p } : d)) });
  };
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= s.drills.length) return;
    const next = [...s.drills];
    [next[i], next[j]] = [next[j]!, next[i]!];
    patch({ drills: next });
  };
  const removeDrill = (id: string) => {
    const i = s.drills.findIndex((d) => d.id === id);
    const next = s.drills.filter((d) => d.id !== id);
    patch({ drills: next });
    setCur(next[Math.min(i, next.length - 1)]?.id ?? null);
    flash("Drill removed");
  };
  const pick = (src: LibraryDrill) => {
    const d = drillFrom(src);
    const at = di < 0 ? s.drills.length : di + 1;
    const next = [...s.drills];
    next.splice(at, 0, d);
    patch({ drills: next });
    setCur(d.id);
    setTab("drills");
    setLibOpen(false);
  };
  const keep = async () => {
    if (!drill) return;
    try {
      const lib = await saveMyDrill(drill);
      setDrill({ lib });
      setMine(await listMyDrills());
      flash(drill.lib.startsWith("mine-") ? "Updated in My drills" : "Saved to My drills");
    } catch {
      flash("Could not save the drill");
    }
  };

  return (
    <>
      <AppHeader
        onBack={() => {
          void flush();
          navigate({ to: "/training" });
        }}
      />
      <Screen className="pb-16 pt-5 md:pt-7">
        {/* ---------- the session in one line ---------- */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-full md:basis-0">
            <input
              value={s.title}
              onChange={(e) => patch({ title: e.target.value })}
              aria-label="Session title"
              maxLength={80}
              className="display-i w-full border-b border-transparent bg-transparent text-[32px] leading-tight text-text-bright outline-none hover:border-wire focus:border-cream/60 md:text-[44px]"
            />
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className="num-flat mt-1 text-left text-[14px] text-text-dim hover:text-text"
            >
              {[
                s.team,
                s.date ? prettyDate(s.date, true) : "Set a date",
                `${clock(start)}–${clock(start + total)}`,
                `${total} min`,
                coming ? `${coming} coming` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "text-[12.5px]",
                save === "error" ? "text-reaction-bad" : "text-text-faint",
              )}
              role="status"
            >
              {note ||
                (save === "saving"
                  ? "Saving…"
                  : save === "error"
                    ? "Not saved — check your connection"
                    : "Saved")}
            </span>
            <button
              type="button"
              className="btn btn-secondary px-3"
              onClick={() => setDetailsOpen(true)}
              aria-label="Session details"
            >
              <Settings2 size={16} />
              <span className="hidden sm:inline">Details</span>
            </button>
            <Link
              to="/training-print/$sessionId"
              params={{ sessionId: s.id }}
              onClick={() => void flush()}
              className="btn btn-primary px-4"
            >
              <Printer size={16} /> Print / PDF
            </Link>
          </div>
        </div>

        <div className="mb-4 max-w-[340px]">
          <Segmented<Tab>
            ariaLabel="Show"
            value={tab}
            onChange={setTab}
            options={[
              { value: "drills", label: `Drills (${s.drills.length})` },
              { value: "players", label: `Players${coming ? ` (${coming})` : ""}` },
            ]}
          />
        </div>

        {tab === "players" ? (
          <PlayersPanel session={s} players={players} loadError={playersError} onChange={patch} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] border border-wire bg-surface lg:grid-cols-[260px_minmax(0,1fr)]">
            {/* ---------- running order ---------- */}
            <nav
              aria-label="Running order"
              className="border-b border-wire lg:border-b-0 lg:border-r"
            >
              <ol className="flex overflow-x-auto lg:flex-col">
                {s.drills.map((d, i) => {
                  const on = d.id === drill?.id;
                  return (
                    <li
                      key={d.id}
                      className={cn(
                        "relative w-[220px] shrink-0 border-r border-wire lg:w-auto lg:border-b lg:border-r-0",
                        on && "bg-surface-2",
                      )}
                    >
                      {on && (
                        <span
                          className="absolute inset-y-0 left-0 w-[3px] bg-accent-sea"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setCur(d.id)}
                        className="grid w-full grid-cols-[52px_minmax(0,1fr)] gap-2 px-3 py-3 text-left"
                      >
                        <span className="num leading-none text-text-bright">
                          <span className="block text-[20px]">{clock(times[i]![0])}</span>
                          <span className="mt-1 block text-[14px] text-text-faint">
                            {clock(times[i]![1])}
                          </span>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14.5px] font-semibold text-text-bright">
                            {d.name || "Untitled drill"}
                          </span>
                          <span className="num-flat block text-[12.5px] text-text-dim">
                            {d.dur} min{d.players ? ` · ${d.players}` : ""}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                <li className="flex w-[180px] shrink-0 items-center p-3 lg:w-auto">
                  <button
                    type="button"
                    className="btn btn-secondary w-full"
                    onClick={() => setLibOpen(true)}
                  >
                    <Plus size={16} /> Add drill
                  </button>
                </li>
              </ol>
            </nav>

            {/* ---------- the drill ---------- */}
            {!drill ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 p-8 text-center">
                <p className="display-i text-[26px] text-text-bright">No drills yet</p>
                <p className="max-w-[360px] text-[14.5px] text-text-dim">
                  Most sessions are 3–4 drills. Pick from the library or start from a blank pitch.
                </p>
                <button
                  type="button"
                  className="btn btn-primary mt-2"
                  onClick={() => setLibOpen(true)}
                >
                  <Plus size={16} /> Add drill
                </button>
              </div>
            ) : (
              <section className="min-w-0" aria-label={drill.name}>
                <div className="flex flex-wrap items-end gap-3 border-b border-wire px-4 py-3">
                  <div className="min-w-0 flex-1 basis-full sm:basis-0">
                    <span className="label-xs text-accent-sea">
                      Drill {di + 1} · {clock(times[di]![0])}–{clock(times[di]![1])}
                    </span>
                    <input
                      value={drill.name}
                      onChange={(e) => setDrill({ name: e.target.value })}
                      aria-label="Drill name"
                      maxLength={60}
                      className="display-i block w-full border-b border-transparent bg-transparent text-[26px] leading-tight text-text-bright outline-none hover:border-wire focus:border-cream/60"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-[13px] text-text-dim">
                    Min
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={120}
                      step={5}
                      value={drill.dur}
                      onChange={(e) =>
                        setDrill({
                          dur: Math.min(240, Math.max(0, parseInt(e.target.value, 10) || 0)),
                        })
                      }
                      className="tap w-[72px] border border-wire bg-surface-2 px-2 text-[16px] text-text"
                    />
                  </label>
                  <div className="flex border border-wire" role="group" aria-label="Pitch">
                    {(Object.keys(PITCH) as PitchKind[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={drill.pitch === p}
                        onClick={() => setDrill({ pitch: p, items: clampAll(drill.items, p) })}
                        className={cn(
                          "tap border-l border-wire px-3 text-[13px] font-semibold first:border-l-0",
                          drill.pitch === p
                            ? "bg-surface-3 text-text-bright"
                            : "text-text-dim hover:text-text",
                        )}
                      >
                        {p === "full" ? "Full" : p === "half" ? "Half" : "Area"}
                      </button>
                    ))}
                  </div>
                </div>

                <Board drill={drill} onChange={setDrill} />

                {/* ---------- instructions ---------- */}
                <div className="grid gap-4 p-4 md:grid-cols-2">
                  <Text
                    label="Organisation"
                    value={drill.setup}
                    onChange={(v) => setDrill({ setup: v })}
                    placeholder="How it is set up and how it runs"
                  />
                  <Text
                    label="Coaching points"
                    value={drill.points}
                    onChange={(v) => setDrill({ points: v })}
                    placeholder="One point per line"
                  />
                  <Text
                    label="Rules & scoring"
                    value={drill.rules}
                    onChange={(v) => setDrill({ rules: v })}
                    placeholder="Touches, points, progressions"
                  />
                  <div className="grid grid-cols-2 content-start gap-3">
                    <Line
                      label="Players"
                      value={drill.players}
                      onChange={(v) => setDrill({ players: v })}
                      placeholder="4v4+2"
                    />
                    <Line
                      label="Area"
                      value={drill.area}
                      onChange={(v) => setDrill({ area: v })}
                      placeholder="30×20 m"
                    />
                    <label className="col-span-2 block">
                      <span className="label-sm mb-1.5 block text-text-dim">Type</span>
                      <select
                        value={drill.cat}
                        onChange={(e) => setDrill({ cat: e.target.value as Drill["cat"] })}
                        className="tap w-full border border-wire bg-surface-2 px-3 text-[16px] text-text"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-wire px-4 py-3">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => move(di, -1)}
                    disabled={di === 0}
                    aria-label="Move earlier"
                  >
                    <ArrowUp size={15} /> <span className="hidden sm:inline">Earlier</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => move(di, 1)}
                    disabled={di === s.drills.length - 1}
                    aria-label="Move later"
                  >
                    <ArrowDown size={15} /> <span className="hidden sm:inline">Later</span>
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => void keep()}>
                    {drill.lib.startsWith("mine-") ? "Update My drill" : "Save to My drills"}
                  </button>
                  <ConfirmButton
                    label="Remove drill"
                    confirm="Tap again to remove"
                    onConfirm={() => removeDrill(drill.id)}
                  />
                </div>
              </section>
            )}
          </div>
        )}
      </Screen>

      <LibraryPanel
        open={libOpen}
        mine={mine}
        onClose={() => setLibOpen(false)}
        onPick={pick}
        onRemoveMine={(lib) => {
          void deleteMyDrill(lib).then(() => listMyDrills().then(setMine));
        }}
      />
      {detailsOpen && (
        <Details
          s={s}
          onChange={patch}
          onClose={() => setDetailsOpen(false)}
          onDelete={async () => {
            if (timer.current) clearTimeout(timer.current);
            latest.current = null;
            await deleteSession(s.id).catch(() => {});
            navigate({ to: "/training" });
          }}
        />
      )}
    </>
  );
}

function Text({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="label-sm mb-1.5 block text-text-dim">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full resize-y border border-wire bg-surface-2 px-3 py-2.5 text-[16px] leading-relaxed text-text placeholder:text-text-faint focus:border-cream/60 md:text-[15px]"
      />
    </label>
  );
}

function Line({
  label,
  value,
  onChange,
  placeholder,
  max = 30,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
}) {
  return (
    <label className="block">
      <span className="label-sm mb-1.5 block text-text-dim">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={max}
        className="tap w-full border border-wire bg-surface-2 px-3 text-[16px] text-text placeholder:text-text-faint focus:border-cream/60"
      />
    </label>
  );
}

function ConfirmButton({
  label,
  confirm,
  onConfirm,
}: {
  label: string;
  confirm: string;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={cn("btn ml-auto", armed ? "alarm" : "btn-secondary text-text-dim")}
    >
      <Trash2 size={15} /> {armed ? confirm : label}
    </button>
  );
}

/** Team, date, start time, focus and notes — set once, so they live behind a button. */
function Details({
  s,
  onChange,
  onClose,
  onDelete,
}: {
  s: TrainingSession;
  onChange: (p: Partial<TrainingSession>) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Session details"
        className="w-full max-w-[520px] border border-cream bg-surface p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="display-i text-[26px] leading-none text-text-bright">Session details</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap flex items-center justify-center text-text-dim hover:text-text"
          >
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Line
            label="Team"
            value={s.team}
            onChange={(v) => onChange({ team: v })}
            placeholder="P15"
          />
          <label className="block">
            <span className="label-sm mb-1.5 block text-text-dim">Date</span>
            <input
              type="date"
              value={s.date}
              onChange={(e) => onChange({ date: e.target.value })}
              className="tap w-full border border-wire bg-surface-2 px-3 text-[16px] text-text"
            />
          </label>
          <label className="block">
            <span className="label-sm mb-1.5 block text-text-dim">Start</span>
            <input
              type="time"
              value={s.start}
              onChange={(e) => onChange({ start: e.target.value })}
              className="tap w-full border border-wire bg-surface-2 px-3 text-[16px] text-text"
            />
          </label>
          <div className="flex flex-col justify-end pb-3 text-[13.5px] text-text-dim">
            Ends {clock(toMinutes(s.start) + totalMinutes(s))} · {totalMinutes(s)} min
          </div>
          <div className="col-span-2">
            <Line
              label="Focus"
              max={140}
              value={s.focus}
              onChange={(v) => onChange({ focus: v })}
              placeholder="Win the ball back fast"
            />
          </div>
          <div className="col-span-2">
            <Text
              label="Notes for the sheet"
              value={s.notes}
              onChange={(v) => onChange({ notes: v })}
              placeholder="Bibs, equipment, who brings the balls…"
            />
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3">
          <ConfirmButton
            label="Delete session"
            confirm="Tap again to delete"
            onConfirm={onDelete}
          />
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
