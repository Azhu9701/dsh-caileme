const announcementUrl = 'https://www.siliconflow.cn/developer-talk/od7wj9rr23p95uhihmhrombp';
const consoleUrl = 'https://cloud.siliconflow.cn/';
const offerId = 'siliconflow-cn-verified';
const claimPeriod = '2026-referral-program';
const amountMinor = 1600;
// The announcement ends on December 31 and does not specify an exact hour.
const stopRecommendingAt = Date.parse('2026-12-31T00:00:00+08:00');

const expectedRules = [
  '新计划即日启动，持续至2026年12月31日',
  '完成实名认证后，进入活动中心，并在认证专享礼页面领取1张16元通用代金券',
  '活动中心→认证专享礼→点击领取代金券',
  '自代金券获得之日起180天内有效',
];

export async function siliconFlowPlan({ now = Date.now, fetch = globalThis.fetch } = {}) {
  const base = {
    offerId,
    claimPeriod,
    officialRuleUrl: announcementUrl,
    consoleUrl,
    eligibility: 'unknown',
  };
  let ruleStatus = 'campaign_date_needs_review';
  if (now() < stopRecommendingAt) {
    try {
      const html = await readPublicText(fetch, announcementUrl);
      const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] ?? '';
      const text = article.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
        .replace(/<[^>]*>|\s/g, '');
      ruleStatus = expectedRules.every(rule => text.includes(rule)) ? 'matched' : 'rules_changed';
    } catch {
      ruleStatus = 'unavailable';
    }
  }
  const checkedAt = now();
  if (checkedAt >= stopRecommendingAt) ruleStatus = 'campaign_date_needs_review';
  if (ruleStatus !== 'matched') {
    return {
      ...base, ruleStatus, status: 'check_campaign_status', generatedAt: new Date(checkedAt).toISOString(),
      steps: ['请打开官方活动公告与控制台，人工核对是否仍可领取。'],
    };
  }
  return {
    ...base,
    ruleStatus,
    status: 'manual_action_required',
    verifiedAt: new Date(checkedAt).toISOString(),
    offer: { amountMinor, currency: 'CNY', validForDays: 180, publishedEndDate: '2026-12-31' },
    steps: [
      '在硅基流动国内站同一账号下，先查看「账户管理 → 余额充值 → 代金券」，确认是否已有认证专享礼。已领时跳过领取，只核对既有券。',
      '由用户登录并完成必要的实名认证。活动仍有效、用户符合资格且没有已领取记录时，由用户在「活动中心 → 认证专享礼」点击领取。',
      '回到独立的代金券列表，确认同一账号新增一张来自认证专享礼的 ¥16 券，并记录到账、有效期和券状态。点击结果不明时，先查列表，不重复点击。',
      '到账核对后，用领券的同一国内站账号创建 API Key，在 Magpie 的 SiliconFlow 预设里保存。',
      '用该来源的实际 providerId 运行 caileme_siliconflow_magpie 检查模型目录。模型实际调用单独验收。',
    ],
  };
}
import { readPublicText } from './public-http.js';
