import { describe, expect, test } from "bun:test";
import {
  autoSplit,
  clock,
  drillFrom,
  drillTimes,
  normaliseSession,
  STARTER_DRILLS,
  totalMinutes,
} from "./training";

describe("training timing", () => {
  test("drills run back to back from the start time", () => {
    const drills = [20, 20, 30, 20].map((dur, i) => ({ ...drillFrom(STARTER_DRILLS[i]!), dur }));
    const t = drillTimes({ start: "19:00", drills });
    expect(t.map(([a, b]) => `${clock(a)}-${clock(b)}`)).toEqual([
      "19:00-19:20",
      "19:20-19:40",
      "19:40-20:10",
      "20:10-20:30",
    ]);
    expect(totalMinutes({ drills })).toBe(90);
  });
  test("a session past midnight wraps the clock", () => {
    expect(clock(23 * 60 + 50 + 20)).toBe("00:10");
  });
});

describe("groups", () => {
  test("auto split keeps everyone, evens the sizes and spreads the keepers", () => {
    const ids = Array.from({ length: 17 }, (_, i) => `p${i}`);
    const keepers = new Set(["p0", "p1"]);
    const parts = autoSplit(ids, keepers, 2);
    expect(parts.flat().sort()).toEqual([...ids].sort());
    expect(Math.abs(parts[0]!.length - parts[1]!.length)).toBeLessThanOrEqual(1);
    expect(parts.map((p) => p.filter((id) => keepers.has(id)).length)).toEqual([1, 1]);
  });
});

describe("old sessions still open", () => {
  test("missing fields get defaults", () => {
    const s = normaliseSession({
      id: "x",
      title: "Old",
      drills: [{ id: "d", name: "Rondo" } as never],
    });
    expect(s.attendance).toEqual({ present: [], guests: [] });
    expect(s.drills[0]!.groups).toEqual([]);
    expect(s.drills[0]!.items).toEqual([]);
    expect(s.drills[0]!.name).toBe("Rondo");
  });
});
