# 采了么 · CaiLeMe

采了么是 AIMAN 为 DeepSeek Harness 开发的 AI 福利插件，目标是让用户少花时间找额度，并能核对实际到账、使用和节省。

## 当前可用

首个开发版本提供按需查询的公开福利雷达。它调用模真真公开 MCP 的 `list_daily_wool`，并用 Cloudflare 官方价格页核验 Workers AI Free 每日额度。模真真条目作为待核验候选，保留来源链接。`verified` 表示特定公开额度规则已经回读，账户资格仍显示 `unknown`。

基于 DeepSeek Harness `0.2.3-alpha.4` 开发。克隆代码后，在 DSH 的 **插件 → 添加插件** 中选本地目录，在新会话输入「用采了么扫描公开 AI 福利」。也可以让 DSH 直接调用 `caileme_scan` 或 `caileme_verify_offer`。

工具会标明来源与观察时间。`unavailable` 表示该来源读取失败，`rules_changed` 表示官方页面结构或规则有变化，需人工重新核对。两路来源独立查询，每个 Host 内合并并发读取并短时缓存结果。

本版不需要账号或密钥。定时扫描、账户资格核验、领取、Magpie 接入、模型调用与收益验收见[开发路线](PRODUCT.md)。

## 本地开发

使用 Node.js 22+。项目无第三方 npm 依赖。

```sh
npm run check
npm test
npm pack --dry-run
```

公开来源：[模真真 AI 助手](https://mozhenzhen.com/ai-assistant) · [Cloudflare Workers AI 价格](https://developers.cloudflare.com/workers-ai/platform/pricing/)

代码按 [MIT](LICENSE) 开源。第三方服务有各自的规则和数据使用条款。
