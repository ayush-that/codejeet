"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ClerkProvider, UserButton, useClerk, useUser } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import type { ClerkAuthSnapshot, UserButtonHostEntry } from "@/lib/clerk-session";

interface ClerkRuntimeBridgeProps {
  publishableKey: string;
  onAuthState: (state: ClerkAuthSnapshot) => void;
  onRegisterOpenSignIn: (fn: (() => void) | null) => void;
  userButtonHosts: UserButtonHostEntry[];
}

function ClerkStateSync({
  onAuthState,
  onRegisterOpenSignIn,
  userButtonHosts,
}: Omit<ClerkRuntimeBridgeProps, "publishableKey">) {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  const userId = user?.id ?? null;

  useEffect(() => {
    onRegisterOpenSignIn(() => {
      clerk.openSignIn();
    });
    return () => onRegisterOpenSignIn(null);
  }, [clerk, onRegisterOpenSignIn]);

  useEffect(() => {
    onAuthState({ isLoaded, isSignedIn, userId });
  }, [isLoaded, isSignedIn, userId, onAuthState]);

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
  onAuthState,
  onRegisterOpenSignIn,
  userButtonHosts,
}: ClerkRuntimeBridgeProps) {
  return (
    <ClerkProvider publishableKey={publishableKey} appearance={{ baseTheme: dark }}>
      <ClerkStateSync
        onAuthState={onAuthState}
        onRegisterOpenSignIn={onRegisterOpenSignIn}
        userButtonHosts={userButtonHosts}
      />
    </ClerkProvider>
  );
}
