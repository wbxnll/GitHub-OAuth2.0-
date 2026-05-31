import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/app";

describe("course guide route", () => {
  it("returns README-aligned security checks and OAuth provider comparison", async () => {
    const app = createApp({
      config: {
        githubClientId: "",
        githubClientSecret: "",
        sessionSecret: "test-secret",
        appBaseUrl: "http://localhost:3000",
        port: 3000
      }
    });

    const response = await request(app).get("/api/course-guide").expect(200);

    expect(response.body.securityChecks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          mechanism: "client_secret 不出服务器",
          verification: expect.stringContaining("DevTools Network")
        }),
        expect.objectContaining({
          mechanism: "state 参数防 CSRF",
          verification: expect.stringContaining("403")
        })
      ])
    );
    expect(response.body.providerComparison).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          item: "授权端点",
          github: "https://github.com/login/oauth/authorize",
          wechat: "https://open.weixin.qq.com/connect/oauth2/authorize"
        })
      ])
    );
  });
});
