import { $, api, esc, fa, latin, plain } from '../assets/js/util.js';
import { fly, reveal } from './motion.js?v=34';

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
  const put = (d, live) => { const s = JSON.stringify([d.products, d.cats]); shop.shipping = d.shipping || shop.shipping; if (s !== seen) { seen = s; shop.cats = d.cats; shop.list = d.products; show(d.products, live); document.dispatchEvent(new CustomEvent('azira-list')); } };
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* private mode */ }
  if (kept) { contacts(kept.contact); put(kept, false); }
  const live = api('/shop/products').then((d) => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ products: d.products, cats: d.cats, shipping: d.shipping, contact: d.contact })); } catch (e) { /* private mode */ }
    contacts(d.contact); put(d, true); return true;
  }).catch(() => false);
  if (!kept) { try { const d = await (await fetch('products.json?v=34')).json(); if (!seen) put(d, false); } catch (e) { /* the live list may still come */ } }
  return live;
}
/* Contact lines of the footer, as written in the admin panel: an icon, what it is, and the value. Nothing written, nothing shown. */
const ICON = (d) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CALL = ICON('<path d="M6.500 3.500h3l1.500 4.200-2 1.500a12 12 0 0 0 5.800 5.800l1.500-2 4.200 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>'), MAIL = ICON('<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="m4.500 7.500 7.500 5.500 7.500-5.500"/>'), PLACE = ICON('<path d="M12 21s6.800-5.800 6.800-11.200a6.800 6.800 0 0 0-13.600 0C5.200 15.200 12 21 12 21z"/><circle cx="12" cy="9.800" r="2.400"/>');
/* one or more numbers, separated by a comma, a slash or a new line */
export const numbers = (s) => latin(s || '').split(/[،,\/\n]+/).map((x) => x.replace(/[^\d+]/g, '').replace(/^(\+98|0098)/, '0')).filter(Boolean);
const spaced = (n) => (/^09\d{9}$/.test(n) ? n.replace(/^(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3') : /^0\d{10}$/.test(n) ? n.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1 $2 $3') : n).replace(/\d/g, (d) => plain(d));
function contacts(c) {
  const u = $('#contacts'); if (!u || !c) return; const li = [], row = (icon, name, value) => li.push(`<li>${icon}<div><small>${name}</small>${value}</div></li>`);
  const tel = numbers(c.phone); if (tel.length) row(CALL, 'تلفن', tel.map((n) => `<a href="tel:${esc(n)}" dir="ltr">${spaced(n)}</a>`).join(''));
  if (c.email) row(MAIL, 'ایمیل', `<a href="mailto:${esc(c.email)}" dir="ltr">${esc(c.email)}</a>`);
  if (c.address) row(PLACE, 'نشانی', `<span>${esc(c.address)}</span>`);
  u.innerHTML = li.length ? `<b>تماس با ما</b><ul>${li.join('')}</ul>` : ''; u.hidden = !li.length;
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

/* perfumes opened in this browser, newest first */
const SEEN = 'azira-shop-seen';
export function viewed(slug) { let l = []; try { l = JSON.parse(localStorage.getItem(SEEN)) || []; if (slug) { l = [slug, ...l.filter((s) => s !== slug)].slice(0, 8); localStorage.setItem(SEEN, JSON.stringify(l)); } } catch (e) { /* private mode */ } return l; }
/* the perfumes on this page by slug, for the notes that open over a card (notes.js) */
export const known = new Map();
/* the scale: puts a perfume on the comparing table (compare.js) */
export const SCALE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v15.500M8 19.500h8M5 7.500h14M5.200 7.500 2.700 13a2.700 2.700 0 0 0 5 0zM18.800 7.500 16.300 13a2.700 2.700 0 0 0 5 0z"/></svg>';
const vs = (p) => `<button class="vs" type="button" aria-pressed="false" aria-label="مقایسهٔ ${esc(p.name)}">${SCALE}<span aria-hidden="true">مقایسه</span></button>`;
export function card(p, note) {
  const can = inStock(p), many = p.sizes.length > 1, price = cost(p); known.set(p.slug, p);
  return `<li class="card" data-slug="${esc(p.slug)}"><div class="tile"><span class="pf"><img src="${esc(photo(p, true))}" alt="" loading="lazy" width="480" height="600"></span>${note || ''}</div>${vs(p)}<h3><a href="${page(p)}">${esc(p.name)}</a></h3><span class="lat">${esc(p.brand)}</span><p class="pr">${price ? `<b>${price}</b>` : ''}</p>${!can ? '<button class="btn line" type="button" disabled>ناموجود</button>' : many ? `<a class="btn line" href="${page(p)}" tabindex="-1" aria-hidden="true">انتخاب حجم</a>` : `<button class="btn line" type="button" aria-label="افزودن ${esc(p.name)} به سبد">افزودن به سبد</button>`}</li>`;
}
/* the card inside a dark panel: the whole card opens the perfume */
export const mini = (p, over) => known.set(p.slug, p) && `<li class="card" data-slug="${esc(p.slug)}"><div class="tile"><span class="pf"><img src="${esc(photo(p, true))}" alt="" loading="lazy" width="480" height="600">${over || ''}</span></div>${vs(p)}<h3><a href="${page(p)}">${esc(p.name)}</a></h3><span class="lat">${esc(p.brand)}</span><p class="pr">${inStock(p) ? `<b>${cost(p)}</b>` : 'ناموجود'}</p></li>`;
export function cards(ul, list, note) {
  ul.innerHTML = list.map((p) => card(p, note && note(p))).join('');
  ul.onclick = (e) => { const b = e.target.closest('button:not(.vs)'); if (!b) return; const p = find(list, b.closest('li').dataset.slug); add(p, first(p), 1); fly($('.tile img', b.closest('li'))); };
  reveal(ul.children);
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
const track = $('.ftrack'); if (track) track.addEventListener('submit', (e) => { e.preventDefault(); location.href = `track.html#${encodeURIComponent(latin($('input', track).value).trim())}`; });
const up = $('.fup'); if (up) up.addEventListener('click', () => scrollTo(0, 0));
badge(); addEventListener('storage', badge); addEventListener('pageshow', badge);
