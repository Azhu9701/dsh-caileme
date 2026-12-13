const maxBytes = 256 * 1024;
// CDNs behind several docs sites reject undici's default UA; identify the reader honestly.
const userAgent = 'dsh-caileme/0.5 (public offer radar; +https://github.com/Azhu9701/dsh-caileme)';

export async function readPublicText(fetch, url, options = {}) {
  const { maxBytes: limit = maxBytes, ...init } = options;
  const response = await fetch(url, {
    ...init,
    headers: { 'user-agent': userAgent, ...(init.headers ?? {}) },
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error('public_source_unavailable');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) throw new Error('public_response_too_large');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}
