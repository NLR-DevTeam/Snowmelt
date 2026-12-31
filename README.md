# Snowmelt

Minecraft 服务器正版 + Yggdrasil 登录管理方案，高度自定义，附带黑、白名单功能

> [!NOTE]
> 本项目部分由 LLM 辅助构建，经人工 Review

## 构建命令

```bash
pnpm install
pnpm build # 构建 client
pnpm start # 启动生产 server
```

## 环境配置

首次启动时如果缺少 `.env`，服务端会自动从 `.env.example` 复制一份；如果 `JWT_SECRET` 为空，会自动生成 64 位十六进制密钥并写回 `.env`。数据库、SMTP 等其余必填项仍需填写，否则启动校验会列出缺失项并退出。

默认配置不开放自助注册。开放注册后，新账号需要先验证邮箱才能登录：服务端会发送 8 位数字验证码，可在 `/verify-email` 页面完成验证。所有接口默认按 IP 限制每分钟 60 个请求，外部 Mojang/Mineskin 查询接口限制每分钟 20 个请求，皮肤上传限制每分钟 3 个请求。

## 使用

> [!WARNING]
> 请将下述说明中的 `snowmelt.example.com` 替换为实际域名

### 服务端

服务端需要在代理端（若有）和后端服务器配置 [Authlib Injector](https://github.com/yushijinhun/authlib-injector) 才能正常使用该服务：

```shell
# 我们支持 Yggdrasil Discovery 端点，所以无需指定 /api/yggdrasil 路径
java -javaagent:./authlib-injector.jar=https://snowmelt.example.com -jar server.jar
```

> [!NOTE]
> 如果你需要在本地 Loopback 地址（e.g. `http://127.0.0.1:10888`）调试，请下载 Authlib Injector 的最新构建，而非最新 release

### 客户端

如果要使用第三方登录，请：
  - 在验证服务地址中直接填写 `https://snowmelt.example.com`
  - 使用邮箱作为用户名
  
若服务端在配置中启用了正版回退，则可以直接使用正版登录

## 支持的功能

- 正版 + 第三方共存
- 允许正版看到第三方的皮肤（需要配置 mineskin 的 api key）
- 支持按玩家启用黑名单或白名单；黑名单会拒绝名单中的玩家登录，白名单只允许名单中的玩家登录

## 已知缺陷

- 如果开启正版共存，服务器必须关闭 `enforce-secure-profile` 或使用 NCR，否则会导致正版玩家无法看到第三方的消息：
  - ![alt text](/docs/invalid-signature.png)

## 协议

本项目使用 [MITNC-1.1](/LICENSE) 协议
