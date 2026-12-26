"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ClerkProvider, UserButton, useClerk, useUser } from "@clerk/nextjs";
import { dark } from "@clerk/themes";

export interface ClerkAuthSnapshot {
  isLoaded: boolean;
  isSignedIn: boolean | undefined;
  userId: string | null;
}

export interface UserButtonHostEntry {
  id: number;
  el: HTMLElement;
}

interface ClerkRuntimeBridgeProps {
  publishableKey: string;
  pendingSignIn: boolean;
  onSignInHandled: () => void;
  onAuthState: (state: ClerkAuthSnapshot) => void;
  onRegisterOpenSignIn: (fn: (() => void) | null) => void;
  userButtonHosts: UserButtonHostEntry[];
}

function ClerkStateSync({
  pendingSignIn,
  onSignInHandled,
  onAuthState,
  onRegisterOpenSignIn,
  userButtonHosts,
}: Omit<ClerkRuntimeBridgeProps, "publishableKey">) {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  const userId = user?.id ?? null;

  useEffect(() => {
    onAuthState({ isLoaded, isSignedIn, userId });
  }, [isLoaded, isSignedIn, userId, onAuthState]);

  useEffect(() => {
    onRegisterOpenSignIn(() => {
      clerk.openSignIn();
    });
    return () => onRegisterOpenSignIn(null);
  }, [clerk, onRegisterOpenSignIn]);

  useEffect(() => {
    if (!pendingSignIn || !isLoaded) return;
    onSignInHandled();
    if (!isSignedIn) {
      clerk.openSignIn();
    }
  }, [pendingSignIn, isLoaded, isSignedIn, clerk, onSignInHandled]);

  if (!isSignedIn || userButtonHosts.length === 0) return null;

  return (
    <>
      {userButtonHosts.map((host) =>
        createPortal(<UserButton key={host.id} afterSignOutUrl="/" />, host.el)
      )}
    </>
  );
}

export default function ClerkRuntimeBridge({
  publishableKey,
  pendingSignIn,
  onSignInHandled,
  onAuthState,
  onRegisterOpenSignIn,
  userButtonHosts,
}: ClerkRuntimeBridgeProps) {
  return (
    <ClerkProvider publishableKey={publishableKey} appearance={{ baseTheme: dark }}>
      <ClerkStateSync
        pendingSignIn={pendingSignIn}
        onSignInHandled={onSignInHandled}
        onAuthState={onAuthState}
        onRegisterOpenSignIn={onRegisterOpenSignIn}
        userButtonHosts={userButtonHosts}
      />
    </ClerkProvider>
  );
}
