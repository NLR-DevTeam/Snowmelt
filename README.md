# Snowmelt

Minecraft 服务器正版 + Yggdrasil 登录管理方案，高度自定义，附带黑、白名单功能。

> [!NOTE]
> 本项目部分由 LLM 辅助构建，经人工 Review。

## 构建命令

```bash
pnpm install
pnpm build # 构建 client
pnpm start # 启动生产 server
```

## 支持的功能

- 正版 + 第三方共存
- 允许正版看到第三方的皮肤（需要配置 mineskin 的 api key）
- 支持按玩家启用黑名单或白名单；黑名单会拒绝名单中的玩家登录，白名单只允许名单中的玩家登录。添加正版账号时可以直接输入 UUID 或玩家名，玩家名会自动查询转换为 UUID；也支持按 Snowmelt 用户邮箱添加

## 已知缺陷

- 如果开启正版共存，服务器必须关闭 `enforce-secure-profile` 或使用 NCR，否则会导致正版玩家无法看到第三方的消息：
  - ![alt text](/docs/invalid-signature.png)
