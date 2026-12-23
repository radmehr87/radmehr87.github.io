/* Banner: the perfume under the pointer comes forward and tells about itself.
   With a mouse: hover or focus. With a finger: tap a bottle or slide over them. The picture is the same on every screen. */
import { $, esc } from '../assets/js/util.js';
import { cost, find, inStock, page } from './core.js?v=28';
import { air, puff } from './air.js?v=28';

const hero = $('#hero'), tell = $('#tell'), word = $('#word'), wide = matchMedia('(min-width:901px)');
const all = [...hero.querySelectorAll('.b')].map((el) => ({ el, slug: el.dataset.b, hit: hero.querySelector(`.hit[data-b=${el.dataset.b}]`), x: parseFloat(el.style.getPropertyValue('--x')) }));
const WORDS = { delina: 'DELINA', 'by-kilian-angels-share': 'ANGELS’ SHARE', bleu: 'BLEU', libre: 'LIBRE', aventus: 'AVENTUS' }, MID = 34.75;
const unit = () => innerWidth * (wide.matches ? 0.01 : 0.0147); // one unit of the scene in px, as --u in style.css
let list = [], items = all, on = '', timer, tour = false;
const put = (el, x, y, s) => { el.style.setProperty('--x', x); el.style.setProperty('--y', y); el.style.setProperty('--s', s); };

function layout() {
  const at = items.findIndex((i) => i.slug === on); hero.classList.toggle('on', at >= 0);
  items.forEach((i, k) => {
    const act = k === at; i.el.classList.toggle('act', act); i.el.classList.toggle('dim', at >= 0 && !act);
    if (at < 0) put(i.el, i.x, 0, 1); else if (act) put(i.el, i.x + (MID - i.x) * 0.2, 2.6, 1.34); else put(i.el, i.x + (k < at ? -1.6 : 1.6), -0.5, 0.9);
  });
  if (at >= 0) {
    const w = WORDS[on]; word.textContent = w; word.classList.toggle('loose', w.length === 4); word.style.setProperty('--f', Math.min(12, 62 / (w.length * 0.8)).toFixed(2));
    let away = 0; // the name moves aside so that the bottle does not cover it
    if (w.length > 4) { const r = document.createRange(); r.selectNodeContents(word); const free = Math.max(0, 32 - r.getBoundingClientRect().width / unit() / 2); away = Math.max(-free, Math.min(free, (MID - items[at].x) * 0.95)); }
    word.style.setProperty('--wx', away.toFixed(2));
  }
}
/* hit areas: percentages of 100 units; a narrow screen shows 68 units */
const spans = all.map((i) => [parseFloat(i.hit.style.left), parseFloat(i.hit.style.width)]);
const hits = () => all.forEach((i, k) => { const z = wide.matches ? 1 : 1.47; i.hit.style.left = `${spans[k][0] * z}%`; i.hit.style.width = `${spans[k][1] * z}%`; });
function write() {
  const p = find(list, on); if (!p) { tell.innerHTML = ''; return; }
  const can = inStock(p), notes = [['شروع', p.top], ['میانه', p.heart], ['پایان', p.base]].filter((r) => r[1]);
  tell.innerHTML = `<h2>${esc(p.name)}</h2><span class="lat">${esc(p.brand)}</span><p>${esc(p.blurb)}</p>${notes.length ? `<dl>${notes.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}<div class="acts">${cost(p) ? `<b>${cost(p)}</b>` : ''}<a class="btn" href="${page(p)}">${can ? 'انتخاب حجم و خرید' : 'دیدن عطر'}</a></div>`;
}
function set(slug, auto) {
  clearTimeout(timer); const same = slug === on; if (same && tour === Boolean(auto)) return; on = slug; tour = Boolean(auto && slug); hero.classList.toggle('tour', tour); if (!same) layout(); if (on) write();
  const i = !same && items.find((x) => x.slug === on); if (i) setTimeout(() => { if (on === i.slug) puff(i.el); }, 240);
}

/* Crossing other bottles on the way to the button does not switch the perfume: a bottle must be held for a moment,
   a little longer when the pointer is moving right, towards the text. */
let lx = 0, wait = '';
hero.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  hero.style.setProperty('--p', (e.clientX / innerWidth * 2 - 1).toFixed(3));
  const hit = e.target.closest('.hit'), slug = hit ? hit.dataset.b : '', right = e.clientX > lx; lx = e.clientX;
  if (tour && !slug) set(''); if (slug && slug === wait) return;
  clearTimeout(timer); wait = ''; if (!slug || (slug === on && !tour)) return;
  if (!on || tour) set(slug); else { wait = slug; timer = setTimeout(() => { wait = ''; set(slug); }, right ? 210 : 90); }
});
hero.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); wait = ''; timer = setTimeout(() => { if (!hero.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) set(''); }, 350); } });
hero.addEventListener('focusin', (e) => { const h = e.target.closest('.hit'); if (h && h.matches(':focus-visible')) set(h.dataset.b); });
hero.addEventListener('click', (e) => { const h = e.target.closest('.hit'); if (h && (h.dataset.b !== on || tour)) { e.preventDefault(); set(h.dataset.b); } else if (!h && !e.target.closest('.say')) set(''); });
/* a finger sliding sideways over the bottles works like the mouse */
let sx = 0, sy = 0;
hero.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
hero.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (Math.abs(t.clientX - sx) < 12 || Math.abs(t.clientX - sx) < Math.abs(t.clientY - sy)) return; const el = document.elementFromPoint(t.clientX, t.clientY), h = el && el.closest('.hit'); if (h) set(h.dataset.b); }, { passive: true });

const start = () => { layout(); hits(); };
if (wide.addEventListener) wide.addEventListener('change', start); else wide.addListener(start);
let ww = innerWidth; addEventListener('resize', () => { if (innerWidth !== ww) { ww = innerWidth; layout(); } });
/* called with every product list: a perfume that is no longer sold leaves the banner */
export function banner(products) {
  list = products; items = all.filter((i) => find(list, i.slug)); all.forEach((i) => { const gone = !items.includes(i); i.el.hidden = gone; i.hit.hidden = gone; });
  if (on && items.some((i) => i.slug === on)) { hero.classList.toggle('tour', tour); layout(); hits(); write(); } else { on = ''; start(); }
}
start();

/* Until somebody touches the banner, the bottles step forward by themselves, one after the other; the heading stays.
   It stops at the first touch or mouse move over the banner and starts again after a quiet while. */
const ORDER = ['bleu', 'delina', 'libre', 'by-kilian-angels-share', 'aventus'], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let turn = 0, next, held = false;
function step() {
  clearTimeout(next); if (still || held) return; const busy = document.hidden || scrollY > hero.offsetHeight * 0.5 || (on && !tour);
  if (busy) { next = setTimeout(step, 1500); return; }
  const go = ORDER.filter((s) => items.some((i) => i.slug === s)); if (!go.length) return;
  if (turn >= go.length) { turn = 0; set('', true); next = setTimeout(step, 4200); return; }
  if (on) { set('', true); next = setTimeout(step, 650); return; } // a breath between two bottles
  set(go[turn], true); turn += 1; next = setTimeout(step, 3600);
}
const rest = () => { clearTimeout(next); if (still) return; held = false; next = setTimeout(step, 9000); };
hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') rest(); });
['touchstart', 'focusin', 'click'].forEach((k) => hero.addEventListener(k, rest, { passive: true }));
/* the entrance of the banner plays once */
function opened() { air(); setTimeout(() => hero.classList.remove('enter'), 3600); if (!still) next = setTimeout(step, 4200); }
if (document.documentElement.classList.contains('intro')) addEventListener('azira-open', opened, { once: true }); else opened();
