import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Plus, Shuffle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Player } from "@/lib/squad";
import {
  autoSplit,
  guestId,
  isGuest,
  KIT,
  KITS,
  uid,
  type Drill,
  type Group,
  type Kit,
  type TrainingSession,
} from "@/lib/training";

/**
 * Who is coming, and who plays where. Attendance is ticked once for the session; groups are set per drill,
 * because the 4v4 groups are rarely the game groups. Everything here prints on the session sheet.
 */

export type NameMode = "full" | "first" | "initials";

export function displayName(id: string, players: Player[], mode: NameMode = "full"): string {
  const full = isGuest(id)
    ? id.slice(6)
    : (players.find((p) => p.id === id)?.full_name ?? "Removed player");
  const parts = full.trim().split(/\s+/);
  if (mode === "initials") return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  if (mode === "first")
    return parts.length > 1
      ? `${parts[0]} ${parts[parts.length - 1]![0]?.toUpperCase()}.`
      : parts[0]!;
  return full;
}

export function comingIds(s: TrainingSession, players: Player[]): string[] {
  const ids = s.attendance.present.filter((id) => players.some((p) => p.id === id));
  return [...ids, ...s.attendance.guests.map(guestId)];
}

const GROUP_NAMES: Record<Kit, string> = {
  y: "Yellow",
  b: "Blue",
  k: "Black",
  o: "Orange",
  w: "White",
};

export function PlayersPanel({
  session,
  players,
  loadError,
  onChange,
}: {
  session: TrainingSession;
  players: Player[];
  loadError: string | null;
  onChange: (patch: Partial<TrainingSession>) => void;
}) {
  const squad = useMemo(() => players.filter((p) => p.active), [players]);
  const [guest, setGuest] = useState("");
  const [drillId, setDrillId] = useState<string | null>(session.drills[0]?.id ?? null);
  const present = new Set(session.attendance.present);
  const coming = comingIds(session, squad);
  const drill = session.drills.find((d) => d.id === drillId) ?? session.drills[0];
  const keepers = new Set(squad.filter((p) => p.position === "GK").map((p) => p.id));

  const setAttendance = (presentIds: string[], guests = session.attendance.guests) => {
    // a player who is no longer coming leaves every group too
    const stillThere = new Set([...presentIds, ...guests.map(guestId)]);
    const drills = session.drills.map((d) => ({
      ...d,
      groups: d.groups.map((g) => ({ ...g, members: g.members.filter((m) => stillThere.has(m)) })),
    }));
    onChange({ attendance: { present: presentIds, guests }, drills });
  };
  const toggle = (id: string) =>
    setAttendance(
      present.has(id)
        ? session.attendance.present.filter((x) => x !== id)
        : [...session.attendance.present, id],
    );
  const addGuest = () => {
    const name = guest.trim();
    if (!name || session.attendance.guests.includes(name)) return;
    setAttendance(session.attendance.present, [...session.attendance.guests, name]);
    setGuest("");
  };

  const setGroups = (groups: Group[]) => {
    if (!drill) return;
    onChange({ drills: session.drills.map((d) => (d.id === drill.id ? { ...d, groups } : d)) });
  };
  const groups = drill?.groups ?? [];
  const addGroup = () => {
    const used = new Set(groups.map((g) => g.kit));
    const kit = KITS.find((k) => !used.has(k)) ?? "y";
    const sameKit = groups.filter((g) => g.kit === kit).length;
    setGroups([
      ...groups,
      {
        id: uid(),
        name: `${GROUP_NAMES[kit]}${sameKit ? ` ${sameKit + 1}` : ""}`,
        kit,
        members: [],
      },
    ]);
  };
  const assign = (memberId: string, groupId: string) => {
    setGroups(
      groups.map((g) => ({
        ...g,
        members:
          g.id === groupId
            ? g.members.includes(memberId)
              ? g.members.filter((m) => m !== memberId)
              : [...g.members, memberId]
            : g.members.filter((m) => m !== memberId),
      })),
    );
  };
  const split = (n: number) => {
    const kits: Kit[] = ["y", "k", "b", "o", "w"];
    const base =
      groups.length === n
        ? groups
        : Array.from({ length: n }, (_, i) => ({
            id: uid(),
            name: GROUP_NAMES[kits[i % 5]!],
            kit: kits[i % 5]!,
            members: [] as string[],
          }));
    const parts = autoSplit(coming, keepers, n);
    setGroups(base.map((g, i) => ({ ...g, members: parts[i] ?? [] })));
  };
  const copyFrom = (src: Drill) =>
    setGroups(src.groups.map((g) => ({ ...g, id: uid(), members: [...g.members] })));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-px bg-wire lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* ---------- attendance ---------- */}
      <section className="bg-surface p-4 md:p-5" aria-label="Who is coming">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="display-i text-[24px] leading-none text-text-bright">Who's coming</h2>
          <span className="num text-[22px] text-text-bright">
            {coming.length}
            <span className="text-[15px] text-text-faint">
              /{squad.length + session.attendance.guests.length}
            </span>
          </span>
        </div>

        {loadError && <p className="mb-3 text-[13px] text-reaction-bad">{loadError}</p>}

        {squad.length === 0 && !loadError ? (
          <div className="border border-dashed border-wire p-4 text-[14px] text-text-dim">
            Your squad is empty.{" "}
            <Link to="/squad" className="font-semibold text-accent-sea underline">
              Add your players
            </Link>{" "}
            once and they appear here for every session — or add names as guests below.
          </div>
        ) : (
          <>
            <div className="mb-2 flex gap-2">
              <button
                type="button"
                className="fchip"
                onClick={() => setAttendance(squad.map((p) => p.id))}
              >
                All coming
              </button>
              <button type="button" className="fchip" onClick={() => setAttendance([])}>
                Clear
              </button>
            </div>
            <ul className="divide-y divide-wire border-y border-wire">
              {squad.map((p) => {
                const on = present.has(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(p.id)}
                      className="tap flex w-full items-center gap-3 px-1 text-left"
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center border",
                          on ? "border-cream bg-cream text-ink" : "border-wire",
                        )}
                      >
                        {on && <Check size={15} strokeWidth={3} />}
                      </span>
                      <span className="num-flat w-7 shrink-0 text-right text-[13px] text-text-faint">
                        {p.shirt ?? ""}
                      </span>
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[15px]",
                          on ? "text-text-bright" : "text-text-dim",
                        )}
                      >
                        {p.full_name}
                      </span>
                      {p.position && <span className="label-xs text-text-faint">{p.position}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="mt-4">
          <span className="label-sm text-text-dim">Guests</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {session.attendance.guests.map((g) => (
              <span
                key={g}
                className="flex items-center gap-1 border border-wire bg-surface-2 pl-2.5 text-[13.5px] text-text"
              >
                {g}
                <button
                  type="button"
                  aria-label={`Remove ${g}`}
                  className="tap flex items-center justify-center text-text-faint hover:text-reaction-bad"
                  onClick={() =>
                    setAttendance(
                      session.attendance.present,
                      session.attendance.guests.filter((x) => x !== g),
                    )
                  }
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addGuest();
            }}
          >
            <input
              value={guest}
              onChange={(e) => setGuest(e.target.value)}
              placeholder="Trialist, player from another team…"
              aria-label="Guest name"
              maxLength={40}
              className="tap min-w-0 flex-1 border border-wire bg-surface-2 px-3 text-[16px] text-text placeholder:text-text-faint"
            />
            <button type="submit" className="btn btn-secondary">
              Add
            </button>
          </form>
        </div>
      </section>

      {/* ---------- groups ---------- */}
      <section className="bg-surface p-4 md:p-5" aria-label="Groups">
        <h2 className="display-i mb-3 text-[24px] leading-none text-text-bright">Groups</h2>
        {!session.drills.length ? (
          <p className="text-[14px] text-text-dim">Add drills first — groups are set per drill.</p>
        ) : (
          <>
            <div className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1">
              {session.drills.map((d, i) => (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={drill?.id === d.id}
                  onClick={() => setDrillId(d.id)}
                  className={cn("fchip shrink-0", drill?.id === d.id && "fchip-active")}
                >
                  {i + 1}. {d.name}
                  {d.groups.length > 0 && (
                    <span className="fchip-badge num-flat">{d.groups.length}</span>
                  )}
                </button>
              ))}
            </div>

            {coming.length === 0 ? (
              <p className="text-[14px] text-text-dim">
                Tick who's coming first, then split them into groups.
              </p>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="text-[13px] text-text-dim">Split everyone into</span>
                  {[2, 3, 4].map((n) => (
                    <button key={n} type="button" className="fchip" onClick={() => split(n)}>
                      <Shuffle size={13} /> {n}
                    </button>
                  ))}
                  <button type="button" className="fchip" onClick={addGroup}>
                    <Plus size={13} /> Group
                  </button>
                  {session.drills
                    .filter((d) => d.id !== drill?.id && d.groups.length)
                    .slice(0, 2)
                    .map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className="fchip"
                        onClick={() => copyFrom(d)}
                      >
                        Same as {session.drills.indexOf(d) + 1}
                      </button>
                    ))}
                </div>

                {groups.length > 0 && (
                  <div className="mb-4 grid gap-2 sm:grid-cols-2">
                    {groups.map((g) => (
                      <div key={g.id} className="border border-wire bg-surface-2 p-3">
                        <div className="mb-2 flex items-center gap-2">
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-wire"
                            style={{ background: KIT[g.kit].fill }}
                          />
                          <input
                            value={g.name}
                            aria-label="Group name"
                            maxLength={20}
                            onChange={(e) =>
                              setGroups(
                                groups.map((x) =>
                                  x.id === g.id ? { ...x, name: e.target.value } : x,
                                ),
                              )
                            }
                            className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-text-bright outline-none focus:underline"
                          />
                          <span className="num-flat text-[13px] text-text-faint">
                            {g.members.length}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${g.name}`}
                            className="flex h-8 w-8 items-center justify-center text-text-faint hover:text-reaction-bad"
                            onClick={() => setGroups(groups.filter((x) => x.id !== g.id))}
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <p className="text-[13.5px] leading-relaxed text-text-dim">
                          {g.members.length
                            ? g.members.map((m) => displayName(m, squad, "full")).join(", ")
                            : "Nobody yet"}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {groups.length > 0 && (
                  <ul className="divide-y divide-wire border-y border-wire">
                    {coming.map((id) => {
                      const mine = groups.find((g) => g.members.includes(id));
                      return (
                        <li key={id} className="flex flex-wrap items-center gap-2 py-1.5">
                          <span className="min-w-0 flex-1 truncate text-[14.5px] text-text">
                            {displayName(id, squad)}
                          </span>
                          <span className="flex gap-1">
                            {groups.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                aria-pressed={mine?.id === g.id}
                                aria-label={`${displayName(id, squad)} in ${g.name}`}
                                title={g.name}
                                onClick={() => assign(id, g.id)}
                                className="tap flex items-center justify-center"
                              >
                                <span
                                  className={cn(
                                    "block h-6 w-6 rounded-full border-2",
                                    mine?.id === g.id &&
                                      "outline outline-2 outline-offset-2 outline-cream",
                                  )}
                                  style={
                                    mine?.id === g.id
                                      ? {
                                          background: KIT[g.kit].fill,
                                          borderColor: g.kit === "k" ? "#f6f3fa" : KIT[g.kit].fill,
                                        }
                                      : {
                                          background: "transparent",
                                          borderColor: g.kit === "k" ? "#8982a0" : KIT[g.kit].fill,
                                        }
                                  }
                                />
                              </button>
                            ))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
