import { describe, expect, it } from "vitest";
import { buildGitHubAuthorizeUrl, isValidOAuthState } from "../src/server/oauth";

describe("OAuth helpers", () => {
  it("builds a GitHub authorization URL with minimal scopes and state", () => {
    const url = new URL(
      buildGitHubAuthorizeUrl({
        clientId: "client-123",
        redirectUri: "http://localhost:3000/auth/github/callback",
        state: "state-abc"
      })
    );

    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(url.searchParams.get("client_id")).toBe("client-123");
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/auth/github/callback");
    expect(url.searchParams.get("scope")).toBe("read:user public_repo");
    expect(url.searchParams.get("state")).toBe("state-abc");
  });

  it("accepts only an exact state match", () => {
    expect(isValidOAuthState("expected", "expected")).toBe(true);
    expect(isValidOAuthState("expected", "wrong")).toBe(false);
    expect(isValidOAuthState(undefined, "expected")).toBe(false);
  });
});
