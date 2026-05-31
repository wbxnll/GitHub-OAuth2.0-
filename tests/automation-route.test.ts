import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/server/app";
import type { GitHubClient } from "../src/server/types";

describe("automation route", () => {
  it("runs analyze, generate, and deploy after OAuth login", async () => {
    const githubClient: GitHubClient = {
      exchangeCodeForToken: vi.fn(async () => "token-123"),
      getViewer: vi.fn(async () => ({
        login: "octocat",
        name: "The Octocat",
        bio: "GitHub mascot",
        htmlUrl: "https://github.com/octocat",
        avatarUrl: "https://github.com/images/error/octocat_happy.gif"
      })),
      getUserRepos: vi.fn(async () => []),
      analyze: vi.fn(async () => ({
        repoCount: 1,
        totalStars: 7,
        languageDistribution: [{ language: "TypeScript", bytes: 1000, percent: 100 }]
      })),
      deployProfileReadme: vi.fn(async () => ({
        htmlUrl: "https://github.com/octocat",
        createdRepo: false,
        updatedFile: true
      }))
    };
    const app = createApp({
      config: {
        githubClientId: "client-123",
        githubClientSecret: "secret-123",
        sessionSecret: "test-secret",
        appBaseUrl: "http://localhost:3000",
        port: 3000
      },
      githubClient
    });
    const agent = request.agent(app);

    const authorize = await agent.get("/auth/github").expect(302);
    const state = new URL(authorize.headers.location).searchParams.get("state");
    await agent.get(`/auth/github/callback?code=fake-code&state=${state}`).expect(302);

    const response = await agent.post("/api/automation/run").send({}).expect(200);

    expect(response.body.analysis.repoCount).toBe(1);
    expect(response.body.markdown).toContain("# The Octocat");
    expect(response.body.deploy.htmlUrl).toBe("https://github.com/octocat");
    expect(githubClient.analyze).toHaveBeenCalledWith("token-123");
    expect(githubClient.deployProfileReadme).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: "token-123",
        username: "octocat"
      })
    );
    expect(JSON.stringify(response.body)).not.toContain("token-123");
  });
});
