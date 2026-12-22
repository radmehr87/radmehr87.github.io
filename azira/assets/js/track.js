import { $, api, esc, fa, latin, when } from './util.js';
const f = $('#f'), e = $('#e'), r = $('#r'), go = $('#go');
f.code.value = decodeURIComponent(location.hash.slice(1));
(f.code.value ? f.last4 : f.code).focus();
f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const code = f.code.value.trim(), last = latin(f.last4.value).trim();
  e.textContent = !code ? 'کد پیگیری را بنویسید.' : /^\d{4}$/.test(last) ? '' : 'چهار رقم آخر شماره‌ای را بنویسید که در فرم داده‌اید.';
  if (e.textContent) return;
  go.disabled = true; r.innerHTML = '';
  try {
    const d = await api('/track', { method: 'POST', body: { code, phone_last4: last } });
    r.innerHTML = `<h2>${esc(d.status_label)}</h2><p class="lead">${esc(d.org)}، ${fa(d.qty)} عدد پک «${esc(d.pack)}»، رایحه: ${esc(d.scent)}</p>
      <ol class="line">${d.events.map((x) => `<li><b>${esc(x.label)}</b><time>${when(x.at)}</time>${x.message ? `<p>${esc(x.message)}</p>` : ''}</li>`).join('')}</ol>`;
  } catch (err) { e.textContent = err.message + (err.status === 0 ? ' اتصال اینترنت یا فیلترشکن را بررسی کنید و دوباره بزنید.' : ''); }
  go.disabled = false;
});
