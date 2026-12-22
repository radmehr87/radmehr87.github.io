/* Banner: the perfume under the pointer comes forward and tells about itself.
   Wide screens: hover or focus. Phones: one perfume is always in front; swipe or tap a neighbour. */
import { $, esc, plain } from '../assets/js/util.js';
import { add, find, first, open, toman } from './core.js';

const hero = $('#hero'), tell = $('#tell'), word = $('#word'), wide = matchMedia('(min-width:901px)');
const all = [...hero.querySelectorAll('.b')].map((el) => ({ el, slug: el.dataset.b, hit: hero.querySelector(`.hit[data-b=${el.dataset.b}]`), x: parseFloat(el.style.getPropertyValue('--x')) }));
const WORDS = { delina: 'DELINA', baccarat: 'BACCARAT', bleu: 'BLEU', libre: 'LIBRE', aventus: 'AVENTUS' }, MID = 34.75;
let list = [], items = all, on = '', timer;
const put = (el, x, y, s) => { el.style.setProperty('--x', x); el.style.setProperty('--y', y); el.style.setProperty('--s', s); };

function layout() {
  const at = items.findIndex((i) => i.slug === on), n = items.length, mid = innerWidth > 560 ? hero.clientWidth / 26 : 20;
  hero.classList.toggle('on', at >= 0);
  items.forEach((i, k) => {
    const act = k === at; let o = k - at;
    i.el.classList.toggle('act', act); i.el.classList.toggle('dim', at >= 0 && !act);
    if (wide.matches) {
      i.el.classList.remove('far'); i.hit.className = 'hit';
      if (at < 0) put(i.el, i.x, 0, 1); else if (act) put(i.el, i.x + (MID - i.x) * 0.2, 2.6, 1.34); else put(i.el, i.x + (o < 0 ? -1.6 : 1.6), -0.5, 0.9);
    } else {
      if (o > n / 2) o -= n; if (o < -n / 2) o += n; const near = Math.abs(o) === 1;
      put(i.el, mid + o * 14.5, act ? 1 : -0.6, act ? 1.22 : 0.82); i.el.classList.toggle('far', !act && !near);
      i.hit.className = `hit ${act ? 'mid' : near ? 'side' : ''}`;
    }
  });
  if (at >= 0) {
    const w = WORDS[on]; word.textContent = w; word.classList.toggle('loose', w.length === 4); word.style.setProperty('--f', (wide.matches ? Math.min(12, 62 / (w.length * 0.8)) : Math.min(8, 37 / (w.length * 0.8))).toFixed(2));
    let away = 0; // the name moves aside so that the bottle does not cover it
    if (wide.matches && w.length > 4) { const r = document.createRange(); r.selectNodeContents(word); const free = Math.max(0, 32 - r.getBoundingClientRect().width / innerWidth * 50); away = Math.max(-free, Math.min(free, (MID - items[at].x) * 0.95)); }
    word.style.setProperty('--wx', away.toFixed(2));
  }
}
/* hit areas: percentages of the banner on wide screens (in the page), thirds on phones */
const spans = all.map((i) => i.hit.getAttribute('style'));
function hits() {
  const at = items.findIndex((i) => i.slug === on), n = items.length;
  all.forEach((i, k) => { i.hit.style.cssText = spans[k]; });
  if (!wide.matches) items.forEach((i, k) => { const o = (k - at + n) % n; if (o === 0) i.hit.style.cssText = 'left:26%;width:48%'; else if (o === 1) i.hit.style.cssText = 'left:74%;width:26%'; else if (o === n - 1) i.hit.style.cssText = 'left:0;width:26%'; });
}
function write() {
  const p = find(list, on); if (!p) { tell.innerHTML = ''; return; }
  const s = first(p), can = open(s), notes = [['شروع', p.top], ['میانه', p.heart], ['پایان', p.base]].filter((r) => r[1]);
  tell.innerHTML = `<h2>${esc(p.name)}</h2><span class="lat">${esc(p.brand)}</span><p>${esc(p.blurb)}</p>${notes.length ? `<dl>${notes.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}<div class="acts">${s.price ? `<b>${toman(s.price)}</b>` : ''}<button class="btn" type="button" ${can ? '' : 'disabled'}>${can ? 'افزودن به سبد' : 'ناموجود'}</button><a href="product.html?p=${encodeURIComponent(p.slug)}" aria-label="دیدن ${esc(p.name)}، ${plain(s.ml)} میل">دیدن عطر</a></div>`;
  $('button', tell).addEventListener('click', () => add(p, s.ml, 1));
}
function set(slug) { clearTimeout(timer); if (slug === on) return; on = slug; layout(); hits(); if (on) write(); }
const step = (d) => { const n = items.length, at = items.findIndex((i) => i.slug === on); set(items[(at + d + n) % n].slug); };

/* Crossing other bottles on the way to the button does not switch the perfume: a bottle must be held for a moment,
   a little longer when the pointer is moving right, towards the text. */
let lx = 0, wait = '';
hero.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !wide.matches) return;
  hero.style.setProperty('--p', (e.clientX / innerWidth * 2 - 1).toFixed(3));
  const hit = e.target.closest('.hit'), slug = hit ? hit.dataset.b : '', right = e.clientX > lx; lx = e.clientX;
  if (slug && slug === wait) return;
  clearTimeout(timer); wait = ''; if (!slug || slug === on) return;
  if (!on) set(slug); else { wait = slug; timer = setTimeout(() => { wait = ''; set(slug); }, right ? 210 : 90); }
});
hero.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && wide.matches) { clearTimeout(timer); wait = ''; timer = setTimeout(() => { if (!hero.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) set(''); }, 350); } });
hero.addEventListener('focusin', (e) => { const h = e.target.closest('.hit'); if (h && wide.matches && h.matches(':focus-visible')) set(h.dataset.b); });
hero.addEventListener('click', (e) => { const h = e.target.closest('.hit'); if (h && h.dataset.b !== on) { e.preventDefault(); set(h.dataset.b); } });
let sx = null, sy = 0;
hero.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
hero.addEventListener('touchend', (e) => { if (sx === null || !on) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1); });

const start = () => { const keep = on; on = ''; if (!items.length) return; if (wide.matches) { layout(); hits(); } else set(keep || (items[2] || items[0]).slug); };
if (wide.addEventListener) wide.addEventListener('change', start); else wide.addListener(start);
let ww = innerWidth; addEventListener('resize', () => { if (innerWidth !== ww) { ww = innerWidth; layout(); } });
/* called with every product list: a perfume that is no longer sold leaves the banner */
export function banner(products) {
  list = products; items = all.filter((i) => find(list, i.slug)); all.forEach((i) => { const gone = !items.includes(i); i.el.hidden = gone; i.hit.hidden = gone; });
  if (on && items.some((i) => i.slug === on)) { layout(); hits(); write(); } else start();
}
start();
