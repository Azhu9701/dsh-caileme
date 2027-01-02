# 技术罗盘（dsh-stack-compass）并入说明

本目录的模块原样取自 [Azhu9701/dsh-stack-compass](https://github.com/Azhu9701/dsh-stack-compass) v1.8.0（commit `ad8cdab`，MIT，Copyright (c) 2026 AIMAN contributors），再作为「技术雷达」域并入采了么（dsh-caileme）。

- 原插件入口 `index.js` 现在由采了么的根 `index.js` 调用：`registerCompass(webCtx, compassConfig, { scheduler })`；路由仍挂在 `/project-ops/*`，手机扩展与既有客户端保持兼容。
- 原插件的本地数据目录不变：`PROJECT_OPS_STATE_DIR` 或 `~/.dsh/project-ops`（已确认项目、远程仓库缓存、热门榜快照、翻译缓存、用户适配器）。趋势雷达的数据在其下的 `radar/`。
- 采了么的福利数据仍在 `<profile>/caileme/`，与技术雷达各自独立；两边只共享定时调度（`src/scheduler.js`）和备份封套（导出/导入时各带各的块）。
- 新增文件：`trends.js`（AI／技术趋势采集与相关度打分）、`radar-backup.js`（技术雷达域的备份读写）。其余文件除入口路由接入和 `host.js` 导出外保持上游原样，后续同步上游时可直接比对。
