import { $, esc, fa, latin } from '../assets/js/util.js';
import { banner } from './hero.js?v=3';
import { GENDERS, cards, cat, children, family, from, inStock, products, shop, toast, trail } from './core.js?v=3';

/* The address keeps the state: c category, b brand, t tag, s order, q search, n how many are shown. */
const KEYS = ['c', 'b', 't', 's', 'q'], STEP = 24, q = $('#q'), grid = $('#grid'), url = new URLSearchParams(location.search);
const state = { n: Number(url.get('n')) || STEP }; KEYS.forEach((k) => { state[k] = url.get(k) || ''; });
q.value = state.q; let all = [], text = new Map();
const norm = (s) => latin(String(s)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/[\u200c\s’'‘&.-]+/g, '');
const index = (p) => norm([p.name, p.latin, p.brand, p.top, p.heart, p.base, GENDERS[p.gender], ...p.tags, ...p.scents].join(' '));
const fits = (p, skip) => {
  if (state.c && skip !== 'c' && !family(state.c).some((c) => p.cats.includes(c))) return false;
  if (state.b && skip !== 'b' && p.brand !== state.b) return false; if (state.t && skip !== 't' && !p.tags.includes(state.t)) return false;
  return state.q.trim().split(/\s+/).every((x) => text.get(p.slug).includes(norm(x)));
};
const ORDER = { new: (a, b) => b.id - a.id, low: (a, b) => (from(a) || 1e15) - (from(b) || 1e15), high: (a, b) => (from(b) || 0) - (from(a) || 0) };
/* "عطر زنانه گرم" beside "عطر زنانه خنک" is shown as "گرم" and "خنک" */
function short(list) {
  const w = list.map((c) => c.name.split(' ')); let k = 0; while (list.length > 1 && w.every((x) => x.length > k + 1 && x[k] === w[0][k])) k += 1; return w.map((x) => x.slice(k).join(' '));
}
const chip = (slug, name, on) => `<button type="button" data-c="${esc(slug)}" aria-pressed="${on}">${esc(name)}</button>`;
function select(el, key, first, count) {
  const m = {}; all.filter((p) => fits(p, key)).forEach((p) => count(p).forEach((v) => { m[v] = (m[v] || 0) + 1; })); if (state[key] && !m[state[key]]) m[state[key]] = 0;
  const names = Object.keys(m).sort((a, b) => a.localeCompare(b, 'fa'));
  el.innerHTML = `<option value="">${first}</option>${names.map((v) => `<option value="${esc(v)}" ${v === state[key] ? 'selected' : ''}>${esc(v)} (${fa(m[v])})</option>`).join('')}`;
}
function draw() {
  if (state.c && !cat(state.c)) state.c = '';
  const path = trail(state.c), top = [...path].reverse().find((c) => c.menu) || path[0];
  $('#cats').innerHTML = chip('', 'همهٔ عطرها', !state.c) + shop.cats.filter((c) => c.menu).map((c) => chip(c.slug, c.name, top && c.slug === top.slug)).join('');
  const kids = state.c ? (children(state.c).filter((c) => !c.menu).length ? children(state.c) : top && top.slug !== state.c ? children(cat(state.c).parent) : []).filter((c) => !c.menu) : [], names = short(kids);
  $('#subs').hidden = !kids.length; $('#subs').innerHTML = kids.map((c, i) => chip(c.slug, names[i], c.slug === state.c)).join('');
  select($('#brand'), 'b', 'همهٔ برندها', (p) => [p.brand]); select($('#tag'), 't', 'همهٔ ویژگی‌ها', (p) => p.tags); $('#sort').value = state.s;
  const list = all.filter((p) => fits(p)); if (ORDER[state.s]) list.sort(ORDER[state.s]); const ready = list.filter(inStock).concat(list.filter((p) => !inStock(p)));
  cards(grid, ready.slice(0, state.n)); const left = ready.length - state.n;
  $('#more').hidden = left <= 0; $('#more').textContent = `نمایش ${fa(Math.min(STEP, left))} عطر دیگر`;
  $('#none').hidden = list.length > 0 || !all.length; $('#found').textContent = all.length ? `${fa(list.length)} عطر` : '';
  const s = new URLSearchParams(); KEYS.forEach((k) => state[k] && s.set(k, state[k])); if (state.n > STEP) s.set('n', state.n); const t = s.toString();
  history.replaceState(null, '', location.pathname + (t ? `?${t}` : '') + location.hash);
}
const change = (o) => { Object.assign(state, { n: STEP }, o); draw(); };
const toList = () => $('#products').scrollIntoView();
['#cats', '#subs'].forEach((s) => $(s).addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const c = b.dataset.c; change({ c: c === state.c && s === '#subs' ? cat(c).parent : c, b: '', t: '' });
  const again = document.querySelector(`${s} [data-c="${c}"]`); if (again) again.focus({ preventScroll: true });
}));
$('#brand').addEventListener('change', (e) => change({ b: e.target.value })); $('#tag').addEventListener('change', (e) => change({ t: e.target.value })); $('#sort').addEventListener('change', (e) => change({ s: e.target.value }));
$('#more').addEventListener('click', () => { const at = grid.children.length; state.n += STEP; draw(); const a = grid.children[at] && $('a', grid.children[at]); if (a) a.focus({ preventScroll: true }); });
q.addEventListener('input', () => change({ q: q.value }));
$('.find').addEventListener('submit', (e) => { e.preventDefault(); q.blur(); toList(); });
$('#clear').addEventListener('click', () => { q.value = ''; change({ c: '', b: '', t: '', q: '' }); });
$('#orgGo').addEventListener('click', () => { try { sessionStorage.setItem('azira-shop-kind', 'org'); } catch (e) { /* the choice is also in the cart */ } toList(); toast('عطرها را انتخاب کنید؛ تعداد را در سبد می‌نویسید.'); });
let came = false;
products((list) => { all = list; text = new Map(list.map((p) => [p.slug, index(p)])); banner(list); draw(); if (!came && (state.q || state.c || state.b || state.t) && !scrollY) toList(); came = true; })
  .then(() => { if (!all.length) { $('#none').hidden = false; $('#none p').textContent = 'فهرست عطرها نیامد. صفحه را دوباره باز کنید.'; } });
