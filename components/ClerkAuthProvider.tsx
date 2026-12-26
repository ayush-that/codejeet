"use client";

import dynamic from "next/dynamic";
import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createOptionalClerkController, hasClerkSessionSignal } from "@/lib/clerk-session";

const loadClerkRuntime = () => import("@/components/ClerkRuntimeBridge");

const ClerkRuntimeBridge = dynamic(loadClerkRuntime, { ssr: false });

export class ClerkRuntimeErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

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
const UserButtonUnregisterContext = createContext<(host: HTMLElement) => void>(() => {});

export function OptionalClerkProvider({
  publishableKey,
  children,
}: {
  publishableKey?: string;
  children: ReactNode;
}) {
  const [controller] = useState(() => createOptionalClerkController(publishableKey));
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );
  const preloadedRef = useRef(false);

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
        controller.activate();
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
  }, [publishableKey, controller]);

  const preloadAuth = useCallback(() => {
    if (!publishableKey || preloadedRef.current) return;
    preloadedRef.current = true;
    void loadClerkRuntime().catch(() => {
      preloadedRef.current = false;
    });
  }, [publishableKey]);

  const handleRuntimeError = useCallback(() => {
    preloadedRef.current = false;
    controller.handleRuntimeError();
  }, [controller]);

  const registerUserButtonHost = useCallback(
    (host: HTMLElement | null) => {
      if (host) controller.registerUserButtonHost(host);
    },
    [controller]
  );

  const value = useMemo<OptionalAuthContextValue>(
    () => ({
      isLoaded: state.auth.isLoaded,
      isSignedIn: state.auth.isSignedIn,
      userId: state.auth.userId,
      isOpeningSignIn: state.pendingSignIn,
      openSignIn: controller.openSignIn,
      preloadAuth,
      registerUserButtonHost,
    }),
    [state.auth, state.pendingSignIn, controller, preloadAuth, registerUserButtonHost]
  );

  return (
    <OptionalAuthContext.Provider value={value}>
      <UserButtonUnregisterContext.Provider value={controller.unregisterUserButtonHost}>
        {children}
      </UserButtonUnregisterContext.Provider>
      {state.shouldLoad && publishableKey ? (
        <ClerkRuntimeErrorBoundary key={state.runtimeAttempt} onError={handleRuntimeError}>
          <ClerkRuntimeBridge
            publishableKey={publishableKey}
            onAuthState={controller.setAuthState}
            onRegisterOpenSignIn={controller.registerOpenSignIn}
            userButtonHosts={state.userButtonHosts}
          />
        </ClerkRuntimeErrorBoundary>
      ) : null}
    </OptionalAuthContext.Provider>
  );
}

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
