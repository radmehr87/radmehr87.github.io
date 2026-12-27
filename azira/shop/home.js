import { $, esc, fa, latin } from '../assets/js/util.js';
import { banner } from './hero.js?v=35';
import './notes.js?v=35';
import './compare.js?v=35';
import { banner as strip, banners, parts, shared, short } from './parts.js?v=35';
import { GENDERS, cards, cat, children, family, from, inStock, products, shop, toast, trail } from './core.js?v=35';

/* Without a filter the page shows the panels of parts.js; with one, or with v=all, the list with its filters.
   The address keeps the state: v whole list, c category, b brand, t tag, s order, q search, n how many are shown. */
const KEYS = ['v', 'c', 'b', 't', 's', 'q'], STEP = 24, q = $('#q'), grid = $('#grid'), url = new URLSearchParams(location.search);
const state = { n: Number(url.get('n')) || STEP }; KEYS.forEach((k) => { state[k] = url.get(k) || ''; });
q.value = state.q; let all = [], text = new Map();
const norm = (s) => latin(String(s)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/[\u200c\s’'‘&.-]+/g, '');
const index = (p) => norm([p.name, p.latin, p.brand, p.top, p.heart, p.base, GENDERS[p.gender], ...p.tags, ...p.scents].join(' '));
const fits = (p, skip) => {
  if (state.c && skip !== 'c' && !family(state.c).some((c) => p.cats.includes(c))) return false;
  if (state.b && skip !== 'b' && p.brand !== state.b) return false; if (state.t && skip !== 't' && !p.tags.includes(state.t)) return false;
  return state.q.replace(/ادکلن|ادوکلن/g, 'عطر').trim().split(/\s+/).every((x) => text.get(p.slug).includes(norm(x)));
};
const ORDER = { new: (a, b) => b.id - a.id, low: (a, b) => (from(a) || 1e15) - (from(b) || 1e15), high: (a, b) => (from(b) || 0) - (from(a) || 0) };
const chip = (slug, name, on) => `<button type="button" data-c="${esc(slug)}" aria-pressed="${on}">${esc(name)}</button>`;
function select(el, key, first, count) {
  const m = {}; all.filter((p) => fits(p, key)).forEach((p) => count(p).forEach((v) => { m[v] = (m[v] || 0) + 1; })); if (state[key] && !m[state[key]]) m[state[key]] = 0;
  const names = Object.keys(m).sort((a, b) => a.localeCompare(b, 'fa'));
  el.innerHTML = `<option value="">${first}</option>${names.map((v) => `<option value="${esc(v)}" ${v === state[key] ? 'selected' : ''}>${esc(v)} (${fa(m[v])})</option>`).join('')}`;
}
const root = document.documentElement; let home = null;
function draw() {
  if (state.c && (!cat(state.c) || (all.length && !cat(state.c).menu && !all.some((x) => family(state.c).some((c) => x.cats.includes(c)))))) state.c = ''; /* a category without perfumes opens the first page */ const now = !KEYS.some((k) => state[k].trim());
  if (home !== null && home !== now) scrollTo(0, 0);
  root.classList.toggle('list', !now); if (now && (!home || fresh)) parts(all); home = now; fresh = false; if (!now) lister(); keep();
}
function keep() {
  const s = new URLSearchParams(); KEYS.forEach((k) => state[k] && s.set(k, state[k])); if (state.n > STEP) s.set('n', state.n); const t = s.toString();
  history.replaceState(null, '', location.pathname + (t ? `?${t}` : '') + location.hash);
}
function lister() {
  $('#lt').textContent = state.c ? cat(state.c).name : state.b || state.t || 'همهٔ عطرها';
  const path = trail(state.c), top = [...path].reverse().find((c) => c.menu) || path[0];
  $('#cats').innerHTML = chip('', 'همهٔ عطرها', !state.c) + shop.cats.filter((c) => c.menu).map((c) => chip(c.slug, c.name, top && c.slug === top.slug)).join('');
  const kids = state.c ? (children(state.c).filter((c) => !c.menu).length ? children(state.c) : top && top.slug !== state.c ? children(cat(state.c).parent) : []).filter((c) => !c.menu && (c.slug === state.c || all.some((p) => family(c.slug).some((x) => p.cats.includes(x))))) : [], names = short(kids);
  $('#subs').hidden = !kids.length; $('#subs').innerHTML = kids.map((c, i) => chip(c.slug, names[i], c.slug === state.c)).join('');
  select($('#brand'), 'b', 'همهٔ برندها', (p) => [p.brand]); select($('#tag'), 't', 'همهٔ ویژگی‌ها', (p) => p.tags); $('#sort').value = state.s;
  const list = all.filter((p) => fits(p)); if (ORDER[state.s]) list.sort(ORDER[state.s]); const half = /^(wo)?men\b/.test(state.c), rank = (p) => (inStock(p) ? 0 : 2) + (half && !state.s && shared(p) ? 1 : 0), ready = [0, 1, 2, 3].reduce((a, r) => a.concat(list.filter((p) => rank(p) === r)), []);
  const shown = ready.slice(0, state.n), ads = banners().filter((b) => b[1] !== `./?c=${state.c}`); grid.innerHTML = '';
  for (let i = 0; i < shown.length; i += 12) { // 12 fills whole rows of 4, 3 and 2
    if (i % 24 === 12) grid.insertAdjacentHTML('beforeend', strip(ads[((i - 12) / 24) % ads.length])); // one banner in every 24
    const ul = document.createElement('ul'); ul.className = 'grid'; grid.append(ul); cards(ul, shown.slice(i, i + 12), half && ((p) => (shared(p) ? '<span class="both">مشترک</span>' : '')));
  } const left = ready.length - state.n;
  $('#more').hidden = left <= 0; $('#more').textContent = `نمایش ${fa(Math.min(STEP, left))} عطر دیگر`;
  $('#none').hidden = list.length > 0 || !all.length; $('#found').textContent = all.length ? `${fa(list.length)} عطر` : '';
}
const change = (o) => { Object.assign(state, { n: STEP }, o); draw(); };
['#cats', '#subs'].forEach((s) => $(s).addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const c = b.dataset.c; change({ c: c === state.c && s === '#subs' ? cat(c).parent : c, b: '', t: '', v: c ? '' : 'all' });
  const again = document.querySelector(`${s} [data-c="${c}"]`); if (again) again.focus({ preventScroll: true });
}));
$('#brand').addEventListener('change', (e) => change({ b: e.target.value, v: 'all' })); $('#tag').addEventListener('change', (e) => change({ t: e.target.value, v: 'all' })); $('#sort').addEventListener('change', (e) => change({ s: e.target.value, v: 'all' }));
$('#more').addEventListener('click', () => { const at = grid.querySelectorAll('.card').length; state.n += STEP; draw(); const c = grid.querySelectorAll('.card')[at], a = c && $('a', c); if (a) a.focus({ preventScroll: true }); });
/* typing in the header searches the whole shop and shows the result from its start */
q.addEventListener('input', () => { change(q.value.trim() ? { q: q.value, c: '', b: '', t: '' } : { q: '' }); if (q.value.trim()) scrollTo(0, 0); });
$('.find').addEventListener('submit', (e) => { e.preventDefault(); q.blur(); scrollTo(0, 0); });
$('#clear').addEventListener('click', () => { q.value = ''; change({ c: '', b: '', t: '', q: '', v: 'all' }); });
$('#orgGo').addEventListener('click', () => { try { sessionStorage.setItem('azira-shop-kind', 'org'); } catch (e) { /* the choice is also in the cart */ } $(home ? '#jump' : '#products').scrollIntoView(); toast('عطرها را انتخاب کنید؛ تعداد را در سبد می‌نویسید.'); });
let fresh = false;
products((list) => { all = list; text = new Map(list.map((p) => [p.slug, index(p)])); fresh = true; banner(list); draw(); if (home && location.hash && scrollY < 5) { const e = document.getElementById(location.hash.slice(1)); if (e) e.scrollIntoView(); } })
  .then(() => { if (!all.length) { root.classList.add('list'); $('#none').hidden = false; $('#none p').textContent = 'فهرست عطرها نیامد. صفحه را دوباره باز کنید.'; } });
