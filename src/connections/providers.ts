// Where Google and Microsoft live and what Clam asks them for. These addresses
// are fixed here. None is ever taken from a file, a request or an answer.

import type { Provider } from "../page/api.js";

export interface ProviderInfo {
  name: string;
  signIn: string;
  token: string;
  /** Microsoft has no address for this. */
  revoke?: string;
  /** Path beginnings Clam may ask for, and where they live. */
  api: { [pathStart: string]: string };
  /** The only requests that may change something, and only after `accounts(true)`. */
  changes: RegExp[];
  /** What Clam asks for. All of it has to be given for Clam to be of use. */
  scopes: string[];
  /** Asked for instead when Clam may also change things. */
  changeScopes: string[];
  /** The address the browser comes back to. Must match what the provider was told. */
  backHost: string;
  extra: { [name: string]: string };
  /** What the account is called. */
  me: { path: string; fields: string[] };
  /**
   * Parts the person has to switch on in their own project. Clam asks each for one
   * small thing after a sign-in and names the ones that are off. `enable` is the page that switches it on.
   */
  checks?: { name: string; path: string; enable: string }[];
  /** Hosts a file download may be passed on to. */
  downloads: RegExp | null;
}

const G = "https://www.googleapis.com/auth/";
const M = "https://graph.microsoft.com/";
/** So the person does not have to sign in every hour. Microsoft does not list it among what it gave. */
export const KEEP = "offline_access";

export const PROVIDERS: { [P in Provider]: ProviderInfo } = {
  google: {
    name: "Google",
    signIn: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    revoke: "https://oauth2.googleapis.com/revoke",
    api: {
      "/gmail/v1/": "https://gmail.googleapis.com",
      "/calendar/v3/": "https://www.googleapis.com",
      "/drive/v3/": "https://www.googleapis.com",
    },
    changes: [
      /^POST \/gmail\/v1\/users\/me\/(?:drafts|messages\/send)$/,
      /^POST \/calendar\/v3\/calendars\/primary\/events$/,
      /^DELETE \/calendar\/v3\/calendars\/primary\/events\/[^/]+$/,
    ],
    scopes: ["gmail.readonly", "calendar.events.readonly", "drive.readonly"].map((s) => G + s),
    changeScopes: ["gmail.readonly", "gmail.compose", "calendar.events", "drive.readonly"].map((s) => G + s),
    backHost: "127.0.0.1",
    // Asking for consent again is what makes Google hand out a lasting key every time.
    extra: { access_type: "offline", prompt: "consent" },
    me: { path: "/gmail/v1/users/me/profile", fields: ["emailAddress"] },
    checks: [
      { name: "Gmail", path: "/gmail/v1/users/me/profile", enable: "https://console.developers.google.com/apis/api/gmail.googleapis.com/overview" },
      { name: "Google Calendar", path: "/calendar/v3/calendars/primary/events?maxResults=1", enable: "https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview" },
      { name: "Google Drive", path: "/drive/v3/files?pageSize=1&fields=files(id)", enable: "https://console.developers.google.com/apis/api/drive.googleapis.com/overview" },
    ],
    downloads: null,
  },
  microsoft: {
    name: "Microsoft",
    signIn: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    token: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    api: { "/v1.0/": "https://graph.microsoft.com" },
    changes: [
      /^POST \/v1\.0\/me\/(?:messages|events)$/,
      /^POST \/v1\.0\/me\/messages\/[^/]+\/(?:createReply|send|move)$/,
      /^PATCH \/v1\.0\/me\/messages\/[^/]+$/,
      /^DELETE \/v1\.0\/me\/events\/[^/]+$/,
    ],
    scopes: [KEEP, ...["User.Read", "Mail.Read", "Calendars.Read", "Files.Read"].map((s) => M + s)],
    changeScopes: [KEEP, ...["User.Read", "Mail.ReadWrite", "Mail.Send", "Calendars.ReadWrite", "Files.Read"].map((s) => M + s)],
    // Microsoft's page only accepts the name, not the number.
    backHost: "localhost",
    extra: { response_mode: "query", prompt: "select_account" },
    me: { path: "/v1.0/me?$select=mail,userPrincipalName", fields: ["mail", "userPrincipalName"] },
    downloads: /^(?:[\w-]+\.)+(?:sharepoint\.com|1drv\.com|microsoftpersonalcontent\.com|livefilestore\.com|svc\.ms)$/,
  },
};
