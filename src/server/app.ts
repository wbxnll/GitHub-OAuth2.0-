import express, { type Request, type Response } from "express";
import session from "express-session";
import { isGitHubConfigured, loadConfig } from "./config";
import { createGitHubClient } from "./github";
import { generateReadme } from "./readme-template";
import { buildGitHubAuthorizeUrl, createOAuthState, isValidOAuthState } from "./oauth";
import { courseGuide } from "./course-guide";
import type { AppConfig, GitHubAnalysis, GitHubClient, OAuthFlowStep, ReadmeOptions } from "./types";

type CreateAppOptions = {
  config?: AppConfig;
  githubClient?: GitHubClient;
};

const DEFAULT_README_OPTIONS: ReadmeOptions = {
  style: "developer-card",
  includeStats: true,
  includeLanguages: true,
  includeOAuthNote: false
};

function initialFlowSteps(): OAuthFlowStep[] {
  return [
    {
      id: "authorize-url",
      title: "1. 构造授权请求",
      description: "服务端生成 state，并把浏览器重定向到 GitHub 授权页。",
      status: "pending"
    },
    {
      id: "user-consent",
      title: "2. 用户确认授权",
      description: "用户在 GitHub 页面确认 read:user 与 public_repo 权限。",
      status: "pending"
    },
    {
      id: "callback-code",
      title: "3. 返回授权码",
      description: "GitHub 带着一次性 code 与 state 回到本应用 callback。",
      status: "pending"
    },
    {
      id: "exchange-token",
      title: "4. 服务端换 token",
      description: "服务端使用 code + client_secret 换取 access token。",
      status: "pending"
    },
    {
      id: "resource-api",
      title: "5. 读取 GitHub 资源",
      description: "服务端使用 access token 读取用户资料、仓库和语言分布。",
      status: "pending"
    },
    {
      id: "deploy-readme",
      title: "6. 写入个人主页",
      description: "服务端使用同一个 token 创建或更新个人主页 README。",
      status: "pending"
    }
  ];
}

function setStepStatus(steps: OAuthFlowStep[] | undefined, activeId: string, status: OAuthFlowStep["status"]): OAuthFlowStep[] {
  const current = steps ?? initialFlowSteps();
  return current.map((step) => (step.id === activeId ? { ...step, status } : step));
}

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
    style: source.style === "minimal" || source.style === "security-lab" ? source.style : "developer-card",
    includeStats: source.includeStats !== false,
    includeLanguages: source.includeLanguages !== false,
    includeOAuthNote: source.includeOAuthNote === true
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

  app.get("/api/oauth-flow", (request, response) => {
    response.json({ steps: request.session.flowSteps ?? initialFlowSteps() });
  });

  app.get("/api/course-guide", (_request, response) => {
    response.json(courseGuide);
  });

  app.get("/auth/github", (request, response) => {
    if (!isGitHubConfigured(config)) {
      response.status(503).send("GitHub OAuth 未配置：请在 .env 中填写 GITHUB_CLIENT_ID 和 GITHUB_CLIENT_SECRET");
      return;
    }

    const state = createOAuthState();
    request.session.oauthState = state;
    request.session.flowSteps = setStepStatus(initialFlowSteps(), "authorize-url", "done");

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
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "callback-code", "error");
      response.status(403).send("OAuth state 不匹配，已拒绝可能的 CSRF 请求");
      return;
    }

    const code = typeof request.query.code === "string" ? request.query.code : "";
    if (!code) {
      response.status(400).send("缺少 GitHub OAuth code");
      return;
    }

    try {
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "callback-code", "done");
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "exchange-token", "active");
      const accessToken = await githubClient.exchangeCodeForToken(code);
      const user = await githubClient.getViewer(accessToken);
      request.session.accessToken = accessToken;
      request.session.user = user;
      request.session.oauthState = undefined;
      request.session.flowSteps = initialFlowSteps().map((step) => ({
        ...step,
        status:
          step.id === "authorize-url" ||
          step.id === "user-consent" ||
          step.id === "callback-code" ||
          step.id === "exchange-token"
            ? "done"
            : "pending"
      }));
      response.redirect("/?oauth=success");
    } catch (error) {
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "exchange-token", "error");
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
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "resource-api", "done");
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
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "deploy-readme", "done");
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
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "resource-api", "done");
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
      request.session.flowSteps = setStepStatus(request.session.flowSteps, "deploy-readme", "done");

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
