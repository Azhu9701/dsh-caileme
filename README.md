# 采了么 · CaiLeMe

采了么是 AIMAN 为 DeepSeek Harness 开发的 AI 福利插件，目标是让用户少花时间找额度，并能核对实际到账、使用和节省。

## 当前可用

福利雷达调用模真真公开 MCP 的 `list_daily_wool`，并回读 Cloudflare 免费额度与硅基流动认证券的官方规则。模真真条目作为待核验候选，保留来源链接。官方规则已核对的条目，账户资格仍需去官方控制台确认。

基于 DeepSeek Harness `0.2.3-alpha.4` 开发。克隆代码后，在 DSH 的 **插件 → 添加插件** 中选本地目录，再从左侧打开 **采了么**。也可以在会话里调用 `caileme_scan` 或 `caileme_verify_offer`。

工具会标明来源与观察时间。`unavailable` 表示该来源读取失败，`rules_changed` 表示官方页面结构或规则有变化，需人工重新核对。两路来源独立查询，每个 Host 内合并并发读取并短时缓存结果。

公开雷达无需账号。可开启每日公开扫描，首次启用后在 DSH 运行时扫描，此后按上次扫描时间重新安排。关闭扫描或退出 DSH 会停下定时任务。面板保留最近一次结果和来源状态。

面板展示硅基流动领取指引，可记录脱敏账户别名、领前和领后券数、到账有效期以及官方回读的余额与应付。用户在官方页面核对并领取，插件本地台账由用户录入。Magpie 预设和密钥由 Magpie 管理，插件只读本机模型目录。台账区分已录入额度、扣券和应付，缺少可比成本时净节省留空。实测见[硅基流动 Recipe](docs/siliconflow.md)。

本地数据位于当前 DSH profile 的 `caileme/state.json`。文件可备份或迁移到另一 profile。记录的撤销仅停用本地记录，密钥撤销在官方账号和 Magpie 中处理。

## 本地开发

使用 Node.js 22+。项目无第三方 npm 依赖。

```sh
npm run check
npm test
npm pack --dry-run
```

公开来源：[模真真 AI 助手](https://mozhenzhen.com/ai-assistant) · [Cloudflare Workers AI 价格](https://developers.cloudflare.com/workers-ai/platform/pricing/)

代码按 [MIT](LICENSE) 开源。第三方服务有各自的规则和数据使用条款。
