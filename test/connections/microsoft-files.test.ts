import { describe, expect, it } from "vitest";
import { microsoftFiles } from "../../src/connections/microsoft/files.js";
import { ApiError } from "../../src/connections/types.js";
import { createFakeMicrosoft } from "../fakes/fake-microsoft.js";

describe("microsoftFiles", () => {
  it("lists root and nested folders with $select", async () => {
    const { api, calls } = createFakeMicrosoft();
    const files = microsoftFiles(api);
    const root = await files.list(null, 20);
    expect(root.length).toBe(15);
    expect(root.some((e) => e.folder && e.name === "Projects")).toBe(true);
    expect(root.some((e) => e.name.includes("😀"))).toBe(true);
    const nested = await files.list("fld-projects", 10);
    expect(nested.some((e) => e.name === "spec.txt")).toBe(true);
    expect(calls.some((c) => c.path.includes("/drive/root/children") && c.path.includes("$select="))).toBe(
      true,
    );
    expect(
      calls.some(
        (c) =>
          c.path.includes(encodeURIComponent("fld-projects")) && c.path.includes("/children"),
      ),
    ).toBe(true);
  });

  it("searches with quoted terms and encoding", async () => {
    const { api, calls } = createFakeMicrosoft();
    const files = microsoftFiles(api);
    const hits = await files.search("helmet", 5);
    expect(hits.some((h) => h.name === "helmet-sizing.txt")).toBe(true);
    const searchCall = calls.find((c) => c.path.includes("/search("));
    expect(searchCall?.path).toContain("helmet");
  });

  it("reads allowed text types under 1 MB and rejects others", async () => {
    const { api, calls } = createFakeMicrosoft();
    const files = microsoftFiles(api);
    expect(await files.readText("file-notes-txt")).toBe("plain notes");
    expect(await files.readText("file-data-json")).toBe("{}");
    expect(await files.readText("file-budget-csv")).toContain("a,b");
    expect(await files.readText("file-binary-bin")).toBeNull();
    expect(await files.readText("file-big-txt")).toBeNull();
    expect(calls.some((c) => c.path.endsWith("/content") && c.method === "GET")).toBe(true);
  });

  it("encodes item ids for metadata, content, and trash", async () => {
    const fake = createFakeMicrosoft();
    const files = microsoftFiles(fake.api);
    const weirdId = "file-weird-name";
    await files.readText(weirdId);
    await files.trash("file-trash-me");
    expect(
      fake.calls.some(
        (c) => c.method === "GET" && c.path.includes(encodeURIComponent(weirdId)) && c.path.includes("/content"),
      ),
    ).toBe(true);
    expect(
      fake.calls.some(
        (c) => c.method === "DELETE" && c.path.includes(encodeURIComponent("file-trash-me")),
      ),
    ).toBe(true);
  });

  it("never calls permanentDelete", async () => {
    const { api, calls } = createFakeMicrosoft();
    const files = microsoftFiles(api);
    await files.trash("file-trash-me");
    expect(calls.every((c) => !c.path.includes("permanentDelete"))).toBe(true);
  });

  it("returns ApiError for unknown folders and files", async () => {
    const { api } = createFakeMicrosoft();
    const files = microsoftFiles(api);
    await expect(files.list("missing-folder", 5)).rejects.toBeInstanceOf(ApiError);
    await expect(files.readText("missing-file")).rejects.toBeInstanceOf(ApiError);
  });

  it("handles search terms with single quotes", async () => {
    const { api } = createFakeMicrosoft();
    const files = microsoftFiles(api);
    const hits = await files.search("inject'", 5);
    expect(hits.some((h) => h.name.startsWith("inject"))).toBe(true);
  });
});