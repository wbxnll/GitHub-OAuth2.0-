# GitHub OAuth2.0 个人主页生成器规格

## 目标

本项目用于网络空间安全课程大作业，演示 GitHub OAuth2.0 授权码流程，并在授权成功后读取 GitHub 公开数据、生成个人主页 `README.md`，再通过用户授权部署到 `<username>/<username>` 仓库。

## 安全边界

- `client_secret` 只允许在 Express 服务端读取和使用。
- access token 只允许存入服务端 session，不写入 URL、localStorage、sessionStorage 或响应体。
- OAuth callback 必须校验 session 中的 `state`，不匹配返回 `403`。
- cookie 使用 `httpOnly` 和 `sameSite=lax`。
- GitHub OAuth scope 固定为 `read:user public_repo`。

## 接口契约

- `GET /auth/github`：生成随机 `state`，存入 session，重定向到 GitHub 授权页。
- `GET /auth/github/callback`：校验 `state`，用授权码在服务端换取 token，获取用户资料后跳转到主页。
- `POST /auth/logout`：销毁 session。
- `GET /api/me`：返回登录状态、用户资料和 OAuth 配置状态。
- `GET /api/analyze`：登录后读取用户仓库并返回仓库数、star 总数和语言分布。
- `POST /api/generate-readme`：根据配置生成 Markdown。
- `POST /api/deploy`：创建或更新 GitHub 个人主页仓库的 `README.md`。
- `POST /api/automation/run`：登录后自动执行分析、生成 README、部署三个步骤，并返回分析结果、Markdown 和部署链接。
- `GET /api/oauth-flow`：返回当前 OAuth 流程步骤状态。
- `GET /api/course-guide`：返回安全机制验证表和 GitHub/微信 OAuth2.0 对比表，用于课程实验展示。

## 验收标准

- 未配置 OAuth 凭据时，首页展示配置引导，后端 API 返回明确配置错误。
- 未登录访问分析或部署接口返回 `401`。
- 伪造 callback state 返回 `403`。
- 登录成功后可以看到 GitHub 用户卡片、仓库数据分析、语言分布、README 实时预览。
- 登录成功后可以点击一键自动流程，由服务端连续完成分析、生成和部署。
- 部署成功后返回 GitHub 个人主页链接。
- OAuth App 注册和 `client_secret` 获取不能由前端自动完成，必须由用户在 GitHub 后台创建并写入 `.env`。
