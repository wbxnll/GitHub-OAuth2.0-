# GitHub OAuth2.0 个人主页生成器

项目使用 **React 19 + TypeScript + Express** 实现 GitHub OAuth 登录，并在授权成功后自动读取 GitHub 数据、生成个人主页 `README.md`、部署到 `<username>/<username>` GitHub 个人主页仓库。

## 项目目标

本项目不是单纯的登录 Demo，而是一个完整的个人主页生成器：

- 证明 `client_secret` 必须留在服务端，不能进入浏览器。
- 使用 access token 读取用户资源：GitHub 用户资料、仓库、Star、语言分布。
- 使用同一个授权 token 写入用户资源：创建或更新 GitHub 个人主页 README。
- 使用 `state` 参数防御 CSRF。

## 功能清单

- React 19 个人主页生成器工作台
- GitHub OAuth 登录
- 登录后自动读取 GitHub 数据并生成 README 预览
- 一键自动执行：分析数据 -> 生成 README -> 创建/更新个人主页仓库
- README 模板选项：开发者名片、极简摘要、数据概览、语言分布
- Vitest + Supertest 接口契约测试

## 技术栈

- React 19
- Vite
- TypeScript
- Express
- express-session
- zod
- Vitest
- Supertest

## OAuth App 配置

GitHub 不允许浏览器自动创建 OAuth App，也不能把 `client_secret` 暴露给前端。因此 OAuth App 需要手动注册一次；注册完成后，项目内的登录、分析、生成、部署流程可以自动执行。

在 GitHub 打开：

`Settings -> Developer settings -> OAuth Apps -> New OAuth App`

填写：

- Application name: `github-profile-gen` 或任意名称
- Homepage URL: `http://localhost:3000`
- Authorization callback URL: `http://localhost:3000/auth/github/callback`

注册后复制 **Client ID** 和 **Client Secret**。

## 本地运行

```bash
npm install
copy .env.example .env
npm start
```

Windows PowerShell 也可以使用：

```powershell
Copy-Item .env.example .env
npm start
```

编辑 `.env`：

```env
GITHUB_CLIENT_ID=your-client-id
GITHUB_CLIENT_SECRET=your-client-secret
SESSION_SECRET=replace-with-a-long-random-string
APP_BASE_URL=http://localhost:3000
PORT=3000
```

访问：

```text
http://localhost:3000
```

## 自动化流程

页面主流程是自动化的：

1. 点击“使用 GitHub 登录并启动流程”。
2. 浏览器跳转到 GitHub 授权页。
3. 用户授权后回到本应用。
4. 服务端使用 `code + client_secret` 换取 access token。
5. 登录成功后自动分析仓库数据并生成 README 预览。
6. 点击“一键生成并部署”。
7. 服务端自动执行：
   - 读取仓库、Star、语言分布
   - 生成 README.md
   - 检查 `<username>/<username>` 仓库是否存在
   - 不存在则创建公开仓库
   - 创建或更新 `README.md`
8. 页面返回 GitHub 个人主页链接。

## OAuth2.0 授权码流程

```text
浏览器 -> 本应用服务端: 点击 GitHub 登录
本应用服务端 -> 浏览器: 写入 state，重定向 GitHub authorize URL
浏览器 -> GitHub: 用户确认授权
GitHub -> 浏览器: callback?code=...&state=...
浏览器 -> 本应用服务端: 访问 callback
本应用服务端 -> GitHub: code + client_secret 换 access_token
本应用服务端 -> GitHub API: 使用 token 读取/写入资源
本应用服务端 -> 浏览器: 返回页面和结果，不返回 token
```

授权码分两段的关键原因：

- `code` 可以短暂出现在浏览器 URL 中，因为它一次性、短时效。
- `client_secret` 只能在服务端使用。
- access token 不进入 URL、LocalStorage、SessionStorage 或前端状态。

## API 说明

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/auth/github` | 生成 `state` 并跳转 GitHub 授权页 |
| GET | `/auth/github/callback` | 校验 `state`，服务端换 token，保存 session |
| POST | `/auth/logout` | 销毁登录 session |
| GET | `/api/me` | 返回配置状态、登录状态、用户资料 |
| GET | `/api/analyze` | 读取仓库并统计仓库数、Star、语言分布 |
| POST | `/api/generate-readme` | 根据模板选项生成 Markdown |
| POST | `/api/deploy` | 部署指定 Markdown 到个人主页仓库 |
| POST | `/api/automation/run` | 自动分析、生成 README、部署到 GitHub |

## 项目结构

```text
.
├── docs/
│   └── spec.md
├── src/
│   ├── client/
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── main.tsx
│   │   └── styles.css
│   └── server/
│       ├── app.ts
│       ├── config.ts
│       ├── github.ts
│       ├── main.ts
│       ├── oauth.ts
│       ├── readme-template.ts
│       ├── session.d.ts
│       └── types.ts
├── tests/
│   ├── automation-route.test.ts
│   ├── oauth.test.ts
│   ├── readme-template.test.ts
│   └── server-routes.test.ts
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 关键代码位置

| 功能 | 文件 |
|---|---|
| Express API 与 OAuth routes | `src/server/app.ts` |
| GitHub API 读写封装 | `src/server/github.ts` |
| OAuth URL、scope、state 工具 | `src/server/oauth.ts` |
| README 模板生成 | `src/server/readme-template.ts` |
| React 19 页面 | `src/client/App.tsx` |
| 页面视觉样式 | `src/client/styles.css` |

## 测试与构建

```bash
npm test
npm run build
```

测试覆盖：

- README 模板生成
- OAuth authorize URL 与 state 校验
- 未配置 OAuth 时的状态返回
- state 错误返回 403
- 未登录访问分析和部署返回 401
- 一键自动流程不泄露 token
- README 模板不输出课程讲解内容

## 验收清单

- 首页能显示个人主页生成器工作台和自动化流程。
- 未配置 `.env` 时页面展示配置引导，登录按钮禁用。
- 配置 GitHub OAuth App 后可以跳转到 GitHub 授权页。
- GitHub 授权页 URL 包含 `client_id`、`redirect_uri`、`scope`、`state`。
- callback 中伪造 state 会返回 403。
- 登录后能看到用户资料、仓库总数、Star、语言分布。
- 页面能生成 README 预览。
- 一键自动流程能创建或更新个人主页仓库 README。
- 浏览器端找不到 `client_secret` 和 access token。

## 常见问题

### 为什么不能完全自动填写 Client ID 和 Client Secret？

GitHub OAuth App 的 Client Secret 是应用密钥，只能由应用所有者在 GitHub 后台创建并保存到服务端环境变量。浏览器自动填写或前端生成都会破坏 OAuth2.0 的安全模型。

### 为什么需要 `public_repo` scope？

项目需要创建或更新公开的 `<username>/<username>` 个人主页仓库，因此需要公开仓库写权限。项目不申请 `repo`，避免访问私有仓库。

### 回调后 state 不匹配怎么办？

重新从首页点击 GitHub 登录。state 是一次性 CSRF 防护值，浏览器后退、刷新旧 callback URL 或伪造 URL 都会导致校验失败。

### 部署失败提示权限不足怎么办？

退出登录后重新授权，确认 GitHub 授权页允许 `public_repo` 权限。也可以删除旧授权后重新登录：GitHub Settings -> Applications -> Authorized OAuth Apps。
