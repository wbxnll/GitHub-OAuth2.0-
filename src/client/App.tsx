import { useEffect, useMemo, useState } from "react";
import { Alert } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button, ButtonLink } from "./components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { api, type Analysis, type CourseGuide, type MeResponse, type OAuthFlowStep, type ReadmeOptions } from "./api";

const defaultOptions: ReadmeOptions = {
  style: "security-lab",
  includeStats: true,
  includeLanguages: true,
  includeOAuthNote: true
};

const statusText: Record<OAuthFlowStep["status"], string> = {
  pending: "未开始",
  active: "进行中",
  done: "已完成",
  error: "异常"
};

const statusVariant: Record<OAuthFlowStep["status"], "secondary" | "default" | "success" | "danger"> = {
  pending: "secondary",
  active: "default",
  done: "success",
  error: "danger"
};

type PipelineStep = {
  title: string;
  description: string;
  state: "idle" | "running" | "done" | "blocked";
};

function ConfigPanel({ configured }: { configured: boolean }) {
  return (
    <Alert variant={configured ? "success" : "warning"} className="notice">
      <div>
        <strong>{configured ? "OAuth 凭据已配置" : "需要先配置 GitHub OAuth App"}</strong>
        <p>
          GitHub OAuth App 的 Client Secret 不能由前端自动生成或保存。完成一次 `.env` 配置后，登录、分析、生成和部署流程均可自动完成。
        </p>
      </div>
      {!configured && (
        <ol>
          <li>Homepage URL: http://localhost:3000</li>
          <li>Callback URL: http://localhost:3000/auth/github/callback</li>
          <li>将 Client ID 和 Client Secret 写入 `.env` 后重启服务。</li>
        </ol>
      )}
    </Alert>
  );
}

function FlowTimeline({ steps }: { steps: OAuthFlowStep[] }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>OAuth2.0</CardDescription>
        <CardTitle>授权码流程追踪</CardTitle>
        <CardDescription>对应 RFC 6749 Authorization Code Grant。</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flow-list">
          {steps.map((step, index) => (
            <article className={`flow-item is-${step.status}`} key={step.id}>
              <span>{index + 1}</span>
              <div>
                <h3>{step.title.replace(/^\d+\.\s*/, "")}</h3>
                <p>{step.description}</p>
              </div>
              <Badge variant={statusVariant[step.status]}>{statusText[step.status]}</Badge>
            </article>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function LanguageBars({ analysis }: { analysis: Analysis | null }) {
  if (!analysis || analysis.languageDistribution.length === 0) {
    return <p className="empty-text">完成授权后自动统计语言分布。</p>;
  }

  return (
    <div className="language-list">
      {analysis.languageDistribution.map((item) => (
        <div className="language-row" key={item.language}>
          <div className="language-meta">
            <span>{item.language}</span>
            <strong>{item.percent}%</strong>
          </div>
          <div className="language-track">
            <div style={{ width: `${Math.min(100, item.percent)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Toggle({
  checked,
  label,
  onChange
}: {
  checked: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <input checked={checked} onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      <span>{label}</span>
    </label>
  );
}

function Pipeline({ steps }: { steps: PipelineStep[] }) {
  return (
    <div className="pipeline">
      {steps.map((step, index) => (
        <article className={`pipeline-step is-${step.state}`} key={step.title}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <div>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

function SecurityMatrix({ guide }: { guide: CourseGuide | null }) {
  const checks = guide?.securityChecks ?? [];

  return (
    <Card>
      <CardHeader>
        <CardDescription>Security</CardDescription>
        <CardTitle>安全机制</CardTitle>
        <CardDescription>关键授权边界和可检查项。</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="table-list">
          {checks.map((check) => (
            <article key={check.mechanism}>
              <h3>{check.mechanism}</h3>
              <p>{check.implementation}</p>
              <small>{check.verification}</small>
            </article>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ProviderComparison({ guide }: { guide: CourseGuide | null }) {
  const rows = guide?.providerComparison ?? [];

  return (
    <Card>
      <CardHeader>
        <CardDescription>Comparison</CardDescription>
        <CardTitle>GitHub 与微信 OAuth2.0 对比</CardTitle>
        <CardDescription>说明同一协议在不同平台上的差异。</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="comparison-table" role="table" aria-label="OAuth provider comparison">
          <div className="comparison-row is-head" role="row">
            <span role="columnheader">对比项</span>
            <span role="columnheader">GitHub</span>
            <span role="columnheader">微信</span>
          </div>
          {rows.map((row) => (
            <div className="comparison-row" role="row" key={row.item}>
              <span role="cell">{row.item}</span>
              <span role="cell">{row.github}</span>
              <span role="cell">{row.wechat}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function RenderedMarkdown({ markdown }: { markdown: string }) {
  if (!markdown) {
    return <p className="empty-text">登录后将根据真实 GitHub 数据自动生成 README.md。</p>;
  }

  return (
    <div className="rendered-markdown">
      {markdown.split("\n").map((line, index) => {
        if (!line.trim()) {
          return null;
        }
        if (line.startsWith("# ")) {
          return <h1 key={index}>{line.replace(/^#\s+/, "")}</h1>;
        }
        if (line.startsWith("## ")) {
          return <h2 key={index}>{line.replace(/^##\s+/, "")}</h2>;
        }
        if (line.startsWith("> ")) {
          return <blockquote key={index}>{line.replace(/^>\s+/, "")}</blockquote>;
        }
        if (line.startsWith("- ")) {
          return <p className="rendered-list-item" key={index}>{line.replace(/^-\s+/, "")}</p>;
        }
        if (line.startsWith("---")) {
          return <hr key={index} />;
        }
        return <p key={index}>{line}</p>;
      })}
    </div>
  );
}

function ProfilePreview({
  markdown,
  me,
  analysis
}: {
  markdown: string;
  me: MeResponse | null;
  analysis: Analysis | null;
}) {
  return (
    <div className="profile-preview">
      {me?.user && (
        <div className="preview-user">
          <img alt={`${me.user.login} avatar`} src={me.user.avatarUrl} />
          <div>
            <h3>{me.user.name || me.user.login}</h3>
            <p>@{me.user.login}</p>
          </div>
          <div className="preview-stats">
            <span>{analysis?.repoCount ?? "-"} repos</span>
            <span>{analysis?.totalStars ?? "-"} stars</span>
          </div>
        </div>
      )}
      <RenderedMarkdown markdown={markdown} />
    </div>
  );
}

export function App() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [flow, setFlow] = useState<OAuthFlowStep[]>([]);
  const [courseGuide, setCourseGuide] = useState<CourseGuide | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [options, setOptions] = useState<ReadmeOptions>(defaultOptions);
  const [markdown, setMarkdown] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [deployUrl, setDeployUrl] = useState("");
  const [previewMode, setPreviewMode] = useState<"rendered" | "source">("rendered");
  const [pipelineState, setPipelineState] = useState<"idle" | "previewing" | "deploying" | "done" | "blocked">("idle");

  const authenticated = Boolean(me?.authenticated && me.user);

  useEffect(() => {
    Promise.all([api.me(), api.flow(), api.courseGuide()])
      .then(([meResponse, flowResponse, guideResponse]) => {
        setMe(meResponse);
        setFlow(flowResponse.steps);
        setCourseGuide(guideResponse);
        if (!meResponse.configured) {
          setPipelineState("blocked");
        }
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "初始化失败"));
  }, []);

  useEffect(() => {
    if (!authenticated) {
      return;
    }

    setBusy(true);
    setPipelineState("previewing");
    api
      .analyze()
      .then((result) => {
        setAnalysis(result);
        return api.generateReadme(options, result);
      })
      .then((result) => {
        setMarkdown(result.markdown);
        setPipelineState("idle");
      })
      .catch((error) => {
        setPipelineState("blocked");
        setMessage(error instanceof Error ? error.message : "自动分析失败");
      })
      .finally(() => setBusy(false));
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated || pipelineState === "deploying") {
      return;
    }

    api
      .generateReadme(options, analysis)
      .then((result) => setMarkdown(result.markdown))
      .catch((error) => setMessage(error instanceof Error ? error.message : "生成 README 失败"));
  }, [options, analysis, authenticated, pipelineState]);

  const title = useMemo(() => {
    if (!me?.user) {
      return "GitHub OAuth2.0 个人主页生成器";
    }
    return `${me.user.name || me.user.login} 的主页生成器`;
  }, [me]);

  const pipelineSteps: PipelineStep[] = [
    {
      title: "授权",
      description: authenticated ? "已完成 GitHub OAuth 登录" : "跳转 GitHub 完成授权码登录",
      state: authenticated ? "done" : me?.configured ? "idle" : "blocked"
    },
    {
      title: "分析",
      description: "读取仓库、Star 与语言分布",
      state: analysis ? "done" : pipelineState === "previewing" || pipelineState === "deploying" ? "running" : "idle"
    },
    {
      title: "生成",
      description: "根据真实 GitHub 数据生成 README",
      state: markdown ? "done" : pipelineState === "previewing" || pipelineState === "deploying" ? "running" : "idle"
    },
    {
      title: "部署",
      description: "创建或更新个人主页仓库 README",
      state: deployUrl ? "done" : pipelineState === "deploying" ? "running" : "idle"
    }
  ];

  async function handleLogout() {
    await api.logout();
    window.location.href = "/";
  }

  async function handleAutomation() {
    setBusy(true);
    setMessage("");
    setDeployUrl("");
    setPipelineState("deploying");
    try {
      const result = await api.runAutomation(options);
      setAnalysis(result.analysis);
      setMarkdown(result.markdown);
      setDeployUrl(result.deploy.htmlUrl);
      setPipelineState("done");
      setMessage(result.deploy.createdRepo ? "已创建个人主页仓库并部署 README。" : "已更新个人主页 README。");
    } catch (error) {
      setPipelineState("blocked");
      setMessage(error instanceof Error ? error.message : "自动流程执行失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <strong>GitHub Profile Generator</strong>
          <span>OAuth2.0 powered README deployment</span>
        </div>
        <nav>
          <a href="#flow">流程</a>
          <a href="#workspace">生成</a>
          <a href="#security">安全</a>
        </nav>
      </header>

      <section className="hero-panel">
        <Card className="hero-copy">
          <CardHeader>
            <CardDescription>OAuth2.0 授权与主页生成</CardDescription>
            <CardTitle as="h1">{title}</CardTitle>
            <CardDescription>
              连接 GitHub 后，自动读取公开仓库数据，生成个人主页 README，并部署到你的 GitHub 个人主页仓库。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="hero-actions">
              {authenticated ? (
                <>
                  <Button disabled={busy} onClick={handleAutomation} type="button">
                    {busy ? "执行中..." : "一键生成并部署"}
                  </Button>
                  <ButtonLink variant="outline" href={me!.user!.htmlUrl} rel="noreferrer" target="_blank">
                    查看 GitHub
                  </ButtonLink>
                  <Button variant="ghost" onClick={handleLogout} type="button">
                    退出登录
                  </Button>
                </>
              ) : (
                <ButtonLink className={me?.configured === false ? "is-disabled" : ""} href="/auth/github">
                  使用 GitHub 登录
                </ButtonLink>
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="summary-panel" aria-label="OAuth security summary">
          <CardHeader>
            <CardDescription>Security Boundary</CardDescription>
            <CardTitle>授权边界</CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <div>
                <dt>授权模式</dt>
                <dd>Authorization Code</dd>
              </div>
              <div>
                <dt>密钥位置</dt>
                <dd>Server only</dd>
              </div>
              <div>
                <dt>Token 存储</dt>
                <dd>Session only</dd>
              </div>
              <div>
                <dt>CSRF 防护</dt>
                <dd>state</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </section>

      <ConfigPanel configured={Boolean(me?.configured)} />

      <Card id="flow">
        <CardHeader>
          <CardDescription>Automation</CardDescription>
          <CardTitle>自动流程</CardTitle>
          <CardDescription>授权后自动完成分析、生成和部署。</CardDescription>
        </CardHeader>
        <CardContent>
          <Pipeline steps={pipelineSteps} />
        </CardContent>
      </Card>

      <FlowTimeline steps={flow} />

      {message && (
        <Alert>
          <span>{message}</span>
          {deployUrl && (
            <a href={deployUrl} rel="noreferrer" target="_blank">
              打开个人主页
            </a>
          )}
        </Alert>
      )}

      <section className="workspace" id="workspace">
        <Card>
          <CardHeader>
            <CardDescription>GitHub API</CardDescription>
            <CardTitle>数据分析</CardTitle>
          </CardHeader>
          <CardContent>
            {me?.user ? (
              <div className="profile-row">
                <img alt={`${me.user.login} avatar`} src={me.user.avatarUrl} />
                <div>
                  <h3>{me.user.name || me.user.login}</h3>
                  <p>@{me.user.login}</p>
                  <span>{me.user.bio || "暂无 GitHub bio"}</span>
                </div>
              </div>
            ) : (
              <p className="empty-text">完成 GitHub 授权后显示真实用户资料。</p>
            )}

            <div className="stats-grid">
              <div>
                <span>仓库总数</span>
                <strong>{analysis?.repoCount ?? "-"}</strong>
              </div>
              <div>
                <span>累计 Star</span>
                <strong>{analysis?.totalStars ?? "-"}</strong>
              </div>
            </div>
            <LanguageBars analysis={analysis} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Options</CardDescription>
            <CardTitle>生成设置</CardTitle>
            <CardDescription>保持默认即可完成生成和部署。</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="control-grid">
              <label>
                模板风格
                <select
                  value={options.style}
                  onChange={(event) =>
                    setOptions((current) => ({ ...current, style: event.target.value as ReadmeOptions["style"] }))
                  }
                >
                  <option value="security-lab">安全实验说明</option>
                  <option value="developer-card">开发者名片</option>
                  <option value="minimal">极简摘要</option>
                </select>
              </label>
              <Toggle
                checked={options.includeStats}
                label="包含数据概览"
                onChange={(value) => setOptions((current) => ({ ...current, includeStats: value }))}
              />
              <Toggle
                checked={options.includeLanguages}
                label="包含语言分布"
                onChange={(value) => setOptions((current) => ({ ...current, includeLanguages: value }))}
              />
              <Toggle
                checked={options.includeOAuthNote}
                label="包含 OAuth 说明"
                onChange={(value) => setOptions((current) => ({ ...current, includeOAuthNote: value }))}
              />
            </div>
            <Button className="full-button" disabled={!authenticated || busy} onClick={handleAutomation} type="button">
              {busy ? "自动执行中..." : "重新生成并部署"}
            </Button>
          </CardContent>
        </Card>

        <Card className="preview-panel">
          <CardHeader>
            <CardDescription>README.md</CardDescription>
            <CardTitle>个人主页预览</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs>
              <TabsList>
                <TabsTrigger active={previewMode === "rendered"} onClick={() => setPreviewMode("rendered")}>
                  主页预览
                </TabsTrigger>
                <TabsTrigger active={previewMode === "source"} onClick={() => setPreviewMode("source")}>
                  Markdown
                </TabsTrigger>
              </TabsList>
              {previewMode === "rendered" ? (
                <TabsContent>
                  <ProfilePreview markdown={markdown} me={me} analysis={analysis} />
                </TabsContent>
              ) : (
                <TabsContent>
                  <pre>{markdown || "登录后将根据真实 GitHub 数据自动生成 README.md。"}</pre>
                </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>
      </section>

      <section className="learning-grid" id="security">
        <SecurityMatrix guide={courseGuide} />
        <ProviderComparison guide={courseGuide} />
      </section>
    </main>
  );
}
