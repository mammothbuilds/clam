import { describe, expect, it } from "vitest";
import { detectSensitive } from "../src/mask/detector.js";
import { Ids } from "../src/tools/ids.js";

const account = { id: "microsoft", label: "x" } as never;

describe("short ids", () => {
  it("are never taken for something private, where the long ones often are", () => {
    const ids = new Ids();
    let long = 0;
    for (let i = 0; i < 3_000; i++) {
      const own = `microsoft:01ABCDEFGHIJKLMNOPQRSTUVWX${String(i).padStart(6, "2")}`;
      const kind = (["mail", "event", "file"] as const)[i % 3]!;
      const line = (id: string) => `id ${id} | 1200 bytes | changed 2026-12-30 09:00 | plan.docx | test`;
      const short = ids.give(kind, own);
      expect(detectSensitive(line(short)).filter((s) => s.start < 3 + short.length), short).toEqual([]);
      if (detectSensitive(line(own)).some((s) => s.start < 20)) long++;
    }
    expect(long).toBeGreaterThan(1_000);
  }, 30_000);
  it("lead back to the same thing", () => {
    const ids = new Ids();
    const short = ids.give("file", "microsoft:01AB!7");
    expect(ids.give("file", "microsoft:01AB!7")).toBe(short);
    expect(ids.find(short, [account])).toEqual({ account, id: "01AB!7" });
    expect(new Ids().find(short, [account])).toBeNull();
    expect(ids.find(short, [])).toBeNull();
  });
});
