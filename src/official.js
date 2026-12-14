// 官方活动/免费额度页作为可核验来源。
// 每一页都有一个"稳定文案"模式：匹配到就认为官方规则仍在（verified），
// 顺带把配额片段截出来；非中文页面统一走 DSH 翻译服务再进面板。

import { claimUrl } from './sanitize.js';
import { readPublicText } from './public-http.js';

export const officialSources = [
  {
    id: 'google-ai-studio',
    vendor: 'Google AI Studio',
    url: 'https://aistudio.google.com/docs/pricing',
    claim: 'https://aistudio.google.com/',
    pattern: /Start building free of charge with generous limits/i,
    snippetPattern: /Start building free of charge with generous limits[^.]{0,170}\./,
    cycle: 'other',
  },
  {
    id: 'aliyun-bailian',
    vendor: '阿里云百炼',
    url: 'https://help.aliyun.com/zh/model-studio/new-free-quota',
    claim: 'https://bailian.console.aliyun.com/',
    pattern: /新人专属免费额度/,
    snippetPattern: /当您首次开通阿里云百炼时[^。]{0,80}/,
    cycle: 'new',
  },
  {
    id: 'bigmodel',
    vendor: '智谱开放平台',
    url: 'https://docs.bigmodel.cn/cn/guide/start/model-overview',
    claim: 'https://open.bigmodel.cn/',
    pattern: /免费文本模型/,
    // 页面表格里没有整句，按已核对的页面事实写一条固定说明。
    description: 'GLM-4.7-Flash、GLM-4.5-Flash 等 Flash 文本模型在页面中标注为免费。',
    cycle: 'day',
  },
];

const maxBytes = 512 * 1024;

function htmlToText(raw) {
  return raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

// 取"包含匹配的整句"：以中文句号或英文句点为界，尽量少带导航噪声。
function sentenceAround(text, match, snippetPattern) {
  if (snippetPattern) {
    const exact = snippetPattern.exec(text);
    if (exact) return (exact[1] ?? exact[0]).trim().slice(0, 240);
  }
  const before = Math.max(text.lastIndexOf('。', match.index), text.lastIndexOf('. ', match.index)) + 1;
  if (before > match.index - 400) {
    const afterCandidates = [
      text.indexOf('。', match.index + match[0].length),
      text.indexOf('. ', match.index + match[0].length),
      text.length,
    ].filter(index => index >= 0);
    const end = Math.min(...afterCandidates, match.index + match[0].length + 280) + 1;
    const sentence = text.slice(before, end).trim();
    if (sentence.length <= 240) return sentence;
  }
  const start = Math.max(0, match.index - 40);
  const end = Math.min(text.length, match.index + match[0].length + 160);
  return text.slice(start, end).trim().slice(0, 240);
}

function hasChinese(text) {
  return /[\u4e00-\u9fff]/.test(text);
}

export async function readOfficial({ fetch = globalThis.fetch, now = Date.now, translate = null, sources = officialSources } = {}) {
  const observedAt = new Date(now()).toISOString();
  return Promise.all(sources.map(async source => {
    try {
      const text = htmlToText(await readPublicText(fetch, source.url, { maxBytes }));
      const match = source.pattern.exec(text);
      if (!match) return { source, status: 'rules_changed', observedAt, entries: [] };
      let snippet = source.description ?? sentenceAround(text, match, source.snippetPattern);
      let translated = false;
      if (typeof translate === 'function' && !hasChinese(snippet)) {
        const zh = await translate(snippet);
        if (zh && hasChinese(zh)) { snippet = zh; translated = true; }
      }
      const claim = claimUrl(source.claim) ?? undefined;
      return {
        source, status: 'ok', observedAt,
        entries: [{
          id: `official-${source.id}`,
          catalog: {
            vendor: source.vendor,
            description: snippet,
            cycle: source.cycle,
          },
          officialUrl: source.url,
          ...(claim && { claimUrl: claim }),
          evidenceUrls: [source.url],
          observedAt,
          verificationStatus: 'verified',
          verifiedAt: observedAt,
          ...(translated && { translated: true }),
          eligibilityStatus: 'unknown',
          automationAllowed: 'unknown',
        }],
      };
    } catch {
      return { source, status: 'unavailable', observedAt, entries: [] };
    }
  }));
}