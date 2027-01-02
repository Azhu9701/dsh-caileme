// 技术雷达域的备份读写：只带可迁移的个人数据，不带缓存与仓库克隆。
//
// 导出块（附在采了么备份 JSON 里）：
//   compass: { project, adapters }       已确认的项目选择 + 用户自定义生态适配器
//   radar:   { prefs, saved, hidden }    关注主题/关键词 + 收藏 + 不感兴趣
// 不包含：trends.json（可重新采集）、translations.json（缓存）、趋势快照、~/.dsh/project-ops/repos 克隆。

import { stat } from 'node:fs/promises';
import path from 'node:path';
import { readState, writeState } from './project.js';
import { loadUserAdapters, saveUserAdapter } from './ai-discover.js';
import { normalizePrefs, readPrefs, savePrefs, readFeedback, mergeFeedback } from './trends.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

export async function exportRadarDomain() {
  const [state, adapters, prefs, feedback] = await Promise.all([
    readState().catch(() => ({ project: null })),
    loadUserAdapters().catch(() => []),
    readPrefs(),
    readFeedback(),
  ]);
  return {
    compass: {
      project: validProject(state.project) ? state.project : null,
      adapters,
    },
    radar: {
      prefs,
      saved: feedback.saved.slice(0, 200),
      hidden: feedback.hidden.slice(0, 500),
    },
  };
}

function validProject(project) {
  return !!project && typeof project === 'object'
    && typeof project.kind === 'string' && ['local', 'remote'].includes(project.kind)
    && typeof project.name === 'string' && project.name.length > 0 && project.name.length <= 120
    && typeof project.path === 'string' && path.isAbsolute(project.path)
    && typeof project.confirmedAt === 'string' && ISO.test(project.confirmedAt);
}

/**
 * 导入技术雷达域：
 * - 适配器逐条校验合并（同 id 覆盖），坏条目跳过计数；
 * - 关注主题取并集（已停用主题取并集，额外关键词取并集，封顶 20）；
 * - 收藏/隐藏按 id 取并集；
 * - 项目选择只在本机尚无选择、且备份里的本地目录确实存在时恢复，绝不覆盖或自动克隆/扫描。
 */
export async function importRadarDomain(blocks) {
  const compass = blocks?.compass && typeof blocks.compass === 'object' ? blocks.compass : {};
  const radar = blocks?.radar && typeof blocks.radar === 'object' ? blocks.radar : {};
  const counts = {
    adapters: 0, adaptersSkipped: 0, project: 'none', prefs: 0, saved: 0, savedSkipped: 0, hidden: 0, hiddenSkipped: 0,
  };

  for (const adapter of Array.isArray(compass.adapters) ? compass.adapters.slice(0, 100) : []) {
    try {
      const saved = await saveUserAdapter(adapter);
      if (saved?.adapter) counts.adapters += 1;
      else counts.adaptersSkipped += 1;
    } catch {
      counts.adaptersSkipped += 1;
    }
  }

  if (validProject(compass.project)) {
    const current = await readState().catch(() => ({ project: null }));
    if (current.project) {
      counts.project = 'kept-local';
    } else {
      try {
        const info = await stat(compass.project.path);
        if (info.isDirectory()) {
          await writeState({ ...compass.project, restoredFromBackupAt: new Date().toISOString() });
          counts.project = 'restored';
        } else {
          counts.project = 'skipped';
        }
      } catch {
        counts.project = 'skipped';
      }
    }
  }

  const incomingPrefs = normalizePrefs(radar.prefs);
  if (incomingPrefs.disabledTopics.length || incomingPrefs.extraKeywords.length) {
    const current = await readPrefs();
    const merged = normalizePrefs({
      disabledTopics: [...new Set([...current.disabledTopics, ...incomingPrefs.disabledTopics])],
      extraKeywords: [...current.extraKeywords, ...incomingPrefs.extraKeywords].slice(0, 20),
    });
    await savePrefs(merged);
    counts.prefs = merged.disabledTopics.length + merged.extraKeywords.length;
  }

  const feedback = await mergeFeedback({ saved: radar.saved, hidden: radar.hidden });
  counts.saved = feedback.savedAdded;
  counts.savedSkipped = feedback.savedSkipped;
  counts.hidden = feedback.hiddenAdded;
  counts.hiddenSkipped = feedback.hiddenSkipped;
  return counts;
}
