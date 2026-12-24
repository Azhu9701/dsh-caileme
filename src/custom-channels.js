// 用户自己加的羊毛渠道：只做记录与提醒，不包含任何自动领取逻辑。
// 存进台账 state.customChannels；校验在这里，ledger 与 welfare 共用。

export const CUSTOM_CYCLES = ['day', 'month', 'new', 'limited', 'other'];
export const CUSTOM_CATEGORIES = ['ai', 'cloud', 'gpu', 'relay'];

const ID = /^custom-[a-f0-9]{8}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

export function isCustomChannelId(value) {
  return typeof value === 'string' && ID.test(value);
}

export function validCustomChannel(channel) {
  if (!channel || typeof channel !== 'object' || Array.isArray(channel)) return false;
  if (!isCustomChannelId(channel.id)) return false;
  if (typeof channel.vendor !== 'string' || !channel.vendor.trim() || channel.vendor.length > 60 || CONTROL.test(channel.vendor)) return false;
  let url;
  try { url = new URL(channel.url); } catch { return false; }
  // 只收 https：面板的「去领取」按钮也只认真 https，存 http 会出现点了没反应的条目。
  if (url.protocol !== 'https:' || url.username || url.password || url.port || channel.url.length > 300) return false;
  if (!CUSTOM_CYCLES.includes(channel.cycle)) return false;
  if (!CUSTOM_CATEGORIES.includes(channel.category)) return false;
  if (channel.note !== undefined && (typeof channel.note !== 'string' || channel.note.length > 200 || CONTROL.test(channel.note))) return false;
  if (typeof channel.createdAt !== 'string' || channel.createdAt.length > 40) return false;
  return true;
}

/** 校验用户输入并生成存储形态；不合法抛带 code 的错误。 */
export function buildCustomChannel(input, { id, now = Date.now } = {}) {
  if (!input || typeof input !== 'object') throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
  const vendor = typeof input.vendor === 'string' ? input.vendor.trim() : '';
  const url = typeof input.url === 'string' ? input.url.trim() : '';
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  const cycle = CUSTOM_CYCLES.includes(input.cycle) ? input.cycle : 'other';
  const category = CUSTOM_CATEGORIES.includes(input.category) ? input.category : 'ai';
  const channel = { id, vendor, url, cycle, category, ...(note ? { note } : {}), createdAt: new Date(now()).toISOString() };
  if (!validCustomChannel(channel)) throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
  return channel;
}
