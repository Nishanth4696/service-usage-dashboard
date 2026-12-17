// fetch JSON with a timeout; a non-JSON reply (proxy error page etc.) becomes a readable error, not a parse crash.
export async function get(url, signal) {
  const timeout = AbortSignal.timeout(15000);
  const r = await fetch(url, { signal: signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : signal || timeout }).catch((e) => {
    if (e.name === 'TimeoutError') throw new Error('The server took too long to answer. Try again.');
    if (e.name === 'AbortError') throw e;
    throw new Error('Could not reach the server. Is it running?');
  });
  const body = await r.json().catch(() => null);
  if (!r.ok || body == null) throw new Error(body?.error || `Server error (${r.status})`);
  return body;
}
export const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
