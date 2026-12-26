import { $, api, esc, fa, latin, when } from '../assets/js/util.js';
import { NET, products, sizeName, toman } from './core.js?v=29';
const f = $('#f'), e = $('#e'), r = $('#r'), go = $('#go');
const start = () => { f.code.value = decodeURIComponent(location.hash.slice(1)); (f.code.value ? f.last4 : f.code).focus(); }; start(); addEventListener('hashchange', start); // the footer form sends the code here
f.addEventListener('submit', async (ev) => {
  ev.preventDefault(); const code = latin(f.code.value).trim(), last = latin(f.last4.value).trim(), say = (t) => { e.textContent = t; e.hidden = !t; };
  say(!code ? 'کد پیگیری را بنویسید.' : /^\d{4}$/.test(last) ? '' : 'چهار رقم آخر موبایلی را بنویسید که در سفارش داده‌اید.'); if (!e.hidden) return;
  go.disabled = true; r.innerHTML = '';
  try {
    const d = await api('/shop/track', { method: 'POST', body: { code, phone_last4: last } });
    r.innerHTML = `<h2>${esc(d.status_label)}</h2><p>${d.items.map((i) => `${esc(i.name)}، ${sizeName(i)}، ${fa(i.qty)} عدد`).join('<br>')}</p>${d.total ? `<p><b>${toman(d.total)}</b></p>` : ''}<ol class="steps" style="padding-right:0;list-style:none">${d.events.map((x) => `<li><b>${esc(x.label)}</b><time>${when(x.at)}</time>${x.message ? `<p>${esc(x.message)}</p>` : ''}</li>`).join('')}</ol>`;
  } catch (err) { say(err.status === 0 ? NET : err.message); }
  go.disabled = false;
});
products(() => {});
