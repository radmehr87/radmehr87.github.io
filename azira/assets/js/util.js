export const $ = (s, root = document) => root.querySelector(s);
export const fa = (n) => Number(n).toLocaleString('fa-IR');
export const plain = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
export const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
export const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const when = (sec) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(sec * 1000));
export const jalaliYear = () => Number(latin(new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', timeZone: 'Asia/Tehran' }).format(new Date())).replace(/\D/g, ''));

export class ApiError extends Error {
  constructor(message, status, fields) { super(message); this.status = status; this.fields = fields || {}; }
}

export async function api(path, { method = 'GET', body, token, raw } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers['X-Admin-Token'] = token;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  let res;
  try {
    res = await fetch((window.AZIRA_API || '') + '/api' + path, { method, headers, body: body && JSON.stringify(body), signal: stop.signal });
  } catch {
    throw new ApiError('ارتباط با سرور برقرار نشد.', 0);
  } finally { clearTimeout(timer); }
  if (raw && res.ok) return res.blob();
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new ApiError((data && typeof data.detail === 'string' && data.detail) || 'سرور پاسخ درستی نداد.', data && res.status < 500 ? res.status : 0, data && data.fields);
  return data;
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const t = Object.assign(document.createElement('textarea'), { value: text });
  t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove(); return ok;
}
