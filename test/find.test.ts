import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DESCRIBED } from "../src/tools/registry.js";
import { openClam } from "./open-clam.js";

describe("finding a tool", () => {
  let clam: Awaited<ReturnType<typeof openClam>>;
  beforeAll(async () => { clam = await openClam(); });
  afterAll(() => clam.close());

  it("describes a few tools in full and names the rest, so the AI reads less", () => {
    const answer = clam.gate.find("zz").text;
    expect(answer.match(/^Input: /gm)?.length).toBe(DESCRIBED);
    expect(answer).toMatch(/Others that may fit: .+\. Ask find_tool for one by its name/);
    expect(answer).not.toContain("$schema");
  });

  it("gives the input of a tool that is asked for by name", () => {
    const others = /Others that may fit: ([^\n]+)\. Ask/.exec(clam.gate.find("zz").text)![1]!.split(", ");
    for (const name of others) expect(clam.gate.find(name).text, name).toContain(`${name}: `);
    expect(clam.gate.find("mail.read").text).toMatch(/^mail\.read: .+\nInput: \{"type":"object"/);
  });
});
