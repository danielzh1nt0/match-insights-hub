import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { AppHeader, Screen } from "@/components/ip/chrome";
import {
  clock,
  listSessions,
  newSession,
  prettyDate,
  saveSession,
  toMinutes,
  totalMinutes,
  trainingStore,
  type TrainingSession,
} from "@/lib/training";

export const Route = createFileRoute("/_authenticated/training/")({
  head: () => ({
    meta: [
      { title: "Training — Ipanema" },
      {
        name: "description",
        content:
          "Plan training sessions: drills, drawings, times, who is coming and the groups — printed as one sheet.",
      },
      { property: "og:title", content: "Training — Ipanema" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrainingList,
});

/** Every session the coach has planned, newest first, and the way to start the next one. */
function TrainingList() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState(false);

  useEffect(() => {
    trainingStore()
      .then((s) => setLocal(s === "local"))
      .catch(() => {});
    listSessions()
      .then(setSessions)
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Could not load your sessions");
        setSessions([]);
      });
  }, []);

  const create = async () => {
    const s = newSession(sessions?.[0]?.team ?? "");
    if (sessions?.[0]) s.start = sessions[0].start;
    try {
      await saveSession(s);
      navigate({ to: "/training/$sessionId", params: { sessionId: s.id }, search: { add: true } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the session");
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = (sessions ?? [])
    .filter((s) => s.date && new Date(`${s.date}T12:00:00`) >= today)
    .reverse();
  const past = (sessions ?? []).filter((s) => !s.date || new Date(`${s.date}T12:00:00`) < today);

  return (
    <>
      <AppHeader />
      <Screen className="py-6 md:py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="label-sm text-accent-sea">Training</span>
            <h1 className="display-i mt-1 text-[40px] leading-none text-text-bright md:text-[52px]">
              Sessions
            </h1>
          </div>
          <button type="button" className="btn btn-primary" onClick={create}>
            <Plus size={16} /> New session
          </button>
        </div>

        {local && (
          <p className="mb-5 border border-wire px-4 py-3 text-[13px] text-text-dim">
            Sessions are kept on this device for now. They move to your account once the database
            update is switched on.
          </p>
        )}
        {error && <p className="mb-5 text-[14px] text-reaction-bad">{error}</p>}

        {sessions === null ? (
          <p className="text-text-dim">Loading…</p>
        ) : sessions.length === 0 ? (
          <div className="border border-dashed border-wire px-6 py-14 text-center">
            <h2 className="display-i text-[28px] text-text-bright">Plan your first session</h2>
            <p className="mx-auto mt-2 max-w-[440px] text-[15px] text-text-dim">
              Pick 3–4 drills from the library, draw them, tick who's coming and print it as one
              sheet.
            </p>
            <button type="button" className="btn btn-primary mt-6" onClick={create}>
              <Plus size={16} /> New session
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {upcoming.length > 0 && <SessionGroup title="Coming up" sessions={upcoming} />}
            {past.length > 0 && <SessionGroup title="Earlier" sessions={past} />}
          </div>
        )}
      </Screen>
    </>
  );
}

function SessionGroup({ title, sessions }: { title: string; sessions: TrainingSession[] }) {
  return (
    <section>
      <h2 className="label-sm mb-2 text-text-dim">{title}</h2>
      <ul className="divide-y divide-wire border-y border-wire">
        {sessions.map((s) => {
          const start = toMinutes(s.start);
          const coming = s.attendance.present.length + s.attendance.guests.length;
          return (
            <li key={s.id}>
              <Link
                to="/training/$sessionId"
                params={{ sessionId: s.id }}
                className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4 py-4 transition-colors hover:bg-surface md:grid-cols-[120px_minmax(0,1fr)_auto]"
              >
                <span className="flex flex-col">
                  <span className="num text-[22px] leading-none text-text-bright">
                    {s.date ? prettyDate(s.date) : "No date"}
                  </span>
                  <span className="num-flat mt-1 text-[13px] text-text-faint">
                    {clock(start)}–{clock(start + totalMinutes(s))}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold text-text-bright">
                    {s.title || "Untitled session"}
                  </span>
                  <span className="block truncate text-[13.5px] text-text-dim">
                    {s.drills.length ? s.drills.map((d) => d.name).join(" · ") : "No drills yet"}
                  </span>
                </span>
                <span className="num-flat col-span-2 text-[13px] text-text-faint md:col-span-1 md:text-right">
                  {s.drills.length} drill{s.drills.length === 1 ? "" : "s"} · {totalMinutes(s)} min
                  {coming ? ` · ${coming} coming` : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
