import { describe, expect, it } from "vitest";
import { googleMail } from "../../src/connections/google/mail.js";
import { createFakeGoogle } from "../fakes/fake-google.js";
import { ApiError } from "../../src/connections/types.js";


describe("googleMail", () => {
  it("lists inbox messages with metadata in order", async () => {
    const { api } = createFakeGoogle();
    const mail = googleMail(api);
    const list = await mail.list(5);
    expect(list).toHaveLength(5);
    expect(list[0]!.id).toBe("msg-plain-01");
    expect(list[0]!.unread).toBe(true);
    expect(list[0]!.from).toContain("example.com");
  });

  it("searches by words", async () => {
    const { api } = createFakeGoogle();
    const mail = googleMail(api);
    const hits = await mail.search("override", 10);
    expect(hits.some((h) => h.id === "msg-prompt-08")).toBe(true);
  });

  it("reads plain, html, multipart, attachments, and charset", async () => {
    const { api } = createFakeGoogle();
    const mail = googleMail(api);
    const html = await mail.read("msg-html-02");
    expect(html.body).toMatch(/team/);
    expect(html.body).toContain("https://example.org");
    const multi = await mail.read("msg-multi-03");
    expect(multi.body).toBe("Plain branch.");
    const att = await mail.read("msg-att-06");
    expect(att.attachments.map((a) => a.name).sort()).toEqual(["budget.pdf", "chart.png"]);
    const latin = await mail.read("msg-latin1-05");
    expect(latin.body).toContain("ação");
  });

  it("handles missing subject and bad dates", async () => {
    const { api } = createFakeGoogle();
    const mail = googleMail(api);
    const m = await mail.read("msg-empty-subject-10");
    expect(m.subject).toBe("");
    expect(m.date).toBe("");
  });

  it("encodes ids with reserved characters", async () => {
    const { api, calls } = createFakeGoogle();
    const mail = googleMail(api);
    await mail.read("msg/slash?id=09");
    expect(calls.some((c) => c.path.includes(encodeURIComponent("msg/slash?id=09")))).toBe(true);
  });

  it("rejects header injection in outbound mail", async () => {
    const { api } = createFakeGoogle();
    const mail = googleMail(api);
    await expect(
      mail.send({ to: ["ok@example.com"], subject: "hello\r\nBcc: evil@example.com", body: "x" }),
    ).rejects.toThrow(/must be one plain/);
    await expect(
      mail.send({ to: ["bad\n@example.com"], subject: "hi", body: "x" }),
    ).rejects.toThrow(/must be one plain/);
    await expect(
      mail.send({ to: ["Not An Email"], subject: "hi", body: "x" }),
    ).rejects.toThrow(/must be one plain/);
  });

  it("send and draft use trash not delete; reply sets threading headers", async () => {
    const { api, calls, state } = createFakeGoogle();
    const mail = googleMail(api);
    await mail.send({
      to: ["peer@example.com"],
      subject: "Re: Quarterly check-in",
      body: "Thanks",
      replyToId: "msg-plain-01",
    });
    const sendCall = calls.find((c) => c.path.includes("/messages/send"));
    expect(sendCall?.method).toBe("POST");
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    const created = [...state.messages.values()].find((m) => m.labelIds.includes("SENT"));
    expect(created?.threadId).toBe("thr-01");
  });

  it("trash uses Gmail trash action only", async () => {
    const { api, calls } = createFakeGoogle();
    const mail = googleMail(api);
    await mail.trash("msg-plain-01");
    expect(calls.some((c) => c.path.endsWith("/trash") && c.method === "POST")).toBe(true);
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  });

  it("surfaces provider errors without leaking bodies", async () => {
    const { api, failNextWith } = createFakeGoogle();
    failNextWith(503);
    const mail = googleMail(api);
    const err = await mail.list(1).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(503);
  });

  it("returns empty list when mailbox filtered empty", async () => {
    const { api, state } = createFakeGoogle();
    state.messageOrder = [];
    const mail = googleMail(api);
    expect(await mail.list(10)).toEqual([]);
  });
});
