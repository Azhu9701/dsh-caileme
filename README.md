# 采了么 · CaiLeMe

[⭐ GitHub 仓库](https://github.com/Azhu9701/dsh-caileme) · [❤️ 求打赏](https://ifdian.net/a/Azhu97) · [提交反馈](https://github.com/Azhu9701/dsh-caileme/issues)

采了么是 AIMAN 为 DeepSeek Harness 开发的 AI 福利插件：一个面板看遍 **600 个渠道**（36 个公开来源）的免费 AI 额度、云服务与算力羊毛，按性价比排好、一键过一遍领取，领完能记一笔；还能刷到 **11 个线报源的最新站点线报**和 **X 羊毛线索**，签到页读本机自动签到结果。

> 自营付费服务：[🎉 采了么中转站 · 欢乐 6 折](https://ai.caileme.top/pricing)（限「六折组」适用模型）。使用插件无需充值。

![采了么桌面端：汇总卡与羊毛集市](assets/market/radar.png)

![采了么手机端](assets/market/mobile.png)

**三步上手**

1. 装好后打开侧栏「采了么」，等首屏汇总出来（600 个渠道，按性价比排序）。
2. 点 **今日领取 → 一键过一遍**，逐个去官网领，领完点「已领，记一笔」自动跳下一个。
3. 想让链接带上自己的邀请码，去 **邀请码** 页按渠道存一次。

## 能做什么

- **福利雷达**：扫 600 个渠道（达到上限 600），直接写清送什么、多少量、多久重置、可用模型示例和截止日。支持搜索、按周期（每日 / 每月 / 新人 / 限时）和类型（模型额度 / 云服务 / 算力 / 中转站）筛选、只看可领取。
- **性价比排序（默认）**：约估值 ÷ 门槛权重（免注册 1 → 邮箱 1.15 → 手机 1.4 → 绑卡 2）。卡片上带门槛标签。
- **今日待领 / 今日领取**：列出今天还能领的渠道，「一键过一遍」逐个走：去领取 → 已领，记一笔 → 自动下一个。每日的每天 00:00（北京时间）重置、每月按自然月、新人/限时只记一次。还有 **今日账本**（今天已领 / 每日类还剩 / 7 天内到期 / 已记券面额）、**下次可领时间**、**⏰ 7 天内到期**角标。
- **签到**：读本机 magpie 的自动签到结果（只读，覆盖腾讯 WorkBuddy / 国际版、Trae / Trae CN、华为 CodeArts、MiniMax Code、Qoder / Qoder CN、AtomCode、天翼 AI、ZCode、商汤小浣熊、OfficeAce、有道 LobsterAI、中转站等 15 家服务）；也有**自带签到**：每天 09:00（北京时间）自动签，目前内置 Trae CN、WPS 灵犀、AStudio（星火），失败按 1/2/4/8/16/32 分钟退避最多 6 次，可随时暂停。「扫描本机已登录的 App」只检查登录态文件是否存在，可按技能生成你自己的 provider。
- **X 羊毛**：一个页签看五层线索——
  - **最新线索**：Grok Bot 代收的 X 帖子存在本机 `x-feed.json`，未核实，以原帖为准；
  - **站点线报**：11 个公开线报源（线报酷关键词搜索、aifree.dev、羊毛雷达、气球 AI 导航、AI薅羊毛实测、AI 羊毛情报站、AI薅羊毛日报、CloudCredits、AI羊毛站等），每源最多 20 条、总量 60、轮流展示，15 分钟缓存、失败单源降级；
  - **羊毛信息源网站**：20 个经实测可访问的福利站（带 ✓ 的已接入雷达作为渠道来源）；
  - **核心信息源（已核实帖子）**：5 个知名 X 羊毛/线报账号；
  - **第三方监控清单（待核对）**：来自第三方清单的 18 个 X 监控信源。
- **邀请码**：每个渠道可存自己的邀请码，之后「去领取」自动变成「带我码去领取」。按钮会明确披露「含我的邀请码」，也可填含 `{code}` 的链接模板；只保存在本机。
- **到账核对与资产**：硅基流动认证奖励券的官方规则核对、券面确认、余额与应付记录；**资产**页看已记券面额、剩余可用、已用掉、7 天内到期；**收益报告**把新增到账与已有券分开，缺可比成本时净节省留空。
- **Magpie 接入**：检查本机 Magpie 模型目录；首次接入可一键打开预填的硅基流动预设，密钥只在 Magpie 里填。
- **每日监测**：可选开启公开来源的每日扫描，随时暂停。
- **其他**：自定义渠道（只做记录提醒，不替你领）、备份与迁移（导出/导入只合并不删除）、⌘K 快速跳转、中英文界面、深色主题、更新提示。
- **桌面 + 手机**：同一安装包；手机从配对电脑只读查询公开福利（搜索、按类型/周期筛选、只看可领取、来源与核对时间），不接收个人台账与密钥。

## 安装

**桌面**：DeepSeek Harness → **插件 → 添加插件** → 输入 npm 包名 `dsh-caileme`（或选本地目录）→ 启用 → 左侧打开 **采了么**。支持 DSH `0.2.3-alpha.4 || ^0.3.0-rc.1 || >=0.4.0-alpha.1 <0.5.0-0`（Node.js 22+）。

**手机**：装好 [DSH 移动端插件](https://github.com/WNLUO/dsh-mobile-plugin)，与电脑配对后，在手机 **设置 → 扩展** 选这台电脑 → 刷新 → 安装「采了么 CaiLeMe」。升级后要重新安装扩展。

**会话里也能调用工具**（5 个）：

| 工具 | 用途 |
|---|---|
| `caileme_scan` | 扫描公开来源，返回当前可领渠道与核验状态 |
| `caileme_verify_offer` | 查单个渠道的规则、额度与官方入口 |
| `caileme_plan` | 按周期/门槛给出今日领取计划 |
| `caileme_siliconflow_magpie` | 硅基流动到账核对与本机 Magpie 目录检查 |
| `caileme_x_sources` | 返回 X 羊毛信息源、站点线报与最新收集线索 |

## 面板有九个标签

| 标签 | 用途 |
|---|---|
| 福利雷达 | 首屏汇总（渠道数 / 已核对 / 可领取）；羊毛集市：搜索、按性价比、只看可领取、周期与类型筛选；每卡「去领取 ↗」 |
| 今日待领 | 今天能领的清单，按每日/每月/一次性分组，点「领到了」记一笔 |
| 今日领取 | 一键过一遍今天能领的；「已领，记一笔」；按周期判断今天是否已领 |
| 我的记录 | 硅基流动券的人工核对台账（到账、用量、应付）、Magpie 目录检查 |
| 资产 | 我的羊毛资产：券面额、剩余可用、已用掉、7 天内到期 |
| 签到 | 本机 magpie 签到结果（只读）、采了么自带签到、扫描本机已登录 App 生成 provider |
| X 羊毛 | 最新线索、站点线报、羊毛信息源网站、核心信息源、第三方监控清单 |
| 邀请码 | 每个渠道存一条本地邀请码 / 链接模板 |
| 收益报告 | 确认到账、确认使用、已记录实付、净节省（缺基准时留空） |

## 数据从哪来

全部公开、只读，分四类：

**1）官方页面核验**：Cloudflare Workers AI 定价页、OpenRouter 官方限额页；Google AI Studio、阿里云百炼、智谱模型总览按稳定文案核验（英文页面经 **DSH 内置翻译服务**转中文，结果按原文哈希缓存）。

**2）GitHub 聚合清单（8 个）**：[free-llm-api-hub](https://github.com/pacocartones/free-llm-api-hub)、[Free-LLM-Collection](https://github.com/for-the-zero/Free-LLM-Collection)、[awesome-free-llm-apis](https://github.com/mnfst/awesome-free-llm-apis)、[awesome-free-ai-apis](https://github.com/RitOnchain/awesome-free-ai-apis)、[free-newapi](https://github.com/kirito8/free-newapi)、[free-llm-api-cn](https://github.com/HughPython/free-llm-api-cn)、[free-llm-api-list](https://github.com/lifejx/free-llm-api-list)、[free-for-dev](https://github.com/ripienaar/free-for-dev)：国内公益中转站、云服务类目（PaaS/IaaS/DBaaS/CDN/存储）等，只取事实字段。

**3）站点 feed（9 个，作为「未核实候选渠道」并入雷达）**：

| 站点 | 读取方式 |
|---|---|
| Token FBI | `token-fbi.com/data.json` |
| AI 情报站（aifactbase） | `aifactbase.com/data/quota.json` |
| isaifree | `isaifree.cn/api/v1/isaifree/products` |
| TokenMost | `tokenmost.com/rss.xml` |
| LINUX DO 福利版 | `linux.do/c/welfare/36.rss`（取正文第一个站外领取链接，跳过图片资源） |
| AIHOT Token 羊毛 | `aihot.news/free-tokens`（按每天/每周/每月/其他福利分组的 HTML 表） |
| AI 图鉴 | `aitujian.cn/free-ai-api.html`（171 行额度总表） |
| AI Hive 羊毛站 | 首页内嵌 `<script id="data">` JSON（只收 active/longterm 且未标记失效的） |
| 禾维 AI | `hvoyai.com/__free-token-catalog` JSON |

**4）站点线报（11 个源，只作线索、不进雷达渠道）**：线报酷关键词搜索（免费额度 / 免费 API / token 免费）、aifree.dev RSS、羊毛雷达 `data.js`（只取 AI 圈线索）、气球 AI 导航 RSS、AI薅羊毛实测 RSS、AI 羊毛情报站 RSS、AI薅羊毛日报 `data.json`（只取 AI/免费Token/云且未过期）、CloudCredits `/deals` 程序卡、AI羊毛站首页卡片。

**5）X 羊毛**：5 个核心账号（人工核实过帖子）、18 个第三方监控信源（待核对）、20 个羊毛信息源网站；X 页面需登录，插件不碰 X 账号凭据，线索由本机 Grok Bot 代收后写入 `profile/caileme/x-feed.json`。

规则说明：

- 官方页面核验过的标「官方已核对 / 额度已核对」；清单与 feed 来源标「待核对」并保留来源链接。**账户资格永远以官方控制台为准。**
- 与官方已核对渠道重叠的来源自动去重（提供方名称 + 目标域名），以官方为准。
- 核验时间衰减：30 天内新鲜、30–90 天「待复核」、超过 90 天「核验已久」并排到末尾。
- 聚合数据集的推广参数（`aff=`）已去掉，改中性注册链接；线报/信息源只给事实字段和原帖链接，标「未核实」。
- 遵守站点访问规则：`robots.txt` 明确 `Disallow` 的接口不接（例如 X榜单与 AI羊毛站的 `/api/` 均未接入；AI羊毛站改为解析其允许抓取的首页卡片，且只作线报）。
- 部分外部来源会波动或暂时不可用，扫描时逐源降级，不影响其它来源。

## 隐私与边界

- 本地数据都在当前 DSH profile 的 `caileme/` 下：`state.json`（台账）、`claims.json`（领取打卡）、`referrals.json`（邀请码）、`translations.json`（翻译缓存）、`x-feed.json`（X 线索）——均为本机文件（0600）。
- 领取由本人在官网操作；插件不自动注册、不自动领券、不存账号密码或 API Key。结果不明先查券，不重复点击。
- 签到只读本机 App 登录态：凭据只在内存里用于当次请求，不落盘、不上传、不写回、不续期；只把签到结果写进本地台账。
- 手机扩展只读公开福利，不接收个人台账、密钥、Magpie 配置。
- 社区清单类来源请自行判断：别绑主账号、别充值、别传敏感内容；「漏洞/灰色」类不收录。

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

Node.js 22+，无第三方 npm 依赖。`npm test` 共 **126 项**，覆盖雷达 / 官方核验 / 聚合源与站点 feed、线报解析 / 翻译 / 台账 / 签到引擎与扫描 / 领取打卡 / 邀请码 / 资产 / 界面合同 / 手机扩展 / X 羊毛。

目录速览：`index.js`（宿主入口与 5 个工具）、`client.js`（桌面面板）、`src/`（雷达 `radar.js`、官方核验 `official.js`、聚合 `aggregators.js`、站点 feed `site-feeds.js`、站点线报 `site-leads.js`、X 信息源 `x-sources.js`、签到 `checkin*.js`、台账 `ledger.js`、打卡 `claims.js`、邀请码 `referrals.js`、硅基流动 `siliconflow.js`、Magpie `magpie.js`、备份 `backup.js`、翻译 `translate.js` 等）、`extensions/caileme/`（手机端只读页）、`skills/`、`docs/`。

文档索引：[开发路线](PRODUCT.md) · [现状与路线](docs/status.md) · [签到与信息源研究](docs/checkin-study.md) · [同类插件调研](docs/learnings.md) · [硅基流动 Recipe](docs/siliconflow.md) · [开发约定](AGENTS.md)。

## 反馈

遇到问题或想加新羊毛来源？欢迎[提 Issue](https://github.com/Azhu9701/dsh-caileme/issues)。手机端报错时，把提示括号里的 code 一起贴上，能少一轮排查。

## 支持采了么

今天薅到羊毛了？欢迎[给采了么点个 Star](https://github.com/Azhu9701/dsh-caileme)，或[请作者喝杯咖啡](https://ifdian.net/a/Azhu97)。也可以到[作者的 GitHub 主页](https://github.com/Azhu9701)看更多开源项目。

打赏完全自愿，在爱发电确认金额和周期。打赏不会增加模型额度，也不影响福利推荐和领取。

---

公开来源：[模真真 AI 助手](https://mozhenzhen.com/ai-assistant) · [Cloudflare Workers AI 价格](https://developers.cloudflare.com/workers-ai/platform/pricing/)

代码按 [MIT](LICENSE) 开源。第三方服务有各自的规则和数据使用条款。
