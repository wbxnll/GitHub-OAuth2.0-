export type UserProfile = {
  login: string;
  name: string | null;
  bio: string | null;
  htmlUrl: string;
  avatarUrl: string;
};

export type LanguageStat = {
  language: string;
  bytes: number;
  percent: number;
};

export type Analysis = {
  repoCount: number;
  totalStars: number;
  languageDistribution: LanguageStat[];
};

export type MeResponse = {
  configured: boolean;
  authenticated: boolean;
  user: UserProfile | null;
};

export type OAuthFlowStep = {
  id: string;
  title: string;
  description: string;
  status: "pending" | "active" | "done" | "error";
};

export type ReadmeOptions = {
  style: "security-lab" | "minimal" | "developer-card";
  includeStats: boolean;
  includeLanguages: boolean;
  includeOAuthNote: boolean;
};

export type CourseGuide = {
  securityChecks: Array<{
    mechanism: string;
    implementation: string;
    verification: string;
  }>;
  providerComparison: Array<{
    item: string;
    github: string;
    wechat: string;
  }>;
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  });
  const body = await response.text();
  const json = body ? JSON.parse(body) : {};

  if (!response.ok) {
    throw new Error(json.error || body || response.statusText);
  }

  return json as T;
}

export const api = {
  me: () => requestJson<MeResponse>("/api/me"),
  flow: () => requestJson<{ steps: OAuthFlowStep[] }>("/api/oauth-flow"),
  courseGuide: () => requestJson<CourseGuide>("/api/course-guide"),
  analyze: () => requestJson<Analysis>("/api/analyze"),
  generateReadme: (options: ReadmeOptions, analysis: Analysis | null) =>
    requestJson<{ markdown: string }>("/api/generate-readme", {
      method: "POST",
      body: JSON.stringify({ options, analysis })
    }),
  deploy: (markdown: string) =>
    requestJson<{ htmlUrl: string; createdRepo: boolean; updatedFile: boolean }>("/api/deploy", {
      method: "POST",
      body: JSON.stringify({ markdown })
    }),
  runAutomation: (options: ReadmeOptions) =>
    requestJson<{
      analysis: Analysis;
      markdown: string;
      deploy: { htmlUrl: string; createdRepo: boolean; updatedFile: boolean };
    }>("/api/automation/run", {
      method: "POST",
      body: JSON.stringify({ options })
    }),
  logout: () =>
    requestJson<{ ok: true }>("/auth/logout", {
      method: "POST"
    })
};
