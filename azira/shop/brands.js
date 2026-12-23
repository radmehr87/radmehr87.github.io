/* The brand window of the first page: choose a house, its bottles come forward. */
import { $, esc, fa } from '../assets/js/util.js';
import { cost, from, inStock, page, photo, toman } from './core.js?v=18';
import { FEEL, SEASON_FA, call, cut, ratio } from './season.js?v=18';

const FA = {
  "Parfums de Marly": "پارفومز د مارلی", "Xerjoff": "زرجوف", "Tom Ford": "تام فورد", "Giorgio Armani": "جورجیو آرمانی", "Lattafa": "لطافه", "Louis Vuitton": "لویی ویتون", "Yves Saint Laurent": "ایو سن لورن", "Versace": "ورساچه", "Jean Paul Gaultier": "ژان پل گوتیه", "Lancôme": "لانکوم", "Burberry": "باربری", "Chanel": "شنل", "Kilian Paris": "بای کیلیان", "Amouage": "آمواج", "Carolina Herrera": "کارولینا هررا", "Creed": "کرید", "Nasomatto": "ناسوماتو", "Victoria's Secret": "ویکتوریا سکرت", "Narciso Rodriguez": "نارسیسو رودریگز", "Hermès": "هرمس", "Tiziana Terenzi": "تیزیانا ترنزی", "Bvlgari": "بولگاری", "Dior": "دیور", "Alfred Dunhill": "دانهیل", "Paco Rabanne": "پاکو رابان", "Gucci": "گوچی", "Ariana Grande": "آریانا گرانده", "Kayali": "کایالی", "Memo Paris": "ممو پاریس", "Lalique": "لالیک", "Azzaro": "آزارو", "Ex Nihilo": "اکس نیهیلو", "Shiseido": "شیسیدو", "Tommy Hilfiger": "تامی هیلفیگر", "Penhaligon's": "پنهالیگونز", "Playboy": "پلی‌بوی", "Captain Black": "کاپیتان بلک", "Aurora Scents": "آرورا سنتس", "Escentric Molecules": "اسنتریک مولکولز", "Armaf": "آرماف", "Marc-Antoine Barrois": "مارک آنتوان باروا", "Cartier": "کارتیه", "Le Labo": "لی لابو", "Jacques Bogart": "ژاک بوگارت", "Nikos": "نیکوس", "Jesus Del Pozo": "خسوس دل پوزو", "Lacoste": "لاگوست", "Evaflor": "اوافلور", "Sospiro": "سوسپیرو", "Calvin Klein": "کالوین کلاین", "Orto Parisi": "اورتو پاریسی", "Davidoff": "دیویدف", "Hugo Boss": "هوگو باس"};
export const brandFa = (b) => FA[b] || b;
const box = $('#brands'), rail = $('.rail', box), names = $('.names', box), TOP = 17, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const link = (b) => `./?b=${encodeURIComponent(b)}`, and = (l) => l.join(' و ');
let sum = '';

/* what the perfumes of a house have in common, read from their scent profiles */
function taste(list) {
  const x = list.map((p) => p.profile).filter(Boolean); if (!x.length) return '';
  const mean = (f) => x.reduce((a, p) => a + (f(p) || 0), 0) / x.length, feel = Object.keys(FEEL).map((k) => [k, mean((p) => p.feel[k])]).sort((a, b) => b[1] - a[1]).slice(0, 2).filter((f) => f[1] >= 25).map((f) => FEEL[f[0]].split(' و ')[0]);
  const every = x.length ? SEASON_FA.map((n, i) => mean((p) => p.seasons[i])) : []; if (Math.max(...every) - Math.min(...every) < 22) return feel.length ? `بیشتر ${and(feel)}، برای همهٔ سال` : '';
  const sea = SEASON_FA.map((n, i) => [n, mean((p) => p.seasons[i])]).sort((a, b) => b[1] - a[1]), good = sea.slice(0, 2).filter((s) => s[1] >= sea[0][1] - 18).map((s) => s[0]);
  return feel.length ? `بیشتر ${and(feel)}، مناسب ${and(good)}` : '';
}
const banner = ([b, list], n) => {
  const ready = list.filter(inStock), three = ready.concat(list.filter((p) => !inStock(p))).sort((x, y) => (ratio(y) > 0) - (ratio(x) > 0)).slice(0, 3), low = Math.min(...ready.map((p) => from(p) || Infinity)), t = taste(list);
  const pics = [1, 0, 2].map((k) => three[k]).map((p, i) => (p ? `<span class="rp p${i}">${cut(p) || `<img class="sq" src="${esc(photo(p, true))}" alt="">`}</span>` : '')).join('');
  return `<a class="rb t${n % 6}" href="${link(b)}" draggable="false"><span class="rw" aria-hidden="true" dir="ltr" style="--f:${Math.min(21, 94 / (b.length * 0.6)).toFixed(1)}">${esc(b)}</span><span class="rps" aria-hidden="true">${pics}</span>
    <span class="ri"><b>${esc(brandFa(b))}</b><span>${fa(list.length)} عطر${Number.isFinite(low) ? `، از ${toman(low)}` : ''}</span>${t ? `<em>${t}</em>` : ''}<i>دیدن عطرها</i></span></a>`;
};
export function brands(all) {
  const m = {}; all.forEach((p) => { if (/^[A-Z]/.test(p.brand || '')) (m[p.brand] = m[p.brand] || []).push(p); });
  const houses = Object.keys(m).map((b) => [b, m[b]]).sort((a, b) => b[1].length - a[1].length); box.hidden = !houses.length; if (!houses.length) return;
  const key = JSON.stringify(houses.map(([b, l]) => [b, l.map((p) => [p.slug, cost(p), inStock(p)])])); if (key === sum) return; sum = key;
  rail.innerHTML = houses.slice(0, TOP).map(banner).join('');
  const line = (x) => houses.map((h) => h[0]).sort((a, b) => a.localeCompare(b, 'en')).map((b) => `<a href="${link(b)}" draggable="false"${x ? ' tabindex="-1" aria-hidden="true"' : ''}>${esc(b)}</a>`).join('');
  $('.run', names).innerHTML = line(false) + (calm ? '' : line(true)); start();
}

/* The rail: banners pass by slowly, faster while the page scrolls; a finger or the mouse can pull it. The names below run the other way.
   With "reduce motion" both are plain rows that scroll sideways. */
let bs = [], step = 0, total = 0, W = 0, off = 0, vel = 0, goal = null, held = false, over = false, still = false, seen = false, came = 0, loop = 0, was = 0, sy = scrollY, nx = 0, half = 0, nHeld = false, nOver = false, nv = 0;
const wrap = (v, n) => ((v % n) + n) % n;
function measure() { bs = [...rail.children]; if (!bs.length || calm) return; W = rail.clientWidth; const w = bs[0].offsetWidth; step = w * 1.045; total = step * bs.length; half = $('.run', names).scrollWidth / 2; }
const place = (i) => wrap(off - i * step + total / 2, total) - total / 2; // distance of a banner from the middle, in px
function paint() {
  const e = 1 - (1 - came) ** 3;
  bs.forEach((el, i) => {
    const x = place(i) - (1 - e) * W * 0.7, d = x / step, a = Math.abs(d), hide = Math.abs(x) > W / 2 + step * 0.62; if (hide) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
    const n = Math.min(1, a); el.style.visibility = 'visible'; el.style.zIndex = a < 0.5 ? 2 : 1; el.style.setProperty('--d', Math.max(-1.5, Math.min(1.5, d)).toFixed(3)); el.style.setProperty('--a', n.toFixed(3));
    el.style.transform = `translate(-50%,0) translateX(${x.toFixed(1)}px) perspective(1400px) rotateY(${(Math.max(-1.2, Math.min(1.2, d)) * -13).toFixed(2)}deg) scale(${(1 - n * 0.1).toFixed(3)})`;
  });
  if (half) $('.run', names).style.transform = `translateX(${(-wrap(nx, half)).toFixed(1)}px)`;
}
function tick(now) {
  if (!seen) { loop = 0; return; } loop = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - (was || now)) / 1000), y = scrollY, dy = Math.min(60, Math.abs(y - sy)); was = now; sy = y;
  came = Math.min(1, came + dt / 1.1); const rest = held || over || still || goal !== null;
  if (goal !== null) { off += (goal - off) * Math.min(1, dt * 7); if (Math.abs(goal - off) < 0.4) { off = goal; goal = null; } } else if (!held) { const f = Math.abs(off / step - Math.round(off / step)); vel += ((rest ? 0 : step * (0.03 + f * f * 2.2)) - vel) * Math.min(1, dt * 2.6); off += vel * dt + (still || over ? 0 : dy * 0.3); }
  if (!nHeld) { nv += ((nOver || still ? 0 : 46) - nv) * Math.min(1, dt * 2.6); nx += nv * dt + (still ? 0 : dy * 0.5); }
  paint();
}
function wake() { if (seen && !loop && !calm) { was = 0; sy = scrollY; loop = requestAnimationFrame(tick); } }
/* pull with a finger or the mouse; a pull is not a click */
function pull(el, on, move, end) {
  let x0 = 0, y0 = 0, x = 0, t = 0, v = 0, act = 0, moved = false; // act: 1 touched, 2 pulling
  const down = (a, b) => { x0 = a; x = a; y0 = b; t = performance.now(); v = 0; act = 1; moved = false; };
  const go = (a, b, e) => { if (!act) return; if (act === 1) { const p = Math.abs(a - x0), q = Math.abs(b - y0); if (p < 6 && q < 6) return; if (q > p) { act = 0; return; } act = 2; moved = true; x = a; on(); el.classList.add('pull'); } if (e.cancelable) e.preventDefault(); const n = performance.now(), dx = a - x; v = v * 0.6 + (dx / Math.max(8, n - t)) * 400; x = a; t = n; move(dx); };
  const up = () => { if (act === 2) { el.classList.remove('pull'); end(performance.now() - t > 90 ? 0 : v); } act = 0; };
  el.addEventListener('touchstart', (e) => { if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true }); el.addEventListener('touchmove', (e) => go(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false }); el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
  el.addEventListener('mousedown', (e) => { if (e.button === 0) down(e.clientX, e.clientY); }); addEventListener('mousemove', (e) => go(e.clientX, e.clientY, e)); addEventListener('mouseup', up);
  el.addEventListener('dragstart', (e) => e.preventDefault()); el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
}
const to = (i) => { goal = off - place(i); vel = 0; };
const move = (n) => { if (calm) { rail.scrollLeft -= n * rail.clientWidth * 0.8; return; } const base = goal === null ? off : goal; goal = Math.round(base / step + n) * step; vel = 0; };
if (!calm) {
  box.classList.add('moving');
  pull(rail, () => { held = true; goal = null; }, (dx) => { off += dx; }, (v) => { held = false; vel = 0; goal = Math.round((off + v * 0.45) / step) * step; });
  pull(names, () => { nHeld = true; }, (dx) => { nx -= dx; }, (v) => { nHeld = false; nv = -v * 1.6; });
  if (matchMedia('(hover:hover)').matches) { rail.addEventListener('mouseenter', () => { over = true; }); rail.addEventListener('mouseleave', () => { over = false; }); names.addEventListener('mouseenter', () => { nOver = true; }); names.addEventListener('mouseleave', () => { nOver = false; }); }
  rail.addEventListener('focusin', (e) => { const i = bs.indexOf(e.target); if (i >= 0 && e.target.matches(':focus-visible')) { over = true; to(i); } rail.scrollLeft = 0; }); rail.addEventListener('focusout', () => { over = false; });
  names.addEventListener('focusin', (e) => { names.scrollLeft = 0; if (e.target.matches(':focus-visible')) { nOver = true; nx = e.target.offsetLeft - 40; } }); names.addEventListener('focusout', () => { nOver = false; });
  if ('IntersectionObserver' in window) new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; wake(); }, { rootMargin: '60px 0px' }).observe(box); else seen = true;
  addEventListener('resize', () => { const k = step ? off / step : 0; measure(); off = k * step; if (bs.length) paint(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
}
$('.rn', box).addEventListener('click', () => move(1)); $('.rp0', box).addEventListener('click', () => move(-1));
const hold = $('.rh', box); hold.hidden = calm; hold.addEventListener('click', () => { still = !still; hold.setAttribute('aria-pressed', still); hold.setAttribute('aria-label', still ? 'ادامهٔ حرکت برندها' : 'ایستادن حرکت برندها'); });
function start() { if (calm) return; measure(); paint(); wake(); }
