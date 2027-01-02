# 采了么开发约定

- 先阅读 `PRODUCT.md` 和目标版本的 DSH SDK。优先复用 DSH、模真真、SIWNA 与 Magpie 的现有接口。
- 公开候选、官方规则、用户资格、实际到账及用量分别保留证据。目录和页面成功提示都不能代替到账回读。
- 账号外部状态修改只在明确、有效、可撤销的用户授权内执行。测试使用隔离 profile。不要写入生产配置、凭据或账务。
- 运行 `npm run check`、`npm test` 和 `npm pack --dry-run`。涉及宿主行为时补做目标版本的隔离验收。

- 新增外部来源先看 `robots.txt`：明确 `Disallow` 的接口不接、不绕过；改用允许的页面时只作线索并注明未核实。
- 更新简介/功能时同步 README、`package.json` description、`locale/*.json` meta、`extensions/caileme/manifest.json` 的 purpose/description 里的渠道数与功能描述。
- 技术雷达（`compass/`）源出 dsh-stack-compass，数据目录保持独立（`<profile>/caileme` vs `PROJECT_OPS_STATE_DIR`/`~/.dsh/project-ops`）；改动共享调度与备份时，同时跑 `compass/test/` 与根 `npm test`，并保持旧版不含 `compass/radar` 的备份可导入。
- 更新简介/功能时同步 README 的入口视图、工具数量与测试数量，以及 `extensions/stack-compass/manifest.json` 的版本与 purpose/description。
