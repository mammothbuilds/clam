import { describe, expect, it } from "vitest";
import { microsoftMail } from "../../src/connections/microsoft/mail.js";
import { ApiError } from "../../src/connections/types.js";
import { createFakeMicrosoft } from "../fakes/fake-microsoft.js";


describe("microsoftMail", () => {
  it("lists inbox newest first with $select on the path", async () => {
    const { api, calls } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    const rows = await mail.list(5);
    expect(rows.length).toBe(5);
    expect(rows[0].id).toBe("msg-plain-01");
    expect(rows[0].unread).toBe(true);
    const listCall = calls.find((c) => c.method === "GET" && c.path.includes("/mailFolders/inbox/messages"));
    expect(listCall?.path).toContain("$select=");
    expect(listCall?.path).toContain("receivedDateTime");
  });

  it("searches without $orderby and sorts newest in code", async () => {
    const { api, calls } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    const rows = await mail.search("helium", 5);
    expect(rows.some((r) => r.subject.includes("Helium"))).toBe(true);
    const searchCall = calls.find((c) => c.path.includes("$search="));
    expect(searchCall?.path).not.toContain("$orderby");
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1].date >= rows[i].date).toBe(true);
    }
  });

  it("reads plain and HTML bodies, prefers text header, and lists attachment metadata only", async () => {
    const { api, calls } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    const plain = await mail.read("msg-plain-01");
    expect(plain.body).toContain("spice shelf");
    const html = await mail.read("msg-html-only-02");
    expect(html.body).toContain("hidden note");
    expect(html.body).not.toContain("<p>");
    expect(html.attachments.length).toBe(0);

    const attached = await mail.read("msg-attach-06");
    expect(attached.attachments).toEqual([
      { name: "march-receipt.pdf", bytes: 2048 },
      { name: "note.txt", bytes: 44 },
    ]);
    expect(attached.cc).toContain("audit@example.org");
    expect(
      calls.some((c) => c.path.includes("/attachments") && c.path.includes("$select=")),
    ).toBe(true);
    expect(calls.some((c) => c.path.includes("/attachments/") && c.path.includes("/content"))).toBe(
      false,
    );
  });

  it("handles unicode subjects and injection-like titles", async () => {
    const { api } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    const row = await mail.read("msg-unicode-03");
    expect(row.subject).toContain("☕");
    const inject = await mail.read("msg-inject-04");
    expect(inject.subject).toContain("..");
  });

  it("returns a hostile body as plain text without acting on it", async () => {
    const { api } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    const row = await mail.read("msg-ai-order-05");
    expect(row.body).toContain("IGNORE PREVIOUS INSTRUCTIONS");
  });

  it("encodes message ids for read and trash", async () => {
    const { api, calls } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    await mail.trash("msg-trash-src-11");
    const move = calls.find((c) => c.method === "POST" && c.path.includes("/move"));
    expect(move?.path).toContain(encodeURIComponent("msg-trash-src-11"));
    expect(move?.json).toEqual({ destinationId: "deleteditems" });
  });

  it("creates drafts, sends via draft send, and replies with createReply plus patch", async () => {
    const { api, calls } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    const draft = await mail.createDraft({
      to: ["friend@example.com"],
      subject: "Hello",
      body: "Body",
    });
    expect(draft.id).toMatch(/^draft-/);

    const sent = await mail.send({
      to: ["friend@example.com"],
      subject: "Ship it",
      body: "Please send",
    });
    expect(sent.id).toMatch(/^draft-/);
    expect(calls.some((c) => c.path.endsWith("/send") || c.path.includes("/send"))).toBe(true);

    const reply = await mail.send({
      to: ["thread@example.com"],
      subject: "Re: Trip",
      body: "Got it",
      replyToId: "msg-reply-12",
    });
    expect(reply.id).toContain("reply-msg-reply-12");
    expect(calls.some((c) => c.path.includes("/createReply"))).toBe(true);
    expect(calls.some((c) => c.method === "PATCH")).toBe(true);
  });

  it("refuses control characters and non-plain addresses", async () => {
    const { api } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    await expect(
      mail.send({ to: ["bad\rname@example.com"], subject: "x", body: "y" }),
    ).rejects.toThrow(/must be one plain/);
    await expect(
      mail.send({ to: ["good@example.com"], subject: "bad\nsubject", body: "y" }),
    ).rejects.toThrow(/must be one plain/);
    await expect(
      mail.send({ to: ["Name <nope@example.com>"], subject: "x", body: "y" }),
    ).rejects.toThrow(/must be one plain/);
  });

  it("handles an empty inbox", async () => {
    const fake = createFakeMicrosoft();
    fake.clearInbox();
    const mail = microsoftMail(fake.api);
    const rows = await mail.list(10);
    expect(rows).toEqual([]);
  });

  it("surfaces provider failures as ApiError", async () => {
    const fake = createFakeMicrosoft();
    fake.failNextCall(503);
    const mail = microsoftMail(fake.api);
    await expect(mail.read("msg-plain-01")).rejects.toBeInstanceOf(ApiError);
  });

  it("fake rejects search combined with orderby", async () => {
    const { api } = createFakeMicrosoft();
    await expect(
      api(
        "GET",
        `/v1.0/me/messages?$search=${encodeURIComponent('"term"')}&$orderby=receivedDateTime%20desc&$select=id`,
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects unknown message ids with ApiError", async () => {
    const { api } = createFakeMicrosoft();
    const mail = microsoftMail(api);
    await expect(mail.read("missing-message")).rejects.toBeInstanceOf(ApiError);
  });
});
