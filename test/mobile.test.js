import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { registerWelfareRoutes } from '../src/host-routes.js';
import { createWelfare } from '../src/welfare.js';

const read = file => readFile(new URL(`../${file}`, import.meta.url));
const endpoint = '/api/caileme/mobile/offers';

test('mobile metadata, PNG, self-contained entry and service scope match the release', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const dir = `${pkg.dshMobileExtensions}/caileme`;
  const manifest = JSON.parse(await read(`${dir}/manifest.json`));
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.sourceUrl, pkg.homepage);
  assert.equal(pkg.exports['./package.json'], './package.json');
  assert.equal(manifest.author, pkg.author);
  assert.ok(manifest.description && manifest.purpose && manifest.entry.name && manifest.entry.icon);
  assert.equal(manifest.placement, 'screen');
  const icon = await read(`${dir}/icon.png`);
  assert.equal(icon.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([icon.readUInt32BE(16), icon.readUInt32BE(20)], [180, 180]);
  const html = (await read(`${dir}/index.html`)).toString();
  assert.ok(html.includes(`href="${pkg.homepage}"`));
  assert.doesNotMatch(html, /(?:src|stylesheet" href)="https?:/);
  const client = (await read(`${dir}/mobile.js`)).toString();
  assert.doesNotMatch(client, /innerHTML|\/api\/caileme\/(state|action)/);
  assert.ok(client.includes(`fetch('${endpoint}')`));
  assert.deepEqual(pkg.dshMobileDataServices, [
    { service: pkg.name, allow: ['/api/caileme/mobile/'] },
    { service: 'dsh-stack-compass', allow: ['/project-ops/'] },
  ]);
  const radar = JSON.parse(await read(`${pkg.dshMobileExtensions}/stack-compass/manifest.json`));
  assert.equal(radar.version, pkg.version, '技术雷达的手机扩展版本也要与插件版本同步');
  assert.equal(radar.hostData.service, 'dsh-stack-compass');
  assert.ok(radar.hostData.match.every(prefix => pkg.dshMobileDataServices[1].allow.some(allow => prefix.startsWith(allow))));
});

test('phone reads public data without touching a profile ledger, monitoring or Magpie', async () => {
  const routes = new Map();
  const welfare = createWelfare({
    radar: { scan: async () => ({ observedAt: '2026-12-14', sources: [], opportunities: [], records: ['private'] }) },
    plan: async () => ({ offerId: 'siliconflow-cn-verified', ruleStatus: 'unavailable' }),
    ledger: { read: assert.fail, update: assert.fail }, checkResource: assert.fail,
  });
  registerWelfareRoutes({ effect: fn => fn(), webServer: { register: r => routes.set(r.path, r) } }, welfare);
  assert.deepEqual([...routes.keys()].filter(path => path.startsWith('/api/caileme/mobile/')), [endpoint]);
  const route = routes.get(endpoint);
  assert.equal(route.auth, 'required');
  async function request(method, kind) {
    const response = {};
    await route.handler({ method }, { writeHead: n => { response.status = n; }, end: data => { response.json = JSON.parse(data); } }, { principal: { kind } });
    return response;
  }
  assert.equal((await request('GET', 'guest')).status, 403);
  assert.equal((await request('POST', 'owner')).status, 405);
  const { status, json } = await request('GET', 'owner');
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(json).sort(), ['observedAt', 'opportunities', 'sources']);
  assert.equal(json.opportunities[0].verificationStatus, 'unverified');
  assert.equal(json.opportunities[0].offer, undefined);
});

test('mobile page surfaces the failure code and falls back to the explicit host fetch', async () => {
  const src = await readFile(new URL('../extensions/caileme/mobile.js', import.meta.url), 'utf8');
  assert.match(src, /__dshHostFetch\('dsh-caileme', '\/api\/caileme\/mobile\/offers'/);
  assert.match(src, /未能获取福利（' \+ reason/);
  assert.match(src, /body\.code \|\| body\.error/);
});

test('mobile page defines every source label it prints and skips the voucher pseudo-channel', async () => {
  const src = await readFile(new URL('../extensions/caileme/mobile.js', import.meta.url), 'utf8');
  assert.match(src, /const rules = 'https:\/\/www\.siliconflow\.cn\//, 'the 硅基流动 label must have its URL defined');
  assert.match(src, /item\.id !== siliconflowId/, 'the voucher entry is not a normal channel on the phone');
  const defined = new Set([...src.matchAll(/const (\w+) =/g)].map(m => m[1]));
  const used = new Set([...src.matchAll(/\[(\w+), '/g)].map(m => m[1]).filter(name => !defined.has(name) && !/^(market|pricing)$/.test(name)));
  assert.deepEqual([...used], [], 'labels must reference defined constants');
});
