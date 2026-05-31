import "dotenv/config";
import { z } from "zod";
import type { AppConfig } from "./types";

const envSchema = z.object({
  GITHUB_CLIENT_ID: z.string().optional().default(""),
  GITHUB_CLIENT_SECRET: z.string().optional().default(""),
  SESSION_SECRET: z.string().optional().default("dev-session-secret-change-me"),
  APP_BASE_URL: z.string().url().optional().default("http://localhost:3000"),
  PORT: z.coerce.number().int().positive().optional().default(3000)
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.parse(env);

  return {
    githubClientId: parsed.GITHUB_CLIENT_ID.trim(),
    githubClientSecret: parsed.GITHUB_CLIENT_SECRET.trim(),
    sessionSecret: parsed.SESSION_SECRET,
    appBaseUrl: parsed.APP_BASE_URL.replace(/\/$/, ""),
    port: parsed.PORT
  };
}

export function isGitHubConfigured(config: AppConfig): boolean {
  return Boolean(config.githubClientId && config.githubClientSecret);
}
