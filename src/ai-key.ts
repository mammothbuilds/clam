// Keeps a new key for the AIs in this Windows account's settings, where start.ps1
// and key-header.ps1 look for it. It goes there through a pipe, so it is never on
// a command line.

import { spawn } from "node:child_process";

export type SaveKey = (key: string) => Promise<void>;

/** Undefined where Clam does not keep the key itself, such as on a server. */
export const saveKey: SaveKey | undefined = process.platform === "win32" ? saveAs("CLAM_KEY") : undefined;

/** `name` is ours, never from outside: it goes into the script. */
export function saveAs(name: string): SaveKey {
  return (key) =>
    new Promise((done, failed) => {
      const script =
        "$ErrorActionPreference='Stop'; $k=[Console]::In.ReadToEnd().Trim(); " +
        `Set-ItemProperty -Path HKCU:\\Environment -Name ${name} -Value $k -Type String; ` +
        `if ([Environment]::GetEnvironmentVariable('${name}','User') -cne $k) { exit 1 }`;
      const shell = `${process.env.SystemRoot ?? "C:\\Windows"}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
      const child = spawn(shell, ["-NoProfile", "-NonInteractive", "-Command", script], { stdio: ["pipe", "ignore", "ignore"], windowsHide: true, timeout: 60_000 });
      child.on("error", () => failed(new Error("key_not_saved")));
      child.on("close", (status) => (status === 0 ? done() : failed(new Error("key_not_saved"))));
      child.stdin.on("error", () => {});
      child.stdin.end(key);
    });
}
