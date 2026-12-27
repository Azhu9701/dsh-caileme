# 采了么 · CaiLeMe

[⭐ GitHub 仓库](https://github.com/Azhu9701/dsh-caileme) · [❤️ 求打赏](https://ifdian.net/a/Azhu97) · [提交反馈](https://github.com/Azhu9701/dsh-caileme/issues)

采了么是 AIMAN 为 DeepSeek Harness 开发的 AI 福利插件：一个面板看遍 **289 个渠道**的免费 AI 额度和云服务羊毛，按性价比排好、一键过一遍领取，领完能记一笔。

> 自营付费服务：[🎉 采了么中转站 · 欢乐 6 折](https://ai.caileme.top/pricing)（限「六折组」适用模型）。使用插件无需充值。

![采了么桌面端：汇总卡与羊毛集市](assets/market/radar.png)

![采了么手机端](assets/market/mobile.png)

**三步上手**

1. 装好后打开侧栏「采了么」，等首屏汇总出来（304 个渠道，按性价比排序）。
2. 点 **今日领取 → 一键过一遍**，逐个去官网领，领完点「已领，记一笔」自动跳下一个。
3. 想让链接带上自己的邀请码，去 **邀请码** 页按渠道存一次。

## 能做什么

- **福利雷达**：扫 289 个渠道，直接写清送什么、多少量、多久重置、可用模型示例和截止日。搜索、按周期（每日 / 每月 / 新人 / 限时）筛选、只看可领取。
- **性价比排序（默认）**：约估值 ÷ 门槛权重（免注册 1 → 邮箱 1.15 → 手机 1.4 → 绑卡 2）。卡片上带门槛标签。
- **今日领取**：列出今天还能领的渠道，「一键过一遍」逐个走：去领取 → 已领，记一笔 → 自动下一个。每日的每天重置、每月按自然月、新人/限时只记一次。
- **邀请码**：每个渠道可存自己的邀请码，之后「去领取」自动变成「带我码去领取」。也可填含 `{code}` 的链接模板。
- **到账核对**：硅基流动认证奖励券的官方规则核对、券面确认、余额与应付记录、收益报告（新增到账与已有券分开，缺可比成本时净节省留空）。
- **Magpie 接入**：检查本机 Magpie 模型目录；首次接入可一键打开预填的硅基流动预设，密钥只在 Magpie 里填。
- **每日监测**：可选开启公开来源的每日扫描，随时暂停。
- **自带签到（桌面）**：读取本机 Trae CN / WPS 灵犀 / AStudio 的登录态，每天 09:00（北京时间）后向对应官方域名提交签到；可暂停。凭据只在内存里用于当次请求，不落盘、不写回 App、不出现在接口返回值里。
- **桌面 + 手机**：同一安装包。手机扩展从配对电脑只读查询公开福利，不接收个人台账、密钥，也不提交领取。桌面端自带签到见上。

## 安装

**桌面**：DeepSeek Harness → **插件 → 添加插件** → 输入 npm 包名 `dsh-caileme`（或选本地目录）→ 启用 → 左侧打开 **采了么**。支持 DSH `0.2.3-alpha.4 || ^0.3.0-rc.1`（在 `0.3.0-rc.1` 验收）。

**手机**：装好 [DSH 移动端插件](https://github.com/WNLUO/dsh-mobile-plugin)，与电脑配对后，在手机 **设置 → 扩展** 选这台电脑 → 刷新 → 安装「采了么 CaiLeMe」。升级后要重新安装扩展。

会话里也能调用工具：`caileme_scan`、`caileme_verify_offer`、`caileme_plan`、`caileme_siliconflow_magpie`。

## 面板标签

| 标签 | 用途 |
|---|---|
| 福利雷达 | 首屏汇总（渠道数 / 已核对 / 可领取）；羊毛集市：搜索、按性价比、只看可领取、周期筛选；每卡「去领取 ↗」 |
| 今日领取 | 一键过一遍今天能领的；「已领，记一笔」；按周期判断今天是否已领 |
| 我的记录 | 硅基流动券的人工核对台账（到账、用量、应付）、Magpie 目录检查 |
| 签到 | 桌面自带签到（Trae CN / WPS 灵犀 / AStudio）与 magpie 签到结果（只读）；可暂停自动签到 |
| 邀请码 | 每个渠道存一条本地邀请码 / 链接模板 |
| 收益报告 | 确认到账、确认使用、已记录实付、净节省（缺基准时留空） |

## 数据从哪来

共 15 个来源，全部公开、只读：

| 来源 | 内容 |
|---|---|
| 模真真公开 MCP `list_daily_wool` | 公共 AI 福利目录（含模型示例、估值、目录核实日期） |
| Cloudflare 官方定价页、OpenRouter 官方限额页 | 自动核验每日额度与请求限额 |
| Google AI Studio、阿里云百炼、智谱模型总览 | 官方活动页，按稳定文案核验；英文页面经 **DSH 内置翻译服务**转中文（结果按原文哈希缓存） |
| [free-llm-api-hub](https://github.com/pacocartones/free-llm-api-hub)、[Free-LLM-Collection](https://github.com/for-the-zero/Free-LLM-Collection)、[awesome-free-llm-apis](https://github.com/mnfst/awesome-free-llm-apis)、[awesome-free-ai-apis](https://github.com/RitOnchain/awesome-free-ai-apis)、[free-newapi](https://github.com/kirito8/free-newapi)、[free-llm-api-cn](https://github.com/HughPython/free-llm-api-cn)、[free-llm-api-list](https://github.com/lifejx/free-llm-api-list)、[free-for-dev](https://github.com/ripienaar/free-for-dev) | GitHub 资源整合仓库：国内公益中转站、云服务类目（PaaS/IaaS/DBaaS/CDN/存储）等，只取事实字段 |

- 官方页面核验过的标「官方已核对 / 额度已核对」；清单来源标「待核对」并保留原始链接。**账户资格永远以官方控制台为准。**
- 与官方已核对渠道重叠的来源自动去重（提供方名称 + 目标域名），以官方为准。
- 核验时间衰减：30 天内新鲜、30–90 天「待复核」、超过 90 天「核验已久」并排到末尾。
- 聚合数据集的推广参数（`aff=`）已去掉，改中性注册链接。
- 翻译走 DSH `ctx.translator` 同一条服务（技术罗盘 / 思考过程翻译同款），没有另写逻辑；模型名送翻前做占位保护。翻译不可用时保留原文，不伪造。

## 隐私与边界

- 本地数据都在当前 DSH profile：`caileme/state.json`（台账）、`claims.json`（今日打卡）、`referrals.json`（邀请码）、`translations.json`（翻译缓存）、`checkin-self.json`（自带签到结果）——均为本机文件（0600）。签到台账只记结果，不含凭据。
- 福利雷达与「今日领取」里的领券：插件不自动注册、不代填表单；领取仍由本人在官网操作。结果不明先查券，不重复点击。插件不存账号密码或 API Key。
- 桌面端自带签到会读取本机 Trae CN / WPS 灵犀 / AStudio 的登录态，并向该服务的官方域名提交签到请求。凭据只发往对应官方域名，不落盘、不写回 App、不出现在接口返回值里。可在签到页暂停自动签到。
- 手机扩展只读公开福利，不接收个人台账、密钥、Magpie 配置；手机侧只放行 `/api/caileme/mobile/`。
- 社区清单类来源请自行判断：别绑主账号、别充值、别传敏感内容。

## 从领券到 Magpie

1. 首页点 **券到账核对**（或「今日领取」里找硅基流动）→ 去官网领取 → 回来确认券名、面值、起始日（自动算到期日）。
2. 提交后自动检查本机 Magpie 的 `siliconflow` 来源；多个账号可切换本地别名。
3. 未配置时点 **打开 Magpie 配置** → 本机预填来源 ID → 在 Magpie 填密钥 → 返回复查目录。

实测记录见[硅基流动 Recipe](docs/siliconflow.md)。日常使用可开启每日监测；关闭或退出 DSH 会停下定时任务。

## 本地开发

```sh
npm run check
npm test
npm pack --dry-run
```

Node.js 22+，无第三方 npm 依赖。`npm test` 覆盖雷达/聚合源解析/翻译/台账/界面合同/手机扩展 58 项。

## 反馈

遇到问题或想加新羊毛来源？欢迎[提 Issue](https://github.com/Azhu9701/dsh-caileme/issues)。手机端报错时，把提示括号里的 code 一起贴上，能少一轮排查。

## 支持采了么

今天薅到羊毛了？欢迎[给采了么点个 Star](https://github.com/Azhu9701/dsh-caileme)，或[请作者喝杯咖啡](https://ifdian.net/a/Azhu97)。也可以到[作者的 GitHub 主页](https://github.com/Azhu9701)看更多开源项目。

打赏完全自愿，在爱发电确认金额和周期。打赏不会增加模型额度，也不影响福利推荐和领取。

---

公开来源：[模真真 AI 助手](https://mozhenzhen.com/ai-assistant) · [Cloudflare Workers AI 价格](https://developers.cloudflare.com/workers-ai/platform/pricing/)

代码按 [MIT](LICENSE) 开源。第三方服务有各自的规则和数据使用条款。
