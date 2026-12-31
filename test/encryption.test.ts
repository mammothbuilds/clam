import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertEncryptionKey, decrypt, encrypt } from "../src/lib/encryption.js";

const A = "a".repeat(64);
const B = "b".repeat(64);

describe("encryption", () => {
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = A;
    delete process.env.ENCRYPTION_KEY_PREVIOUS;
  });
  afterEach(() => {
    delete process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY_PREVIOUS;
  });

  it("opens what it closed, and never repeats itself", () => {
    const one = encrypt("hello", "place");
    expect(decrypt(one, "place")).toBe("hello");
    expect(encrypt("hello", "place")).not.toBe(one);
  });

  it("refuses another context, another key and changed data", () => {
    const sealed = encrypt("hello", "place");
    expect(() => decrypt(sealed, "elsewhere")).toThrow();
    const bytes = Buffer.from(sealed, "base64");
    bytes[bytes.length - 1]! ^= 1;
    expect(() => decrypt(bytes.toString("base64"), "place")).toThrow();
    process.env.ENCRYPTION_KEY = B;
    expect(() => decrypt(sealed, "place")).toThrow();
  });

  it("still opens old values while a key is being replaced", () => {
    const sealed = encrypt("hello", "place");
    process.env.ENCRYPTION_KEY = B;
    process.env.ENCRYPTION_KEY_PREVIOUS = A;
    expect(decrypt(sealed, "place")).toBe("hello");
  });

  it("refuses to start with a missing or bad key", () => {
    process.env.ENCRYPTION_KEY = "short";
    expect(() => assertEncryptionKey()).toThrow();
    delete process.env.ENCRYPTION_KEY;
    expect(() => assertEncryptionKey()).toThrow();
  });
});
