export const get = (url) => fetch(url).then(async (r) => {
  const body = await r.json();
  if (!r.ok) throw new Error(body.error || r.statusText);
  return body;
});
export const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
