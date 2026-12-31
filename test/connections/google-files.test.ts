import { describe, expect, it } from "vitest";
import { googleFiles } from "../../src/connections/google/files.js";
import { createFakeGoogle } from "../fakes/fake-google.js";

describe("googleFiles", () => {
  it("lists root children excluding trashed", async () => {
    const { api } = createFakeGoogle();
    const files = googleFiles(api);
    const list = await files.list(null, 50);
    expect(list.some((f) => f.id === "trashed-01")).toBe(false);
    expect(list.some((f) => f.name.includes("Alpha"))).toBe(true);
  });

  it("lists folder with escaped query characters", async () => {
    const { api, calls } = createFakeGoogle();
    const files = googleFiles(api);
    await files.list("fld-beta", 10);
    const q = calls.find((c) => c.path.startsWith("/drive/v3/files"))?.path ?? "";
    expect(decodeURIComponent(q)).toContain("fld-beta");
    expect(q).not.toContain("DELETE");
  });

  it("searches with quotes and backslashes in words", async () => {
    const { api, calls } = createFakeGoogle();
    const files = googleFiles(api);
    await files.search("weird \\ trail", 5);
    const call = calls.find((c) => c.path.includes("/drive/v3/files"));
    expect(call?.path).toContain(encodeURIComponent("\\"));
  });

  it("reads docs, sheets, text, and json under size limit", async () => {
    const { api } = createFakeGoogle();
    const files = googleFiles(api);
    expect(await files.readText("doc-01")).toContain("Exported");
    expect(await files.readText("sheet-01")).toContain("col1");
    expect(await files.readText("txt-01")).toBe("Hello plain file.");
    expect(await files.readText("json-01")).toContain("ok");
  });

  it("returns null for binaries, slides, and oversized files", async () => {
    const { api } = createFakeGoogle();
    const files = googleFiles(api);
    expect(await files.readText("big-01")).toBeNull();
    expect(await files.readText("img-01")).toBeNull();
    expect(await files.readText("slide-01")).toBeNull();
  });

  it("trash patches trashed true and never deletes", async () => {
    const { api, calls, state } = createFakeGoogle();
    const files = googleFiles(api);
    await files.trash("txt-01");
    expect(state.files.get("txt-01")?.trashed).toBe(true);
    expect(calls.some((c) => c.method === "PATCH" && c.json)).toBe(true);
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  });

  it("encodes file ids with slashes and emoji names", async () => {
    const { api, calls } = createFakeGoogle();
    const files = googleFiles(api);
    await files.readText("name-weird");
    expect(calls.some((c) => c.path.includes("name-weird"))).toBe(true);
    const list = await files.list(null, 50);
    expect(list.some((f) => f.name.includes("🗂️"))).toBe(true);
  });
});