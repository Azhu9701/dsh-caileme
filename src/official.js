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
  {
    id: 'aliyun-free-trial',
    vendor: '阿里云免费试用',
    url: 'https://free.aliyun.com/',
    claim: 'https://free.aliyun.com/',
    pattern: /免费试用/,
    description: '阿里云免费试用中心：多款云产品提供免费试用，具体产品、时长与资格以页面为准。',
    cycle: 'new',
  },
  {
    id: 'tencent-cloud-free',
    vendor: '腾讯云免费体验',
    url: 'https://cloud.tencent.com/act/pro/free',
    claim: 'https://cloud.tencent.com/act/pro/free',
    pattern: /免费体验/,
    description: '腾讯云免费体验：多款云产品可申请免费体验，具体选项与时长以页面为准。',
    cycle: 'new',
  },
  {
    id: 'huaweicloud-free',
    vendor: '华为云免费试用',
    url: 'https://activity.huaweicloud.com/free_test/index.html',
    claim: 'https://activity.huaweicloud.com/free_test/index.html',
    pattern: /免费试用/,
    description: '华为云免费试用：云产品免费试用活动，具体资格与额度以页面为准。',
    cycle: 'new',
  },
  {
    id: 'aws-free-tier',
    vendor: 'AWS Free Tier',
    url: 'https://aws.amazon.com/free/',
    claim: 'https://aws.amazon.com/free/',
    pattern: /Free Tier/i,
    description: 'AWS Free Tier：提供多种云服务的免费额度，资格与期限以页面为准。',
    cycle: 'new',
  },
  {
    id: 'oracle-always-free',
    vendor: 'Oracle Cloud Always Free',
    url: 'https://www.oracle.com/cloud/free/',
    claim: 'https://www.oracle.com/cloud/free/',
    pattern: /always free/i,
    description: 'Oracle Cloud Always Free：提供长期免费的云资源，具体规格与资格以页面为准。',
    cycle: 'other',
  },
  {
    id: 'google-cloud-free',
    vendor: 'Google Cloud 新用户额度',
    url: 'https://docs.cloud.google.com/free/docs/free-cloud-features',
    claim: 'https://cloud.google.com/free',
    pattern: /\$300/,
    description: 'Google Cloud：新用户可领 $300 试用金，另有 Always Free 资源；资格与期限以页面为准。',
    cycle: 'new',
  },
  {
    id: 'azure-free',
    vendor: 'Azure 免费服务',
    url: 'https://azure.microsoft.com/en-us/pricing/free-services/',
    claim: 'https://azure.microsoft.com/free/',
    pattern: /free for 12 months to new/i,
    description: 'Azure 免费账户：一批服务每月有免费额度，部分对新用户免费 12 个月；资格与规格以页面为准。',
    cycle: 'new',
  },
  {
    id: 'modal-free',
    vendor: 'Modal',
    url: 'https://modal.com/pricing',
    claim: 'https://modal.com/',
    pattern: /\$30\/month in free compute|\$30 of compute/i,
    description: 'Modal：每月送 $30 免费算力（含 GPU/CPU/内存），超出后按量付费。',
    cycle: 'month',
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

// 官方页偶尔会瞬断（TLS/DNS 抖动），失败重试一次再判定 unavailable。
async function readText(fetch, url) {
  try {
    return await readPublicText(fetch, url, { maxBytes });
  } catch {
    await new Promise(resolve => setTimeout(resolve, 250));
    return readPublicText(fetch, url, { maxBytes });
  }
}

export async function readOfficial({ fetch = globalThis.fetch, now = Date.now, translate = null, sources = officialSources } = {}) {
  const observedAt = new Date(now()).toISOString();
  return Promise.all(sources.map(async source => {
    try {
      const text = htmlToText(await readText(fetch, source.url));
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