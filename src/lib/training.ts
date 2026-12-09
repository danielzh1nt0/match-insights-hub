/**
 * Training builder (9 Dec 2026).
 *
 * Why this exists: the club's coaches build their sessions in PowerPoint and find it slow and fiddly. Here a
 * coach puts 3–4 drills in order, draws each one on a pitch, writes the instructions, ticks who is coming,
 * splits them into groups and prints the whole thing as one sheet.
 *
 * A session is stored as one row (the drills, drawings and groups as JSON) so the whole plan saves in one write
 * and an old plan always opens exactly as it was. Until the `training_sessions` table exists in the database
 * (migration 20261209090000) everything is kept on this device instead, so the screen works either way.
 */
import { supabase } from "@/integrations/supabase/client";

/* ---------------- Types ---------------- */

export type PitchKind = "full" | "half" | "area";
export type Kit = "y" | "b" | "k" | "o" | "w";
export type ArrowKind = "pass" | "run" | "drib";

export type BoardItem =
  | { t: "p"; x: number; y: number; c: Kit; n: string }
  | { t: "cone"; x: number; y: number }
  | { t: "pole"; x: number; y: number }
  | { t: "ball"; x: number; y: number }
  | { t: "goal"; x: number; y: number; r: number }
  | { t: "mini"; x: number; y: number; r: number }
  | { t: "rect"; x: number; y: number; w: number; h: number; c: Kit }
  | { t: "circ"; x: number; y: number; r: number; c: Kit }
  | { t: "arr"; x1: number; y1: number; x2: number; y2: number; k: ArrowKind }
  | { t: "txt"; x: number; y: number; s: string };

export type Group = { id: string; name: string; kit: Kit; members: string[] };

export type Drill = {
  id: string;
  /** Which library drill it came from (a starter id, "mine-…" for the coach's own, or "blank"). */
  lib: string;
  name: string;
  cat: DrillCategory;
  dur: number;
  players: string;
  area: string;
  pitch: PitchKind;
  setup: string;
  points: string;
  rules: string;
  items: BoardItem[];
  /** Who plays in which group in this drill. Members are player ids, or "guest:<name>". */
  groups: Group[];
};

export type Attendance = { present: string[]; guests: string[] };

export type TrainingSession = {
  id: string;
  title: string;
  team: string;
  date: string; // yyyy-mm-dd, local
  start: string; // hh:mm
  focus: string;
  notes: string;
  drills: Drill[];
  attendance: Attendance;
  updated_at?: string;
};

export const CATEGORIES = [
  "Warm-up",
  "Passing",
  "Possession",
  "Transition",
  "Finishing",
  "Defending",
  "Game",
] as const;
export type DrillCategory = (typeof CATEGORIES)[number];

export const PITCH: Record<PitchKind, { W: number; H: number; label: string }> = {
  full: { W: 105, H: 68, label: "Full pitch" },
  half: { W: 68, H: 52.5, label: "Half pitch" },
  area: { W: 40, H: 26, label: "Area" },
};

/** Bib colours. They are data (what the players wear), not interface colours. */
export const KIT: Record<Kit, { fill: string; name: string }> = {
  y: { fill: "#f4c542", name: "Yellow" },
  b: { fill: "#4f8dff", name: "Blue" },
  k: { fill: "#17151f", name: "Black" },
  o: { fill: "#ff8a3d", name: "Orange" },
  w: { fill: "#f2f2f2", name: "White" },
};
export const KITS = Object.keys(KIT) as Kit[];

/* ---------------- Small helpers ---------------- */

export const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const pad = (n: number) => String(n).padStart(2, "0");

export function localIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}

export function clock(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Start and end minute of every drill, back to back from the session start. */
export function drillTimes(s: Pick<TrainingSession, "start" | "drills">): [number, number][] {
  let t = toMinutes(s.start);
  return s.drills.map((d) => {
    const a = t;
    t += Math.max(0, Number(d.dur) || 0);
    return [a, t];
  });
}

export const totalMinutes = (s: Pick<TrainingSession, "drills">) =>
  s.drills.reduce((a, d) => a + Math.max(0, Number(d.dur) || 0), 0);

export function prettyDate(iso: string, long = false): string {
  if (!iso) return "";
  // midday, so a date-only string never slips a day across time zones
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(
    "en-GB",
    long
      ? { weekday: "long", day: "numeric", month: "long" }
      : { weekday: "short", day: "numeric", month: "short" },
  );
}

export function bulletLines(text: string): string[] {
  return String(text || "")
    .split("\n")
    .map((l) => l.replace(/^[-–•*]\s*/, "").trim())
    .filter(Boolean);
}

/* ---------------- The starter library ---------------- */

type Starter = Omit<Drill, "id" | "groups">;

const P = (x: number, y: number, c: Kit = "y", n = ""): BoardItem => ({ t: "p", x, y, c, n });
const Cn = (x: number, y: number): BoardItem => ({ t: "cone", x, y });
const Po = (x: number, y: number): BoardItem => ({ t: "pole", x, y });
const Bl = (x: number, y: number): BoardItem => ({ t: "ball", x, y });
const G = (x: number, y: number, r = 0): BoardItem => ({ t: "goal", x, y, r });
const M = (x: number, y: number, r = 0): BoardItem => ({ t: "mini", x, y, r });
const R = (x: number, y: number, w: number, h: number, c: Kit = "w"): BoardItem => ({
  t: "rect",
  x,
  y,
  w,
  h,
  c,
});
const A = (x1: number, y1: number, x2: number, y2: number, k: ArrowKind = "pass"): BoardItem => ({
  t: "arr",
  x1,
  y1,
  x2,
  y2,
  k,
});
const T = (x: number, y: number, s: string): BoardItem => ({ t: "txt", x, y, s });

const lanes: BoardItem[] = [];
[5, 10, 15, 20].forEach((y, i) => {
  [8, 16, 24, 32].forEach((x) => lanes.push(Cn(x, y - 1.6)));
  lanes.push(P(4, y), A(5.6, y, 33, y, i === 3 ? "drib" : "run"));
});

export const STARTER_DRILLS: Starter[] = [
  {
    lib: "rondo",
    name: "Rondo 5v2",
    cat: "Warm-up",
    dur: 12,
    players: "5v2",
    area: "14×14 m",
    pitch: "area",
    setup:
      "Square 14×14 m. Five on the outside, two defenders inside. The defender who wins the ball swaps with the player who lost it.",
    points:
      "Open your body before you receive\nPlay away from pressure — two touches max\nMove to make a new passing angle after every pass",
    rules:
      "Two touches. 10 passes in a row = 1 point. A pass split between the defenders = 2 points.",
    items: [
      R(13, 6, 14, 14),
      Cn(13, 6),
      Cn(27, 6),
      Cn(13, 20),
      Cn(27, 20),
      P(13, 10),
      P(20, 6),
      P(27, 11),
      P(23, 20),
      P(15, 20),
      P(18.5, 12, "b"),
      P(22, 15, "b"),
      Bl(14.3, 10.9),
      A(13, 10, 20, 6),
      A(20, 6, 27, 11),
    ],
  },
  {
    lib: "lanes",
    name: "Dynamic warm-up in lanes",
    cat: "Warm-up",
    dur: 12,
    players: "Whole group",
    area: "30×20 m",
    pitch: "area",
    setup:
      "Four lanes. Jog out, activation back: high knees, heel flicks, side steps, crossovers. Finish with three runs at 80%, the last lane with a ball.",
    points:
      "Short, quick ground contacts\nTall posture, relaxed shoulders\nBuild the intensity over the 12 minutes",
    rules: "",
    items: lanes,
  },
  {
    lib: "pattern",
    name: "Passing pattern to finish",
    cat: "Passing",
    dur: 20,
    players: "3 lines + GK",
    area: "Half pitch",
    pitch: "half",
    setup:
      "Three lines. A plays into B, B sets to C, C slides the ball into A's run and A finishes. Rotate A → B → C → A.",
    points:
      "Pass to the foot away from pressure\nCheck away before you check to the ball\nTime the run — arrive as the ball arrives",
    rules: "Two touches for B and C. Finish first time when you can.",
    items: [
      G(34, 0),
      P(34, 2.5, "w"),
      Cn(20, 47),
      Cn(34, 34),
      Cn(50, 26),
      P(20, 45, "y", "A"),
      P(34, 32, "y", "B"),
      P(50, 24, "y", "C"),
      Bl(21.6, 45.6),
      A(20, 45, 32.6, 33),
      A(34, 32, 48.6, 25),
      A(19.5, 43.5, 29, 18, "run"),
      A(49, 23.5, 30.5, 17.4),
    ],
  },
  {
    lib: "44",
    name: "4v4 + 2 possession",
    cat: "Possession",
    dur: 20,
    players: "4v4+2",
    area: "32×20 m",
    pitch: "area",
    setup:
      "4v4 in the area with a joker on each end line. The team with the ball plays with both jokers — 6v4.",
    points:
      "Make the pitch big — split the opponents to play through\nIf you can't play through, play around and switch\nOn loss: nearest presses, the rest sort man-to-man",
    rules:
      "Jokers have two touches. 6 passes in a row = 1 point. Joker to joker through the middle = 2 points.",
    items: [
      R(4, 3, 32, 20),
      P(10, 8),
      P(16, 17),
      P(24, 7),
      P(30, 16),
      P(13, 12, "b"),
      P(20, 10.5, "b"),
      P(27, 12, "b"),
      P(22, 18, "b"),
      P(4, 13, "o", "J"),
      P(36, 13, "o", "J"),
      Bl(11.5, 8.6),
      A(10, 8, 15.4, 16),
      A(16, 17, 24, 8.2),
    ],
  },
  {
    lib: "43",
    name: "4v3 transitions",
    cat: "Transition",
    dur: 30,
    players: "4v3 + GK",
    area: "Half pitch",
    pitch: "half",
    setup:
      "Yellow attack the big goal 4v3. When blue win the ball they counter into either mini goal on halfway; yellow press to win it back within 5 seconds.",
    points:
      "After a loss: collective press and cover\nShort steps, body contact, then win the ball\nTalk — call the press and the cover\nAttack: isolate a defender and create a 2v1",
    rules:
      "Blue score in a mini goal = 1 point. Yellow win it back within 5 seconds = 1 point. Goal in the big goal = 2.",
    items: [
      G(34, 0),
      P(34, 2.5, "w"),
      M(16, 52.5, 180),
      M(52, 52.5, 180),
      P(18, 30),
      P(29, 27),
      P(40, 29),
      P(52, 32),
      P(25, 17, "b"),
      P(34, 15, "b"),
      P(43, 17, "b"),
      Bl(30.4, 27.6),
      A(29, 27, 38.6, 28.6),
      A(52, 32, 48, 15, "run"),
      A(34, 15, 20, 48, "run"),
      T(25, 44, "Counter"),
    ],
  },
  {
    lib: "55",
    name: "5v5 chain play",
    cat: "Game",
    dur: 20,
    players: "5v5 + GKs",
    area: "40×26 m",
    pitch: "area",
    setup:
      "5v5 with keepers on a short pitch. Play the game; stop it only to coach the moment the ball changes team.",
    points:
      "Win the ball back within 3 seconds\nIf it takes longer — drop, get compact, protect the middle\nFirst pass after winning it: forward if it is on",
    rules:
      "Win the ball back within 3 seconds = 1 point. Keep it more than 5 seconds without being pressed = point to the other team.",
    items: [
      G(0, 13, 270),
      G(40, 13, 90),
      P(1.6, 13, "w"),
      P(38.4, 13, "k"),
      P(8, 6),
      P(10, 19),
      P(17, 12),
      P(23, 5),
      P(25, 20),
      P(14, 8, "b"),
      P(16, 18, "b"),
      P(23, 13, "b"),
      P(29, 7, "b"),
      P(30, 18, "b"),
      Bl(18.2, 12.7),
      A(17, 12, 22, 6),
      A(25, 20, 32, 22, "run"),
    ],
  },
  {
    lib: "11",
    name: "1v1 to goal",
    cat: "Finishing",
    dur: 15,
    players: "1v1 + GK",
    area: "Penalty area +",
    pitch: "half",
    setup:
      "The defender passes to the attacker and closes down. The attacker beats the defender and finishes.",
    points:
      "Attack the defender at speed — make them commit\nChange of pace straight after the move\nFinish early: low and across the keeper",
    rules: "The attacker has 8 seconds. Defender wins the ball = 1 point to the defenders.",
    items: [
      G(34, 0),
      P(34, 2.5, "w"),
      Cn(24, 36.5),
      Cn(44, 36.5),
      P(24, 34),
      P(44, 34, "b"),
      Bl(43, 35.2),
      A(42.5, 34.2, 25.8, 34),
      A(44, 34, 37, 23, "run"),
      A(24, 34, 31, 18, "drib"),
    ],
  },
  {
    lib: "cross",
    name: "Crossing and finishing",
    cat: "Finishing",
    dur: 15,
    players: "Waves of 3 + GK",
    area: "Half pitch",
    pitch: "half",
    setup:
      "The winger drives down the line and crosses. One striker attacks the near post, one the far post. Swap sides every five minutes.",
    points:
      "Cross early when the defenders are running back\nNear post: arrive, don't wait\nFar post: hold the run, then attack the space",
    rules: "A first-time finish = 2 points.",
    items: [
      G(34, 0),
      P(34, 2.5, "w"),
      Cn(60, 32),
      P(60, 30, "y", "W"),
      Bl(60.9, 31.4),
      A(60, 30, 62, 11, "drib"),
      A(62, 10, 39, 6),
      P(38, 28, "y", "9"),
      P(28, 28, "y", "10"),
      A(38, 28, 39, 7, "run"),
      A(28, 28, 28, 11, "run"),
    ],
  },
  {
    lib: "press",
    name: "Pressing on the trigger 6v4",
    cat: "Defending",
    dur: 20,
    players: "6v4 + GK",
    area: "Half pitch",
    pitch: "half",
    setup:
      "Blue build out from the keeper and try to pass or dribble into the target zone. Yellow press together when the ball goes to a full-back.",
    points:
      "Trigger: pass out wide — press together\nCurve your run to cut off the return pass\nNearest presses, second covers, the rest lock the middle",
    rules:
      "Yellow win it and score within 8 seconds = 2 points. Blue reach the target zone = 1 point.",
    items: [
      G(34, 0),
      P(34, 2.5, "b"),
      R(0, 40, 68, 12.5, "b"),
      T(34, 47, "Target zone"),
      P(14, 12, "b"),
      P(28, 8, "b"),
      P(40, 8, "b"),
      P(54, 12, "b"),
      P(20, 22),
      P(34, 19),
      P(48, 22),
      P(26, 29),
      P(42, 29),
      P(34, 36),
      Bl(28.8, 8.8),
      A(28, 8, 15.6, 11.6),
      A(20, 22, 15.5, 14, "run"),
      A(34, 19, 28, 11, "run"),
    ],
  },
  {
    lib: "line",
    name: "Back-four shape",
    cat: "Defending",
    dur: 15,
    players: "4 + servers",
    area: "Half pitch",
    pitch: "half",
    setup:
      "The coach moves the ball between three positions. The back four shift, step and drop as one unit. Add two strikers after five minutes.",
    points:
      "Ball under pressure: step up. Ball free: drop\nKeep 8–10 m between defenders\nCentre-backs talk, full-backs tuck in",
    rules: "",
    items: [
      G(34, 0),
      P(34, 2.5, "w"),
      Po(12, 36),
      Po(34, 38),
      Po(56, 36),
      Bl(34, 36.4),
      P(18, 22, "b"),
      P(29, 19, "b"),
      P(39, 19, "b"),
      P(50, 22, "b"),
      A(50, 22, 47, 27, "run"),
      A(39, 19, 37, 24, "run"),
    ],
  },
  {
    lib: "32",
    name: "3v2 counter attack",
    cat: "Transition",
    dur: 15,
    players: "3v2 + GK",
    area: "Full pitch",
    pitch: "full",
    setup:
      "Three attackers break from halfway against two recovering defenders. Finish inside 10 seconds.",
    points:
      "Ball carrier drives at the centre to fix the defenders\nWide runners stay wide, then attack the box\nFinal pass in front of the runner",
    rules: "Goal inside 10 seconds = 2 points.",
    items: [
      G(105, 34, 90),
      P(102.4, 34, "w"),
      P(52, 20),
      P(52, 34),
      P(52, 48),
      Bl(53.6, 34.6),
      P(76, 28, "b"),
      P(76, 40, "b"),
      A(53, 34, 68, 34, "drib"),
      A(52, 20, 86, 23, "run"),
      A(52, 48, 86, 45, "run"),
      A(68, 34, 84, 24.5),
    ],
  },
  {
    lib: "switch",
    name: "Switch of play 6v6+2",
    cat: "Possession",
    dur: 20,
    players: "6v6+2",
    area: "40×26 m",
    pitch: "area",
    setup:
      "Two halves. Win a point by moving the ball from one half to the other and keeping it for three passes there.",
    points:
      "Draw them in on one side, then switch quickly\nWide players hold the width\nReceive on the half-turn to play forward",
    rules: "Three passes in the new half after a switch = 1 point.",
    items: [
      R(1, 1, 38, 24),
      Po(20, 1),
      Po(20, 25),
      P(6, 6),
      P(10, 18),
      P(15, 10),
      P(26, 7),
      P(30, 18),
      P(34, 12),
      P(9, 11, "b"),
      P(13, 16, "b"),
      P(17, 6, "b"),
      P(25, 13, "b"),
      P(29, 8, "b"),
      P(33, 19, "b"),
      P(20, 13, "o", "J"),
      P(20, 4, "o", "J"),
      Bl(15.6, 10.7),
      A(15, 10, 25.6, 12.6),
      A(26, 7, 34, 11),
    ],
  },
];

export const BLANK_DRILL: Starter = {
  lib: "blank",
  name: "New drill",
  cat: "Passing",
  dur: 15,
  players: "",
  area: "",
  pitch: "half",
  setup: "",
  points: "",
  rules: "",
  items: [],
};

/** A fresh copy of a library drill for a session. */
export function drillFrom(src: Starter | Drill): Drill {
  const c = clone(src) as Drill;
  c.id = uid();
  c.groups = (c.groups ?? []).map((g) => ({ ...g, id: uid() }));
  return c;
}

export function newSession(team = ""): TrainingSession {
  const d = new Date();
  // the next training evening by default: tomorrow
  d.setDate(d.getDate() + 1);
  return {
    id: crypto.randomUUID(),
    title: "New session",
    team,
    date: localIso(d),
    start: "18:00",
    focus: "",
    notes: "",
    drills: [],
    attendance: { present: [], guests: [] },
  };
}

/** Old rows and half-filled rows still open: every field gets its default. */
export function normaliseSession(raw: Partial<TrainingSession> & { id: string }): TrainingSession {
  const base = newSession();
  const s = { ...base, ...raw } as TrainingSession;
  s.attendance = { present: raw.attendance?.present ?? [], guests: raw.attendance?.guests ?? [] };
  s.drills = (raw.drills ?? []).map(
    (d) => ({ ...BLANK_DRILL, ...d, groups: d.groups ?? [], id: d.id || uid() }) as Drill,
  );
  return s;
}

/* ---------------- Groups ---------------- */

export const guestId = (name: string) => `guest:${name}`;
export const isGuest = (id: string) => id.startsWith("guest:");

/** Split the players who are coming into n groups, keeping keepers spread out first. */
export function autoSplit(memberIds: string[], keeperIds: Set<string>, n: number): string[][] {
  const out: string[][] = Array.from({ length: Math.max(1, n) }, () => []);
  const shuffle = (a: string[]) => {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j]!, b[i]!];
    }
    return b;
  };
  const keepers = shuffle(memberIds.filter((id) => keeperIds.has(id)));
  const rest = shuffle(memberIds.filter((id) => !keeperIds.has(id)));
  let i = 0;
  for (const id of [...keepers, ...rest]) {
    out[i % out.length]!.push(id);
    i++;
  }
  return out;
}

/* ---------------- Saving ---------------- */

const LOCAL_KEY = "ipanema.training.v1";
const LOCAL_MINE = "ipanema.training.mine.v1";

type Store = "db" | "local";
let storeCache: Store | null = null;

function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    /does not exist|schema cache/i.test(err.message ?? "")
  );
}

// The table is newer than the generated types, so it is reached through an untyped handle.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** Where sessions are kept: the database once the table exists, this device until then. */
export async function trainingStore(): Promise<Store> {
  if (storeCache) return storeCache;
  const { error } = await db.from("training_sessions").select("id").limit(1);
  storeCache = error && isMissingTable(error) ? "local" : "db";
  return storeCache;
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeLocal(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage full or blocked: the session stays in memory for this visit */
  }
}

async function ownerId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const id = data.user?.id;
  if (!id) throw new Error("Sign in to save sessions");
  return id;
}

type Row = {
  id: string;
  title: string;
  team: string;
  date: string;
  start_time: string;
  focus: string;
  notes: string;
  drills: Drill[];
  attendance: Attendance;
  updated_at?: string;
};

const toSession = (r: Row): TrainingSession =>
  normaliseSession({ ...r, start: (r.start_time || "18:00").slice(0, 5) });

export async function listSessions(): Promise<TrainingSession[]> {
  if ((await trainingStore()) === "local") {
    return readLocal<TrainingSession[]>(LOCAL_KEY, []).map(normaliseSession);
  }
  const { data, error } = await db
    .from("training_sessions")
    .select("*")
    .order("date", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Row[]).map(toSession);
}

export async function getSession(id: string): Promise<TrainingSession | null> {
  if ((await trainingStore()) === "local") {
    const s = readLocal<TrainingSession[]>(LOCAL_KEY, []).find((x) => x.id === id);
    return s ? normaliseSession(s) : null;
  }
  const { data, error } = await db.from("training_sessions").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toSession(data as Row) : null;
}

export async function saveSession(s: TrainingSession): Promise<void> {
  if ((await trainingStore()) === "local") {
    const all = readLocal<TrainingSession[]>(LOCAL_KEY, []).filter((x) => x.id !== s.id);
    writeLocal(LOCAL_KEY, [{ ...s, updated_at: new Date().toISOString() }, ...all]);
    return;
  }
  const owner_id = await ownerId();
  const { error } = await db.from("training_sessions").upsert({
    id: s.id,
    owner_id,
    title: s.title,
    team: s.team,
    date: s.date || null,
    start_time: s.start || "18:00",
    focus: s.focus,
    notes: s.notes,
    drills: s.drills,
    attendance: s.attendance,
  });
  if (error) throw error;
}

export async function deleteSession(id: string): Promise<void> {
  if ((await trainingStore()) === "local") {
    writeLocal(
      LOCAL_KEY,
      readLocal<TrainingSession[]>(LOCAL_KEY, []).filter((x) => x.id !== id),
    );
    return;
  }
  const { error } = await db.from("training_sessions").delete().eq("id", id);
  if (error) throw error;
}

/* The coach's own drills ("My drills"), saved from any session for reuse. */

export async function listMyDrills(): Promise<Starter[]> {
  if ((await trainingStore()) === "local") return readLocal<Starter[]>(LOCAL_MINE, []);
  const { data, error } = await db
    .from("training_drills")
    .select("id, drill")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as { id: string; drill: Starter }[]).map((r) => ({
    ...r.drill,
    lib: `mine-${r.id}`,
  }));
}

/** Saves the drill to My drills; returns the library id it now has. */
export async function saveMyDrill(d: Drill): Promise<string> {
  const { id: _id, groups: _g, ...rest } = d;
  const existing = d.lib.startsWith("mine-") ? d.lib.slice(5) : null;
  if ((await trainingStore()) === "local") {
    const lib = existing ? d.lib : `mine-${uid()}`;
    const all = readLocal<Starter[]>(LOCAL_MINE, []).filter((x) => x.lib !== lib);
    writeLocal(LOCAL_MINE, [{ ...rest, lib }, ...all]);
    return lib;
  }
  const owner_id = await ownerId();
  const row = { id: existing ?? crypto.randomUUID(), owner_id, drill: { ...rest, lib: "" } };
  const { error } = await db.from("training_drills").upsert(row);
  if (error) throw error;
  return `mine-${row.id}`;
}

export async function deleteMyDrill(lib: string): Promise<void> {
  if ((await trainingStore()) === "local") {
    writeLocal(
      LOCAL_MINE,
      readLocal<Starter[]>(LOCAL_MINE, []).filter((x) => x.lib !== lib),
    );
    return;
  }
  const { error } = await db
    .from("training_drills")
    .delete()
    .eq("id", lib.replace(/^mine-/, ""));
  if (error) throw error;
}

export type LibraryDrill = Starter;
