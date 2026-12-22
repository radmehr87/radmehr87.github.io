import { $, api, esc, fa, latin, plain } from '../assets/js/util.js';

export const GENDERS = { w: 'زنانه', m: 'مردانه', u: 'مشترک' };
export const GRADES = { eco: 'اقتصادی', vip: 'ویژه' };
export const photo = (p, small) => (p.image.startsWith('m/') ? `${window.AZIRA_API || ''}/api/shop/media/${p.image.slice(2)}` : `img/${p.image || 'none'}${small ? '-s' : ''}.jpg`);
export const toman = (n) => `${fa(n)} تومان`;
export const open = (s) => s.stock !== 0;
export const sizeKey = (s) => `${s.ml}-${s.grade || ''}`;
export const sizeName = (s) => `${plain(s.ml)} میل${s.grade ? ` ${GRADES[s.grade]}` : ''}`;
export const first = (p) => p.sizes.find(open) || p.sizes[0];
export const inStock = (p) => p.sizes.some(open);
export const find = (list, slug) => list.find((p) => p.slug === slug);
export const page = (p) => `product.html?p=${encodeURIComponent(p.slug)}`;
/* "from" price: the cheapest size that can be bought */
export function from(p) { const s = p.sizes.filter((x) => x.price && (open(x) || !inStock(p))).map((x) => x.price); return s.length ? Math.min(...s) : null; }
export const cost = (p) => { const n = from(p); return n ? (p.sizes.length > 1 ? `از ${toman(n)}` : toman(n)) : ''; };

/* Categories: a flat list with parents. shop.cats is filled before the first draw. */
export const shop = { cats: [], shipping: { fee: null, free_from: null } };
export const cat = (slug) => shop.cats.find((c) => c.slug === slug);
export const children = (slug) => shop.cats.filter((c) => c.parent === slug);
export function trail(slug) { const t = []; for (let c = cat(slug); c; c = cat(c.parent)) t.unshift(c); return t; }
export function family(slug) { const s = [slug]; for (let i = 0; i < s.length; i += 1) children(s[i]).forEach((c) => s.push(c.slug)); return s; }

/* Products: what we already have is shown at once, then replaced by the live list. */
const KEY = 'azira-shop-2';
export async function products(show) {
  let seen = '';
  const put = (d, live) => { const s = JSON.stringify([d.products, d.cats]); shop.shipping = d.shipping || shop.shipping; if (s !== seen) { seen = s; shop.cats = d.cats; nav(); show(d.products, live); } };
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* private mode */ }
  if (kept) put(kept, false);
  const live = api('/shop/products').then((d) => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ products: d.products, cats: d.cats, shipping: d.shipping })); } catch (e) { /* private mode */ }
    contacts(d.contact); put(d, true); return true;
  }).catch(() => false);
  if (!kept) { try { const d = await (await fetch('products.json?v=6')).json(); if (!seen) put(d, false); } catch (e) { /* the live list may still come */ } }
  return live;
}
function contacts(c) {
  const li = [];
  if (c.phone) li.push(`<li><a href="tel:${esc(latin(c.phone).replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a></li>`);
  if (c.email) li.push(`<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>`);
  if (c.address) li.push(`<li><span>${esc(c.address)}</span></li>`);
  const u = $('#contacts'); if (u && !u.dataset.done) { u.dataset.done = 1; u.insertAdjacentHTML('beforeend', li.join('')); }
}

/* Cart: [{slug, ml, grade, qty}] in this browser */
const CART = 'azira-shop-cart';
let memory = [];
export function cart() { try { return (JSON.parse(localStorage.getItem(CART)) || []).map((i) => ({ slug: i.slug, ml: i.ml, grade: i.grade || '', qty: i.qty })); } catch (e) { return memory; } }
export function save(items) { memory = items; try { localStorage.setItem(CART, JSON.stringify(items)); } catch (e) { /* kept in memory */ } badge(); }
export function add(p, s, qty) {
  const c = cart(), x = c.find((i) => i.slug === p.slug && sizeKey(i) === sizeKey(s));
  if (x) x.qty += qty; else c.push({ slug: p.slug, ml: s.ml, grade: s.grade || '', qty });
  save(c); toast(`${esc(p.name)}، ${sizeName(s)}، در سبد است.`, true);
}
export function badge() { const n = cart().reduce((a, i) => a + i.qty, 0), b = $('[data-count]'); if (!b) return; b.hidden = !n; b.textContent = fa(n); }
let timer;
export function toast(html, go) { const t = $('#toast'); t.innerHTML = `<span>${html}</span>${go ? '<a href="cart.html">رفتن به سبد</a>' : ''}`; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4500); }

/* On a card the word "عطر" is already clear from the page, so the name starts with the perfume itself. */
export const title = (p) => p.name.replace(/^عطر (ادکلن |زنانه |مردانه )?/, '');
export function card(p, note) {
  const can = inStock(p), house = p.brand === 'سایر برندها' ? p.latin : p.brand;
  return `<li class="card${can ? '' : ' gone'}"><div class="tile"><img src="${esc(photo(p, true))}" alt="" loading="lazy" width="480" height="600">${note || ''}</div><span class="lat">${esc(house) || '&nbsp;'}</span><h3><a href="${page(p)}">${esc(title(p))}</a></h3><p class="pr">${can ? cost(p) : 'ناموجود'}</p></li>`;
}
export function cards(ul, list, note) { ul.innerHTML = list.map((p) => card(p, note && note(p))).join(''); }
/* main categories in the header: "عطر زنانه" is shown as "زنانه" */
export const roots = () => shop.cats.filter((c) => c.menu && !children(c.slug).some((x) => x.menu));
export function nav(now) {
  const el = $('#nav'); if (!el || !shop.cats.length) return; const t = trail(now || '').map((c) => c.slug), last = el.lastElementChild;
  el.innerHTML = roots().map((c) => `<a href="./?c=${encodeURIComponent(c.slug)}"${t.includes(c.slug) ? ' aria-current="true"' : ''}>${esc(c.name.replace(/^عطر(های)? /, ''))}</a>`).join(''); el.append(last);
  const me = $('[aria-current]', el); if (me && el.scrollWidth > el.clientWidth) { const b = el.getBoundingClientRect(), m = me.getBoundingClientRect(); el.scrollLeft += m.left - b.left - (b.width - m.width) / 2; }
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
