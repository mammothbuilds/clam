import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  PageState,
  Settings,
  Provider,
} from "../../src/page/api.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, "../../src/page/public");
const PAGE_TOKEN = "mock-page-token-7a2b";

const defaultSettings: Settings = {
  perMinute: 30,
  perDay: 500,
  askBeforeEverySend: false,
  askBeforeEvents: true,
};

function baseState(): PageState {
  return {
    stopped: false,
    logIntact: true,
    connections: [],
  services: [],
    waiting: [],
    alerts: [],
    activity: [],
    settings: { ...defaultSettings },
  };
}

function caseState(name: string): PageState {
  const s = baseState();
  const now = new Date().toISOString();
  switch (name) {
    case "empty":
      return s;
    case "stopped":
      s.stopped = true;
      return s;
    case "busy":
      s.connections = [
        {
          id: "conn-alfa-01",
          provider: "google",
          label: "work@example.com",
          state: "connected",
          can: ["Read mail", "Send mail"],
        },
        {
          id: "conn-beta-02",
          provider: "microsoft",
          label: "notes@example.org",
          state: "connected",
          can: ["Read calendar"],
        },
        {
          id: "conn-gamma-03",
          provider: "google",
          label: "Personal Gmail",
          state: "not_set_up",
          can: [],
        },
        {
          id: "conn-delta-04",
          provider: "microsoft",
          label: "Team calendar",
          state: "not_set_up",
          can: [],
        },
      ];
      s.activity = [
        {
          id: 3,
          at: now,
          who: "Example assistant",
          tool: "send_mail",
          result: "done",
          hidden: 2,
        },
        {
          id: 2,
          at: new Date(Date.now() - 3600000).toISOString(),
          who: "Example assistant",
          tool: "list_events",
          result: "done",
        },
        {
          id: 1,
          at: new Date(Date.now() - 7200000).toISOString(),
          who: "Other assistant",
          tool: "read_file",
          result: "refused",
          why: "not_allowed",
        },
      ];
      return s;
    case "locked":
      s.alerts = [
        {
          id: "trap-100",
          at: now,
          who: "Example assistant",
          what: "Tried to export all contacts",
          locked: true,
        },
      ];
      s.stopped = true;
      return s;
    case "waiting":
      s.waiting = [
        {
          id: "wait-55",
          at: now,
          who: "Example assistant",
          what: "Send an email to 2 people",
          details: [
            { label: "Subject", value: "Project update for Tuesday" },
            { label: "To", value: "alice@example.com, bob@example.com" },
            { label: "Text", value: "Hello both,\nSee you Tuesday.", text: true },
          ],
          expiresAt: new Date(Date.now() + 120000).toISOString(),
        },
      ];
      return s;
    case "error":
      s.logIntact = false;
      return s;
    case "signedout":
      return s;
    default:
      return s;
  }
}

function readPublic(name: string): string {
  return fs.readFileSync(path.join(publicDir, name), "utf8");
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(text),
  });
  res.end(text);
}

function parseBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("bad json"));
      }
    });
    req.on("error", reject);
  });
}

export interface MockServer {
  server: http.Server;
  port: number;
  baseUrl: string;
  close: () => Promise<void>;
}

export function createMockServer(port = 8790): MockServer {
  let state = baseState();
  let forceError = false;
  let signedOut = false;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
    const pathname = url.pathname;

    if (pathname === "/" && req.method === "GET") {
      const c = url.searchParams.get("case");
      if (c) {
        state = caseState(c);
        forceError = c === "error";
        signedOut = c === "signedout";
      }
      let html = readPublic("index.html").replaceAll("__PAGE_TOKEN__", PAGE_TOKEN);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }

    if (pathname === "/clam.css" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" });
      res.end(readPublic("clam.css"));
      return;
    }

    if (pathname === "/clam.js" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(readPublic("clam.js"));
      return;
    }

    const token = req.headers["x-clam-page"];
    const api = pathname.startsWith("/api/");

    if (api && signedOut) {
      json(res, 401, { error: "Open this page again from Clam." });
      return;
    }

    if (api && token !== PAGE_TOKEN) {
      json(res, 401, { error: "Open this page again from Clam." });
      return;
    }

    if (api && forceError && req.method !== "GET") {
      json(res, 400, { error: "Something went wrong" });
      return;
    }

    try {
      if (pathname === "/api/state" && req.method === "GET") {
        if (forceError) {
          json(res, 503, { error: "Clam is busy" });
          return;
        }
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/stop" && req.method === "POST") {
        await parseBody(req);
        state = { ...state, stopped: true };
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/start" && req.method === "POST") {
        await parseBody(req);
        state = { ...state, stopped: false };
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/unlock" && req.method === "POST") {
        const body = (await parseBody(req)) as { id?: string };
        state = {
          ...state,
          alerts: state.alerts.filter((a) => a.id !== body.id),
          stopped: false,
        };
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/approvals" && req.method === "POST") {
        const body = (await parseBody(req)) as { id?: string };
        state = {
          ...state,
          waiting: state.waiting.filter((w) => w.id !== body.id),
        };
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/settings" && req.method === "POST") {
        const body = (await parseBody(req)) as Settings;
        state = { ...state, settings: { ...body } };
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/connections/setup" && req.method === "POST") {
        const body = (await parseBody(req)) as {
          provider?: Provider;
          file?: string;
          clientId?: string;
        };
        const provider = body.provider;
        if (!provider) {
          json(res, 400, { error: "Missing provider" });
          return;
        }
        const id =
          provider === "google" ? "conn-google-new" : "conn-microsoft-new";
        const label =
          provider === "google"
            ? "Google at example.com"
            : "Microsoft at example.org";
        const others = state.connections.filter((c) => c.provider !== provider);
        state = {
          ...state,
          connections: [
            ...others,
            {
              id,
              provider,
              label,
              state: "ready_to_connect",
              can: [],
            },
          ],
        };
        json(res, 200, state);
        return;
      }

      if (pathname === "/api/connections/connect" && req.method === "POST") {
        const body = (await parseBody(req)) as { provider?: Provider };
        const provider = body.provider ?? "google";
        json(res, 200, {
          url: `https://auth.example.com/sign-in?provider=${provider}&state=mock`,
        });
        return;
      }

      if (pathname === "/api/connections/disconnect" && req.method === "POST") {
        const body = (await parseBody(req)) as { id?: string };
        state = {
          ...state,
          connections: state.connections.map((c) =>
            c.id === body.id
              ? { ...c, state: "sign_in_again" as const, can: [] }
              : c,
          ),
        };
        json(res, 200, state);
        return;
      }

      res.writeHead(404);
      res.end();
    } catch {
      json(res, 400, { error: "Bad request" });
    }
  });

  return {
    server,
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

/** Standalone entry when run with a port argument. */
export function listenFromArgv(): MockServer {
  const arg = process.argv[2];
  const port = arg ? Number(arg) : 8790;
  const mock = createMockServer(port);
  mock.server.listen(port, "127.0.0.1");
  return mock;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  listenFromArgv();
}