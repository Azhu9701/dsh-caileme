import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSiliconFlowMagpie } from '../src/magpie.js';
import { siliconFlowPlan } from '../src/siliconflow.js';

const readLocal = async () => ({ running: true, url: 'http://127.0.0.1:3430/?ignore=yes' });

const officialRules = `<article>
新计划即日启动，持续至 2026 年 12 月 31 日。
完成实名认证后，进入活动中心，并在<strong>认证专享礼页面</strong>领取 1 张 16 元通用代金券。
活动中心 → 认证专享礼 → 点击领取代金券
自代金券获得之日起 <strong>180 天</strong>内有效。
</article>`;
const currentTime = () => Date.parse('2026-12-12T00:00:00+08:00');

test('voucher recipe requires matching public rules and does not assert eligibility', async () => {
  const plan = await siliconFlowPlan({ now: currentTime, fetch: async () => new Response(officialRules) });
  assert.equal(plan.status, 'manual_action_required');
  assert.equal(plan.eligibility, 'unknown');
  assert.equal(plan.offer.amountMinor, 1600);
  const expired = await siliconFlowPlan({ now: () => Date.parse('2026-12-31T00:00:00+08:00') });
  assert.equal(expired.status, 'check_campaign_status');
  assert.equal(expired.offer, undefined);
});

test('changed or unavailable rules do not return actionable claim steps', async () => {
  const changed = await siliconFlowPlan({ now: currentTime, fetch: async () => new Response(
    officialRules.replace('16 元', '12 元') + `<script>${officialRules.replaceAll(/<\/?article>/g, '')}</script>`,
  ) });
  const unavailable = await siliconFlowPlan({ now: currentTime, fetch: async () => new Response('', { status: 503 }) });
  assert.equal(changed.ruleStatus, 'rules_changed');
  assert.equal(unavailable.ruleStatus, 'unavailable');
  for (const result of [changed, unavailable]) {
    assert.equal(result.status, 'check_campaign_status');
    assert.equal(result.offer, undefined);
    assert.equal(result.verifiedAt, undefined);
  }
});

test('Magpie check uses only the catalog and filters out unrelated models', async () => {
  const result = await checkSiliconFlowMagpie({ read: readLocal, fetch: async (url, options) => {
    assert.equal(url.href, 'http://127.0.0.1:3430/v1/models');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    return Response.json({ data: [
      { id: 'another-vendor/model' }, { id: 'siliconflow/Qwen/example' }, { id: 'siliconflow/Qwen/example' },
    ] });
  } });
  assert.equal(result.status, 'catalog_visible');
  assert.deepEqual(result.modelIds, ['siliconflow/Qwen/example']);
});

test('Magpie check rejects remote addresses and reports authenticated catalogs', async () => {
  const remote = await checkSiliconFlowMagpie({
    read: async () => ({ running: true, url: 'https://example.com/' }),
    fetch: async () => assert.fail('remote requests are not allowed'),
  });
  assert.equal(remote.status, 'unsupported_gateway_address');
  const locked = await checkSiliconFlowMagpie({ read: readLocal, fetch: async () => new Response('', { status: 401 }) });
  assert.equal(locked.status, 'gateway_auth_required');
});

test('an existing SiliconFlow catalog cannot validate a second provider', async () => {
  const result = await checkSiliconFlowMagpie({
    providerId: 'siliconflow-2', read: readLocal,
    fetch: async () => Response.json({ data: [{ id: 'siliconflow/Qwen/example' }] }),
  });
  assert.equal(result.providerId, 'siliconflow-2');
  assert.equal(result.status, 'provider_models_not_visible');
});
