import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { createOptionalClerkController, hasClerkSessionSignal } from "../lib/clerk-session";

describe("hasClerkSessionSignal", () => {
  it("returns false for anonymous and signed-out visitors", () => {
    assert.equal(hasClerkSessionSignal({}), false);
    assert.equal(hasClerkSessionSignal({ cookie: "foo=bar; theme=dark" }), false);
    assert.equal(hasClerkSessionSignal({ cookie: "__client_uat=0" }), false);
    assert.equal(hasClerkSessionSignal({ cookie: "__client_uat_abc123=0; other=1" }), false);
    assert.equal(hasClerkSessionSignal({ search: "?company=google&difficulty=hard" }), false);
  });

  it("detects active Clerk session cookies", () => {
    assert.equal(hasClerkSessionSignal({ cookie: "__client_uat=1735000000" }), true);
    assert.equal(hasClerkSessionSignal({ cookie: "a=1; __client_uat_x9y8=1735000000" }), true);
    assert.equal(hasClerkSessionSignal({ cookie: "__session=eyJhbGciOiJSUzI1NiJ9" }), true);
    assert.equal(hasClerkSessionSignal({ cookie: "__session_dev1=token" }), true);
    assert.equal(hasClerkSessionSignal({ cookie: "__clerk_db_jwt=devtoken" }), true);
    assert.equal(hasClerkSessionSignal({ cookie: "__clerk_db_jwt_inst=devtoken" }), true);
  });

  it("detects Clerk handshake, OAuth callback query params, and SSO hashes", () => {
    assert.equal(hasClerkSessionSignal({ search: "?__clerk_handshake=1" }), true);
    assert.equal(hasClerkSessionSignal({ search: "?foo=1&__clerk_status=verified" }), true);
    assert.equal(hasClerkSessionSignal({ search: "?__clerk_ticket=abc" }), true);
    assert.equal(hasClerkSessionSignal({ search: "?__clerk_created_session=sess_1" }), true);
    assert.equal(hasClerkSessionSignal({ hash: "#/sso-callback" }), true);
    assert.equal(hasClerkSessionSignal({ hash: "#__clerk_redirect" }), true);
  });
});

describe("createOptionalClerkController", () => {
  it("opens the sign-in modal once when a delayed runtime finishes loading", () => {
    const controller = createOptionalClerkController("pk_test_example");
    let modalOpens = 0;

    assert.equal(controller.getSnapshot().shouldLoad, false);
    assert.equal(controller.getSnapshot().auth.isSignedIn, false);

    // User clicks Sign in while the dynamic Clerk runtime has not loaded yet.
    controller.openSignIn();
    assert.equal(controller.getSnapshot().shouldLoad, true);
    assert.equal(controller.getSnapshot().pendingSignIn, true);
    assert.equal(controller.getSnapshot().auth.isLoaded, false);
    assert.equal(controller.getSnapshot().auth.isSignedIn, undefined);
    assert.equal(modalOpens, 0);

    // Runtime mounts and registers openSignIn before Clerk finishes hydrating.
    controller.registerOpenSignIn(() => {
      modalOpens++;
    });
    assert.equal(modalOpens, 0);

    // Clerk finishes hydrating as signed-out -> pending sign-in opens modal once.
    controller.setAuthState({ isLoaded: true, isSignedIn: false, userId: null });
    assert.equal(modalOpens, 1);
    assert.equal(controller.getSnapshot().pendingSignIn, false);

    // Subsequent duplicate auth emissions do not reopen the modal.
    controller.setAuthState({ isLoaded: true, isSignedIn: false, userId: null });
    assert.equal(modalOpens, 1);
  });

  it("propagates signed-in state and tracks desktop/mobile UserButtonSlot host lifecycle", () => {
    const controller = createOptionalClerkController<string>("pk_test_example");
    controller.activate();
    controller.setAuthState({ isLoaded: true, isSignedIn: true, userId: "user_123" });

    assert.equal(controller.getSnapshot().auth.isSignedIn, true);
    assert.equal(controller.getSnapshot().auth.userId, "user_123");

    controller.registerUserButtonHost("desktop-slot");
    controller.registerUserButtonHost("mobile-slot");
    assert.deepEqual(
      controller.getSnapshot().userButtonHosts.map((h) => h.el),
      ["desktop-slot", "mobile-slot"]
    );
    const desktopId = controller.getSnapshot().userButtonHosts[0].id;

    // Closing the mobile menu removes only the mobile portal host and preserves desktop host id.
    controller.unregisterUserButtonHost("mobile-slot");
    assert.deepEqual(
      controller.getSnapshot().userButtonHosts.map((h) => h.el),
      ["desktop-slot"]
    );
    assert.equal(controller.getSnapshot().userButtonHosts[0].id, desktopId);
  });

  it("resets loading state on runtime chunk failure so public browsing continues and retries work", () => {
    const controller = createOptionalClerkController("pk_test_example");
    let modalOpens = 0;

    controller.openSignIn();
    assert.equal(controller.getSnapshot().shouldLoad, true);
    assert.equal(controller.getSnapshot().pendingSignIn, true);

    // Simulate dynamic import failure caught by ClerkRuntimeErrorBoundary.
    controller.handleRuntimeError();
    assert.equal(controller.getSnapshot().shouldLoad, false);
    assert.equal(controller.getSnapshot().pendingSignIn, false);
    assert.equal(controller.getSnapshot().auth.isLoaded, true);
    assert.equal(controller.getSnapshot().auth.isSignedIn, false);
    assert.equal(controller.getSnapshot().runtimeAttempt, 1);

    // Retrying Sign in re-arms loading and succeeds once the runtime recovers.
    controller.openSignIn();
    controller.registerOpenSignIn(() => {
      modalOpens++;
    });
    controller.setAuthState({ isLoaded: true, isSignedIn: false, userId: null });
    assert.equal(modalOpens, 1);
  });
});

describe("lazy Clerk bundle isolation", () => {
  it("keeps static @clerk/nextjs and @clerk/themes imports out of eager root and page modules", () => {
    const eagerFiles = [
      "app/layout.tsx",
      "components/Navbar.tsx",
      "components/ClerkAuthProvider.tsx",
      "components/LeetCodeDashboard.tsx",
      "components/ProblemNotesImpl.tsx",
    ];
    for (const rel of eagerFiles) {
      const source = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.doesNotMatch(
        source,
        /from\s+["']@clerk\/(nextjs|themes)["']/,
        `${rel} should not statically import Clerk`
      );
    }
  });
});
