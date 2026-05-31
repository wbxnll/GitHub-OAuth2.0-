export type SecurityCheck = {
  mechanism: string;
  implementation: string;
  verification: string;
};

export type ProviderComparison = {
  item: string;
  github: string;
  wechat: string;
};

export type CourseGuide = {
  securityChecks: SecurityCheck[];
  providerComparison: ProviderComparison[];
};

export const courseGuide: CourseGuide = {
  securityChecks: [
    {
      mechanism: "client_secret 不出服务器",
      implementation: "授权码换 token 只在 Express 服务端完成，前端不会读取 GITHUB_CLIENT_SECRET。",
      verification: "打开 DevTools Network，任何浏览器请求中都不应出现 client_secret。"
    },
    {
      mechanism: "Access Token 不暴露给浏览器",
      implementation: "access token 只写入服务端 session，浏览器只保存 httpOnly session id。",
      verification: "检查 URL、LocalStorage、SessionStorage，均不应出现 access_token。"
    },
    {
      mechanism: "state 参数防 CSRF",
      implementation: "服务端生成随机 state，callback 时与 session 内 state 精确比对。",
      verification: "访问 /auth/github/callback?code=fake&state=wrong 应返回 403。"
    },
    {
      mechanism: "最小权限原则",
      implementation: "OAuth scope 固定为 read:user public_repo，不申请私有仓库或删除权限。",
      verification: "登录跳转到 GitHub 授权页时，URL scope 应为 read:user public_repo。"
    },
    {
      mechanism: "授权码一次性",
      implementation: "code 只在服务端换 token 时使用一次，成功后清除 session 内 state。",
      verification: "刷新 callback URL 或重复使用 code，应由 GitHub 拒绝。"
    }
  ],
  providerComparison: [
    {
      item: "协议标准",
      github: "RFC 6749",
      wechat: "RFC 6749（略有定制）"
    },
    {
      item: "授权端点",
      github: "https://github.com/login/oauth/authorize",
      wechat: "https://open.weixin.qq.com/connect/oauth2/authorize"
    },
    {
      item: "Token 端点",
      github: "https://github.com/login/oauth/access_token",
      wechat: "https://api.weixin.qq.com/sns/oauth2/access_token"
    },
    {
      item: "注册门槛",
      github: "个人账号即可注册 OAuth App",
      wechat: "通常需要企业资质与平台审核"
    },
    {
      item: "scope 示例",
      github: "read:user public_repo",
      wechat: "snsapi_base / snsapi_userinfo"
    },
    {
      item: "资源 API",
      github: "https://api.github.com/user",
      wechat: "https://api.weixin.qq.com/sns/userinfo"
    }
  ]
};
