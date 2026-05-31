import type { GitHubAnalysis, GitHubProfile, OAuthFlowStep } from "./types";

declare module "express-session" {
  interface SessionData {
    oauthState?: string;
    accessToken?: string;
    user?: GitHubProfile;
    analysis?: GitHubAnalysis;
    flowSteps?: OAuthFlowStep[];
  }
}
