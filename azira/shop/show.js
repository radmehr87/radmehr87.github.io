/* The show of the first page: panels that open in depth, cards that lean towards the mouse, the scent tiles dealt like cards,
   the weather of every season and the gift box that opens. Nothing here runs with "reduce motion"; the page is complete without it. */
import { $ } from '../assets/js/util.js';

const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window);
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), R = (a, b) => a + Math.random() * (b - a), soft = (v) => 1 - (1 - lim(v)) ** 3;
const jump = $('#jump'), story = $('#story-home'), fam = $('.fam'), orgs = $('.orgs'), home = () => !root.classList.contains('list');

/* 1. Panels and category tiles open once, when they are reached */
const done = new Set(), key = (el) => el.dataset.part || el.id;
const open = (el) => { done.add(key(el)); el.classList.add('unfold'); void el.offsetWidth; el.classList.remove('shut'); setTimeout(() => el.classList.remove('unfold'), 2600); };
const io = calm ? null : new IntersectionObserver((l) => l.forEach((e) => { if (!e.isIntersecting && e.boundingClientRect.top > 0) return; io.unobserve(e.target); open(e.target); }), { threshold: 0.14 });
export function show() {
  if (calm) return;
  [jump, ...document.querySelectorAll('.part')].forEach((el) => { if (done.has(key(el)) || (el !== jump && el.getBoundingClientRect().top < innerHeight * 0.8 && home())) { done.add(key(el)); return; } el.classList.add('shut'); io.observe(el); });
  sky(); deal();
}

/* 2. A photo leans towards the mouse and a light follows it over the glass */
if (!calm && matchMedia('(hover:hover) and (min-width:901px)').matches) {
  let now = null; const off = () => { if (now) { now.classList.remove('lean'); now = null; } };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return; const c = e.target.closest && e.target.closest('.card,.jump a'), el = c && (c.classList.contains('card') ? $('.tile', c) : c); if (!el) { off(); return; }
    if (el !== now) { off(); now = el; el.classList.add('lean'); }
    const r = c.getBoundingClientRect(), x = lim((e.clientX - r.left) / r.width), y = lim((e.clientY - r.top) / el.offsetHeight);
    el.style.setProperty('--ry', `${((x - 0.5) * 17).toFixed(2)}deg`); el.style.setProperty('--rx', `${((0.5 - y) * 13).toFixed(2)}deg`); el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`); el.style.setProperty('--sx', `${((0.5 - x) * 5).toFixed(2)}%`);
  }, { passive: true });
  document.addEventListener('pointerleave', off);
}

/* 3. The scent tiles lie on each other like a hand of cards and are dealt out by the scroll; the gift scene grows to the full width */
let on = false, W = 0, H = 0; const tiles = fam ? [...fam.children] : [];
function deal() {
  on = false; if (calm || !home()) return; W = root.clientWidth; H = innerHeight;
  if (fam) {
    const r = fam.getBoundingClientRect(), e = soft((H * 0.97 - r.top) / (H * 0.62));
    if (r.top < H * 1.3 && r.bottom > 0 || e < 1) { const mid = fam.clientWidth / 2, at = tiles.map((a) => a.offsetLeft + a.offsetWidth / 2); tiles.forEach((a, i) => { const d = i - 2; a.style.zIndex = e < 1 ? 5 - Math.abs(d) : ''; a.style.transform = e < 1 ? `translate(${((mid - at[i]) * 0.94 * (1 - e)).toFixed(1)}px,${(Math.abs(d) * 26 * (1 - e) + 70 * (1 - e)).toFixed(1)}px) rotate(${(d * -8 * (1 - e)).toFixed(2)}deg)` : ''; }); }
  }
  if (orgs) { const r = orgs.getBoundingClientRect(), e = soft((H - r.top) / (H * 0.8)), c = e < 1 ? `inset(0 ${((1 - e) * 9).toFixed(2)}% round ${((1 - e) * 46).toFixed(0)}px)` : 'none'; if (r.top < H * 1.2 && r.bottom > -50) { orgs.style.webkitClipPath = c; orgs.style.clipPath = c; $('.pic', orgs).style.transform = e < 1 ? `scale(${(1.14 - 0.14 * e).toFixed(3)})` : ''; } }
  const len = root.scrollHeight - H; root.style.setProperty('--pg', len > 0 ? lim(scrollY / len).toFixed(4) : 0);
}
const ask = () => { if (!on) { on = true; requestAnimationFrame(deal); } };
if (!calm) { addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('load', ask); }

/* 4. The weather: snow, petals, bubbles and leaves over the seasons */
function draw(kind, n) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); let g;
  if (kind === 'winter') { g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,250,242,1)'); g.addColorStop(n ? 0.25 : 0.6, 'rgba(255,246,234,.8)'); g.addColorStop(1, 'rgba(255,240,224,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  if (kind === 'spring') { const p = [['#ffe9ea', '#e79aa8'], ['#fff6ee', '#efc3b9'], ['#f9cfd6', '#cf6d84']][n]; g = x.createLinearGradient(32, 60, 32, 4); g.addColorStop(0, p[1]); g.addColorStop(1, p[0]); x.fillStyle = g; x.beginPath(); x.moveTo(32, 60); x.bezierCurveTo(4, 44, 6, 8, 26, 6); x.quadraticCurveTo(31, 7, 32, 14); x.quadraticCurveTo(33, 7, 38, 6); x.bezierCurveTo(58, 8, 60, 44, 32, 60); x.fill(); }
  if (kind === 'summer') { g = x.createRadialGradient(32, 32, 16, 32, 32, 29); g.addColorStop(0, 'rgba(220,248,250,.05)'); g.addColorStop(0.82, 'rgba(214,246,250,.3)'); g.addColorStop(0.95, 'rgba(240,255,255,.85)'); g.addColorStop(1, 'rgba(240,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(22, 20, 6, 3.6, -0.7, 0, 7); x.fill(); }
  if (kind === 'autumn') { const p = [['#e2953c', '#9c4a1c'], ['#c9622a', '#74290f'], ['#e8b65a', '#a8691f']][n]; g = x.createLinearGradient(10, 8, 54, 56); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]); x.fillStyle = g; x.beginPath(); x.moveTo(32, 3); x.bezierCurveTo(54, 14, 54, 42, 32, 56); x.bezierCurveTo(10, 42, 10, 14, 32, 3); x.fill(); x.strokeStyle = 'rgba(70,26,8,.55)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(32, 8); x.lineTo(32, 63); [18, 28, 38].forEach((y) => { x.moveTo(32, y + 7); x.lineTo(20, y); x.moveTo(32, y + 7); x.lineTo(44, y); }); x.stroke(); }
  return c;
}
let cv, ctx, sets = [], run = 0, last = 0, shown = false, sw = 0, sh = 0, prev = 0, slow = 0, count = 0, off = false;
function sky() {
  const stage = story && $('.stage', story); if (calm || !stage || (cv && cv.parentElement === stage)) return;
  cv = document.createElement('canvas'); cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true'); stage.append(cv); ctx = cv.getContext('2d'); sw = 0;
  sets = [...story.querySelectorAll('.ch')].map((el) => { const kind = el.className.match(/c-(\w+)/)[1]; return { kind, art: (kind === 'winter' ? [0, 1] : kind === 'summer' ? [0] : [0, 1, 2]).map((n) => draw(kind, n)), l: [] }; });
  new IntersectionObserver((l) => { shown = l[l.length - 1].isIntersecting; if (shown && !run && !off) { last = 0; run = requestAnimationFrame(blow); } }).observe(story);
}
function fit() {
  if (cv.clientWidth === sw && cv.clientHeight === sh) return; sw = cv.clientWidth; sh = cv.clientHeight; const k = sw > 900 ? 1 : 1.5; cv.width = sw * k; cv.height = sh * k; ctx.setTransform(k, 0, 0, k, 0, 0); const many = sw > 900 ? 1 : 0.5;
  sets.forEach((s) => { const n = Math.round({ winter: 150, spring: 50, summer: 50, autumn: 40 }[s.kind] * many); s.l = Array.from({ length: n }, () => { const z = Math.random() ** 1.8; return { x: R(0, sw), y: R(0, sh), z, a: Math.floor(R(0, s.art.length)), f: R(0, 7), w: R(0.5, 1.4), s: { winter: 4 + z * 17, spring: 12 + z * 30, summer: 5 + z * 34, autumn: 17 + z * 40 }[s.kind], v: { winter: 28 + z * 80, spring: 30 + z * 52, summer: -(26 + z * 66), autumn: 42 + z * 74 }[s.kind] }; }); });
}
function blow(now) {
  if (!shown || off) { run = 0; return; } run = requestAnimationFrame(blow); if (!story.classList.contains('live') || document.hidden) { last = 0; return; }
  if (last && count < 90) { count += 1; if (now - last > 60) slow += 1; if (slow > 45) { off = true; cv.style.display = 'none'; return; } }
  fit(); const dt = Math.min(0.05, (now - (last || now)) / 1000), t = now / 1000, at = story.at || 0, push = lim(((story.moved || 0) - prev) * -900, -46, 46); prev = story.moved || 0; last = now; ctx.clearRect(0, 0, sw, sh);
  sets.forEach((s, k) => {
    const w = lim(1.25 - Math.abs(at - k) * 1.9); if (w < 0.02) return;
    s.l.forEach((p) => {
      p.y += p.v * dt + push * (0.25 + p.z); p.x += (Math.sin(t * p.w + p.f) * 26 + (s.kind === 'autumn' ? -34 : s.kind === 'spring' ? -24 : -7)) * dt;
      if (p.y > sh + 40) p.y -= sh + 80; if (p.y < -40) p.y += sh + 80; if (p.x < -40) p.x += sw + 80; if (p.x > sw + 40) p.x -= sw + 80;
      const words = (sw > 900 ? p.x > sw * 0.57 : p.y > sh * 0.44) ? 0.34 : 1, g = s.art[p.a]; ctx.globalAlpha = w * words * (s.kind === 'winter' ? 0.5 + p.z * 0.45 : s.kind === 'summer' ? 0.6 : 0.92);
      if (s.kind === 'winter' || s.kind === 'summer') { ctx.drawImage(g, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); return; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * p.w * 0.9 + p.f); ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(t * p.w * 1.3 + p.f)), 1); ctx.drawImage(g, -p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
    });
  });
}

/* 5. The gift box opens when it is reached, and gold rises out of it. Without the film the photo of the open box stays. */
if (!calm && orgs) {
  const pic = $('.pic', orgs), net = navigator.connection || {}; let film, dust, dx, bits = [], play = false, was = 0;
  const gold = document.createElement('canvas'); gold.width = 32; gold.height = 32; { const x = gold.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,232,186,1)'); g.addColorStop(0.3, 'rgba(250,206,130,.7)'); g.addColorStop(1, 'rgba(240,180,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const spark = (now) => {
    const w = dust.clientWidth, h = dust.clientHeight, dt = Math.min(0.05, (now - (was || now)) / 1000), t = film.currentTime; was = now; if (dust.width !== w) { dust.width = w; dust.height = h; }
    if (play && t > 0.7 && t < 4.2 && bits.length < 420) for (let i = 0, n = Math.ceil(210 * dt); i < n; i += 1) bits.push({ x: w * R(0.24, 0.76), y: h * R(0.12, 0.7), vx: R(-46, 46), vy: -R(50, 260), s: R(1.6, 9), a: 0, l: R(1.6, 4.4), f: R(0, 7) });
    dx.clearRect(0, 0, w, h); dx.globalCompositeOperation = 'lighter'; bits = bits.filter((b) => (b.a += dt) < b.l);
    bits.forEach((b) => { const q = b.a / b.l; b.vy *= 1 - 0.6 * dt; b.x += (b.vx + Math.sin(b.a * 2 + b.f) * 16) * dt; b.y += b.vy * dt; dx.globalAlpha = Math.sin(Math.min(1, q * 1.15) * Math.PI) * (0.55 + 0.45 * Math.sin(b.a * 7 + b.f)); dx.drawImage(gold, b.x - b.s, b.y - b.s, b.s * 2, b.s * 2); });
    if (play || bits.length) requestAnimationFrame(spark); else was = 0;
  };
  if (!net.saveData && !/2g/.test(net.effectiveType || '')) new IntersectionObserver((l, me) => { // load the film a screen ahead
    if (!l[l.length - 1].isIntersecting) return; me.disconnect();
    film = document.createElement('video'); film.muted = true; film.playsInline = true; ['muted', 'playsinline'].forEach((a) => film.setAttribute(a, '')); film.preload = 'auto'; film.src = `v/box${innerWidth > 900 ? '' : '-s'}.mp4?v=1`; film.className = 'film'; dust = document.createElement('canvas'); dust.className = 'dust'; dx = dust.getContext('2d'); pic.append(film, dust);
    film.addEventListener('loadeddata', () => { film.classList.add('live'); pic.classList.add('filmed'); }); film.addEventListener('ended', () => { setTimeout(() => { play = false; }, 900); });
    new IntersectionObserver((x) => { const e = x[x.length - 1]; if (e.intersectionRatio > 0.5 && !play && film.currentTime < 0.1) { const go = film.play(); play = true; if (go) go.catch(() => { play = false; film.classList.remove('live'); pic.classList.remove('filmed'); }); requestAnimationFrame(spark); } else if (!e.isIntersecting && film.currentTime > 0.1) { film.pause(); film.currentTime = 0; play = false; } }, { threshold: [0, 0.55] }).observe(pic);
  }, { rootMargin: '900px 0px' }).observe(orgs);
}
