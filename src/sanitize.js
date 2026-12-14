// Shared sanitizers for untrusted public data (catalog copy, GitHub datasets).
// Everything that reaches the panel or an agent passes through here first.

export function plainLabel(value, limit) {
  if (typeof value !== 'string' || value.length > limit) return '';
  if (/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|(?:https?|javascript|data):|(?:sk-|ghp_|Bearer )[\w-]{12,}/i.test(value)) return '';
  return value.replace(/\s+/g, ' ').trim();
}

// Only plain public https origins survive: no credentials, ports, IPs or reserved TLDs.
export function claimUrl(value) {
  if (typeof value !== 'string' || value.length > 240) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const host = url.hostname;
  if (!/^(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i.test(host)) return null;
  if (/^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(host)) return null;
  if (/\.(?:localhost|local|internal|invalid|test|example|onion)$/i.test(host)) return null;
  url.hash = '';
  return url.href;
}

export function dateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  if (!Number.isFinite(Date.parse(value)) || !new Date(value).toISOString().startsWith(value)) return null;
  return value;
}

export function hostOf(value) {
  const url = claimUrl(value);
  return url ? new URL(url).hostname.toLowerCase() : null;
}