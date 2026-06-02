import { describe, expect, it } from "vitest";
import { generateReadme } from "../src/server/readme-template";

describe("generateReadme", () => {
  it("generates stable markdown from profile, analysis, and enabled blocks", () => {
    const markdown = generateReadme({
      profile: {
        login: "octocat",
        name: "The Octocat",
        bio: "GitHub mascot",
        htmlUrl: "https://github.com/octocat",
        avatarUrl: "https://github.com/images/error/octocat_happy.gif"
      },
      analysis: {
        repoCount: 2,
        totalStars: 42,
        languageDistribution: [
          { language: "TypeScript", bytes: 1200, percent: 75 },
          { language: "JavaScript", bytes: 400, percent: 25 }
        ]
      },
      options: {
        style: "security-lab",
        includeStats: true,
        includeLanguages: true,
        includeOAuthNote: true
      } as never
    });

    expect(markdown).toContain("# The Octocat");
    expect(markdown).toContain("GitHub mascot");
    expect(markdown).toContain("仓库总数：**2**");
    expect(markdown).toContain("累计 Star：**42**");
    expect(markdown).toContain("TypeScript");
    expect(markdown).not.toContain("OAuth2.0 授权码模式");
    expect(markdown).not.toContain("OAuth 实验说明");
  });
});
