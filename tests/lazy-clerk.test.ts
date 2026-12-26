import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { hasClerkSessionSignal } from "../lib/clerk-session";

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
