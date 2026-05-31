import crypto from "node:crypto";

const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
export const GITHUB_OAUTH_SCOPE = "read:user public_repo";

export function createOAuthState(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function buildGitHubAuthorizeUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("scope", GITHUB_OAUTH_SCOPE);
  url.searchParams.set("state", input.state);
  url.searchParams.set("allow_signup", "true");
  return url.toString();
}

export function isValidOAuthState(expected: string | undefined, actual: unknown): boolean {
  return typeof expected === "string" && typeof actual === "string" && expected.length > 0 && expected === actual;
}
