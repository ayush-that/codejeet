const CLERK_QUERY_PARAMS = [
  "__clerk_handshake",
  "__clerk_status",
  "__clerk_ticket",
  "__clerk_created_session",
  "__clerk_db_jwt",
];

function parseCookies(cookie: string): [string, string][] {
  if (!cookie) return [];
  const entries: [string, string][] = [];
  for (const part of cookie.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (name) entries.push([name, value]);
  }
  return entries;
}

/**
 * Synchronous check for any Clerk browser session, handshake, or OAuth callback signal.
 * Returns false for anonymous visitors (including signed-out users with `__client_uat=0`).
 */
export function hasClerkSessionSignal(input: {
  cookie?: string;
  search?: string;
  hash?: string;
}): boolean {
  const { cookie = "", search = "", hash = "" } = input;

  for (const [name, value] of parseCookies(cookie)) {
    if (!value) continue;
    if (name === "__session" || name.startsWith("__session_")) return true;
    if (name === "__clerk_db_jwt" || name.startsWith("__clerk_db_jwt_")) return true;
    if ((name === "__client_uat" || name.startsWith("__client_uat_")) && value !== "0") {
      return true;
    }
  }

  if (search) {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    for (const key of CLERK_QUERY_PARAMS) {
      if (params.has(key)) return true;
    }
  }

  if (hash && (hash.includes("sso-callback") || hash.includes("__clerk"))) {
    return true;
  }

  return false;
}
