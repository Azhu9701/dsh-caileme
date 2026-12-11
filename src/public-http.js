const maxBytes = 256 * 1024;

export async function readPublicText(fetch, url, options) {
  const response = await fetch(url, {
    ...options,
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
      if (size > maxBytes) throw new Error('public_response_too_large');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}
