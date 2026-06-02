import type { GitHubAnalysis, GitHubProfile } from "./types";

declare module "express-session" {
  interface SessionData {
    oauthState?: string;
    accessToken?: string;
    user?: GitHubProfile;
    analysis?: GitHubAnalysis;
  }
}
