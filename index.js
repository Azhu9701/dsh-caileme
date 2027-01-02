import { isAbsolute, join } from 'node:path';
import { registerWelfareRoutes, registerSchedulerRoutes as registerSchedulerRoute } from './src/host-routes.js';
import { createLedger } from './src/ledger.js';
import { createRadar, forAgent } from './src/radar.js';
import { checkSiliconFlowMagpie } from './src/magpie.js';
import { siliconFlowPlan } from './src/siliconflow.js';
import { createTranslator } from './src/translate.js';
import { createReferrals } from './src/referrals.js';
import { createClaims } from './src/claims.js';
import { createUpdateCheck } from './src/updates.js';
import { readMagpieCheckin } from './src/checkin.js';
import { createCheckinEngine } from './src/checkin-engine.js';
import { scanLoggedInApps } from './src/checkin-scan.js';
import { xSourcesSnapshot } from './src/x-sources.js';
import { createSiteLeads } from './src/site-leads.js';
import { createRequire } from 'node:module';
const pkg = createRequire(import.meta.url)('./package.json');
import { createWelfare } from './src/welfare.js';
import { createScheduler } from './src/scheduler.js';
import { registerCompass } from './compass/index.js';
import { feedTrends } from './compass/trends.js';
import { exportRadarDomain, importRadarDomain } from './compass/radar-backup.js';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';

export const name = 'dsh-caileme';
export const inject = { tools: true, profileContext: false };

export function apply(ctx, config = {}) {
  const version = pkg.version;
  const siteLeads = createSiteLeads();
  const profileDir = ctx.get('profileContext')?.dir;
  // 技术雷达域的配置沿用 dsh-stack-compass 的字段（roots / allowedHosts / stack / ai / trends），放在 caileme 的 compass 下。
  const compassConfig = config && typeof config === 'object' && config.compass && typeof config.compass === 'object' ? config.compass : {};
  const schedulerFile = typeof profileDir === 'string' && isAbsolute(profileDir) ? join(profileDir, 'caileme', 'scheduler.json') : undefined;
  const schedulerStore = schedulerFile ? {
    async load() { try { return JSON.parse(await readFile(schedulerFile, 'utf8')); } catch { return null; } },
    async save(state) {
      await mkdir(dirname(schedulerFile), { recursive: true, mode: 0o700 });
      const tmp = `${schedulerFile}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
      await rename(tmp, schedulerFile);
    },
  } : undefined;
  // 福利监测（经 createClock 接入）与技术雷达刷新共用一个调度器和同一份 enabled 偏好。
  const scheduler = createScheduler({ store: schedulerStore });
  const translate = createTranslator({
    ctx,
    cacheFile: typeof profileDir === 'string' && isAbsolute(profileDir) ? join(profileDir, 'caileme', 'translations.json') : undefined,
  });
  const radar = createRadar({ translate });
  const checkinProvidersDir = typeof profileDir === 'string' && isAbsolute(profileDir) ? join(profileDir, 'caileme', 'checkin-providers') : undefined;
  const selfCheckin = typeof profileDir === 'string' && isAbsolute(profileDir)
    ? createCheckinEngine({ file: join(profileDir, 'caileme', 'checkin-self.json'), providersDir: checkinProvidersDir, ...(process.env.CAILEME_TRAE_HOME ? { home: process.env.CAILEME_TRAE_HOME } : {}) })
    : undefined;
  const welfare = typeof profileDir === 'string' && isAbsolute(profileDir) ? createWelfare({
    ledger: createLedger({ file: join(profileDir, 'caileme', 'state.json') }),
    radar,
    plan: siliconFlowPlan,
    checkResource: checkSiliconFlowMagpie,
    referrals: createReferrals({ file: join(profileDir, 'caileme', 'referrals.json') }),
    claims: createClaims({ file: join(profileDir, 'caileme', 'claims.json') }),
    checkin: () => readMagpieCheckin(process.env.CAILEME_MAGPIE_DIR ? { configDir: process.env.CAILEME_MAGPIE_DIR } : undefined),
    selfCheckin,
    xSources: async () => ({ ...(await xSourcesSnapshot(join(profileDir, 'caileme', 'x-feed.json'))), leads: await siteLeads.read() }),
    checkinScan: () => scanLoggedInApps({
      ...(process.env.CAILEME_TRAE_HOME ? { home: process.env.CAILEME_TRAE_HOME } : {}),
      ...(process.env.CAILEME_MAGPIE_DIR ? { magpieDir: process.env.CAILEME_MAGPIE_DIR } : {}),
      ...(checkinProvidersDir ? { providersDir: checkinProvidersDir } : {}),
    }),
    updateCheck: createUpdateCheck({ current: version }),
    version,
    sharedBackup: { export: exportRadarDomain, import: importRadarDomain },
    clock: scheduler.createClock('welfare'),
  }) : undefined;
  ctx.effect(() => {
    void scheduler.start();
    const stopWelfare = welfare ? welfare.start() : undefined;
    return () => { stopWelfare?.(); scheduler.stop(); };
  });
  if (selfCheckin) ctx.effect(() => selfCheckin.start());
  ctx.inject(['webServer'], webCtx => {
    registerWelfareRoutes(webCtx, welfare);
    registerCompass(webCtx, compassConfig, { scheduler });
    registerSchedulerRoute(webCtx, scheduler);
  });
  const tools = [
    {
      name: 'caileme_x_sources',
      description: 'List curated X (Twitter) deal-source accounts and the locally collected X feed for CaiLeMe (read-only). The feed, when present, comes from Grok Bot or another collector and is unverified leads with original post links.',
      execute: async () => (typeof profileDir === 'string' && isAbsolute(profileDir) ? { ...(await xSourcesSnapshot(join(profileDir, 'caileme', 'x-feed.json'))), leads: await siteLeads.read() } : { accounts: [], sites: [], feed: { items: [] }, leads: { items: [] } }),
    },
    {
      name: 'caileme_scan',
      description: 'Read public AI offers from Mozhenzhen and check official Cloudflare and SiliconFlow rules when available. Returns source status and unverified candidates. Does not check account eligibility or claim offers.',
      execute: async () => forAgent(await (welfare ? welfare.scan() : radar.scan())),
    },
    {
      name: 'caileme_verify_offer',
      description: 'Check the Cloudflare Workers AI daily free allocation against its official pricing page. Does not check your account balance or billing plan.',
      execute: radar.verify,
    },
    {
      name: 'caileme_plan',
      description: 'Recheck the public SiliconFlow China voucher announcement and get guided steps for independent readback in the official coupon list. This tool reads no account data and makes no changes.',
      execute: async () => siliconFlowPlan(),
    },
    {
      name: 'caileme_siliconflow_magpie',
      description: 'Check the local Magpie catalog for the provider instance configured with the SiliconFlow voucher account. Catalog visibility does not verify the account, voucher, or inference.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          providerId: { type: 'string', description: 'Exact Magpie provider ID, such as siliconflow-2. Defaults to siliconflow.' },
        },
      },
      execute: async ({ providerId }) => checkSiliconFlowMagpie({ providerId }),
    },
    {
      name: 'caileme_trends',
      description: 'Read CaiLeMe tech radar AI/tech trend feed (Hacker News, Hugging Face models and papers, V2EX, GitHub trending) ranked locally by your selected interests and confirmed project stack. Reasons for each match are included; unverified external headlines link to their sources.',
      parameters: { type: 'object', additionalProperties: false, properties: { refresh: { type: 'boolean', description: 'Force a fresh collection from all public sources instead of using the 30 minute cache.' } } },
      execute: async ({ refresh } = {}) => {
        const feed = await feedTrends({ force: refresh === true });
        const ids = new Set(Array.isArray(feed.forYou) ? feed.forYou : []);
        const items = feed.items.filter(item => ids.has(item.id)).slice(0, 12).map(item => ({
          title: item.title, url: item.url, source: item.sourceName, publishedAt: item.publishedAt,
          heat: item.heatLabel, summary: item.summary, relevance: item.relevance,
        }));
        return { observedAt: feed.observedAt, stale: !!feed.stale, sources: feed.sources, prefs: feed.prefs, project: feed.project, items };
      },
    },
  ];

  for (const tool of tools) {
    ctx.effect(() => ctx.tools.register({
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      ...tool,
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
    }));
  }
}
