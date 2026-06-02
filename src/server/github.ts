import type { AppConfig, GitHubAnalysis, GitHubClient, GitHubProfile, GitHubRepo, LanguageStat } from "./types";

type FetchLike = typeof fetch;

type GitHubUserResponse = {
  login: string;
  name: string | null;
  bio: string | null;
  html_url: string;
  avatar_url: string;
};

type GitHubRepoResponse = {
  name: string;
  full_name: string;
  html_url: string;
  stargazers_count: number;
  fork: boolean;
  language: string | null;
};

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const body = await response.text();
  const json = body ? JSON.parse(body) : {};

  if (!response.ok) {
    const message = typeof json.message === "string" ? json.message : response.statusText;
    throw new Error(`GitHub API error ${response.status}: ${message}`);
  }

  return json as T;
}

function authHeaders(accessToken: string): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${accessToken}`,
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

function mapUser(user: GitHubUserResponse): GitHubProfile {
  return {
    login: user.login,
    name: user.name,
    bio: user.bio,
    htmlUrl: user.html_url,
    avatarUrl: user.avatar_url
  };
}

function mapRepo(repo: GitHubRepoResponse): GitHubRepo {
  return {
    name: repo.name,
    fullName: repo.full_name,
    htmlUrl: repo.html_url,
    stargazersCount: repo.stargazers_count,
    fork: repo.fork,
    language: repo.language
  };
}

export function summarizeLanguages(languageMaps: Record<string, number>[]): LanguageStat[] {
  const totals = new Map<string, number>();

  for (const languageMap of languageMaps) {
    for (const [language, bytes] of Object.entries(languageMap)) {
      totals.set(language, (totals.get(language) ?? 0) + bytes);
    }
  }

  const totalBytes = [...totals.values()].reduce((sum, value) => sum + value, 0);
  if (totalBytes === 0) {
    return [];
  }

  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([language, bytes]) => ({
      language,
      bytes,
      percent: Math.round((bytes / totalBytes) * 100)
    }));
}

export function createGitHubClient(config: AppConfig, fetchImpl: FetchLike = fetch): GitHubClient {
  async function exchangeCodeForToken(code: string): Promise<string> {
    const response = await fetchImpl("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        client_id: config.githubClientId,
        client_secret: config.githubClientSecret,
        code,
        redirect_uri: `${config.appBaseUrl}/auth/github/callback`
      })
    });

    const json = await parseJsonResponse<{ access_token?: string; error?: string; error_description?: string }>(response);
    if (!json.access_token) {
      throw new Error(json.error_description || json.error || "GitHub did not return an access token");
    }

    return json.access_token;
  }

  async function getViewer(accessToken: string): Promise<GitHubProfile> {
    const response = await fetchImpl("https://api.github.com/user", {
      headers: authHeaders(accessToken)
    });
    return mapUser(await parseJsonResponse<GitHubUserResponse>(response));
  }

  async function getUserRepos(accessToken: string): Promise<GitHubRepo[]> {
    const response = await fetchImpl("https://api.github.com/user/repos?per_page=100&sort=updated&type=owner", {
      headers: authHeaders(accessToken)
    });
    const repos = await parseJsonResponse<GitHubRepoResponse[]>(response);
    return repos.map(mapRepo);
  }

  async function analyze(accessToken: string): Promise<GitHubAnalysis> {
    const repos = await getUserRepos(accessToken);
    const languageMaps = await Promise.all(
      repos
        .filter((repo) => !repo.fork)
        .slice(0, 30)
        .map(async (repo) => {
          const response = await fetchImpl(`https://api.github.com/repos/${repo.fullName}/languages`, {
            headers: authHeaders(accessToken)
          });
          return parseJsonResponse<Record<string, number>>(response);
        })
    );

    return {
      repoCount: repos.length,
      totalStars: repos.reduce((sum, repo) => sum + repo.stargazersCount, 0),
      languageDistribution: summarizeLanguages(languageMaps)
    };
  }

  async function deployProfileReadme(input: {
    accessToken: string;
    username: string;
    markdown: string;
  }): Promise<{ htmlUrl: string; createdRepo: boolean; updatedFile: boolean }> {
    const ownerRepo = `${input.username}/${input.username}`;
    let createdRepo = false;

    const repoResponse = await fetchImpl(`https://api.github.com/repos/${ownerRepo}`, {
      headers: authHeaders(input.accessToken)
    });

    if (repoResponse.status === 404) {
      const createResponse = await fetchImpl("https://api.github.com/user/repos", {
        method: "POST",
        headers: { ...authHeaders(input.accessToken), "Content-Type": "application/json" },
        body: JSON.stringify({
          name: input.username,
          description: "GitHub profile repository generated by profile README generator",
          private: false,
          auto_init: true
        })
      });
      await parseJsonResponse(createResponse);
      createdRepo = true;
    } else {
      await parseJsonResponse(repoResponse);
    }

    const contentResponse = await fetchImpl(`https://api.github.com/repos/${ownerRepo}/contents/README.md`, {
      headers: authHeaders(input.accessToken)
    });

    let sha: string | undefined;
    if (contentResponse.ok) {
      const content = await parseJsonResponse<{ sha: string }>(contentResponse);
      sha = content.sha;
    } else if (contentResponse.status !== 404) {
      await parseJsonResponse(contentResponse);
    }

    const updateResponse = await fetchImpl(`https://api.github.com/repos/${ownerRepo}/contents/README.md`, {
      method: "PUT",
      headers: { ...authHeaders(input.accessToken), "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Update profile README from OAuth2.0 generator",
        content: Buffer.from(input.markdown, "utf8").toString("base64"),
        sha
      })
    });
    await parseJsonResponse(updateResponse);

    return {
      htmlUrl: `https://github.com/${input.username}`,
      createdRepo,
      updatedFile: Boolean(sha)
    };
  }

  return {
    exchangeCodeForToken,
    getViewer,
    getUserRepos,
    analyze,
    deployProfileReadme
  };
}
