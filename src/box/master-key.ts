// The master key opens the locked box. It is never stored as it is: on Windows
// it is locked by Windows itself, so only this Windows account on this computer
// can open it. Anywhere else it comes from the server's own secret store.

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface MasterKey {
  key: Buffer;
  /** True when it was made just now. */
  fresh: boolean;
}

/** Locks and unlocks bytes. Windows does it for real; tests pass their own. */
export interface KeyLock {
  lock(plain: Buffer): Buffer;
  unlock(locked: Buffer): Buffer;
}

// The bytes go in and out through pipes, so the key is never on a command line.
function windows(action: "Protect" | "Unprotect", input: Buffer): Buffer {
  const script =
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; " +
    "$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); " +
    "$e=[Text.Encoding]::UTF8.GetBytes('clam-master-key'); " +
    `[Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${action}($b,$e,'CurrentUser')))`;
  const shell = `${process.env.SystemRoot ?? "C:\\Windows"}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
  const run = spawnSync(shell, ["-NoProfile", "-NonInteractive", "-Command", script], {
    input: input.toString("base64"),
    encoding: "utf8",
    windowsHide: true,
    timeout: 60_000,
  });
  const out = Buffer.from(run.status === 0 ? run.stdout : "", "base64");
  if (out.length === 0) throw new Error("Windows could not open Clam's master key.");
  return out;
}

export const windowsLock: KeyLock = {
  lock: (plain) => windows("Protect", plain),
  unlock: (locked) => windows("Unprotect", locked),
};

/**
 * Loads the master key from `file`, or makes one. `boxExists` says whether there
 * is already a box: if there is one and its key is gone, making a new key would
 * hide the loss, so that is an error.
 */
export function loadMasterKey(file: string, boxExists: boolean, lock: KeyLock = windowsLock): MasterKey {
  if (existsSync(file)) {
    const key = lock.unlock(readFileSync(file));
    if (key.length !== 32) throw new Error("Clam's master key is damaged.");
    return { key, fresh: false };
  }
  if (boxExists) throw new Error("The locked box is here but its master key is missing. Clam will not start.");
  const key = randomBytes(32);
  mkdirSync(dirname(file), { recursive: true });
  // "wx" never writes over a key that appeared in the meantime.
  writeFileSync(file, lock.lock(key), { flag: "wx", mode: 0o600 });
  return { key, fresh: true };
}

export function masterKeyFromEnvironment(): MasterKey {
  const hex = process.env.CLAM_MASTER_KEY ?? "";
  delete process.env.CLAM_MASTER_KEY;
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("CLAM_MASTER_KEY must be 64 hex characters.");
  return { key: Buffer.from(hex, "hex"), fresh: false };
}
