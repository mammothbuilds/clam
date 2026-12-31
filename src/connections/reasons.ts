// Why a service said no, in words Clam itself wrote.
//
// A service's own message can hold private details or text meant to steer an AI,
// so Clam never shows it. It only looks for a few known words in it and answers
// with its own sentence for each. An unknown word gets the general sentence.

/** One thing the person can press to fix it. The link is always one Clam built itself. */
export interface Fix {
  text: string;
  link: string;
}

/** The words Clam knows. Anything else is dropped. */
const KNOWN = new Set([
  "access_denied",
  "admin_policy_enforced",
  "org_internal",
  "invalid_client",
  "unauthorized_client",
  "invalid_grant",
  "invalid_code",
  "invalid_request",
  "invalid_scope",
  "redirect_uri_mismatch",
  "invalid_redirect_uri",
  "invalid_client_secret",
  "service_off",
  "consent_required",
  "interaction_required",
  "temporarily_unavailable",
  "server_error",
]);

/** A known word, or undefined. Microsoft's numbers come out as "AADSTS50011". */
export function knownReason(value: unknown, more?: unknown): string | undefined {
  const code = typeof more === "string" ? /\bAADSTS\d{5,7}\b/.exec(more.slice(0, 2000))?.[0] : undefined;
  if (code) return code;
  const word = typeof value === "string" ? value.slice(0, 60).toLowerCase() : "";
  return KNOWN.has(word) ? word : undefined;
}

/** Reads the body of a refused request. Only ever gives back a known word. */
export function reasonInBody(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const top = body as { error?: unknown; error_description?: unknown; code?: unknown };
  if (typeof top.error === "string") return knownReason(top.error, top.error_description);
  // Zoho: { code: "INVALID_TOKEN" } and the like are not needed here.
  const error = top.error as { status?: unknown; errors?: unknown; details?: unknown } | undefined;
  if (!error || typeof error !== "object") return undefined;
  // Google, when an API is not switched on in the project the app file belongs to.
  const list = (value: unknown): { reason?: unknown }[] => (Array.isArray(value) ? value.slice(0, 20) : []);
  const reasons = [...list(error.errors), ...list(error.details)].map((item) => (item && typeof item === "object" ? item.reason : undefined));
  if (reasons.includes("SERVICE_DISABLED") || reasons.includes("accessNotConfigured")) return "service_off";
  return undefined;
}

/**
 * The sentence for a failed sign-in. `name` is the service ("Google"), `where` is
 * the address Clam listens on for this service, for the two reasons that are about it.
 */
export function explain(name: string, reason: string | undefined, status: number | undefined, where: string): string {
  switch (reason) {
    case "access_denied":
    case "AADSTS65004":
      return `${name} says you did not allow it. Nothing was connected. Press Connect again and choose Allow.`;
    case "org_internal":
      return `${name} says this app is only for people inside its own organization. Sign in with an account of that organization, or change the app to External in the ${name} project.`;
    case "admin_policy_enforced":
    case "AADSTS90094":
      return `${name} says the administrator of that account does not allow this app. The administrator has to allow it first.`;
    case "invalid_client":
    case "unauthorized_client":
    case "invalid_client_secret":
    case "AADSTS700016":
    case "AADSTS7000215":
      return `${name} does not know this app, or its file is old. Press "Forget this setup", make the app's file or number again, and give Clam the new one.`;
    case "redirect_uri_mismatch":
    case "invalid_redirect_uri":
    case "AADSTS50011":
      return `${name} does not have Clam's address for this app. In the app's settings at ${name}, add this address exactly: ${where}`;
    case "AADSTS7000218":
      return `${name} wants a secret from this app. In the app's settings, under Authentication, switch on "Allow public client flows", then press Connect again.`;
    case "AADSTS65001":
    case "consent_required":
    case "interaction_required":
      return `${name} needs you to say yes to what Clam asks for. Press Connect again and accept.`;
    case "AADSTS50020":
    case "AADSTS500200":
    case "AADSTS50194":
      return `${name} says this app does not take that kind of account. In the app's settings, allow "Accounts in any organizational directory and personal Microsoft accounts".`;
    case "invalid_grant":
    case "invalid_code":
      return `The sign-in took too long or was used twice. Press Connect again.`;
    case "invalid_scope":
      return `${name} does not let this app ask for what Clam needs. Check the app's permissions at ${name}, then press Connect again.`;
    case "no_lasting_key":
      return `${name} gave Clam no lasting key. Remove Clam under "apps with access" in your ${name} account, then press Connect again.`;
    case "temporarily_unavailable":
    case "server_error":
      return `${name} is having trouble right now. Wait a minute, then press Connect again.`;
    default:
      if (status === 504) return `Clam could not reach ${name}. Check the internet connection, then press Connect again.`;
      if (status === 429) return `${name} says too much was asked at once. Wait a minute, then press Connect again.`;
      return `${name} did not finish the sign-in${status ? ` (it answered ${status})` : ""}. Press Connect again.`;
  }
}
