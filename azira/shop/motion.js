/* Everything that moves with the scroll. Without this file, or with "reduce motion" on, the page is complete and still. */
import { $ } from '../assets/js/util.js';

const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v) => { const x = lim(v); return x * x * (3 - 2 * x); };

/* 1. Things below the fold rise when they come into view */
const io = !calm && 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
  let n = 0; list.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.style.transitionDelay = `${Math.min(n, 5) * 80}ms`; n += 1; e.target.classList.add('in'); setTimeout(() => { e.target.classList.remove('wait', 'in'); e.target.style.transitionDelay = ''; }, 1500); });
}, { rootMargin: '0px 0px -8% 0px' }) : null;
export function reveal(els) { if (io) [...els].forEach((el) => { if (el.getBoundingClientRect().top > innerHeight * 0.96) { el.classList.add('wait'); io.observe(el); } }); }
/* a panel or a chart that plays once when it is reached */
const once = !calm && 'IntersectionObserver' in window ? new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('hold'); once.unobserve(e.target); } }), { threshold: 0.18 }) : null;
export function play(els) { if (once) [...els].forEach((el) => { if (el.getBoundingClientRect().top > innerHeight * 0.9) { el.classList.add('hold'); once.observe(el); } }); }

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
  document.querySelectorAll('.prod>.tile,.card .tile img').forEach((x) => { x.style.viewTransitionName = 'none'; }); img.style.viewTransitionName = 'bottle';
  try { sessionStorage.setItem('azira-shop-pic', JSON.stringify([new URL(a.href).searchParams.get('p'), img.getAttribute('src').replace(/-s\.jpg$/, '.jpg')])); } catch (x) { /* private mode */ }
});

/* 4. The first page */
const hero = $('#hero'), over = $('#over'), top = $('.top'), story = $('#story-home'), spy = $('#spy'), jump = $('#jump'), brands = $('#brands');
let hd = 77, H = innerHeight, W = root.clientWidth, cur = -1, last = scrollY, vel = 0, on = false, bx = 0, seen = false, before = 0;

/* ingredients: step, place around the bottle (one unit = 1% of the stage), size, turn, depth, place in the last picture */
const ING = { lavender: [1, -33, 8, 42, -10, 1.15, -25, -20, 24], mandarin: [1, 31, -20, 28, 8, 0.8, 26, 21, 19], currant: [1, 27, 27, 25, -8, 1.35, 21, 1, 13], petit: [1, -27, -31, 21, 24, 0.65, -30, 5, 14],
  blossom: [2, -31, -13, 39, -6, 1, -22, 26, 21], jasmine: [2, 31, 15, 31, 10, 1.25, 24, -19, 19], vanilla: [3, -32, 13, 40, -4, 1.2, -9, 35, 22], cedar: [3, 32, 21, 31, 6, 1, 9, 36, 19], amber: [3, 28, -24, 19, 14, 0.7, 31, 6, 10] };
const parts = story ? [...story.querySelectorAll('[data-i]')].map((el) => [el, ING[el.dataset.i]]) : [], says = story ? [...story.querySelectorAll('[data-s]')] : [];

function size() {
  H = innerHeight; W = root.clientWidth; hd = top ? top.offsetHeight : 0; root.style.setProperty('--hd', `${hd}px`);
  if (!hero || root.classList.contains('list')) return;
  const wide = W > 900; root.classList.toggle('pin', !calm && wide && hero.offsetHeight + hd <= H + 4);
  const p = $('.part'); root.classList.toggle('deck', !calm && wide && Boolean(p) && p.offsetHeight + hd + 90 <= H);
  if (story) story.classList.toggle('live', !calm && H >= 480);
}
function scene(t) {
  const live = story.classList.contains('live'); if (!live) return;
  const st = $('.stage', story), h = st.clientHeight, wide = W > 900, pad = wide ? hd : 0, free = h - pad, u = Math.min(W / (wide ? 150 : 86), free / (wide ? 100 : 138)), side = wide ? ease((t - 0.35) / 0.5) : 0;
  const cx = W * (wide ? 0.42 - side * 0.09 : 0.5), cy = wide ? pad + free * 0.5 : free * 0.37, end = ease((t - 3.35) / 0.55);
  const b = $('.sb', story), bs = 1 - 0.1 * (1 - ease(t / 0.8)) - end * 0.14;
  b.style.transform = `translate(${cx}px,${cy + (t < 0 ? -t * 16 * u : 0)}px) translate(-50%,-50%) rotate(${(Math.sin(t * 1.5) * 3.2 * (1 - end)).toFixed(2)}deg) scale(${bs.toFixed(3)})`; b.style.height = `${66 * u}px`;
  const word = $('.sw', story); word.style.transform = `translate(${cx + (t - 0.4) * -3.2 * u}px,${cy}px) translate(-50%,-50%)`; word.style.fontSize = `${(wide ? 36 : 25) * u}px`; word.style.opacity = (0.16 - 0.1 * side).toFixed(3);
  parts.forEach(([el, [k, x, y, s, r, d, ex, ey, es]]) => {
    const l = t - k, a = 1 - lim((Math.abs(l) - 0.34) / 0.3), far = 1 + Math.abs(l) * 0.55, X = x * far + (ex - x * far) * end, Y = (y - l * 62 * d) * (1 - end) + ey * end, z = s + (es - s) * end;
    const op = Math.max(a, end); el.style.opacity = op.toFixed(3); el.style.visibility = op < 0.01 ? 'hidden' : 'visible'; el.style.width = `${s * u}px`;
    el.style.transform = `translate(${cx + X * u}px,${cy + Y * u}px) translate(-50%,-50%) rotate(${(r + l * 26 * d * (1 - end)).toFixed(1)}deg) scale(${(z / s).toFixed(3)})`;
  });
  says.forEach((el) => { const k = Number(el.dataset.s), l = t - k, a = k === 4 ? lim((t - 3.55) / 0.3) : 1 - lim((Math.abs(k ? l : Math.max(0, l)) - 0.3) / 0.2); el.style.opacity = a.toFixed(3); el.style.visibility = a < 0.02 ? 'hidden' : 'visible'; el.style.transform = `translateY(${((k === 4 ? Math.min(0, l + 0.1) : l) * -46).toFixed(1)}px)`; });
  story.querySelectorAll('.glow').forEach((g, i) => { g.style.opacity = lim(1.1 - Math.abs(lim(t, 1, 3) - i - 1)).toFixed(3); g.style.transform = `translate(${cx}px,${cy}px) translate(-50%,-50%)`; });
  $('.rail b', story).style.transform = `scaleY(${lim(t / 4).toFixed(3)})`;
}
function frame(now) {
  on = false; const y = scrollY, dy = y - last; last = y; vel += (dy - vel) * 0.25; let more = Math.abs(vel) > 0.1;
  if (top && Math.abs(dy) > 3 && W <= 760) root.classList.toggle('down', dy > 0 && y > 260);
  if (hero && !root.classList.contains('list')) {
    if (root.classList.contains('pin')) hero.style.setProperty('--k', lim(y / hero.offsetHeight).toFixed(3));
    if (root.classList.contains('deck')) document.querySelectorAll('.stack').forEach((s) => { const p = [...s.querySelectorAll('.part')]; p.forEach((el, i) => { const n = p[i + 1], a = n ? lim(1 - (n.getBoundingClientRect().top - parseFloat(getComputedStyle(n).top)) / el.offsetHeight) : 0; el.style.setProperty('--c', a.toFixed(3)); }); });
    if (story && !story.hidden) {
      const r = story.getBoundingClientRect(), len = r.height - H, t = r.top > 0 ? -r.top / H : lim(-r.top / len * 4.35, 0, 4); near = r.top < H && r.bottom > 0;
      if (near) { if (cur < -0.99 || !seen) cur = t; cur += (t - cur) * 0.16; if (Math.abs(t - cur) > 0.002) more = true; else cur = t; scene(cur); } seen = near;
    }
    if (brands && !calm) { const r = brands.getBoundingClientRect(); if (r.top < H && r.bottom > 0) { more = true; const m = $('.run', brands), half = m.scrollWidth / 2; if (!brands.matches(':hover') && !brands.contains(document.activeElement)) bx -= Math.min(48, (now - (before || now))) * 0.035 + Math.abs(vel) * 0.35; if (half) bx %= half; m.style.transform = `translateX(${bx.toFixed(1)}px)`; } }
    watch();
  }
  before = more ? now : 0; if (more) go();
}
let near = false;
function go() { if (!on) { on = true; requestAnimationFrame(frame); } }

/* the thin bar with the categories: shown between the tiles and the end of the panels, not over the story */
function watch() {
  if (!spy || !spy.children.length) return; const j = jump.getBoundingClientRect().bottom, e = $('#parts2').getBoundingClientRect().bottom, r = story.getBoundingClientRect(), narrow = W <= 760;
  const show = j < hd && e > hd + 160 && !(r.top < H * 0.45 && r.bottom > H * 0.6) && (!narrow || root.classList.contains('down')); spy.classList.toggle('on', show); if (!show) return;
  let at = ''; spy.querySelectorAll('a').forEach((a) => { const el = document.getElementById(a.hash.slice(1)); if (el && el.getBoundingClientRect().top < hd + H * 0.35) at = a.hash; });
  spy.querySelectorAll('a').forEach((a) => { const me = a.hash === at; if (me !== a.hasAttribute('aria-current')) { if (me) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } });
  const a = $('[aria-current]', spy), i = $('i', spy); if (a && i) { i.style.width = `${a.offsetWidth}px`; i.style.transform = `translateX(${a.offsetLeft}px)`; }
}
/* call after the panels are drawn */
export function home() { size(); go(); }
addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { size(); cur = -1; go(); }); addEventListener('load', home); home();
if (!calm) { reveal(document.querySelectorAll('.orgs .tx>*,.how>div,.fam a,.sec-h')); }
