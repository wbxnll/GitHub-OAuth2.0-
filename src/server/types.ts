export type AppConfig = {
  githubClientId: string;
  githubClientSecret: string;
  sessionSecret: string;
  appBaseUrl: string;
  port: number;
};

export type GitHubProfile = {
  login: string;
  name: string | null;
  bio: string | null;
  htmlUrl: string;
  avatarUrl: string;
};

export type GitHubRepo = {
  name: string;
  fullName: string;
  htmlUrl: string;
  stargazersCount: number;
  fork: boolean;
  language: string | null;
};

export type LanguageStat = {
  language: string;
  bytes: number;
  percent: number;
};

export type GitHubAnalysis = {
  repoCount: number;
  totalStars: number;
  languageDistribution: LanguageStat[];
};

export type ReadmeOptions = {
  style: "security-lab" | "minimal" | "developer-card";
  includeStats: boolean;
  includeLanguages: boolean;
  includeOAuthNote: boolean;
};

export type GenerateReadmeInput = {
  profile: GitHubProfile;
  analysis: GitHubAnalysis;
  options: ReadmeOptions;
};

export type OAuthFlowStep = {
  id: string;
  title: string;
  description: string;
  status: "pending" | "active" | "done" | "error";
};

export type GitHubClient = {
  exchangeCodeForToken(code: string): Promise<string>;
  getViewer(accessToken: string): Promise<GitHubProfile>;
  getUserRepos(accessToken: string): Promise<GitHubRepo[]>;
  analyze(accessToken: string): Promise<GitHubAnalysis>;
  deployProfileReadme(input: {
    accessToken: string;
    username: string;
    markdown: string;
  }): Promise<{ htmlUrl: string; createdRepo: boolean; updatedFile: boolean }>;
};
