---
name: caileme-checkin-provider
description: "为采了么生成新签到 provider：扫描本机已登录的 App，按安全模板写出用户级 provider 并刷新签到页生效"
---

# 采了么 · 扫描本机已登录 App，生成签到 provider

## 何时用

- 用户在采了么签到页点了「扫描本机已登录的 App」，勾选 App 点了「生成所选 provider」，把提示词贴进了对话。
- 用户说「给采了么加个 XX 的自动签到」「扫描本机已登录的 App 生成签到 provider」「把某 App 也弄成自动签到」。
- 采了么（dsh-caileme）的「签到」页里某服务显示「未检测到本机登录」但用户说已经装了并登录了 → 先跑扫描确认登录态位置，再决定是不是要新写 provider。

## 关键路径

| 东西 | 位置 |
| --- | --- |
| 扫描脚本 | 本技能自带 `scripts/scan.mjs`；采了么插件内也有等价实现 `src/checkin-scan.js` |
| provider 模板 | 本技能自带 `templates/provider.mjs` |
| 用户级 provider 目录（生成物落这里） | `<DSH_HOME>/profiles/desktop/caileme/checkin-providers/<id>.mjs`（其它 profile 同理） |
| 引擎（自动调度/退避/暂停/台账） | 采了么仓库 `src/checkin-engine.js` |
| 内置 provider 参考（Trae / 灵犀 / AStudio） | 采了么仓库 `src/checkin-engine.js`、`src/checkin-providers.js` |
| 参考实现（MIT） | `/tmp/checkin-all/package/lib/providers/*.js`（dsh-checkin-all）；`~/airouter/magpie-ref/internal/provider/*_checkin.go`（magpie、`~/.config/magpie` 的签到结果文件） |
| 仓库 | `/Users/mac/AIOS/dsh-caileme` |

引擎每 5 分钟 tick 一次：北京时间 09:00 之后对今天还没签的服务签一次；失败按 1/2/4/8/16/32 分钟退避、每天最多 6 次；可全局暂停。用户级 provider 按文件 mtime 自动重新加载，写完刷新签到页即可生效（不用重启 DSH、不用改插件源码）。

## 流程

1. **扫描**：若用户已在采了么签到页点过「扫描本机已登录的 App」，直接读结果（`profile/caileme/` 无落盘，可再跑）；否则运行本技能 `scripts/scan.mjs`（或 `src/checkin-scan.js` 的 `scanLoggedInApps()`）。
   - 输出 JSON：`detected`（本机有登录态的服务与证据路径）、`candidates`（还没被覆盖、值得生成 provider 的）、`covered`（已内置的三家）、`magpie`（是否装了 magpie、它已开哪些签到）。
   - 脚本只检查路径是否存在，**不读凭据内容**。
2. **选目标**：用户点名的优先；否则按 `candidates` 顺序来。已内置（trae / lingxi / astudio）或 magpie 已覆盖的不重复生成。
3. **只读探索接口**：
   - 从 evidence 路径看目录结构（`ls` / `find`）；**不要 `cat` 凭据文件**，需要了解结构时只用脚本打印键名或形状，且只读。
   - 参考 checkin-all / magpie 里同服务的实现，优先照它的凭据读取方式与接口路径。
   - 找到：查状态接口（今天签没签、送多少）、领取接口、成功/已签的判据、域名、必要请求头（UA、referer、设备头等）。
4. **生成 provider**：复制模板到 `<profile>/caileme/checkin-providers/<id>.mjs`（id 匹配 `[a-z0-9]{1,32}` 加连字符，不与内置重复），填 `name/unit/url/hint/detect()/checkin()`。
5. **自测（先不碰真实账号）**：
   - detect：`node --input-type=module -e "const m=await import('file:///…/<id>.mjs'); const p=await m.default({home:process.env.HOME}); console.log(await p.detect())"`（临时 `home` 可指向 fixture 目录）；
   - 用 mock fetch + 临时 fixture 写单测：先查后领、已签不 claim、回读确认、回读不到 → unknown；
   - 首次真实运行只做只读的状态查询；**未经用户明确同意不要真的发 claim**；
   - 打开采了么面板 →「签到」→ 应出现新卡片（`采了么自带签到` 区）。
6. **汇报**：新增了哪个 provider、凭据来源（只读）、查/领/回读判据、跑过的测试、哪些没验证（例如真实领取待用户确认）。

## provider 契约

```js
// 默认导出：工厂函数（推荐）或对象
export default function create({ now = Date.now, fetch = globalThis.fetch, home, env = process.env } = {}) {
  return {
    id: 'demo-wool',            // [a-z0-9-]{1,32}，不与 trae/lingxi/astudio 重复
    name: 'Demo 羊毛', unit: '积分', url: 'https://demo.example.dev/', hint: '去哪登录',
    async detect() { return { loggedIn: true, accounts: 1, detail: '本机检测到 1 个账号' }; },
    async checkin() {
      // 1) 读本机登录态（只读、内存里用）
      // 2) 先查今日状态；已签 → { ok:true, outcome:'already', accounts:[…], message }
      // 3) 未签 → 发一次领取 → 回读状态确认
      // 4) 回读不到 → outcome:'unknown'（引擎不当已签，也不重复提交）
      return { ok: true, outcome: 'claimed', credit: 10, accounts: [{ label: '账号 1', outcome: 'claimed', credit: 10, message: '+10' }], message: '账号 1 +10' };
    },
  };
}
```

返回约定：
- `detect()` → `{ loggedIn: boolean, accounts: number, detail: string }`，只做本地检查，不发网络请求。
- `checkin()` → `{ ok, outcome: 'claimed' | 'already' | 'unknown' | 'failed' | 'not_logged_in', credit?, accounts?: [{label,outcome,credit?,message}], message }`；异常直接 throw（引擎按 failed 记账并退避）。

## 硬规则（不可破）

- **凭据只在内存里用一次**：cookie / token / session 不进日志、不进返回值、不写台账、不写回 App 的凭据文件、不续期 refresh token。
- 只连该服务自己的 `https://` 域名；不要发到任何第三方。
- **先查状态再领**；今天已签绝不发 claim；领完必须回读确认；回读不到记 `unknown`，不重复提交（交给引擎退避）。
- 遇到验证码 / 二次验证 / 实名：立即停止，返回失败并提示用户去 App 里手动签；不绕。
- 生成的 provider 是用户级文件（不进插件包）；在用户确认前不要保留。
- 不读别的用户的账号；只用本机已登录的凭据。
- 台账（`profile/caileme/checkin-self.json`）只存结果：签没签、积分、失败原因、账号序号——没有凭据。

## 已知本机登录态速查（截至 2026-12，macOS）

| 服务 | 登录态位置 | 采了么状态 |
| --- | --- | --- |
| Trae CN | `~/Library/Application Support/Trae CN/User/globalStorage/storage.json`（AES 信封）/ `~/.trae[-cn]/cli/auth.json` | 内置 |
| WPS 灵犀 | `~/Library/Application Support/WPS 灵犀/Cookies`（SQLite，`wps_sid`） | 内置 |
| AStudio（星火） | `~/.acode/acode/userdata/astron-session.json` | 内置 |
| Qoder | `~/Library/Application Support/com.qodercn.app.stable/auth.v1.dat`、`com.qoder.app.stable` | 候选 |
| 腾讯 WorkBuddy | `~/Library/Application Support/com.tencent.workbuddy.mac`、`com.workbuddy.workbuddy` | 候选（magpie 可能已覆盖） |
| 豆包 | `~/Library/Application Support/Doubao`、`DoubaoWork` | 候选 |
| ZCode | `~/Library/Application Support/ZCode` | 候选 |
| MiniMax Code | `~/.minimax/auth` | 候选 |
| 百度 DuMate | `~/Library/Application Support/qianfan-desktop-app` | 候选 |
| 华为 CodeArts / TeleAgent / 小浣熊 / AtomCode | 浏览器登录或特定 App 数据 | magpie 已覆盖（结果可在签到页看到） |

magpie 的签到结果（只读）：`~/.config/magpie/plugin-checkin.json`、`<vendor>-checkin.json`、`settings.json` 的 `pluginCheckins`。
