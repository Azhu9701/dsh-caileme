# 每日签到：从 checkin-all 学什么、最后怎么落地（2026-12-27）

## 1. dsh-checkin-all（Alcivization，MIT）拆解

读了 npm `dsh-checkin-all@1.5.15`（约 1.35 万行）的 README 与 `lib/`、`plugin/`、`providers/`，它的核心不是 UI，而是六件事：

| 机制 | 它怎么做 | 证据 |
| --- | --- | --- |
| 本机登录态复用 | 按服务写 provider：读 WPS 灵犀 Cookies（SQLite 只读）、MiniMax `~/.minimax/auth` OAuth、Trae 加密 storage.json 解密、Qoder 钥匙串解密等 | `lib/providers/*.js`（lingxi.js / minimax.js / trae.js / qoder.js …） |
| 先查后领、失败退避 | 先查今日状态，已签不动；失败 1/2/4/8/16/32 分钟退避，6 次停手 | `lib/runner.js`、README「它做什么」 |
| 按北京时间分日 | 「今天」统一按北京时间，避免美西晚上跨日重复签 | `lib/tz.js`、`beijingDayKey` |
| 逐账号记账 | 每个服务 × 每个账号单独记连续天数、累计积分、近 14 天 | `lib/store.js`（state.json 原子写 0600） |
| 自定义服务 | 一份 JSON 定义签到请求 + 状态查询，导入即用 | `lib/providers/custom.js`、README「自己写定义」 |
| 防重复提交 | 同服务串行 + 文件锁 + inflight 去重，多入口同时签不冲突 | `lib/lock.js`、`runner.run()` |

它的代价 / 风险（也是采了么不照搬的原因）：

- 每个服务都在逆向 App 的私有接口和加密本地存储（钥匙串、AES 信封、SQLite Cookies），每家改版就得跟一次；
- 注释里自己写了：2026-12-17 起 MiniMax 网关按 UA 把脚本请求的 claim 降级成「合成成功响应」，HTTP 200 但积分不进账本，只能回读账本；
- 登录态写回、refresh token 轮换会动到 App 自己的凭据文件；
- 规则「不得自动领取禁止自动化的福利」：这些服务并没有公开允许第三方自动签到。

## 2. magpie 已经有现成的自动签到

本机已装 magpie 0.1.7749（源码 `~/airouter/magpie-ref`，`internal/provider/*_checkin.go`）。magpie 自己维护签到引擎：

- 覆盖：WorkBuddy（国内/国际）、Trae CN、MiniMax Code、Qoder/Qoder CN、CodeArts、TeleAgent、AtomCode、ZCode、插件自带签到、中转站；
- 时间：`settings.checkinAt`（默认 00:00 北京时间），失败退避、按账号开关（`checkinOff`）、插件开关（`pluginCheckins`）；
- 结果落盘在 `~/.config/magpie/`：`plugin-checkin.json`（插件型，含 `past` 历史）、`<vendor>-checkin.json`（内置型）、`codearts-checkins.json`。

所以采了么**不重复造签到引擎**：自动签到交给 magpie；采了么只读它的结果做展示。

## 3. 采了么的落地（0.10.0）

- `src/checkin.js`：只读 `~/.config/magpie` 的签到结果，聚合成「服务 → 今日状态 / 今日积分 / 连续天数（优先用 magpie 算好的 streak，没有就按可用历史推）/ 近 7 天积分 / 14 天格点 / 每个账号一行」。不读凭据、不发请求、不触发 magpie 动作；输出里不带账号键，只显示「账号 1 / 账号 2」。
- 面板新增「签到」页签：今日已签 4 / 7 家服务；每张卡显示状态（已签 / 今日无需再领 / 不符合条件 / 签到失败 / 今天还没签）、今日积分、连续天数、近 7 天累计、14 天格点与说明。
- 顶部「今日账本」加一项 `4/7 签到`，不打开签到页也能看到。
- 隔离宿主实测：7 张卡，CodeArts 已签 +100（2 个账号）、WorkBuddy 已签 +100（连续 64 天）、Trae CN 已签 +50、AtomCode 今日无需再领，0 个页面错误。

## 4. 没做的

- 不在采了么里读本机 App 的 Cookies/token，不自动发 claim 请求；
- 不提供「立即签到」按钮：magpie 桌面版的签到 API 只在它自己的进程/`magpie web` 里，CLI 目前只有 `magpie accounts checkin`（仅 WorkBuddy）；真要做得让用户去 magpie 设置里点，或走 `magpie web` 的带 key 接口。

## 5. 0.10.1：自带签到 + 新用户引导（不再依赖 magpie）

- **自带引擎** `src/checkin-engine.js`：每天 09:00（北京时间）之后对今天还没签上的服务签到一次；失败按 1/2/4/8/16/32 分钟退避、最多 6 次；全局「暂停自动签到」开关；手动「立即签到」只在点击时执行。台账写 `profile/caileme/checkin-self.json`（0600），只有结果（签没签、积分、失败原因、账号序号），没有凭据。
- **第一个 provider：Trae CN**（移植自 dsh-checkin-all，MIT；原算法 G57651/dsh-dual-checkin，MIT）：只读本机 Trae CN 的 `storage.json`（解密信封）或 CLI 登录，内存里用；先查 `checkin_credits/status`，已签就不领；领完回读 status 确认，回读不到记「结果待确认」并不再重复提交。不写回凭据、不续期。
- **签到页结构**：先「采了么自带签到」（Trae CN 卡片：是否检测到登录 / 今日状态 / 最近一次 / 立即签到 / 去领取），再「magpie 的签到结果（只读）」（若有）。
- **新用户空状态**：既没检测到本机登录、也没有 magpie 数据时，直接给两种方式：① 打开 Trae 登录一次 → 回来点「立即签到」→ 以后每天 09:00 自动签；② 或装 magpie 并开启每日签到（附项目链接）。不再只有一句「没找到 magpie」。
- 实测：本机 Trae CN 检测到 1 个账号，只读 status 返回今日已签、credits=150；隔离宿主点「立即签到」得到「今日已签过」且未发 claim 请求。

## 6. 0.10.2：自带签到扩到 3 家（Trae CN、WPS 灵犀、AStudio）

- **WPS 灵犀**（`src/checkin-providers.js`，移植自 checkin-all MIT）：只读本机灵犀 Cookies SQLite 里的 `wps_sid`；`GET /api/public/v1/tasks` 查今天的签到格（`daily_check_in`），今天不可领就记「已签」；可领则 `POST .../claim`，再回读 tasks 确认变成已领才记 `claimed`，回读不到记「结果待确认」并不重复提交。单位「智点」，连续天数取 `extra.consecutive_days`。
- **AStudio（星火）**：读 `~/.acode/acode/userdata/astron-session.json`；`GET client-popups/pending` 找 `componentType=DAILY_REWARD_DIALOG` 的每日积分弹窗，没有就记「今日已签过（无待领弹窗）」；有则 `POST client-popups/complete {popupId, instanceKey}`，再回读弹窗消失才记 `claimed`。
- 本机现状：Trae CN 检测到登录（今日已签）；WPS 灵犀、AStudio 本机未安装 → 卡片直接显示「未检测到本机登录」+ 去哪里登录的提示，按钮不可点。
- 隔离宿主实测：签到页 3 张自带卡 + magpie 结果仍在，0 个页面错误；101 项测试通过（新增灵犀 Cookie 读取与先查后领/回读、AStudio 弹窗领取与回读、未登录不请求等用例）。
- 还没做进自带引擎的服务：Qoder、MiniMax Code、腾讯 WorkBuddy、华为 CodeArts、百度 DuMate、豆包、ZCode、AtomCode、TeleAgent、小浣熊、OfficeAce、LobsterAI —— 这些目前仍通过只读 magpie 结果展示，后续按同样 shape（detect + checkin）继续补。

## 7. 0.10.3：用户级 provider 目录 + 配套 skill

- 引擎支持从 `<profile>/caileme/checkin-providers/*.mjs` 自动加载用户/agent 生成的 provider（默认导出工厂函数或对象，接口 `{id,name,unit,url,hint,detect,checkin}`），按目录 mtime 自动刷新，不改插件源码；坏文件、重复 id 忽略，不影响内置三家。
- DSH skill `caileme-checkin-provider`（`~/.dsh/skills/caileme-checkin-provider/`）：
  - `scripts/scan.mjs`：只检查路径存在性（不读凭据内容），列出本机已登录的服务、内置已覆盖（trae/lingxi/astudio）、magpie 已覆盖（读 settings 的 pluginCheckins）、以及待生成的候选；本机实测候选 = Qoder、豆包、ZCode、MiniMax Code。
  - `templates/provider.mjs`：provider 模板（detect + checkin，含先查后领 / 回读 / unknown 不重试的注释骨架）。
  - `SKILL.md`：扫描 → 只读探索接口 → 生成 → mock 自测 → 只读实测 → 刷新签到页生效；写明凭据不落盘/不写回/不续期、验证码不绕等硬规则和各家登录态速查表。
- 测试：新增外部 provider 加载（正常加载 / 坏文件忽略 / 重复 id 忽略 / 运行记账），共 102 项通过。

## 8. 0.11.0：skill 随插件包安装 + 签到页内「扫描 → 勾选 → 生成」入口

- skill 移进插件包 `skills/caileme-checkin-provider/`（SKILL.md、scripts/scan.mjs、templates/provider.mjs），随 npm 包安装、随插件更新；不再放用户级 `~/.dsh/skills`。
- `src/checkin-scan.js`：只做路径存在性检查（不读凭据）；返回 detected / coverage（builtin / user / magpie / candidate）/ magpie 信息（installed、checkinPlugins、checkinAt）。
- 签到页新增「扫描本机已登录的 App」卡片：**用户点按钮才跑**（welfare 动作 `checkin_scan`）。结果列出已检测到的 App 与覆盖标注（已内置 / 已有你的 provider / magpie 已覆盖 / 可生成），推荐 magpie（已装显示它覆盖的列表，未装给项目链接）；候选 App 带勾选框，勾选后点「生成所选 provider」（动作 `checkin_generate`）得到一段提示词（含 caileme-checkin-provider 技能名、所选 App、只读探测/先查后领/未经确认不发领取请求的要求），一键复制贴给 DSH 对话里的 AI，由 AI 生成到 `profile/caileme/checkin-providers/<id>.mjs`。
- 本机扫描结果（已装 magpie）：已内置 Trae CN；magpie 覆盖 Qoder、WorkBuddy、ZCode 等；候选 = 豆包、MiniMax Code。
- 隔离宿主实测：点扫描 → 结果出现 → 勾豆包 → 生成按钮可用 → 点生成 → 提示词与复制按钮出现；0 页面错误；104 项测试通过（新增 scan/coverage/prompt 用例）。

## 9. 0.11.1：X 羊毛信息源（账号目录 + feed）

- `src/x-sources.js`：收录 23 个 X 羊毛/线报账号——5 个一手核实（fanfankp、BIANHAI123、GeekCatX、0xjackkk、aiwarts，公开搜索里能看到原帖）+ 18 个来自第三方监控清单「AI 羊毛站」（aiyangmaozhan.com/sources，2026-12-23 起暂停自动更新，标「待核对」）。
- 插件不抓 X（X 内容要登录，插件不碰账号凭据）。Grok Bot 或其它收集器把结果写到 `profile/caileme/x-feed.json`（collectedAt/collector/items，条目标题+摘要+原帖链接），插件只读并校验链接必须是 x.com/twitter.com 的 status 链接、文本截断、最多 60 条。
- 新增「X 羊毛」页签：最新线索（未核实标记 + 看原帖）、核心信息源、第三方监控清单；空状态提示在对话里让 Grok Bot 收集。新增工具 `caileme_x_sources` 给 AI 读取账号目录和 feed。
- 隔离宿主实测：页签渲染 2 条 feed 条目、23 个账号链接；107 项测试通过（新增 feed 校验/截断/坏链接丢弃等用例）。

## 10. 0.12.0：Grok Bot 自己找到 20 个羊毛信息源网站，3 家接入雷达补渠道

- 2026-12-28 让 Grok Bot「羊毛情报员」自己搜索「羊毛信息源网站」并核对，返回 20 个站点（isaifree.cn、TokenMost、Token FBI、AI薅羊毛日报、AI薅羊毛实测、气球 AI 导航、AI Hive、AIHOT、AI情报站、AI图鉴、AI 羊毛情报站、羊毛雷达、NodeSeek 情报、线报酷、aifree.dev、mnfst、AI Credits、禾维 AI、CloudWeights/CloudCredits、LINUX DO 福利羊毛），均实测 HTTP 200。
- 站点目录写进 `src/x-sources.js` 的 `WELFARE_SITES`，显示在「X 羊毛」页签「羊毛信息源网站」一节（✓ = 已接入雷达）。
- 三家有免登录 JSON/API 的接入雷达（`src/site-feeds.js`，同样视作未核实候选，带来源链接）：
  - token-fbi.com/data.json（items，63 条）→ 合并后 46 条新渠道
  - aifactbase.com/data/quota.json（offers + quota_records，61 条）→ 49 条
  - isaifree.cn/api/v1/isaifree/products（data.list，22 条 verdict=yes）→ 11 条
  - 实测：radar.scan() 总渠道 375 条（新增 106），输入源 30 个（ok 26）。
- 111 项测试通过（新增 site-feeds 解析/降级用例，更新雷达源计数与 x-sources 站点断言）；隔离宿主实测 X 羊毛页签 20 个站点链接、4 个 ✓ 标记、0 报错。

## 11. 0.12.2：RSS / JSON 站点的解析器（TokenMost、LINUX DO、线报酷、aifree.dev）

- `src/site-feeds.js` 新增两个常规渠道解析器（都要求外部链接，无安全 https 链接的条目跳过；日期统一按北京时间）：
  - `parseTokenMostRss`：tokenmost.com/rss.xml（280 条），item.link 直接是厂商文档/官网，标题前缀作 vendor；去重后 +32 条并列渠道
  - `parseLinuxDoRss`：linux.do/c/welfare/36.rss（25 条），取帖子正文中第一个站外链接（跳过图片 cdn 资源）；去重后 +4 条
- 新增 `src/site-leads.js`「站点线报」（只作线索展示，不进雷达渠道）：线报酷 `/api/v1/search` 用「免费额度」「免费 API」「token 免费」三组关键词（最新 feed 偏购物），加 aifree.dev RSS，按 url 去重、按日期倒序、上限 40 条，15 分钟 TTL 缓存（失败 1 分钟）。
- X 羊毛页签新增「站点线报」一节（未核实标记 + 原帖链接）；`caileme_x_sources` 工具同步返回 leads。
- 实测 radar.scan()：总渠道 400 条（TokenMost 32 + LINUX DO 4 新并入）；输入源 32 个。117 项测试通过；隔离宿主实测 站点线报 40 条、5 个小节、0 报错。

## 12. 0.12.3：AIHOT 页面解析器 + 羊毛雷达 data.js 线报源

- `parseAihotHtml`（aihot.news/free-tokens，服务端渲染 HTML）：按 h2 分组（每天/每周/每月/其他福利）解析 57 个福利行，取 `ft-ttl` 标题、`ft-sub` 门槛说明、`ft-val` title 里的折算说明、「12月27日核实」核实日期与 `ft-go` 去领链接；已截止/卡册小节跳过。多数厂商域名已被其它来源先占（按域名去重），本次扫描 aihot 条目并入 0 条新渠道——去重是设计行为，不重复展示同一厂商。
- `parseYangmaoRadar`（zaiji100.github.io/yangmao-radar/data.js，1.5MB `window.RADAR=`）：只取 c==='ai' 的 221 条线索（AI·API / AI·额度订阅 / AI·工具），链接多为 Linux.do/V2EX 帖子，因此放入「站点线报」而非雷达渠道。
- 「站点线报」改为每源上限 20 条、总量 60：实测 羊毛雷达 20 / 线报酷 32 / aifree.dev 8。radar.scan() 总渠道 400 条，输入源 33 个。120 项测试通过。

## 13. 0.12.4：AI 图鉴表格解析 + 三家 RSS 线报

- `parseAitujianHtml`（aitujian.cn/free-ai-api.html，171 行 6 列表格：服务商/类型/免费额度/说明/有效期/入口）：解析成渠道，周期按「每天/每月/截至/限时/新人」推断；雷达新增 66 条（去重后），总数 476，输入源 34 个（主要外部源波动，本次 ok 29）。
- 新增 RSS 线报源：气球 AI 导航（qwqqq.cn/feed.xml）、AI薅羊毛实测（blog.8ooc.cn/index.xml）、AI 羊毛情报站（aiyangmao.xyz/feed.xml），用通用 `parseRssLeads` 进「站点线报」。
- 跳过：aihivetools、hao.itis.chat、cloudcredits.io（前端 JS 渲染 / 列表无外链）、hvoyai（表格无链接）；未接 aiyangmaozhan（8MB）、xbangdan（1.1MB）等大页面。
- 122 项测试通过；隔离宿主实测 雷达 320 行、X 羊毛 5 小节、站点线报 60 条、0 报错。

## 14. 0.12.5：用 reverse-api-engineer (rae) 挖出隐藏数据源

- 装了 GitHub `kalil0321/reverse-api-engineer`（rae 0.19.0，`uv tool install "reverse-api-engineer[codex]"`），配置 `~/.reverse-api/config.json`: `sdk: codex`（本机 Codex CLI 已登录 ChatGPT）、`output_language: javascript`、`agent_provider: chrome-mcp`。用 `rae agent -p <目标> -u <url> --headless --json-stream -o /tmp/rae-runs` 对 4 个之前「正则解析不到」的站跑了抓包：
  - **AI Hive**（run 729a1f3a60f7）：首页 SSR 内嵌 `<script id="data">`，222 条 deals（status.key=active/longterm/ended/invalid、flag、dealType、benefit、summary、claimUrl、productUrl、end.date、verifiedAt）。→ 新解析器 `parseAihiveHtml` 接入雷达，只收 active/longterm 且 flag=none。
  - **AI薅羊毛日报**（run 51a6f0f894f0）：公开 feed `https://hao.itis.chat/data.json`，807 条 deals（title/benefit/category/subcategory/deadline/discoveredAt/eligibility/sourceUrl/status）。→ `parseHaoItisJson` 只收 AI/freetoken/cloud 且未过期，进「站点线报」。
  - **CloudCredits.io**（run 16ae4ab0483a）：`/deals` 静态 HTML 187 张程序卡（`<a href="/providers/x/programs/y">`，h4 标题、首段摘要、span 状态与标签）；详情页才给 Apply Now 链接，为避免 187 次请求，仅作线报不取详情。→ `parseCloudCreditsHtml`。
  - **禾维 AI**（run 64748fda16a5）：页面调用公开 JSON `https://www.hvoyai.com/__free-token-catalog`（151 条：categorySlug/name/quota/scope/conditions/collectedOn/links）。→ `parseHvoyCatalog` 带链接进雷达，新增 32 条。
- 站点线报合并改为「各源轮流取一条」(round-robin, 每源≤20、总≤60)，避免更新勤的源挤掉其它源；实测 8 个有内容的源都有展示（线报酷 18、其余各 6 左右），10 个源全部 ok。
- 雷达实时扫描：总渠道 574 条（aihive 84、hvoy 32、aihot 23 等），36 个输入源（34 ok）。125 项测试通过；隔离宿主 QA：雷达 320 行、5 小节、站点线报 60 条、0 报错。
- rae 运行记录：~/.reverse-api/runs（captures 含 HAR，未提交）；生成的客户端在 /tmp/rae-runs/scripts/<run_id>/，仅作参考，未直接搬进插件（插件用自己写的正则/JSON 解析器）。

## 15. 两个巨型聚合页：rae 挖到接口了，但 robots.txt 明确禁止 /api/，不接

- **AI羊毛站**（aiyangmaozhan.com，run bce502b40ed4）：rae 找到 `GET https://aiyangmaozhan.com/api/offers` → JSON 1080 条（generated_at + offers：id/title/vendor/type/benefit/access/official_urls/sources/status/deadline…；`limit` / `compact` 参数无效，整包 7.3MB 未压缩、约 1.68MB gzip）。但该站 `robots.txt`：`User-agent: * / Disallow: /api/ / Disallow: /admin` → 不接入。rae 该次结果 status=error（secret_in_output：生成的 recent.json 里站点数据含带凭据的 URL），但 client 与 README 已产出，仅供参考。
- **X榜单**（xbangdan.com/intel/，run 30f80b5ca79c）：rae 找到 `GET https://xbangdan.com/api/welfare` → `{ok, items[200]}`，91KB JSON（id/title/summary/type/tag/url(X 帖)/claim_url/src_handle/deadline/posted_at/dead/live_at/views…），比 1.1MB HTML 轻得多；但 `robots.txt`：`Disallow: /api/ /admin/ /data.json /ai/data.json`（仅 Allow `/$`、`/index.html`、`/daily/`），并提示想稳定接入请用官方 MCP（7 天体验卡，https://xbangdan.com/mcp/）。Cloudflare 还会间歇 challenge（rae 那次 plain fetch 得 403，client 需 wreq-js）。→ 不绕过，不接入；如要程序化用，走它官方 MCP。
- 结论：两家接口存在且更轻，但站点明确不允许自动化抓取 /api/，采了么不接、不绕过；想用走官方渠道。

## 16. 继续逆向两个聚合页：没有找到更轻且 robots 允许的入口

- **AI羊毛站**：
  - 首页 8.1MB HTML 服务端渲染全部 1080 条，无内嵌 JSON / `<script id>` 数据块；JSON-LD 只有站点级。
  - `/sitemap.xml`（robots 允许，133KB）列出 1082 个 URL：首页 + /sources + 1080 个 `/offer/<slug>`。单个 offer 页约 33KB（含 JSON-LD），但 1080 页要 1080 次请求，不适合每 15 分钟扫描。
  - 试了 `/feed.xml`、`/rss.xml`、`/atom.xml`、`/offers.json`、`/data.json`、`/data/offers.json` 全部 404。
  - 唯一轻量接口仍是 `/api/offers`（7.3MB，约 1.68MB gzip，`limit`/`compact` 无效），但 robots 明确 `Disallow: /api/`。→ 不接，维持现状。
- **X榜单**：
  - 首页 / index.html（1.13MB，robots 允许）不内嵌福利条目，只内嵌 `window.__TCOV={day, dims, gate:'/today_gate.json'}`；前端 `API='https://x-track.jedeeai.com'` 只用于登录/反馈/埋点。
  - 前端引用的静态 JSON：`/today_gate.json`、`/hot.json`、`/cmdk_index.json`、`/search_suggest.json` 不在 robots 的 Disallow 名单里，但 plain fetch 全部 Cloudflare 403（Just a moment challenge），且 robots 仅 Allow `/$`、`/index.html`、`/daily/`（/intel/ 也不在 Allow 内）。
  - `/daily/`（robots 允许，432KB）是「X 中文区数据日报」（四冠军、最爆推文、涨粉榜等），不含福利 deals 列表。
  - 福利列表唯一接口 `/api/welfare`（91KB，200 条）被 `Disallow: /api/` 且 CF 间歇 403；robots 建议程序化接入走官方 MCP（7 天体验卡）。→ 不绕过，不接。
- 结论：两个站点确实存在更轻的 `/api/*`，但逆向所有前端引用的静态入口与允许路径后，没有找到「更轻 + robots 允许 + 可稳定匿名访问」的替代品；保持不接，如需 X榜单数据可考虑其官方 MCP。

## 17. 0.12.6：AI羊毛站接入（走允许的首页 HTML，不碰 /api/）

- 详情页的官方链接也是点击时才从被禁的 `/api/offers/<id>` 取，所以 AI羊毛站能合法拿到的数据只有首页 HTML（robots 只禁 /api/ 和 /admin）。
- 新增 `parseAiyangmaozhanHtml`：解析首页 1074 张 `<a class="row" href="/offer/<slug>">` 卡片，取标题（`.n`）、副行「厂商 · 人群 · 门槛」（`.s`）、额度（`.amt`）、状态（`.status-text`：可以领 / 还剩 N 天）与上架日期（`12月23日`，按北京时间补年份、未来日期回退一年）。上线 60 条，链接指向站内详情页 `/offer/<slug>`。
- 作为「站点线报」源 `aymz`（不是雷达渠道——拿不到厂商官方链接，不能当渠道）：maxBytes 9MB、timeout 25s；站点线报 round-robin 每源 20 → 实测 60 条里 AI羊毛站占 5 条，11 个源全部 ok。
- 126 项测试通过；隔离宿主 QA：雷达 320 行、5 小节、站点线报 62 条（含夹具 2）、0 报错。

## 18. 0.12.7：全面更新文档与简介

- README 重写：600 渠道 / 36 公开来源、9 个页签、5 个会话工具、签到（magpie 只读 + 自带签到）、X 羊毛五层信息源（5 核心 + 18 监控 + 20 站点 + 11 线报源）、完整数据来源表、robots 边界、隐私与本地文件、开发与 126 项测试、文档索引。
- 同步更新：`package.json` description、`locale/zh.json` 与 `locale/en.json` 的 meta.description、`extensions/caileme/manifest.json` purpose/description（去掉旧的 289 渠道数字）、`PRODUCT.md`（新增 0.12.7 当前状态 + M0–M6 状态列）、`docs/status.md`（2026-12-28 重新核对：npm 月下载 8,993、Stars 1、Open Issues 1、600 渠道、126 项测试、手机目录 PR #197）、`AGENTS.md`（新增 robots 规则与简介同步约定）。
- 手机市场条目描述（WNLUO/dsh-mobile-plugin extension-registry）同步更新到 600 渠道 + 来源与核对时间，并入 PR #197。
- 126 项测试通过；隔离宿主 QA：雷达 320 行、5 小节、站点线报 62 条（含夹具）、0 报错。

## 19. 0.13.0（2027-01-02）：技术罗盘并入采了么，统一入口「合并 / 福利 / 技术雷达」

- 后端：`compass/` 并入 `dsh-stack-compass` 1.8.0（MIT，见 `compass/UPSTREAM.md`），路由仍挂 `/project-ops/*`；新增 `trends.js`（HN、HF 模型、HF Daily Papers、V2EX、GitHub 热门；本地相关度 = 关注主题/额外关键词 + 项目依赖栈 + 热度 + 时效；30 分钟缓存、逐源状态、过期兜底；收藏/隐藏/偏好写 `<PROJECT_OPS_STATE_DIR>/radar/`）与 `radar-backup.js`（`compass:{project,adapters}` + `radar:{prefs,saved,hidden}` 合并导入）。
- 共享底座：`src/scheduler.js` 单计时器调度器，福利监测与 `radar-refresh`（默认 60 分钟，15–1440 可配）共用；`/api/caileme/scheduler` 仅 owner，GET 快照 / POST `pause|resume|run`，开关持久化 `<profile>/caileme/scheduler.json`。福利导出附带 compass/radar 两块，导入合并、旧备份兼容、雷达故障降级不拖累福利。
- 客户端：`client.js` 内嵌技术雷达面板（原趋势/热门榜/技术栈/更新中心保持不变）并新增 AI 趋势视图；外层统一外壳 `UnifiedShell` 提供「合并 / 福利 / 技术雷达」，默认合并并记忆选择；合并页自动触发首次福利扫描，展示四个数字、3 个优惠、4 条趋势、4 个热门项目、共享调度控制与导出／导入备份。
- 其他修复：`parseAihotHtml` 跨年「12月27日核实」归到上一年；HN 仅 URL 的 story_text 回退为分数/评论摘要；HTML 十六进制实体解码；备份后仍尊重已隐藏条目。
- 测试与验收：`npm test` 234 项全过；真实 Chrome 隔离宿主验证统一入口、九标签、趋势收藏/隐藏/偏好、强制刷新、技术栈真实 npm 版本、更新中心、调度暂停/恢复/立即刷新、备份导出与导入（修改版/旧版/非法 JSON），无页面报错或异常本地响应。
- 同步更新：`package.json` 0.13.0（新增 `compass`、`extensions/stack-compass/**`、两个 `dshMobileDataServices`）、两个手机 manifest、`locale/*.json` meta、README、PRODUCT、status、AGENTS。
