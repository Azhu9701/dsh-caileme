// 羊毛 → 用在哪：把「领到的额度」对到真正吃它的插件和配置项上。
//
// 只做匹配与指路，不碰凭据：键名（如 EXA_API_KEY）来自已装插件源码里的声明，
// 这里是「照着填」，不是「替你填」。装插件走 dshmarket 搜索。

/** 一个渠道可能被多个插件消费；按插件汇总，ref 是它声明的环境变量名。 */
const DSH = 'dshmarket 里搜「{q}」安装';

const TABLE = [
  { match: /(?:^|[\s-])exa(?:[\s-]|$)|exa\.ai/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'EXA_API_KEY', where: '插件设置 → 引擎 Exa' }] },
  { match: /tavily/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'TAVILY_API_KEY', where: '插件设置 → 引擎 Tavily' }] },
  { match: /firecrawl/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'FIRECRAWL_API_KEY', where: '插件设置 → 引擎 Firecrawl' }] },
  { match: /brave/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'BRAVE_API_KEY', where: '插件设置 → 引擎 Brave' }] },
  { match: /perplexity/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'PERPLEXITY_API_KEY', where: '插件设置 → 引擎 Perplexity' }] },
  { match: /jina/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'JINA_API_KEY', where: '插件设置 → 引擎 Jina' }] },
  { match: /you\.com|youcom/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'YOUCOM_API_KEY', where: '插件设置 → 引擎 You.com' }] },
  { match: /parallel/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'PARALLEL_API_KEY', where: '插件设置 → 引擎 Parallel' }] },
  { match: /keenable/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'KEENABLE_API_KEY', where: '插件设置 → 引擎 Keenable' }] },
  { match: /anysearch/i, uses: [{ plugin: 'free search', query: 'free search', ref: 'ANYSEARCH_API_KEY', where: '插件设置 → 引擎 AnySearch' }] },
  {
    match: /google ai studio|gemini|google ai/i,
    uses: [
      { plugin: 'AI 绘图', query: 'AI 绘图 image gen', ref: 'GEMINI_API_KEY', where: '插件设置 → 供应商 Google' },
      { plugin: 'free search', query: 'free search', ref: 'GOOGLE_API_KEY', where: '插件设置 → 引擎 Google' },
    ],
  },
  { match: /智谱|bigmodel|zhipu/i, uses: [{ plugin: 'AI 绘图', query: 'AI 绘图 image gen', ref: 'ZHIPU_API_KEY', where: '插件设置 → 供应商 智谱' }] },
  { match: /百炼|dashscope|bailian/i, uses: [{ plugin: 'AI 绘图', query: 'AI 绘图 image gen', ref: 'DASHSCOPE_API_KEY', where: '插件设置 → 供应商 通义/百炼' }] },
  { match: /火山|方舟|ark|豆包|doubao/i, uses: [{ plugin: 'AI 绘图', query: 'AI 绘图 image gen', ref: 'ARK_API_KEY', where: '插件设置 → 供应商 火山方舟' }] },
  { match: /grok|x\.ai|xai/i, uses: [{ plugin: 'AI 绘图', query: 'AI 绘图 image gen', ref: 'XAI_API_KEY', where: '插件设置 → 供应商 xAI（也可用 grok-sub 订阅档）' }] },
  { match: /硅基流动|siliconflow/i, uses: [{ plugin: 'free search（重排）', query: 'free search', ref: 'SILICONFLOW_RERANK_API_KEY', where: '插件设置 → 重排模型' }] },
  {
    // OpenRouter / Cloudflare / Cloudflare Workers AI：都是 OpenAI 兼容端点，直接进模型设置。
    match: /openrouter|cloudflare/i,
    uses: [{ plugin: '模型设置', query: 'mcp openai', ref: 'OPENAI_API_KEY', where: '设置 → 模型 → 添加 OpenAI 兼容（Base URL 用该站 /v1）' }],
  },
  { match: /中转|newapi|relay|api\./i, uses: [{ plugin: '模型设置', query: 'mcp openai', ref: 'OPENAI_API_KEY', where: '设置 → 模型 → 添加 OpenAI 兼容（Base URL 填站点 /v1）' }] },
];

/**
 * 某个渠道能喂给谁。没有匹配返回空数组 —— 宁可不提示，也不给错指引。
 * 文案里的 {q} 会替换成市场搜索词。
 */
export function usesFor(opportunity) {
  const haystack = [opportunity?.id, opportunity?.catalog?.vendor, opportunity?.catalog?.description]
    .filter(Boolean).join(' ');
  const seen = new Set();
  const uses = [];
  for (const rule of TABLE) {
    if (!rule.match.test(haystack)) continue;
    for (const use of rule.uses) {
      const key = `${use.plugin}|${use.ref}`;
      if (seen.has(key)) continue;
      seen.add(key);
      uses.push({ plugin: use.plugin, ref: use.ref, where: use.where, install: DSH.replace('{q}', use.query) });
    }
    if (uses.length >= 2) break;
  }
  return uses.slice(0, 2);
}