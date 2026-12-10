import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { DrillDiagram } from "@/components/training/diagram";
import { comingIds, displayName, type NameMode } from "@/components/training/players";
import { fetchPlayers, type Player } from "@/lib/squad";
import {
  bulletLines,
  clock,
  drillTimes,
  getSession,
  KIT,
  prettyDate,
  toMinutes,
  totalMinutes,
  type TrainingSession,
} from "@/lib/training";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/training-print/$sessionId")({
  head: () => ({
    meta: [
      { title: "Session sheet — Ipanema" },
      {
        name: "description",
        content:
          "The training session as one printable sheet: drills, drawings, times, who is coming and the groups.",
      },
      { property: "og:title", content: "Session sheet — Ipanema" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrintSheet,
});

/**
 * The session as paper: A4 landscape, ink on white, each drill kept whole on its page. "Save as PDF" in the
 * browser's print window turns it into a file to send to the other coaches.
 *
 * Names: a sheet left on a bench can be read by anyone, so the coach can print first names or initials instead
 * of full names.
 */
function PrintSheet() {
  const { sessionId } = Route.useParams();
  const navigate = useNavigate();
  const [s, setS] = useState<TrainingSession | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [mode, setMode] = useState<NameMode>("first");
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    getSession(sessionId)
      .then((x) => (x ? setS(x) : setMissing(true)))
      .catch(() => setMissing(true));
    fetchPlayers()
      .then(setPlayers)
      .catch(() => {});
  }, [sessionId]);

  if (missing) return <p className="p-10 text-text-dim">Session not found.</p>;
  if (!s) return <p className="p-10 text-text-dim">Loading…</p>;

  const squad = players.filter((p) => p.active);
  const times = drillTimes(s);
  const start = toMinutes(s.start);
  const total = totalMinutes(s);
  const coming = comingIds(s, squad);
  const name = (id: string) => displayName(id, squad, mode);

  return (
    <div className="training-print min-h-screen pb-10">
      <style>{PRINT_CSS}</style>

      {/* controls — never printed */}
      <div className="sticky top-0 z-10 border-b border-wire bg-bg print:hidden">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3 px-4 py-3">
          <button
            type="button"
            className="btn btn-secondary px-3"
            onClick={() => navigate({ to: "/training/$sessionId", params: { sessionId } })}
          >
            <ArrowLeft size={16} /> Back
          </button>
          <div className="flex border border-wire" role="group" aria-label="Names on the sheet">
            {(
              [
                ["full", "Full names"],
                ["first", "First names"],
                ["initials", "Initials"],
              ] as const
            ).map(([m, l]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "tap border-l border-wire px-3 text-[13px] font-semibold first:border-l-0",
                  mode === m ? "bg-surface-3 text-text-bright" : "text-text-dim hover:text-text",
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <span className="hidden text-[13px] text-text-faint md:inline">
            To get a PDF, choose “Save as PDF” in the print window.
          </span>
          <button type="button" className="btn btn-primary ml-auto" onClick={() => window.print()}>
            <Printer size={16} /> Print / Save as PDF
          </button>
        </div>
      </div>

      <div className="sheet">
        <div className="sheet-top">
          <div>
            <div className="eyebrow">
              {[s.team, s.date ? prettyDate(s.date, true) : ""].filter(Boolean).join(" · ")}
            </div>
            <h1>{s.title || "Training session"}</h1>
            {s.focus && <p className="focus">Focus: {s.focus}</p>}
          </div>
          <div className="when">
            <div className="big">
              {clock(start)}–{clock(start + total)}
            </div>
            <div>
              {total} min · {s.drills.length} drill{s.drills.length === 1 ? "" : "s"}
              {coming.length ? ` · ${coming.length} players` : ""}
            </div>
          </div>
        </div>

        {(coming.length > 0 || s.notes) && (
          <div className="sheet-info">
            {coming.length > 0 && (
              <p>
                <b>Coming ({coming.length}):</b> {coming.map(name).join(", ")}
              </p>
            )}
            {s.notes && (
              <p>
                <b>Notes:</b> {s.notes}
              </p>
            )}
          </div>
        )}

        {s.drills.map((d, i) => {
          const pts = bulletLines(d.points);
          const groups = d.groups.filter((g) => g.members.length);
          return (
            <article key={d.id} className="drill">
              <div className="dia">
                <DrillDiagram
                  items={d.items}
                  pitch={d.pitch}
                  label={d.name}
                  className="block h-auto w-full"
                />
              </div>
              <div className="txt">
                <div className="time">
                  {clock(times[i]![0])}–{clock(times[i]![1])} · {d.dur} min
                </div>
                <h2>
                  {i + 1}. {d.name}
                </h2>
                <div className="meta">{[d.cat, d.players, d.area].filter(Boolean).join(" · ")}</div>
                {d.setup && <p>{d.setup}</p>}
                {pts.length > 0 && (
                  <>
                    <div className="k">Coaching points</div>
                    <ul>
                      {pts.map((p, j) => (
                        <li key={j}>{p}</li>
                      ))}
                    </ul>
                  </>
                )}
                {d.rules && (
                  <p>
                    <b>Rules:</b> {d.rules}
                  </p>
                )}
                {groups.length > 0 && (
                  <div className="groups">
                    {groups.map((g) => (
                      <p key={g.id}>
                        <span className="dot" style={{ background: KIT[g.kit].fill }} />
                        <b>{g.name}:</b> {g.members.map(name).join(", ")}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {!s.drills.length && <p className="empty">No drills in this session yet.</p>}

        <div className="legend">
          <span>
            <svg viewBox="0 0 44 12" aria-hidden="true">
              <line
                x1="4"
                y1="6"
                x2="34"
                y2="6"
                stroke="#222"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <path d="M34 2l7 4-7 4z" fill="#222" />
            </svg>{" "}
            Pass
          </span>
          <span>
            <svg viewBox="0 0 44 12" aria-hidden="true">
              <line x1="4" y1="6" x2="34" y2="6" stroke="#222" strokeWidth="1.6" />
              <path d="M34 2l7 4-7 4z" fill="#222" />
            </svg>{" "}
            Run
          </span>
          <span>
            <svg viewBox="0 0 44 12" aria-hidden="true">
              <path
                d="M4 6l4-3 4 6 4-6 4 6 4-6 4 6 4-3"
                fill="none"
                stroke="#222"
                strokeWidth="1.6"
              />
              <path d="M34 2l7 4-7 4z" fill="#222" />
            </svg>{" "}
            Dribble
          </span>
          <span className="by">Made with Ipanema</span>
        </div>
      </div>
    </div>
  );
}

const PRINT_CSS = `
.training-print .sheet{background:#fff;color:#16141c;max-width:1180px;margin:20px auto;padding:28px 32px;font-family:"Hanken Grotesk",system-ui,sans-serif;font-size:13px;line-height:1.45}
.training-print .sheet-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-end;border-bottom:2px solid #16141c;padding-bottom:10px}
.training-print .eyebrow{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#4a4658}
.training-print h1{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:800;text-transform:uppercase;font-size:34px;line-height:1.02;margin:2px 0 0;color:#16141c}
.training-print .focus{margin:4px 0 0;font-size:14px}
.training-print .when{text-align:right;color:#4a4658;white-space:nowrap}
.training-print .when .big{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:800;font-size:30px;line-height:1;color:#16141c}
.training-print .sheet-info{border-bottom:1px solid #bbb;padding:8px 0}
.training-print .sheet-info p{margin:2px 0}
.training-print .drill{display:grid;grid-template-columns:minmax(0,44%) minmax(0,1fr);gap:18px;padding:12px 0;border-bottom:1px solid #bbb;break-inside:avoid;page-break-inside:avoid}
.training-print .dia svg{max-height:82mm;width:100%}
.training-print .time{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:800;font-size:17px;color:#2d5fc4}
.training-print h2{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:800;text-transform:uppercase;font-size:22px;line-height:1.05;margin:0;color:#16141c}
.training-print .meta{color:#4a4658;margin-bottom:4px}
.training-print .txt p{margin:4px 0}
.training-print .k{font-weight:700;margin-top:6px}
.training-print ul{margin:2px 0 4px;padding-left:18px;list-style:disc}
.training-print .groups{margin-top:6px;border-top:1px dashed #bbb;padding-top:4px}
.training-print .dot{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid #444;margin-right:6px;vertical-align:-1px}
.training-print .legend{display:flex;gap:18px;align-items:center;padding-top:10px;color:#4a4658;font-size:12px}
.training-print .legend svg{width:40px;height:11px;vertical-align:middle;margin-right:4px}
.training-print .legend .by{margin-left:auto}
.training-print .empty{padding:20px 0;color:#4a4658}
@media (max-width:760px){.training-print .sheet{margin:0;padding:18px}.training-print .sheet-top{flex-direction:column;align-items:flex-start}.training-print .when{text-align:left}.training-print .drill{grid-template-columns:1fr}}
@media print{
  @page{size:A4 landscape;margin:10mm}
  :root{color-scheme:light!important;background:#fff!important}
  html,body,body *:has(.training-print){background:#fff!important;background-image:none!important}
  body::before,body::after{display:none!important}
  .training-print{padding:0!important;min-height:0!important}
  .training-print .sheet{margin:0;padding:0;max-width:none;box-shadow:none;font-size:11.5px}
  .training-print .sheet *{color:#16141c}
  .training-print .time{color:#2d5fc4!important}
  .training-print .drill{grid-template-columns:96mm minmax(0,1fr)}
  .training-print .dia,.training-print .dia *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .training-print .dot{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;
