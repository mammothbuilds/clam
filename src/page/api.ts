// What Clam's own page and Clam's server say to each other.
//
// GET  /api/state                          -> PageState
// POST /api/stop            {}             -> PageState   cut off every AI now
// POST /api/start           {}             -> PageState   let them back in
// POST /api/unlock          { id }         -> PageState   after a trap went off
// POST /api/lock            {}             -> PageState   new key, names and traps
// POST /api/approvals       { id, yes }    -> PageState   yes does it, now
// POST /api/settings        Settings       -> PageState
// POST /api/connections/setup  { provider: "google", file: string, id }        -> PageState
// POST /api/connections/setup  { provider: "microsoft", clientId: string, id } -> PageState
// POST /api/connections/add        { provider } -> PageState  an empty spot for one more account
// POST /api/connections/connect    { provider, id } -> { url }  send the browser there
// POST /api/connections/disconnect { id }       -> PageState
// POST /api/services/key      { service: "airtable", key }           -> PageState  tried once, then kept in the box
// POST /api/services/setup    { service: "zoho", clientId, secret }  -> PageState
// POST /api/services/address  { name, address, key? }                -> PageState  an MCP connector address
//
// Every POST carries the header "x-clam-page" with the value of
// <meta name="clam-page">. Errors are { error: string }, in plain words.
// 401 means the page has to be opened again from Clam.

export type Provider = "google" | "microsoft";

export interface ServiceStep {
  text: string;
  /** A page at the service. Always one Clam wrote itself. */
  link?: string;
  /** Text to copy into the service's page, for example Clam's own address. */
  copy?: string;
}

/** One service in "Add connections". */
export interface ServiceCard {
  id: string;
  name: string;
  /** Other names people search for. */
  also?: string;
  /** "coming" is listed only. Clam cannot connect it yet. */
  status: "works" | "coming";
  /** sign_in: the service's own sign-in page. key: a key pasted here. address: an MCP connector address. */
  way: "sign_in" | "key" | "address";
  /** What the person's own app at the service gives Clam before the first sign-in. */
  needs?: "file" | "number" | "number_and_secret";
  /** What Clam can see, in plain words. */
  sees: string;
  note?: string;
  /** One line on where the key is found. */
  keyHint?: string;
  steps: ServiceStep[];
  connections: Connection[];
}

export interface Connection {
  id: string;
  /** The service: "google", "microsoft", "zoho", "airtable" or "other". */
  provider: string;
  /** For example "test account 1". May be an email address. */
  label: string;
  state: "connected" | "sign_in_again" | "not_set_up" | "ready_to_connect";
  can: string[];
  /** For an experimental API: the host its key is sent to, and nowhere else. */
  keyGoesTo?: string;
  /** What went wrong last time, in plain words. */
  problem?: string;
  /** Pages that fix the problem. The links are built by Clam, never taken from a service. */
  fixes?: { text: string; link: string }[];
  /** When the provider last answered for this account. */
  checkedAt?: string;
}

export interface ActivityLine {
  id: number;
  at: string;
  who: string;
  tool: string;
  result: "done" | "refused" | "failed" | "waiting";
  why?: string;
  hidden?: number;
}

export interface WaitingItem {
  id: string;
  at: string;
  who: string;
  /** Plain words, for example "Send an email to 2 people". */
  what: string;
  /** Label and value pairs a person needs to decide. */
  details: { label: string; value: string; /** Longer text, shown in a box of its own. */ text?: boolean }[];
  expiresAt: string;
}

export interface TrapAlert {
  id: string;
  at: string;
  who: string;
  what: string;
  locked: boolean;
}

export interface Settings {
  /** Most tool calls in one minute. 1 to 120. */
  perMinute: number;
  /** Most tool calls in one day. 1 to 10000. */
  perDay: number;
  /** Also wait for a yes before every email, not only the first to someone new. */
  askBeforeEverySend: boolean;
  /** Also wait for a yes before new calendar events. */
  askBeforeEvents: boolean;
}

export interface LockState {
  /** When this copy last got its own names, address and traps. */
  at: string;
  /** False when the AI's key is kept outside Clam and stays the same. */
  newKey: boolean;
  /** False when the person has to change the AI app's address by hand. */
  appKnows: boolean;
}

export interface PageState {
  stopped: boolean;
  /** False when the log has been changed by something other than Clam. */
  logIntact: boolean;
  connections: Connection[];
  /** Everything in "Add connections". */
  services: ServiceCard[];
  /** The experimental part. Missing when this Clam does not have it. */
  experimental?: import("../connections/outside.js").ExperimentalState;
  lock?: LockState;
  /** Only on a hosted Clam: the address an AI app connects to. It is not the key. */
  hostedAt?: string;
  waiting: WaitingItem[];
  alerts: TrapAlert[];
  /** Newest first, at most 200. */
  activity: ActivityLine[];
  settings: Settings;
}
