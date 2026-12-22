import { $, api, esc, fa, latin, plain } from '../assets/js/util.js';

export const TYPES = { floral: 'گلی', warm: 'گرم و شیرین', fresh: 'خنک و تازه', woody: 'چوبی' };
export const GENDERS = { w: 'زنانه', m: 'مردانه', u: 'مشترک' };
export const photo = (p, small) => (p.image.startsWith('m/') ? `${window.AZIRA_API || ''}/api/shop/media/${p.image.slice(2)}` : `img/${p.image || 'none'}${small ? '-s' : ''}.jpg`);
export const toman = (n) => `${fa(n)} تومان`;
export const open = (s) => s.stock !== 0;
export const first = (p) => p.sizes.find(open) || p.sizes[0];
export const find = (list, slug) => list.find((p) => p.slug === slug);

/* Products: what we already have is shown at once, then replaced by the live list. */
const KEY = 'azira-shop-products';
export async function products(show) {
  let seen = '';
  const put = (list, live) => { const s = JSON.stringify(list); if (s !== seen) { seen = s; show(list, live); } };
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* private mode */ }
  if (kept) put(kept, false);
  const live = api('/shop/products').then((d) => {
    try { sessionStorage.setItem(KEY, JSON.stringify(d.products)); } catch (e) { /* private mode */ }
    contacts(d.contact); put(d.products, true); return true;
  }).catch(() => false);
  if (!kept) { try { const list = await (await fetch('products.json')).json(); if (!seen) put(list, false); } catch (e) { /* the live list may still come */ } }
  return live;
}
function contacts(c) {
  const li = [];
  if (c.phone) li.push(`<li><a href="tel:${esc(latin(c.phone).replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a></li>`);
  if (c.email) li.push(`<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>`);
  if (c.address) li.push(`<li><span>${esc(c.address)}</span></li>`);
  const u = $('#contacts'); if (u && !u.dataset.done) { u.dataset.done = 1; u.insertAdjacentHTML('beforeend', li.join('')); }
}

/* Cart: [{slug, ml, qty}] in this browser */
const CART = 'azira-shop-cart';
let memory = [];
export function cart() { try { return JSON.parse(localStorage.getItem(CART)) || []; } catch (e) { return memory; } }
export function save(items) { memory = items; try { localStorage.setItem(CART, JSON.stringify(items)); } catch (e) { /* kept in memory */ } badge(); }
export function add(p, ml, qty) {
  const c = cart(), x = c.find((i) => i.slug === p.slug && i.ml === ml);
  if (x) x.qty += qty; else c.push({ slug: p.slug, ml, qty });
  save(c); toast(`${esc(p.name)}، ${plain(ml)} میل، در سبد است.`, true);
}
export function badge() { const n = cart().reduce((a, i) => a + i.qty, 0), b = $('[data-count]'); if (!b) return; b.hidden = !n; b.textContent = fa(n); }
let timer;
export function toast(html, go) { const t = $('#toast'); t.innerHTML = `<span>${html}</span>${go ? '<a href="cart.html">رفتن به سبد</a>' : ''}`; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4500); }

export function card(p) {
  const s = first(p), can = open(s), sizes = p.sizes.map((x) => plain(x.ml)).join(' و ');
  return `<li class="card" data-slug="${esc(p.slug)}"><div class="tile"><img src="${esc(photo(p, true))}" alt="" loading="lazy" width="640" height="800"></div><h3><a href="product.html?p=${encodeURIComponent(p.slug)}">${esc(p.name)}</a></h3><span class="lat">${esc(p.brand)}</span><p class="pr">${s.price ? `<b>${toman(s.price)}</b>، ${plain(s.ml)} میل` : `${sizes} میل`}</p><button class="btn line" type="button" ${can ? '' : 'disabled'} aria-label="${can ? 'افزودن' : 'ناموجود'}، ${esc(p.name)}">${can ? 'افزودن به سبد' : 'ناموجود'}</button></li>`;
}
export function cards(ul, list) {
  ul.innerHTML = list.map(card).join('');
  ul.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const p = find(list, b.closest('li').dataset.slug); add(p, first(p).ml, 1); };
}
/* quantity stepper: 1 to 100000, Persian or Latin digits */
export const stepper = (n, label) => `<div class="step"><button type="button" data-d="1" aria-label="یکی بیشتر">+</button><input inputmode="numeric" maxlength="6" value="${plain(n)}" aria-label="${esc(label)}"><button type="button" data-d="-1" aria-label="یکی کمتر">−</button></div>`;
export function step(el, change) {
  const i = $('input', el), read = () => Math.max(1, Math.min(100000, Number(latin(i.value).replace(/\D/g, '')) || 1));
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) { const n = Math.max(1, Math.min(100000, read() + Number(b.dataset.d))); i.value = plain(n); change(n); } });
  i.addEventListener('focus', () => i.select()); i.addEventListener('change', () => { const n = read(); i.value = plain(n); change(n); });
  return read;
}
export const NET = 'ارتباط با سرور برقرار نشد. اینترنت یا فیلترشکن را عوض کنید و دوباره بزنید.';
badge(); addEventListener('storage', badge); addEventListener('pageshow', badge);
