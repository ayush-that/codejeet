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

export interface ClerkAuthSnapshot {
  isLoaded: boolean;
  isSignedIn: boolean | undefined;
  userId: string | null;
}

export interface UserButtonHostEntry<T = HTMLElement> {
  id: number;
  el: T;
}

export interface OptionalClerkState<T = HTMLElement> {
  shouldLoad: boolean;
  pendingSignIn: boolean;
  runtimeAttempt: number;
  auth: ClerkAuthSnapshot;
  userButtonHosts: UserButtonHostEntry<T>[];
}

const ANONYMOUS_AUTH: ClerkAuthSnapshot = {
  isLoaded: true,
  isSignedIn: false,
  userId: null,
};

const LOADING_AUTH: ClerkAuthSnapshot = {
  isLoaded: false,
  isSignedIn: undefined,
  userId: null,
};

/**
 * State coordinator for lazy Clerk loading, pending sign-in handoff, portal host
 * registration, and chunk-load error recovery.
 */
export function createOptionalClerkController<T = HTMLElement>(publishableKey?: string) {
  let state: OptionalClerkState<T> = {
    shouldLoad: false,
    pendingSignIn: false,
    runtimeAttempt: 0,
    auth: ANONYMOUS_AUTH,
    userButtonHosts: [],
  };
  let openSignInImpl: (() => void) | null = null;
  let nextHostId = 1;
  const listeners = new Set<() => void>();

  function emit(next: OptionalClerkState<T>) {
    state = next;
    listeners.forEach((l) => l());
  }

  function flushPendingSignIn() {
    if (!state.pendingSignIn || !state.auth.isLoaded || !openSignInImpl) return;
    const shouldOpen = !state.auth.isSignedIn;
    emit({ ...state, pendingSignIn: false });
    if (shouldOpen) {
      openSignInImpl();
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return state;
    },
    activate() {
      if (!publishableKey || state.shouldLoad) return;
      emit({ ...state, shouldLoad: true, auth: LOADING_AUTH });
    },
    openSignIn() {
      if (!publishableKey) return;
      if (openSignInImpl && state.auth.isLoaded) {
        if (!state.auth.isSignedIn) openSignInImpl();
        return;
      }
      emit({
        ...state,
        shouldLoad: true,
        pendingSignIn: true,
        auth: state.shouldLoad ? state.auth : LOADING_AUTH,
      });
    },
    registerOpenSignIn(fn: (() => void) | null) {
      openSignInImpl = fn;
      flushPendingSignIn();
    },
    setAuthState(auth: ClerkAuthSnapshot) {
      if (
        state.auth.isLoaded === auth.isLoaded &&
        state.auth.isSignedIn === auth.isSignedIn &&
        state.auth.userId === auth.userId
      ) {
        return;
      }
      emit({ ...state, auth });
      flushPendingSignIn();
    },
    registerUserButtonHost(el: T) {
      if (state.userButtonHosts.some((entry) => entry.el === el)) return;
      emit({
        ...state,
        userButtonHosts: [...state.userButtonHosts, { id: nextHostId++, el }],
      });
    },
    unregisterUserButtonHost(el: T) {
      const nextHosts = state.userButtonHosts.filter((entry) => entry.el !== el);
      if (nextHosts.length === state.userButtonHosts.length) return;
      emit({ ...state, userButtonHosts: nextHosts });
    },
    handleRuntimeError() {
      openSignInImpl = null;
      emit({
        ...state,
        shouldLoad: false,
        pendingSignIn: false,
        runtimeAttempt: state.runtimeAttempt + 1,
        auth: ANONYMOUS_AUTH,
      });
    },
  };
}
