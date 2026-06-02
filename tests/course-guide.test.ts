import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/app";

describe("course guide route", () => {
  it("does not expose course guide content as a product API", async () => {
    const app = createApp({
      config: {
        githubClientId: "",
        githubClientSecret: "",
        sessionSecret: "test-secret",
        appBaseUrl: "http://localhost:3000",
        port: 3000
      }
    });

    await request(app).get("/api/course-guide").expect(404);
    await request(app).get("/api/oauth-flow").expect(404);
  });
});
