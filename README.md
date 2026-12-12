# 采了么 · CaiLeMe

[⭐ GitHub 仓库](https://github.com/Azhu9701/dsh-caileme) · [❤️ 求打赏](https://ifdian.net/a/Azhu97) · [提交反馈](https://github.com/Azhu9701/dsh-caileme/issues)

采了么是 AIMAN 为 DeepSeek Harness 开发的 AI 福利插件，目标是让用户少花时间找额度，并能核对实际到账、使用和节省。

**[🎉 采了么中转站 · 欢乐 6 折](https://ai.caileme.top/pricing)**　自营付费服务，限「六折组」适用模型。点击查看分组、时段和实际价格。使用插件无需充值。

## 当前可用

福利雷达调用模真真公开 MCP 的 `list_daily_wool`，并回读 Cloudflare 免费额度与硅基流动认证券的官方规则。模真真条目作为待核验候选，保留来源链接。官方规则已核对的条目，账户资格仍需去官方控制台确认。

基于 DeepSeek Harness `0.2.3-alpha.4` 开发。克隆代码后，在 DSH 的 **插件 → 添加插件** 中选本地目录，再从左侧打开 **采了么**。也可以在会话里调用 `caileme_scan` 或 `caileme_verify_offer`。

首次打开「福利雷达」或升级旧版无摘要记录时，面板会在可见状态下查询一次公开福利。之后优先显示上次结果，点 **重新扫描** 可刷新。硅基流动认证券在首屏单列。下方「羊毛集市」按每日、每月、新人和限时分类，列出赠送内容、限制、模型示例及已知截止日。点模型数量可展开更多型号。

公开目录的活动摘要和模型示例只供面板展示。官方已核对的额度以官方规则为准，待核对的条目保留模真真原始链接。展开「来源与监测时间」查看读取时间。`unavailable` 表示该来源读取失败，`rules_changed` 表示官方页面结构或规则有变化，需人工重新核对。

公开雷达无需账号。可开启每日公开扫描，首次启用后在 DSH 运行时扫描，此后按上次扫描时间重新安排。关闭扫描或退出 DSH 会停下定时任务。面板保留最近一次结果和来源状态。

### 从领券到 Magpie

1. 首次领取点 **去官网领取**。采了么再次核对公告，保存本机进度，打开官方活动页。完成实名并手动领取后，回到采了么打开官方券列表。已有券直接选 **已领过，核对到账**。
2. 确认券名、面值和起始日，核对自动算出的到期日。提交后自动检查本机 Magpie 的 `siliconflow` 来源。若发现模型，请确认来源属于领券账号。多个账号可用券面下方的本地别名切换。
3. 未配置时点 **打开 Magpie 配置**。本机应用收到国内站预设和独立的来源 ID。密钥只在 Magpie 输入。返回后复查目录，已配置的来源也可直接检查。若系统无法打开预设，请在 Magpie 手动添加 SiliconFlow，然后通过「使用其他来源」检查实际 ID。

「我的记录」可保存官方回读的余额与应付。「收益报告」将新增到账与已有券分开统计，缺少可比成本时净节省留空。官方账户和券面由用户核对，模型可见性来自本机网关。实测见[硅基流动 Recipe](docs/siliconflow.md)。

本地数据位于当前 DSH profile 的 `caileme/state.json`。文件可备份或迁移到另一 profile。记录的撤销仅停用本地记录，密钥撤销在官方账号和 Magpie 中处理。

## 支持采了么

今天薅到羊毛了？欢迎给[采了么点个 Star](https://github.com/Azhu9701/dsh-caileme)，或者[请作者喝杯咖啡](https://ifdian.net/a/Azhu97)。你也可以在[作者的 GitHub 主页](https://github.com/Azhu9701)找到更多开源项目。

打赏完全自愿，请在爱发电确认金额和周期。打赏不会增加模型额度，也不影响福利推荐和领取。

## 本地开发

使用 Node.js 22+。项目无第三方 npm 依赖。

```sh
npm run check
npm test
npm pack --dry-run
```

公开来源：[模真真 AI 助手](https://mozhenzhen.com/ai-assistant) · [Cloudflare Workers AI 价格](https://developers.cloudflare.com/workers-ai/platform/pricing/)

代码按 [MIT](LICENSE) 开源。第三方服务有各自的规则和数据使用条款。
