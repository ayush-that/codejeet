"use client";

import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { hasClerkSessionSignal } from "@/lib/clerk-session";
import type { ClerkAuthSnapshot, UserButtonHostEntry } from "@/components/ClerkRuntimeBridge";

const loadClerkRuntime = () => import("@/components/ClerkRuntimeBridge");

const ClerkRuntimeBridge = dynamic(loadClerkRuntime, { ssr: false });

interface OptionalAuthContextValue {
  isLoaded: boolean;
  isSignedIn: boolean | undefined;
  userId: string | null;
  isOpeningSignIn: boolean;
  openSignIn: () => void;
  preloadAuth: () => void;
  registerUserButtonHost: (host: HTMLElement | null) => void;
}

const DEFAULT_AUTH_VALUE: OptionalAuthContextValue = {
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  isOpeningSignIn: false,
  openSignIn: () => {},
  preloadAuth: () => {},
  registerUserButtonHost: () => {},
};

const OptionalAuthContext = createContext<OptionalAuthContextValue>(DEFAULT_AUTH_VALUE);

export function OptionalClerkProvider({
  publishableKey,
  children,
}: {
  publishableKey?: string;
  children: ReactNode;
}) {
  const [shouldLoad, setShouldLoad] = useState(false);
  const [pendingSignIn, setPendingSignIn] = useState(false);
  const [authState, setAuthState] = useState<ClerkAuthSnapshot>({
    isLoaded: true,
    isSignedIn: false,
    userId: null,
  });
  const [userButtonHosts, setUserButtonHosts] = useState<UserButtonHostEntry[]>([]);
  const openSignInRef = useRef<(() => void) | null>(null);
  const preloadedRef = useRef(false);
  const loadedRef = useRef(false);
  const nextHostIdRef = useRef(1);

  const activateClerk = useCallback(() => {
    if (!publishableKey || loadedRef.current) return;
    loadedRef.current = true;
    setAuthState({ isLoaded: false, isSignedIn: undefined, userId: null });
    setShouldLoad(true);
  }, [publishableKey]);

  useEffect(() => {
    if (!publishableKey) return;
    const checkSession = () => {
      if (
        hasClerkSessionSignal({
          cookie: document.cookie,
          search: window.location.search,
          hash: window.location.hash,
        })
      ) {
        activateClerk();
      }
    };
    checkSession();

    const onVisibility = () => {
      if (document.visibilityState === "visible") checkSession();
    };
    window.addEventListener("focus", checkSession);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", checkSession);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [publishableKey, activateClerk]);

  const preloadAuth = useCallback(() => {
    if (!publishableKey || preloadedRef.current) return;
    preloadedRef.current = true;
    void loadClerkRuntime();
  }, [publishableKey]);

  const openSignIn = useCallback(() => {
    if (!publishableKey) return;
    if (openSignInRef.current) {
      openSignInRef.current();
      return;
    }
    setPendingSignIn(true);
    activateClerk();
  }, [publishableKey, activateClerk]);

  const onSignInHandled = useCallback(() => {
    setPendingSignIn(false);
  }, []);

  const onRegisterOpenSignIn = useCallback((fn: (() => void) | null) => {
    openSignInRef.current = fn;
  }, []);

  const registerUserButtonHost = useCallback((host: HTMLElement | null) => {
    if (!host) return;
    setUserButtonHosts((prev) =>
      prev.some((entry) => entry.el === host)
        ? prev
        : [...prev, { id: nextHostIdRef.current++, el: host }]
    );
  }, []);

  const unregisterUserButtonHost = useCallback((host: HTMLElement) => {
    setUserButtonHosts((prev) => prev.filter((entry) => entry.el !== host));
  }, []);

  const value = useMemo<OptionalAuthContextValue>(
    () => ({
      isLoaded: authState.isLoaded,
      isSignedIn: authState.isSignedIn,
      userId: authState.userId,
      isOpeningSignIn: pendingSignIn,
      openSignIn,
      preloadAuth,
      registerUserButtonHost,
    }),
    [authState, pendingSignIn, openSignIn, preloadAuth, registerUserButtonHost]
  );

  return (
    <OptionalAuthContext.Provider value={value}>
      <UserButtonUnregisterContext.Provider value={unregisterUserButtonHost}>
        {children}
      </UserButtonUnregisterContext.Provider>
      {shouldLoad && publishableKey ? (
        <ClerkRuntimeBridge
          publishableKey={publishableKey}
          pendingSignIn={pendingSignIn}
          onSignInHandled={onSignInHandled}
          onAuthState={setAuthState}
          onRegisterOpenSignIn={onRegisterOpenSignIn}
          userButtonHosts={userButtonHosts}
        />
      ) : null}
    </OptionalAuthContext.Provider>
  );
}

const UserButtonUnregisterContext = createContext<(host: HTMLElement) => void>(() => {});

export function useOptionalAuth() {
  return useContext(OptionalAuthContext);
}

export function UserButtonSlot() {
  const { registerUserButtonHost } = useOptionalAuth();
  const unregister = useContext(UserButtonUnregisterContext);
  const hostRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    registerUserButtonHost(el);
    return () => unregister(el);
  }, [registerUserButtonHost, unregister]);

  return <span ref={hostRef} className="inline-flex items-center min-h-7 min-w-7" />;
}
