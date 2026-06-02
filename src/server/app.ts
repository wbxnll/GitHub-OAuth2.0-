import express, { type Request, type Response } from "express";
import session from "express-session";
import { isGitHubConfigured, loadConfig } from "./config";
import { createGitHubClient } from "./github";
import { generateReadme } from "./readme-template";
import { buildGitHubAuthorizeUrl, createOAuthState, isValidOAuthState } from "./oauth";
import type { AppConfig, GitHubAnalysis, GitHubClient, ReadmeOptions } from "./types";

type CreateAppOptions = {
  config?: AppConfig;
  githubClient?: GitHubClient;
};

function requireLogin(request: Request, response: Response): boolean {
  if (!request.session.accessToken || !request.session.user) {
    response.status(401).json({ error: "需要先完成 GitHub OAuth 登录" });
    return false;
  }

  return true;
}

function parseReadmeOptions(body: unknown): ReadmeOptions {
  const source = typeof body === "object" && body !== null ? (body as Partial<ReadmeOptions>) : {};
  return {
    style: source.style === "minimal" ? source.style : "developer-card",
    includeStats: source.includeStats !== false,
    includeLanguages: source.includeLanguages !== false
  };
}

export function createApp(options: CreateAppOptions = {}) {
  const config = options.config ?? loadConfig();
  const githubClient = options.githubClient ?? createGitHubClient(config);
  const app = express();

  app.use(express.json({ limit: "1mb" }));
  app.use(
    session({
      name: "oauth_profile.sid",
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false
      }
    })
  );

  app.get("/api/me", (request, response) => {
    response.json({
      configured: isGitHubConfigured(config),
      authenticated: Boolean(request.session.user),
      user: request.session.user ?? null
    });
  });

  app.get("/auth/github", (request, response) => {
    if (!isGitHubConfigured(config)) {
      response.status(503).send("GitHub OAuth 未配置：请在 .env 中填写 GITHUB_CLIENT_ID 和 GITHUB_CLIENT_SECRET");
      return;
    }

    const state = createOAuthState();
    request.session.oauthState = state;

    const redirectUri = `${config.appBaseUrl}/auth/github/callback`;
    response.redirect(
      buildGitHubAuthorizeUrl({
        clientId: config.githubClientId,
        redirectUri,
        state
      })
    );
  });

  app.get("/auth/github/callback", async (request, response) => {
    if (!isValidOAuthState(request.session.oauthState, request.query.state)) {
      response.status(403).send("OAuth state 不匹配，已拒绝可能的 CSRF 请求");
      return;
    }

    const code = typeof request.query.code === "string" ? request.query.code : "";
    if (!code) {
      response.status(400).send("缺少 GitHub OAuth code");
      return;
    }

    try {
      const accessToken = await githubClient.exchangeCodeForToken(code);
      const user = await githubClient.getViewer(accessToken);
      request.session.accessToken = accessToken;
      request.session.user = user;
      request.session.oauthState = undefined;
      response.redirect("/?oauth=success");
    } catch (error) {
      response.status(502).send(error instanceof Error ? error.message : "GitHub OAuth 处理失败");
    }
  });

  app.post("/auth/logout", (request, response) => {
    request.session.destroy(() => {
      response.clearCookie("oauth_profile.sid");
      response.json({ ok: true });
    });
  });

  app.get("/api/analyze", async (request, response) => {
    if (!requireLogin(request, response)) {
      return;
    }

    try {
      const analysis = await githubClient.analyze(request.session.accessToken!);
      request.session.analysis = analysis;
      response.json(analysis);
    } catch (error) {
      response.status(502).json({ error: error instanceof Error ? error.message : "GitHub 数据分析失败" });
    }
  });

  app.post("/api/generate-readme", (request, response) => {
    if (!requireLogin(request, response)) {
      return;
    }

    const options = parseReadmeOptions(request.body?.options);
    const analysis = (request.body?.analysis ?? request.session.analysis ?? {
      repoCount: 0,
      totalStars: 0,
      languageDistribution: []
    }) as GitHubAnalysis;

    const markdown = generateReadme({
      profile: request.session.user!,
      analysis,
      options
    });

    response.json({ markdown });
  });

  app.post("/api/deploy", async (request, response) => {
    if (!requireLogin(request, response)) {
      return;
    }

    const markdown = typeof request.body?.markdown === "string" ? request.body.markdown : "";
    if (!markdown.trim()) {
      response.status(400).json({ error: "README 内容不能为空" });
      return;
    }

    try {
      const result = await githubClient.deployProfileReadme({
        accessToken: request.session.accessToken!,
        username: request.session.user!.login,
        markdown
      });
      response.json(result);
    } catch (error) {
      response.status(502).json({ error: error instanceof Error ? error.message : "部署 GitHub 个人主页失败" });
    }
  });

  app.post("/api/automation/run", async (request, response) => {
    if (!requireLogin(request, response)) {
      return;
    }

    try {
      const options = parseReadmeOptions(request.body?.options);
      const analysis = await githubClient.analyze(request.session.accessToken!);
      request.session.analysis = analysis;
      const markdown = generateReadme({
        profile: request.session.user!,
        analysis,
        options
      });
      const deploy = await githubClient.deployProfileReadme({
        accessToken: request.session.accessToken!,
        username: request.session.user!.login,
        markdown
      });

      response.json({
        analysis,
        markdown,
        deploy
      });
    } catch (error) {
      response.status(502).json({ error: error instanceof Error ? error.message : "自动生成和部署失败" });
    }
  });

  return app;
}
