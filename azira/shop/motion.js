/* Everything that moves with the scroll. Without this file, or with "reduce motion" on, the page is complete and still. */
import { $ } from '../assets/js/util.js';

const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v) => { const x = lim(v); return x * x * (3 - 2 * x); };

/* 1. Things below the fold rise when they come into view */
const io = !calm && 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
  let n = 0; list.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.style.transitionDelay = `${Math.min(n, 5) * 80}ms`; n += 1; e.target.classList.add('rose'); setTimeout(() => { e.target.classList.remove('wait', 'rose'); e.target.style.transitionDelay = ''; }, 1500); });
}, { rootMargin: '0px 0px -8% 0px' }) : null;
export function reveal(els) { if (io) [...els].forEach((el) => { if (el.getBoundingClientRect().top > innerHeight * 0.96) { el.classList.add('wait'); io.observe(el); } }); }
/* a panel or a chart that plays once when it is reached */
const once = !calm && 'IntersectionObserver' in window ? new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('hold'); once.unobserve(e.target); } }), { threshold: 0.18 }) : null;
export function play(els) { if (once) [...els].forEach((el) => { if (el.getBoundingClientRect().top > innerHeight * 0.9) { el.classList.add('hold'); once.observe(el); } }); }

/* arrows at both sides of a row (.rs): they show while the row is used and fade away after it */
export function arrows(el) {
  let t; const show = () => { if (!el.classList.contains('hint')) el.classList.add('hint'); clearTimeout(t); t = setTimeout(() => el.classList.remove('hint'), 2600); };
  if (calm) return () => {}; el.classList.add('moving');
  ['mousemove', 'touchstart', 'touchend', 'touchcancel'].forEach((k) => el.addEventListener(k, show, { passive: true }));
  if ('IntersectionObserver' in window) { let was = false; new IntersectionObserver((l) => { const now = l[l.length - 1].isIntersecting; if (now && !was) show(); was = now; }, { threshold: 0.35 }).observe(el); }
  return show;
}

/* 2. The bottle flies to the cart */
export function fly(img) {
  const bag = $('.bag'); if (calm || !img || !bag || !img.animate) return;
  root.classList.remove('down'); const a = img.getBoundingClientRect(), b = bag.getBoundingClientRect(); if (!a.width || a.bottom < 0) return;
  const c = img.cloneNode(); c.removeAttribute('id'); c.alt = ''; c.className = 'flyer'; c.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(c);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = Math.max(10, b.top) + b.height / 2 - a.top - a.height / 2, s = 34 / a.width;
  c.animate([{ transform: 'none', borderRadius: '16px', opacity: 1 }, { transform: `translate(${x * 0.45}px,${y * 0.75 - 40}px) scale(${0.5 + s / 2})`, borderRadius: '40%', opacity: 1, offset: 0.55 }, { transform: `translate(${x}px,${y}px) scale(${s})`, borderRadius: '50%', opacity: 0.3 }], { duration: 760, easing: 'cubic-bezier(.45,.05,.3,1)' })
    .onfinish = () => { c.remove(); bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump'); };
}

/* 3. From a card to its page the photo itself grows into place (browsers with view transitions) */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="product.html"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const li = a.closest('.card'), img = li && $('.tile img', li); if (!img) return;
  document.querySelectorAll('.prod>.tile,.card .tile,.card .tile img').forEach((x) => { x.style.viewTransitionName = 'none'; }); (img.closest('.blown') || img).style.viewTransitionName = 'bottle';
  try { sessionStorage.setItem('azira-shop-pic', JSON.stringify([new URL(a.href).searchParams.get('p'), img.getAttribute('src').replace(/-s\.jpg$/, '.jpg')])); } catch (x) { /* private mode */ }
});

/* 4. The first page */
const hero = $('#hero'), over = $('#over'), top = $('.top'), story = $('#story-home'), spy = $('#spy'), jump = $('#jump'), next = $('#next');
let pk = 0, hd = 77, tp = 77, H = innerHeight, W = root.clientWidth, cur = -1, last = scrollY, on = false, seen = false;

const LAST = 3; // four seasons, 0 to 3
let chs = [];
function read() {
  chs = story ? [...story.querySelectorAll('.ch')].map((el, k) => ({ el, k, bg: $('.sg', el), word: $('.sw', el), tx: $('.tx', el), bts: [...el.querySelectorAll('.bt')].map((b) => [b, Number(b.dataset.r), $('picture', b)]), ing: [...el.querySelectorAll('[data-g]')].map((g) => [g, g.dataset.g.split(',').map(Number)]), tab: $(`[data-go="${k}"]`, story) })) : [];
}
function size() {
  H = innerHeight; W = root.clientWidth; hd = top ? top.offsetHeight : 0; tp = W <= 760 ? hd - 57 : hd; root.style.setProperty('--hd', `${hd}px`); root.style.setProperty('--tp', `${tp}px`); // on phones the search row folds away while scrolling down
  if (!hero || root.classList.contains('list')) return;
  root.classList.toggle('pin', !calm && hero.offsetHeight + hd <= H + 4);
  if (story) story.classList.toggle('live', !calm && H >= 480);
  if (next) { root.style.setProperty('--nh', `${next.offsetHeight}px`); pk = parseFloat(getComputedStyle(root).getPropertyValue('--pk')) || 0; } // the next section looks out from under the seasons, --pk high
}
/* t: 0 to 3 through the year. Each season rests for a while, then makes room for the next. */
function scene(t, rise) {
  if (!story.classList.contains('live')) return;
  const h = $('.stage', story).clientHeight - pk, wide = W > 900, pad = wide ? hd : tp, free = h - pad, text = h >= 700 ? 272 : h > 620 ? 240 : h > 540 ? 184 : 134, u = wide ? Math.min(W / 150, free / 100) : Math.min(W / 86, (free - 186 - text) / 60), cx = W * (wide ? 0.345 : 0.5), cy = wide ? pad + free * 0.47 : pad + 112 + 31 * u + Math.max(0, free - 186 - text - 60 * u) * 0.35, gap = wide ? 27 * u : Math.max(27 * u, W * 0.3), low = wide ? '' : `${Math.round(cy + 29 * u + 78)}px`;
  const f = Math.floor(lim(t, 0, LAST)), p = f + ease((lim(t, 0, LAST) - f - 0.33) / 0.34);
  story.at = p; story.moved = t;
  chs.forEach(({ el, k, bg, word, tx, bts, ing, tab }) => {
    const l = p - k, r = t - k, a = 1 - lim((Math.abs(l) - 0.2) / 0.46), hide = a < 0.02; el.style.visibility = hide ? 'hidden' : 'visible'; el.style.pointerEvents = a > 0.6 ? 'auto' : 'none';
    const q = lim((t + 0.5 - k)); tab.lastChild.style.transform = `scaleX(${q.toFixed(3)})`; if (Math.abs(l) < 0.5) tab.setAttribute('aria-current', 'true'); else tab.removeAttribute('aria-current');
    const open = l >= -0.06 ? 'none' : `circle(${(ease((l + 0.9) / 0.84) * 112).toFixed(1)}% at ${wide ? 34 : 50}% ${wide ? 52 : 44}%)`; // the next season opens as a circle from behind its bottles
    bg.style.visibility = Math.abs(l) < 0.98 ? 'visible' : 'hidden'; bg.style.webkitClipPath = open; bg.style.clipPath = open; if (hide) return;
    word.style.opacity = (a * 0.13).toFixed(3); word.style.fontSize = `${(wide ? 33 : 27) * u}px`; word.style.transform = `translate(${cx + r * 14 * u}px,${cy - (wide ? 6 : 14) * u}px) translate(-50%,-50%)`;
    bts.forEach(([b, ra, im], i) => {
      const mid = i === 1, H1 = mid ? 60 : 51, w = Math.min(H1 * ra, mid ? 27 : 25), late = l * (1 + (mid ? 0 : 0.25)), x = (i - 1) * gap / u * (1 + Math.abs(l) * 0.35), y = (-late * 58 + rise * (mid ? 16 : 26)) * u;
      im.lastElementChild.style.height = `${w / ra * u}px`; b.style.width = `${gap - u}px`; b.style.opacity = a.toFixed(3); b.style.transform = `translate(${cx + x * u}px,${cy + 29 * u + y}px) translate(-50%,-100%) rotate(${(l * (i - 1 || 0.4) * 9).toFixed(2)}deg)`;
    });
    ing.forEach(([g, [x, y, s, turn, d]]) => { const far = 1 + Math.abs(l) * 0.5; g.style.opacity = a.toFixed(3); g.style.width = `${s * u}px`; g.style.transform = `translate(${cx + x * far * u}px,${cy + (y * (wide ? 1 : y < 0 ? 0.68 : 0.95) - l * 70 * d - r * 7 * d + rise * 30 * d) * u}px) translate(-50%,-50%) rotate(${(turn + r * 24 * d).toFixed(1)}deg)`; });
    if (tx.style.top !== low) tx.style.top = low; tx.style.opacity = lim(1 - Math.abs(l) * 2.4).toFixed(3); tx.style.transform = `translateY(${(-l * 90).toFixed(1)}px)`;
  });
}
if (story) story.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (!b) return; const k = Number(b.dataset.go), y = story.getBoundingClientRect().top + scrollY;
  scrollTo({ top: story.classList.contains('live') ? y + (story.offsetHeight - H) * (k + 0.3) / (LAST + 0.6) : chs[k].el.getBoundingClientRect().top + scrollY - hd - 10, behavior: calm ? 'auto' : 'smooth' });
});
function frame() {
  on = false; const y = scrollY, dy = y - last; last = y; let more = false;
  if (top && Math.abs(dy) > 3 && W <= 760 && performance.now() > lock) root.classList.toggle('down', dy > 0 && y > (hero && !root.classList.contains('list') ? hero.offsetHeight - 40 : 160));
  if (hero && !root.classList.contains('list')) {
    if (root.classList.contains('pin')) hero.style.setProperty('--k', lim(y / hero.offsetHeight).toFixed(3));
    if (light()) more = true;
    if (story && !story.hidden) {
      const r = story.getBoundingClientRect(), len = r.height - H, t = lim(-r.top / len) * (LAST + 0.6) - 0.3, rise = lim(r.top / H); near = r.top < H && r.bottom > 0; next.classList.toggle('wait-in', r.top > H * 0.45); next.classList.toggle('peek', r.top <= H * 0.45 && r.bottom > H + 4);
      if (near) { if (cur < -0.99 || !seen) cur = t; cur += (t - cur) * 0.16; if (Math.abs(t - cur) > 0.002) more = true; else cur = t; scene(cur, rise); } seen = near;
    }
    watch();
  }
  if (more) go();
}
let near = false, lock = 0;
export function go() { if (!on) { on = true; requestAnimationFrame(frame); } }

/* A warm light passes behind the bottles, right to left, as a panel travels up the screen. The cards themselves stay still.
   The beam has one place in the window; every photo shows the part of it that falls on that photo. */
const beam = new Map();
function light() {
  if (calm) return false; let more = false; const jobs = [], lamps = []; // panels, photos
  document.querySelectorAll('.part').forEach((el) => {
    const r = el.getBoundingClientRect(); if (r.top > H || r.bottom < 0) { beam.set(el, r.top > H ? 0 : 1); return; }
    const to = lim(((H - r.top) / (H + r.height) - 0.16) / 0.62); let s = beam.has(el) ? beam.get(el) : 0; s += (to - s) * 0.075; if (Math.abs(to - s) > 0.0015) more = true; else s = to; beam.set(el, s);
    const w = Math.max(230, r.width * 0.36), x = r.left + r.width * (1.12 - 1.24 * s);
    jobs.push([$('.gl i', el), x - r.left - w, w * 2]); el.querySelectorAll('.am').forEach((a) => { const b = a.parentElement.getBoundingClientRect(); if (b.right > r.left && b.left < r.right) lamps.push([a, x - b.left - w / 2, w]); });
  });
  jobs.forEach(([a, x, w]) => { if (a.w !== w) { a.style.width = `${w}px`; a.w = w; } a.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; });
  lamps.forEach(([a, x, w]) => { if (a.w !== w) { a.style.backgroundSize = `${w}px 100%`; a.w = w; } a.style.backgroundPosition = `${x.toFixed(1)}px 0`; }); // painted, not a layer: layers inside a sideways scroller are misplaced by some phones
  return more;
}

/* the bar with the categories: it stays on top from the first panel to the last one, except over the seasons, and a line under the names moves with the page */
function watch() {
  if (!spy || !spy.children.length) return; const j = jump.getBoundingClientRect().bottom, e = $('#parts2').getBoundingClientRect().bottom, r = story.getBoundingClientRect();
  const show = j < tp + 72 && e > hd + 160 && !(r.top < H * 0.45 && r.bottom > H * 0.6); spy.classList.toggle('on', show); if (!show) return;
  let at = ''; spy.querySelectorAll('a').forEach((a) => { const el = document.getElementById(a.hash.slice(1)); if (el && el.getBoundingClientRect().top < hd + H * 0.35) at = a.hash; });
  spy.querySelectorAll('a').forEach((a) => { const me = a.hash === at; if (me !== a.hasAttribute('aria-current')) { if (me) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } });
  const a = $('[aria-current]', spy), i = $('i', spy); if (a && i) { const d = parseFloat(getComputedStyle(a).paddingLeft); i.style.width = `${a.offsetWidth - d * 2}px`; i.style.transform = `translateX(${a.offsetLeft + d}px)`; }
}
/* on phones the search row stays folded during a jump, so a panel always lands right under the bar */
if (spy) spy.addEventListener('click', (e) => { if (W <= 760 && e.target.closest('a')) { lock = performance.now() + 1600; root.classList.add('down'); } });
/* call after the panels are drawn */
export function home() { read(); size(); cur = -1; go(); }
addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { size(); cur = -1; go(); }); addEventListener('load', home); home();
if (!calm) { reveal(document.querySelectorAll('.orgs .tx>*,.how>div,.sec-h:not(#fh)')); play(document.querySelectorAll('.how-box')); }
/* scent tiles on narrow screens: one is always open; touching or sliding over another opens it, touching the open one goes in */
const fam = [...document.querySelectorAll('.fam a')], small = () => W <= 900, openTile = (a) => { if (a && !a.classList.contains('open')) fam.forEach((x) => x.classList.toggle('open', x === a)); };
if (fam.length) {
  const box = fam[0].parentElement; openTile(fam[1]);
  box.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && small() && !a.classList.contains('open')) { e.preventDefault(); openTile(a); } });
  box.addEventListener('touchmove', (e) => { const el = document.elementFromPoint(e.touches[0].clientX, e.touches[0].clientY); openTile(el && el.closest('.fam a')); }, { passive: true });
}
/* footer: the name rises once, and a light follows the mouse over them */
const mark = $('.fmark'); if (mark) {
  play([mark]); const lit = [...mark.children], at = () => lit.forEach((s) => s.style.setProperty('--ox', `${s.offsetLeft}px`)); at(); addEventListener('resize', at); addEventListener('load', at); let mine = 0;
  if (!calm) {
    mark.addEventListener('pointermove', (e) => { mine = performance.now(); const r = mark.getBoundingClientRect(); mark.style.setProperty('--x', `${e.clientX - r.left}px`); mark.style.setProperty('--y', `${e.clientY - r.top}px`); });
    /* now and then the light passes over the name by itself */
    const pass = () => { const r = mark.getBoundingClientRect(); if (r.top > innerHeight * 0.92 || r.bottom < 0 || document.hidden || performance.now() - mine < 4000) return; at(); const t0 = performance.now(), run = (now) => { const q = (now - t0) / 3800; if (q > 1 || mine > t0) return; mark.style.setProperty('--x', `${(r.width * (0.5 + 0.62 * Math.sin(q * q * (3 - 2 * q) * Math.PI * 2))).toFixed(0)}px`); mark.style.setProperty('--y', '45%'); requestAnimationFrame(run); }; requestAnimationFrame(run); };
    setInterval(pass, 5200);
  }
}
