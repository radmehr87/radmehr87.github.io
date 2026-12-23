import { $, api, copy, esc, fa, latin, plain } from '../assets/js/util.js';
import { NET, cart, find, open, page, photo, products, save, shop, sizeKey, sizeName, step, stepper, toman } from './core.js?v=26';

const f = $('#f'), lines = $('#lines'); let list = [], sent = false;
const sizeOf = (i) => { const p = find(list, i.slug); return p && p.sizes.find((s) => sizeKey(s) === sizeKey(i)); };
let coupon = null; // {code, discount} as the server last answered
function subtotal() { const p = cart().map((i) => { const s = sizeOf(i); return s && s.price ? s.price * i.qty : null; }); return p.length && p.every((x) => x) ? p.reduce((a, b) => a + b, 0) : null; }
function sum() {
  const n = cart().reduce((a, i) => a + i.qty, 0), all = subtotal(), org = f.kind.value === 'org', off = coupon && all ? coupon.discount : 0, { fee, free_from: free } = shop.shipping;
  if (!all) { $('#total').innerHTML = `${fa(n)} عطر در سبد است. مبلغ نهایی را هنگام تأیید سفارش می‌گوییم.`; return; }
  const known = !org && fee !== null, ship = known ? (free && all - off >= free ? 0 : fee) : 0, rows = [[`${fa(n)} عطر`, toman(all)]];
  if (off) rows.push([`تخفیف ${esc(coupon.code)}`, `${toman(off)}−`]); if (known) rows.push(['ارسال', ship ? toman(ship) : 'رایگان']);
  $('#total').innerHTML = `<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}<div class="sum"><dt>جمع</dt><dd>${toman(all - off + ship)}</dd></div></dl>${known ? (ship && free ? `<p>ارسال برای خرید بالای ${toman(free)} رایگان است.</p>` : '') : '<p>هزینهٔ ارسال جداست.</p>'}`;
}
/* the discount depends on the amount, so it is asked again after every change */
let asked = 0, wait;
async function check(code, quiet) {
  const mine = ++asked, m = $('#cm'); if (!code) { coupon = null; m.textContent = ''; sum(); return; }
  try { const r = await api('/shop/coupon', { method: 'POST', body: { code, total: subtotal() || 0 } }); if (mine !== asked) return; coupon = r; m.className = 'good'; m.textContent = 'کد تخفیف اعمال شد.'; } catch (err) { if (mine !== asked) return; if (!quiet || err.status) coupon = null; m.className = 'err'; m.textContent = err.status === 0 ? NET : err.message; }
  sum();
}
const changed = () => { sum(); clearTimeout(wait); if (f.coupon.value.trim() && (coupon || $('#cm').textContent)) wait = setTimeout(() => check(f.coupon.value.trim(), true), 500); };
$('#cgo').addEventListener('click', () => check(f.coupon.value.trim()));
f.coupon.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(f.coupon.value.trim()); } });
f.coupon.addEventListener('input', () => { if (!f.coupon.value.trim()) check(''); });
function draw() {
  if (sent) return; const c = cart(); $('#empty').hidden = c.length > 0; $('#cart').hidden = !c.length; if (!c.length) return;
  lines.innerHTML = c.map((i, n) => {
    const p = find(list, i.slug), s = sizeOf(i);
    if (!p || !s || !open(s)) return `<li data-n="${n}"><div class="tile">${p ? `<img src="${esc(photo(p, true))}" alt="">` : ''}</div><div><h2>${esc(p ? p.name : 'این عطر')}</h2><p class="gone">${p && s ? sizeName(i) : ''} دیگر موجود نیست.</p><div class="row"><button class="rm" type="button">حذف</button></div></div></li>`;
    return `<li data-n="${n}"><div class="tile"><img src="${esc(photo(p, true))}" alt=""></div><div><h2><a href="${page(p)}">${esc(p.name)}</a></h2><p class="lp"></p><div class="row"><select aria-label="حجم ${esc(p.name)}">${p.sizes.filter((x) => open(x) || x === s).map((x) => `<option value="${sizeKey(x)}" ${x === s ? 'selected' : ''}>${sizeName(x)}</option>`).join('')}</select>${stepper(i.qty, `تعداد ${p.name}`)}<button class="rm" type="button" aria-label="حذف ${esc(p.name)}">حذف</button></div></div></li>`;
  }).join('');
  lines.querySelectorAll('li').forEach((li) => {
    const n = Number(li.dataset.n), i = c[n], lp = $('.lp', li), price = () => { const s = sizeOf(i); if (lp) lp.textContent = s && s.price ? toman(s.price * i.qty) : ''; };
    price(); $('.rm', li).addEventListener('click', () => { c.splice(n, 1); save(c); draw(); });
    if ($('.step', li)) step($('.step', li), (q) => { i.qty = q; save(c); price(); changed(); });
    if ($('select', li)) $('select', li).addEventListener('change', (e) => { const k = e.target.value, z = find(list, i.slug).sizes.find((x) => sizeKey(x) === k), same = c.find((x) => x !== i && x.slug === i.slug && sizeKey(x) === k); if (same) { same.qty += i.qty; c.splice(n, 1); } else { i.ml = z.ml; i.grade = z.grade; } save(c); draw(); });
  });
  changed();
}

function kind() {
  const org = f.kind.value === 'org'; f.querySelectorAll('[data-org]').forEach((e) => { e.hidden = !org; }); f.querySelectorAll('[data-me]').forEach((e) => { e.hidden = org; });
  $('#cardBox').hidden = org || !f.gift.checked; try { sessionStorage.setItem('azira-shop-kind', f.kind.value); } catch (e) { /* fine */ }
  if (list.length && !sent) sum();
}
try { if (sessionStorage.getItem('azira-shop-kind') === 'org') f.kind.value = 'org'; } catch (e) { /* fine */ }
f.addEventListener('change', (e) => { if (['kind', 'gift'].includes(e.target.name)) kind(); }); kind();
function errors(e) {
  f.querySelectorAll('.err').forEach((p) => { const k = p.id.slice(2); p.textContent = e[k] || ''; f[k].setAttribute('aria-invalid', Boolean(e[k])); });
  const x = [...f.elements].find((i) => e[i.name]); if (x) x.focus();
}
f.addEventListener('input', (e) => { const p = e.target.name && $(`#e-${e.target.name}`); if (p && p.textContent) { p.textContent = ''; e.target.removeAttribute('aria-invalid'); } });
f.addEventListener('submit', async (ev) => {
  ev.preventDefault(); const v = (k) => f[k].value.trim(), org = f.kind.value === 'org', e = {}, fail = $('#fail'), b = $('#send'), phone = latin(v('phone')).replace(/[\s\-()]/g, '').replace(/^(\+98|0098)/, '0');
  fail.hidden = true;
  if (org && v('org').length < 2) e.org = 'نام سازمان را بنویسید.';
  if (v('contact').length < 2) e.contact = 'نامتان را بنویسید.';
  if (!/^0[1-9]\d{9}$/.test(phone)) e.phone = 'شماره را مثل ۰۹۱۲۱۲۳۴۵۶۷ بنویسید.';
  if (v('city').length < 2) e.city = 'شهر را بنویسید.';
  if (!org && v('address').length < 5) e.address = 'نشانی کامل را بنویسید.';
  errors(e); if (Object.keys(e).length) return;
  if (cart().some((i) => { const s = sizeOf(i); return !s || !open(s); })) { fail.hidden = false; fail.textContent = 'یکی از عطرهای سبد موجود نیست. حذفش کنید و دوباره بزنید.'; return; }
  const code = f.coupon.value.trim(); if (code && !coupon) { await check(code); if (!coupon) { f.coupon.focus(); return; } }
  b.disabled = true; b.textContent = 'در حال ثبت…';
  try {
    const r = await api('/shop/orders', { method: 'POST', body: { items: cart(), kind: f.kind.value, org: org ? v('org') : '', box: org && f.box.checked, contact: v('contact'), phone, city: v('city'), address: v('address'), gift: !org && f.gift.checked, card: !org && f.gift.checked ? v('card') : '', note: v('note'), coupon: code ? coupon.code : '', website: v('website') } });
    sent = true; save([]); const d = $('#done');
    d.innerHTML = `<h1>سفارشتان ثبت شد</h1><p class="kode">${esc(r.code)}</p>${r.total ? `<p><b>${toman(r.total)}</b></p>` : ''}<p>این کد پیگیری شماست. برای تأیید سفارش با شمارهٔ ${plain(phone).padStart(11, '۰')} تماس می‌گیریم.</p><button class="btn" type="button">کپی کد</button><a class="btn line" href="track.html#${esc(r.code)}">پیگیری سفارش</a>`;
    $('button', d).addEventListener('click', async (c) => { const x = c.currentTarget; x.textContent = (await copy(r.code)) ? 'کپی شد' : 'کپی نشد؛ یادداشتش کنید'; });
    $('#cart').hidden = true; $('#ttl').hidden = true; d.hidden = false; scrollTo(0, 0); d.focus({ preventScroll: true });
  } catch (err) {
    if (err.status === 409 && coupon) check(coupon.code);
    errors(err.fields || {}); fail.hidden = false; fail.textContent = err.status === 0 ? `سفارش ثبت نشد. ${NET} نوشته‌هایتان پاک نشده است.` : err.message;
    if (err.status === 409) products((l) => { list = l; draw(); });
  } finally { b.disabled = false; b.textContent = 'ثبت سفارش'; }
});
products((l) => { list = l; draw(); }).then(() => { if (!list.length) draw(); });
if (!cart().length) draw();
