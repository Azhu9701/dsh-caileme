import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { applyClaimAction, summarizeLedger } from '../src/ledger.js';
import { openSiliconFlowPreset } from '../src/magpie.js';
import { registerWelfareRoutes } from '../src/host-routes.js';

const time = Date.parse('2026-12-12T00:01:00+08:00');
const empty = { monitoring: false, lastScan: null, records: [], resource: null };
const begin = accountAlias => ({ action: 'begin_handoff', accountAlias });
const evidence = { confirmed: true, issuedOn: '2026-12-12', expiresOn: '2027-06-10' };
const pending = applyClaimAction(empty, begin('home'), time);
const id = pending.records[0].id;
const credited = applyClaimAction(pending, { action: 'confirm_voucher', id, ...evidence }, time);
const catalog = { recordId: id, providerId: 'siliconflow', status: 'catalog_visible', modelIds: ['siliconflow/example'] };
const confirm = { action: 'confirm_provider', id, providerId: 'siliconflow' };

test('a voucher from yesterday in Shanghai can only be an existing voucher', () => {
  const old = { confirmed: true, issuedOn: '2026-12-11', expiresOn: '2027-06-09' };
  assert.throws(() => applyClaimAction(pending, { action: 'confirm_voucher', id, ...old }, time), { code: 'PRIOR_VOUCHER' });
  const recorded = applyClaimAction(pending, { action: 'import_existing', accountAlias: 'home', ...old }, time);
  assert.equal(summarizeLedger(recorded.records).existingCreditMinor, 1600);
  assert.equal(summarizeLedger(recorded.records).confirmedCreditMinor, 0);
});

test('binding requires a matching visible catalog, usable voucher and unique source', () => {
  for (const resource of [null, { ...catalog, recordId: 'other' }, { ...catalog, modelIds: [] }]) {
    assert.throws(() => applyClaimAction({ ...credited, resource }, confirm, time), { code: 'INVALID_TRANSITION' });
  }
  const ready = { ...credited, resource: catalog };
  assert.throws(() => applyClaimAction(ready, confirm, Date.parse('2027-06-11T00:00:00+08:00')), { code: 'INVALID_TRANSITION' });
  const spent = applyClaimAction(ready, { action: 'record_usage', id, remaining: '0', cashPaid: '0' }, time);
  assert.throws(() => applyClaimAction(spent, confirm, time), { code: 'INVALID_TRANSITION' });
  const bound = applyClaimAction(ready, confirm, time);
  assert.equal(bound.records[0].providerId, 'siliconflow');
  const other = applyClaimAction(bound, { action: 'import_existing', accountAlias: 'work', ...evidence }, time);
  const second = other.records[1].id;
  assert.throws(() => applyClaimAction({ ...other, resource: { ...catalog, recordId: second } }, { ...confirm, id: second }, time), { code: 'PROVIDER_IN_USE' });
  assert.equal(applyClaimAction(bound, { action: 'revoke', id }, time).records[0].providerId, undefined);
});

test('preset launch generates a fresh key-free China provider, never auto-saves', async () => {
  const calls = [];
  const execute = async (...args) => calls.push(args);
  const result = await openSiliconFlowPreset({ platform: 'darwin', execute });
  assert.equal(result.status, 'preset_requested');
  assert.match(result.providerId, /^siliconflow-clm-[a-f0-9]{8}$/);
  const [[binary, args]] = calls;
  assert.equal(binary, '/usr/bin/open');
  assert.deepEqual(args.slice(0, 2), ['-b', 'com.yetone.magpie']);
  const url = new URL(args[2]);
  assert.equal(url.protocol, 'magpie:');
  assert.equal(url.host, 'import');
  assert.deepEqual(Object.fromEntries(url.searchParams), { preset: 'siliconflow', region: 'cn', id: result.providerId, name: 'SiliconFlow CaiLeMe' });
  const fallback = await openSiliconFlowPreset({ platform: 'darwin', execute: async () => { throw new Error('private diagnostic'); } });
  assert.deepEqual(fallback, { status: 'preset_unavailable' });
});

test('remote, cross-site, guest and arbitrary-link requests never launch a local app', async () => {
  let handler;
  let opened = 0;
  const ctx = { effect: fn => fn(), webServer: { protocol: 'http:', register(route) {
    if (route.path.endsWith('/action')) handler = route.handler;
  } } };
  registerWelfareRoutes(ctx, { snapshot: async () => ({ records: [] }) }, async () => { opened++; });
  for (const [remoteAddress, origin, kind, more, expected] of [
    ['10.0.0.2', 'http://localhost', 'owner', {}, 403],
    ['127.0.0.1', 'https://example.com', 'owner', {}, 403],
    ['127.0.0.1', 'http://127.0.0.1:9999', 'owner', {}, 403],
    ['127.0.0.1', 'null', 'owner', {}, 403],
    ['127.0.0.1', 'http://localhost', 'guest', {}, 403],
    ['127.0.0.1', 'http://localhost', 'owner', { link: 'file:///tmp/' }, 400],
    ['127.0.0.1', 'http://localhost', 'owner', {}, 409],
  ]) {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify({ action: 'open_preset', recordId: id, ...more }))]), {
      method: 'POST', headers: { host: 'localhost', origin, 'content-type': 'application/json' }, socket: { remoteAddress },
    });
    let status;
    await handler(req, { writeHead: code => { status = code; }, end() {} }, { principal: { kind } });
    assert.equal(status, expected);
  }
  assert.equal(opened, 0);
});

test('the desktop shell origin is trusted, while its non-loopback twins are not', async () => {
  let handler;
  const welfare = { snapshot: async () => ({ records: [] }), action: async () => ({ records: [] }) };
  const ctx = { effect: fn => fn(), webServer: { protocol: 'http:', register(route) {
    if (route.path.endsWith('/action')) handler = route.handler;
  } } };
  registerWelfareRoutes(ctx, welfare);
  const callNoOrigin = async (host, site) => {
    const req = Object.assign(Readable.from([Buffer.from('{"action":"plan"}')]), {
      method: 'POST',
      headers: { host, 'content-type': 'application/json', ...(site && { 'sec-fetch-site': site }) },
      socket: { remoteAddress: '127.0.0.1' },
    });
    let status;
    await handler(req, { writeHead: code => { status = code; }, end() {} }, { principal: { kind: 'owner' } });
    return status;
  };
  const call = async (origin, host = '127.0.0.1:53100', site) => {
    if (origin === undefined) return callNoOrigin(host, site);
    const req = Object.assign(Readable.from([Buffer.from('{"action":"plan"}')]), {
      method: 'POST',
      headers: { host, origin, 'content-type': 'application/json', ...(site && { 'sec-fetch-site': site }) },
      socket: { remoteAddress: '127.0.0.1' },
    });
    let status;
    await handler(req, { writeHead: code => { status = code; }, end() {} }, { principal: { kind: 'owner' } });
    return status;
  };
  assert.equal(await call(undefined), 200, 'a forwarded request without Origin is trusted by the host fence');
  assert.equal(await call('dsh-app://app'), 200);
  assert.equal(await call('app://app'), 200);
  assert.equal(await call('dsh-app://evil', '127.0.0.1:53100'), 403);
  assert.equal(await call('http://127.0.0.1:53100'), 200);
  assert.equal(await call('http://127.0.0.1:53100', '127.0.0.1:53100', 'cross-site'), 403);
  assert.equal(await call('http://127.0.0.1:53100', '127.0.0.1:53100', 'none'), 200);
  assert.equal(await call('http://127.0.0.1:53100', '127.0.0.1:53100', 'same-site'), 200);
  assert.equal(await call('http://localhost:53100', '127.0.0.1:53100'), 403, 'origin authority must equal the Host header');
});
