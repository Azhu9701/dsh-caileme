'use strict';
const el = id => document.getElementById(id);
const cycles = { all: '全部', day: '每日', month: '每月', new: '新人', limited: '限时', other: '其他' };
const cloudflare = 'cloudflare-workers-ai';
const siliconflowId = 'siliconflow-cn-verified';
const rules = 'https://www.siliconflow.cn/developer-talk/od7wj9rr23p95uhihmhrombp';
const pricing = 'https://developers.cloudflare.com/workers-ai/platform/pricing/';
const market = 'https://mozhenzhen.com/wool';
const date = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const time = iso => new Date(iso).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
let items = [];
let selected = 'all';
let query = '';
let claimableOnly = false;
let cat = 'all';
const cats = { all: '全部类型', ai: '模型额度', cloud: '云服务', gpu: '算力', relay: '中转站' };
const catOf = item => item.catalog?.category || 'ai';

function node(tag, text) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  return element;
}
function external(text, href) {
  const a = node('a', text + ' ↗');
  try { a.href = new URL(href, location.href).href; } catch { return a; }
  a.rel = 'noopener noreferrer';
  return a;
}
function claimOf(item) {
  try { const url = new URL(item.claimUrl ?? item.catalog?.claimUrl ?? '', location.href); return url.protocol === 'https:' ? url.href : null; }
  catch { return null; }
}
function line(...children) {
  const row = node('div');
  row.className = 'line';
  row.append(...children);
  return row;
}
function renderHero(scan) {
  const section = el('voucher');
  section.hidden = false;
  const items = scan.opportunities || [];
  const verified = items.filter(item => item.verificationStatus === 'verified').length;
  const claimable = items.filter(item => item.claimUrl || item.catalog?.claimUrl).length;
  section.replaceChildren(
    node('h2', '今天的羊毛都在这了'),
    node('p', `${items.length} 个渠道 · ${verified} 官方已核对 · ${claimable} 可领取`),
    node('small', '聚合 11 个公开来源，英文原文自动译成中文。'),
  );
}
function cycle(item) {
  const value = item.allocation?.period ?? item.catalog?.cycle;
  return Object.hasOwn(cycles, value) && value !== 'all' ? value : 'other';
}
function card(item) {
  const article = node('article');
  const info = item.catalog ?? {};
  const cf = item.id === cloudflare;
  const official = cf && item.verificationStatus === 'verified' && item.allocation;
  const headline = node('h2', cf ? 'Cloudflare Workers AI' : info.vendor || item.id);
  const expired = info.endsOn && date() > info.endsOn;
  const label = expired ? '已截止' : official ? '额度已核对' : '待核对';
  const detail = node('p');
  if (official) {
    const utc = official.resetUtc.split(':');
    const hour = String((Number(utc[0]) + 8) % 24).padStart(2, '0');
    detail.append(node('strong', `${official.amount.toLocaleString('en-US')} Neurons / 天`), ` · 北京时间 ${hour}:${utc[1]} 重置`);
  } else {
    const text = info.descriptionZh || info.description || '额度和限制请查看来源。';
    text.split(/(\d[\d,.]*\s*(?:万\s*)?(?:词元|美元|次|元|天)|免费调用|均免费)/g).forEach((part, i) => detail.append(i % 2 ? node('strong', part) : part));
  }
  const head = line(headline, external(`${cycles[cycle(item)]} · ${label}`, cf ? pricing : `${market}/${item.id}`));
  const claim = claimOf(item);
  const value = info.valueYuan ? node('span', `约 ¥${info.valueYuan}`) : null;
  if (value) value.className = 'price';
  article.append(head, detail);
  if (info.stale) article.dataset.stale = 'true';
  if (info.endsOn) article.append(node('small', `截止 ${info.endsOn}`));
  const foot = node('div');
  foot.className = 'foot';
  if (value) foot.append(value);
  if (info.stale) { const tag = node('span', '核验已久'); tag.className = 'stale'; foot.append(tag); }
  else if (info.freshness === 'aging') { const tag = node('span', '待复核'); tag.className = 'stale aging'; foot.append(tag); }
  if (claim) {
    const a = external('去领取', claim);
    a.className = 'claim';
    a.title = `官方领取入口 · ${new URL(claim).hostname}`;
    foot.append(a);
  }
  if (foot.childNodes.length) article.append(foot);
  if (info.stale) article.dataset.stale = 'true';
  if (info.endsOn) article.append(node('small', `截止 ${info.endsOn}`));
  if (info.models?.length) {
    article.append(node('small', `示例 · ${info.models.slice(0, 2).join(' · ')}`));
    if (info.models.length > 2) {
      const more = node('details');
      more.append(node('summary', `另有 ${info.models.length - 2} 个模型示例`), node('p', info.models.slice(2).join(' · ')));
      article.append(more);
    }
  }
  return article;
}
function updateList() {
  const needle = query.trim().toLowerCase();
  const shown = items.filter(item => (selected === 'all' || cycle(item) === selected)
    && (cat === 'all' || catOf(item) === cat)
    && (!claimableOnly || claimOf(item))
    && (!needle || [item.catalog?.vendor, item.id, item.catalog?.description, ...(item.catalog?.models ?? [])].join(' ').toLowerCase().includes(needle)));
  el('count').textContent = `${shown.length} / ${items.length} 项`;
  for (const button of el('filters').children) button.setAttribute('aria-pressed', String(button.value === selected));
  el('offers').replaceChildren(...(shown.length ? shown.map(card) : [node('p', '没有符合条件的渠道，换个关键词试试。')]));
}
function render(scan) {
  renderHero(scan);
  // 硅基流动那张券在桌面单独登记，手机端不当作普通渠道展示。
  items = scan.opportunities.filter(item => /^[a-z0-9][a-z0-9-]{0,79}$/.test(item.id) && item.id !== siliconflowId);
  const keys = Object.keys(cycles).filter(key => key === 'all' || items.some(item => cycle(item) === key));
  if (!keys.includes(selected)) selected = 'all';
  el('claimable').hidden = !items.some(claimOf);
  const catEl = document.getElementById('cats');
  if (catEl) {
    const catKeys = Object.keys(cats).filter(key => key === 'all' || items.some(item => catOf(item) === key));
    if (!catKeys.includes(cat)) cat = 'all';
    catEl.replaceChildren(...catKeys.map(key => {
      const button = node('button', cats[key] + (key === 'all' ? ' ' + items.length : ''));
      button.value = key;
      button.setAttribute('aria-pressed', String(cat === key));
      button.onclick = () => { cat = key; updateList(); };
      return button;
    }));
  }
  el('filters').replaceChildren(...keys.map(key => {
    const button = node('button', cycles[key]);
    button.value = key;
    button.onclick = () => { selected = key; updateList(); };
    return button;
  }));
  updateList();
  const names = new Map([[market, '模真真'], [pricing, 'Cloudflare'], [rules, '硅基流动'],
    ['https://openrouter.ai/docs/api-reference/limits', 'OpenRouter 官方限额']]);
  const rows = scan.sources.filter(s => names.has(s.url)).map(s => line(external(names.get(s.url), s.url), node('span', `${s.status === 'ok' ? '已读取' : '需复核'} · ${time(s.observedAt)}`)));
  el('sources').querySelector('div').replaceChildren(...rows);
  el('sources').hidden = false;
  el('note').textContent = '模型示例来自模真真。账本和 Magpie 目录请在电脑上核对。';
  el('status').textContent = `${time(scan.observedAt)} · ${scan.sources.every(s => s.status === 'ok') ? '已扫描' : '部分来源需复核'}`;
}
async function readOffers(res) {
  let body = null;
  try { body = await res.json(); } catch { /* 不是 JSON：按失败处理 */ }
  if (res.ok && body && Array.isArray(body.opportunities)) return body;
  const code = (body && (body.code || body.error)) || ('HTTP ' + res.status);
  throw new Error(String(code));
}
async function getOffers() {
  try {
    return await readOffers(await fetch('/api/caileme/mobile/offers'));
  } catch (first) {
    // 显式入口：App 没接管 fetch 时还能走那条通道再试一次。
    if (typeof window.__dshHostFetch === 'function') {
      try { return await readOffers(await window.__dshHostFetch('dsh-caileme', '/api/caileme/mobile/offers', { method: 'GET' })); }
      catch (second) { throw new Error(first.message + ' / ' + second.message); }
    }
    throw first;
  }
}
async function refresh() {
  if (el('refresh').disabled) return;
  el('refresh').disabled = true;
  el('status').textContent = '正在核对公开福利…';
  try {
    render(await getOffers());
  } catch (err) {
    const reason = (err && err.message) ? err.message.slice(0, 120) : 'unknown';
    el('status').textContent = '未能获取福利（' + reason + '），请连接电脑后重试。';
    el('voucher').hidden = true;
    el('note').textContent = items.length ? '当前显示上次扫描结果，使用前请核对来源。' : '请确认所选电脑已启用采了么和移动端插件。';
  } finally {
    el('refresh').disabled = false;
  }
}
el('refresh').onclick = refresh;
el('query').oninput = event => { query = event.target.value; updateList(); };
el('claimable').onclick = () => { claimableOnly = !claimableOnly; el('claimable').setAttribute('aria-pressed', String(claimableOnly)); updateList(); };
void refresh();
