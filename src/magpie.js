import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

// Only the local, owner-operated panel can ask the OS to open this fixed preset.
// No URL, command, token, or arbitrary executable comes from the browser.
export async function openSiliconFlowPreset({ platform = process.platform, execute = run } = {}) {
  const providerId = `siliconflow-clm-${randomBytes(4).toString('hex')}`;
  const url = `magpie://import?preset=siliconflow&region=cn&id=${providerId}&name=SiliconFlow%20CaiLeMe`;
  const launch = {
    darwin: ['/usr/bin/open', ['-b', 'com.yetone.magpie', url]],
    linux: ['/usr/bin/xdg-open', [url]],
    win32: ['rundll32.exe', ['url.dll,FileProtocolHandler', url]],
  }[platform];
  if (!launch) return { status: 'preset_unavailable' };
  try {
    await execute(...launch, { timeout: 6000, maxBuffer: 8192, windowsHide: true });
    return { status: 'preset_requested', providerId };
  } catch {
    return { status: 'preset_unavailable' };
  }
}

async function readStatus() {
  const options = { timeout: 3000, maxBuffer: 32768 };
  const args = ['status', '--json'];
  const { stdout } = await run('magpie', args, options).catch(error => {
    if (error.code !== 'ENOENT' || process.platform === 'win32') throw error;
    return run(join(homedir(), '.local', 'bin', 'magpie'), args, options);
  });
  return JSON.parse(stdout);
}

export async function checkSiliconFlowMagpie({ providerId = 'siliconflow', read = readStatus, fetch = globalThis.fetch } = {}) {
  const observedAt = new Date().toISOString();
  const scope = 'local_magpie_catalog_only';
  if (typeof providerId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(providerId)) {
    return { scope, observedAt, status: 'invalid_provider_id' };
  }
  let gateway;
  try {
    gateway = await read();
  } catch (error) {
    return { scope, observedAt, status: error.code === 'ENOENT' ? 'magpie_cli_unavailable' : 'gateway_status_unavailable' };
  }
  if (!gateway?.running || typeof gateway.url !== 'string') {
    return { scope, observedAt, status: 'gateway_not_running' };
  }

  let url;
  try {
    url = new URL(gateway.url);
  } catch {
    return { scope, observedAt, status: 'unsupported_gateway_address' };
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      !['127.0.0.1', '[::1]'].includes(url.hostname)) {
    return { scope, observedAt, status: 'unsupported_gateway_address' };
  }

  try {
    const response = await fetch(new URL('/v1/models', url), {
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      const status = [401, 403].includes(response.status) ? 'gateway_auth_required' : 'catalog_unavailable';
      return { scope, observedAt, status };
    }
    const catalog = await response.json();
    if (!Array.isArray(catalog.data)) return { scope, observedAt, status: 'catalog_unavailable' };
    const prefix = `${providerId}/`;
    const modelIds = [...new Set(catalog.data.map(item => item?.id).filter(id =>
      typeof id === 'string' && id.startsWith(prefix) &&
      /^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,179}$/.test(id.slice(prefix.length))))].slice(0, 20);
    return { scope, observedAt, providerId, status: modelIds.length ? 'catalog_visible' : 'provider_models_not_visible', modelIds };
  } catch {
    return { scope, observedAt, status: 'catalog_unavailable' };
  }
}
