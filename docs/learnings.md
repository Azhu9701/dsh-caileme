# 采了么 · 同类插件调研与可借鉴点

> 只读调研，未改任何他人代码，本文是唯一产出。调研日期：2026-12-19。
> 范围：本机 profile 已装插件 `dsh-stack-compass`、`dsh-nearby`、`dshmarket`（即 dsh-market）、`@marsken/dsh-studio`、`dsh-design-studio`、`@local/dsh-session-switcher`、`@michengai/dsh-im-connect`、`dsh-rewind-plugin`（另扫 `dsh-better-sidebar` 做分发参照），加采了么自身基线（`~/AIOS/dsh-caileme`，安装版 0.8.7）。
> 方法：只用 read/grep/glob 读源码与 README；行号以本次读到的版本为准，后续版本可能漂移，以文件+行为为准。

## 一句话结论：当前最缺的 3 件事

1. **「扫到羊毛」→「用户知道」的提醒闭环**。每日监测在后台跑（`src/welfare.js:88` 按 1h/24h 重排），但结果只有打开面板才可见：面板入口只注册了 label（`client.js:1212-1214`），全仓没有任何 Notification/角标/toast 实现（grep 全仓仅命中卡片上的 `cm-badge` 标签样式）。同类里 dshmarket 的「后台检查＋宿主图标小圆点＋已看去重」是现成范式。
2. **面板请求没有超时与取消兜底**。`run()`（`client.js:1068-1108`）只有并发锁和卸载时 abort，没有请求超时；服务端单个来源有 8s 超时（`src/public-http.js:12`），但一次 `scan` 是多来源聚合，宿主侧一旦卡住，busy 永久为真、整个面板锁死直到刷新。同类插件全部有 abort/超时/手动重试三件套（stack-compass `useRead`、邻座 `usePoll`、设计工作台「首帧超时给手动重试」）。
3. **更新提示是死代码、README 一张图都没有**。`src/updates.js` 每天查 npm、snapshot 里带 `update`（`src/welfare.js:31`），但 `outdated`/`outdatedHint` 文案（`client.js:120,174`）和 `.cm-update` 样式（`client.js:264-266`）从未被渲染——用户完全看不到版本提示。同时 `README.md` 全文零图片，而 4 张市场图就在 `assets/market/` 且 `screenshots.json` 已登记。对一个以「成为生态最受欢迎插件」为目标的产品，这两处是成本最低、杠杆最大的缺口。

## 采了么现状基线（先对齐，避免重复建议）

已经做对的（有证据，下面建议不再重复）：

- 信息密度：搜索＋周期分组＋类目筛选＋只看可领/高性价比＋双排序切换（`client.js:813-868`）。
- 批量节奏：「今日领取」逐个走的领取向导，带进度和退出（`client.js:966-1009`）。
- 持久化与安全：台账原子写（临时文件+fsync+rename+0600，`src/ledger.js:182-194`）、写前写后双重校验、损坏检测；接口有 owner 鉴权与 Origin 校验（`src/host-routes.js:52-97`）。
- 失败重试：来源失败按 1h 重排、扫描失败降级为 `monitor_error`（`src/welfare.js:88,100`）；面板可见时补拉、失败退避重试 3 次（`client.js:1128-1149`）。
- 宿主复用：翻译走 `ctx.translator`＋哈希缓存（`src/translate.js`），locale 注册走宿主服务，深色跟随 `body[data-ds-dark-theme]`（`client.js:265,286`）。
- 分发：`screenshots.json` 已登记 4 图（雷达/深色/手机/手机深色），locale meta 已写简介。
- 无障碍：`role=alert/status/switch`、`aria-pressed/aria-expanded`、撤销确认的焦点管理（`client.js:878-931`）。

## 一张表：插件 | 值得学的一招 | 证据 | 采了么可怎么用

| 插件 | 值得学的一招 | 证据（文件:行或行为） | 采了么可怎么用 |
|---|---|---|---|
| dshmarket | 后台更新检查＋宿主图标角标＋「已看版本」去重，**默认关闭**、按周期 6h/12h/3d/7d | `README.zh.md:155`（30s 后开始查、宿主 Plugins 图标小圆点、进入后消失、浏览器存储记住已看版本） | 每日监测扫到「新可领渠道」时给面板入口角标＋「较上次新增 N 条」横幅；已看状态存 profile，本次进程内去重 |
| dshmarket | 「本次不再提醒」≠「关闭」，重启后提醒回来 | `README.zh.md:153` | 任何横幅类提醒都配「本次不再提醒」，不提供一刀切静音默认值 |
| dshmarket | 更新接口区分「checked 分母」与「updatable」：角标必须能区分「没查过」和「没有新版」 | `UPDATE-API-V1.md:46,53-60` | 采了么 update check 已有数据（`snapshot.update`），渲染时同样区分「还没查」和「已是最新」，避免空白被误读 |
| dshmarket | 备份/恢复：可读 JSON、恢复=合并、写入前校验、失败自动回滚 | `README.zh.md:152`；`lib/backup.js:15-16`（格式与 2MB 上限）、`:254 restoreProfileBackup` | 台账/邀请码导出导入（本地文件即可），导入按 schema 版本校验、逐条报告 |
| dshmarket | 版本号常显＋一键导出脱敏日志（home 路径与密钥形状打码） | `README.zh.md:162` | 标题旁常显版本号；「复制诊断信息」聚合版本、来源状态、最近扫描时间，方便 issue 排查 |
| stack-compass | 更新门禁 preflight→token→apply：TTL 300s、token 在第一个 await 前消费防双击、备份 .bak、写后读回核对 | `updates.js:719,730,772,781-783,679` | 「记录到账/记录用量」等写操作照搬「确认后凭据一次性消费＋读回核对」的思路（现 ledger 原子写已覆盖一半） |
| stack-compass | `useRead`：AbortController＋键控返回，旧请求不得覆盖新结果 | `client.js:94` | `run()` 加请求超时＋序号，切 tab/重扫时旧响应丢弃 |
| stack-compass | 视图密度偏好进 localStorage，读写都 try/catch | `client.js:24,1084,1143` | tab/筛选/排序记忆化，存储不可用时静默降级 |
| stack-compass | 空态带动作：「确认项目后查看…＋选择项目」「当前筛选下没有组件」 | `client.js:1112,1140,1240` | 「全部来源失败/首次打开」空态给解释＋一个主按钮，而不是 0 渠道静默 |
| stack-compass | 复用宿主 LLM 前先探测，无模型时明示「不可用」不静默降级 | `ai.js:39-41 llmAvailable`；README「没有可用模型时明确提示」 | 未来任何 AI 增值（解读券规则）先 `llmAvailable` 探测，UI 明示 |
| @marsken/dsh-studio | toast 接官方 Toaster（limit 3、TTL 3200ms），不可用回落本地实现；并解释了为何必须常驻挂载 | `client.src.js:173-240` | 操作成功反馈从「行内 status」升级为 toast（宿主组件可用则复用），失败仍走 `role=alert` 行内 |
| @marsken/dsh-studio | localStorage 读写包 try/catch（隐私模式） | `client.src.js:248-256` | 同上，UI 偏好存储统一包一层 |
| @marsken/dsh-studio | ⌘K/Ctrl+K 全局搜索并**跳到那一条** | `client.src.js:1617-1622` | P2：渠道量上去后做快捷搜索跳转 |
| dsh-design-studio | 首帧超时不再骨架屏到底，给手动重试；CSP 拦截时解释原因＋「在浏览器打开」兜底 | `README.md:116-117`（v2.8.12/13） | 手机扩展请求失败时给「原因＋替代路径」，不只剩转圈 |
| dsh-design-studio | 空首页重做成「叠纸插画＋一个新建主按钮」 | `README.md:113`（v2.10.0） | 无扫描结果时收敛为「一张插画＋一个主按钮」，与现有 hero 统一 |
| dsh-design-studio | 素材市场信任模型：目录签名＋逐文件 sha256＋**断网用缓存**；下架名单存独立状态文件，清缓存不复活 | `lib/gallery/market.js:1-11,93,451` | 聚合清单落 profile 缓存，断网/全源失败时展示上次数据＋标注「数据时间」，来源状态照旧披露 |
| dsh-nearby | `Empty` 空态组件：图＋标题＋说明＋动作插槽 | `client.js:1090-1096`；文案见 `client.js:269,423-424`（「收件箱还是空的」「还没有资料＋添加提示」） | 抽一个通用空态组件，雷达/记录/邀请码三处复用 |
| dsh-nearby | toast 定位用宿主 clearance 变量避让顶栏 | `client.js:845-849` | 若做 toast，位置计算抄这条 |
| dsh-nearby | 分发物料：封面图＋demo.gif＋86 秒介绍视频＋带字幕截图＋深浅色赞助位 | `README.md:9-17,64-76` | 补 1 个 30–60s 演示 GIF（录「扫描→筛选→一键过一遍」），README 首屏即图 |
| @michengai/dsh-im-connect | 发送退避表 0/1s/3s/8s/20s；「送达未知」语义＋`/delivery retry` 由用户决定补发，不自动重试 | `src/engine/gateway.ts:52,110,708-720` | 「领取结果不明先查券，不重复点击」的产品化：跳转回来后先显示「先核对券面再记一笔」，不给自动重试按钮 |
| @michengai/dsh-im-connect | 账号设置迁移 `migrateAccountSettings()`（旧字段搬进新结构） | `src/manager.ts:337` | 台账 schema 演进时带版本迁移函数，老 state.json 直接升级 |
| dsh-rewind-plugin | 快照 100/会话＋自动清理**默认关**＋配置进插件配置卡 | `README.zh.md:71,73,75,89` | 台账导出可保留最近 N 份备份；任何自动清理类默认关闭 |
| dsh-rewind-plugin | 还原安全：路径消毒、跳过符号/硬链接、逐文件失败不中止、原子写、崩溃后可重跑收敛 | `README.zh.md:120-124` | 导入台账时逐条校验、单条失败不中止、全量报告 |
| @local/dsh-session-switcher | ⌘K 浮层：最近/按项目分组、即时搜索、↑↓/Enter/Esc、空态「没有匹配的会话」 | `client.js:151-162,166-183,222-238` | P2 模板：键盘优先的浮层交互 |
| @local/dsh-session-switcher | 侧栏 footer 放常驻入口按钮，提升可发现性 | `client.js:255-262` | 采了么入口已有 label；可考虑在 label 或提示中带「今日还可领 N 条」 |

## 分优先级的落地建议

### P0 立即可做（每条 ≤1 天，收益/成本比最高）

| # | 建议 | 预期收益 | 成本 |
|---|---|---|---|
| P0-1 | **接上更新提示**：渲染 `snapshot.update.outdated`，复用已有 `outdated`/`outdatedHint` 文案与 `.cm-update` 样式；标题旁常显当前版本号；区分「没查过/已是最新/有新版」 | 老用户从「永远不知道有新版」变为「打开即见」；装新版是留存的前提 | ~1h 代码＋1 条界面合同测试 |
| P0-2 | **README 补图**：首屏放 1 张主截图（雷达）＋今日领取＋深色＋手机共 3-4 张，加「三步上手」；图片已在 `assets/market/`，只差嵌入 | 市场页/GitHub 第一印象；直接影响「最受欢迎」目标的转化 | ~1h |
| P0-3 | **run() 加超时与取消**：`AbortSignal.timeout(20s)`＋序号防乱序；超时/网络失败文案分开，超时后允许再次点击重发 | 消灭「面板永久 busy」这一类最伤口碑的故障 | ~半天＋用例 |
| P0-4 | **离线/全源失败空态**：来源全失败或无数据时，hero 显示「上次成功扫描时间＋重试」；有缓存则先展示缓存并标注时间（清单本就落了 `state.json.lastScan`） | 断网时不再呈现「0 渠道」的假象；离线降级成为默认行为 | ~半天 |

### P1 需要设计（1–3 天/条）

| # | 建议 | 预期收益 | 成本 |
|---|---|---|---|
| P1-1 | **新羊毛提醒闭环**：监测扫到「新增可领渠道/新人券临近截止」时：①宿主支持则在面板入口加角标（dshmarket 已证明宿主有此类能力，先做能力探测）；②不支持则打开面板时顶部横幅「较上次新增 N 条」。已看状态存 profile；默认开、可关、「本次不再提醒」 | 把被动雷达变主动提醒，这是「羊毛」类产品留存的核心 | 2–3 天（含能力探测与去重） |
| P1-2 | **台账导出/导入**：JSON 导出（带 schema 版本）、导入逐条校验＋计数报告、失败不中止；不做云同步 | 换机/重装不丢台账与邀请码；与隐私边界一致（文件本就在本机 0600） | 1 天 |
| P1-3 | **操作反馈分层**：成功动作用 toast（宿主组件可用则复用，参考 dsh-studio 的降级写法），失败仍走 `role=alert` 行内 | 长任务与批量操作不再「无反馈」 | 1 天 |
| P1-4 | **UI 偏好持久化**：tab/筛选/排序/密度进 localStorage（try/catch 包裹），不进台账 | 回访用户少点几次 | 半天 |
| P1-5 | **设置卡片**：每日监测开关与周期搬进插件配置卡（`cordis.patch.yml` 已有 `config: {}` 挂点），面板内同步显示状态 | 符合宿主插件规范；面板保持聚焦 | 1 天 |

### P2 观望（条件成熟再做）

| # | 建议 | 触发条件 |
|---|---|---|
| P2-1 | ⌘K 快捷搜索浮层 | 渠道量明显增长、桌面端反馈有需求 |
| P2-2 | 「常用渠道」按本机使用频次置顶（邻座插件气泡同思路） | 邀请码/打卡数据积累后 |
| P2-3 | 与 IM 助理（@michengai/dsh-im-connect）打通的每日摘要：仅当用户已装且主动开启时，把「公开福利摘要」推到 IM；**绝不推送台账与密钥** | 跨插件集成有真实用户呼声后；强价值但强边界 |
| P2-4 | AI 解读券规则/推荐（先 `llmAvailable` 探测，无模型明示） | 确认对「领不领」决策有增量，再上 |
| P2-5 | 评论/评分（GitHub Discussions/giscus 之类） | 有基础设施与维护意愿后；现阶段 README+issues 足够 |

## 不建议照搬的点及原因

1. **dshmarket 的热禁用/重启助手/诊断页**——那是插件市场才有的职责（改宿主进程与补丁层）。采了么不改宿主，做这些只引入风险与维护负担；只借它的「提醒语义」。
2. **dshmarket 的 AI 搜索/AI 猜你喜欢**——「按回车才花 token、没配模型给指路」的克制值得学，但把 289 条结构化清单交给 LLM 排序没有增量收益：搜索/排序是确定性任务，已有字段够用。别为 AI 而 AI。
3. **design-studio 的签名目录/无头浏览器/画布体系**——复杂度远超需要。采了么只借「断网用缓存＋标注数据时间」一条，不引入签名与镜像体系（数据源是公开页面，不是代码分发）。
4. **邻座的房间/二维码/tunnel**——不同产品形态，无迁移价值。
5. **im-connect 的九渠道自建网关**——不该复刻。需要推送时优先复用宿主通知或已有 IM 助理，不要自建第二个通道。
6. **「一键领取全部」式自动化**——福利雷达与「今日领取」仍由本人在官网操作、不自动注册、不代点。桌面自带签到是另一条路径：只对已登录 App 的每日签到向官方域名发请求，不代点官网领券页。今天领取的「逐个走、本人点」节奏是对的，不要改成自动点击或代填表单；同样不要引入「自动重试领取」。
7. **巨型 client bundle 与构建链**（dshmarket client 约 1.4MB、多主题打包）——采了么 99KB 单文件无依赖是对的，别为小功能引入打包器。
8. **README 顶部大段赞助商堆叠**（dshmarket sponsors）——适度即可，不能淹没产品信息；采了么的支持位（GitHub/打赏）放在面板工具行与 README 尾部是合适的。
9. **默认开启的一切主动行为**——dshmarket 后台检查默认关、rewind 自动清理默认关。采了么的每日监测目前默认关是对的，保持；提醒类功能可以默认开但必须易关、可「本次不再提醒」。

## 附：本次调研的插件与版本

| 插件 | 版本/备注 | 主要观察面 |
|---|---|---|
| dshmarket | npm `dshmarket`（本机安装版） | 市场/分发/更新/备份/诊断 |
| dsh-nearby | 0.12.18 | 空态组件/toast/分发物料/访客页 |
| dsh-stack-compass | 本地开发链接（AIOS/plugins） | 更新门禁/翻译复用/密度偏好/空态 |
| @marsken/dsh-studio | — | toast 分层/⌘K/乐观锁/键盘激活 |
| dsh-design-studio | — | 超时兜底/空首页重设计/素材信任模型 |
| @local/dsh-session-switcher | 0.1.0 本地 | ⌘K 浮层/分组/键盘导航 |
| @michengai/dsh-im-connect | — | 退避重试/送达未知/设置迁移 |
| dsh-rewind-plugin | — | 快照与还原安全/配置卡/默认关 |
| dsh-better-sidebar | — | README 信息架构与截图组织（仅参照） |
| dsh-caileme（基线） | 0.8.7（安装版） | 全维度对照 |
