import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/app";

describe("server routes", () => {
  it("reports missing GitHub OAuth configuration without exposing secrets", async () => {
    const app = createApp({
      config: {
        githubClientId: "",
        githubClientSecret: "",
        sessionSecret: "test-secret",
        appBaseUrl: "http://localhost:3000",
        port: 3000
      }
    });

    const response = await request(app).get("/api/me").expect(200);

    expect(response.body.configured).toBe(false);
    expect(JSON.stringify(response.body)).not.toContain("githubClientSecret");
  });

  it("rejects callback requests with a mismatched state", async () => {
    const app = createApp({
      config: {
        githubClientId: "client-123",
        githubClientSecret: "secret-123",
        sessionSecret: "test-secret",
        appBaseUrl: "http://localhost:3000",
        port: 3000
      }
    });

    await request(app).get("/auth/github/callback?code=fake-code&state=wrong").expect(403);
  });

  it("requires login before analysis and deployment", async () => {
    const app = createApp({
      config: {
        githubClientId: "client-123",
        githubClientSecret: "secret-123",
        sessionSecret: "test-secret",
        appBaseUrl: "http://localhost:3000",
        port: 3000
      }
    });

    await request(app).get("/api/analyze").expect(401);
    await request(app).post("/api/deploy").send({ markdown: "# Test" }).expect(401);
  });
});
