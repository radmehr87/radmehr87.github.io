/* The air of the banner: dust in the light, slow wisps of scent, and a puff from the bottle that comes forward.
   It rests when the banner is out of view or the tab is hidden, and never runs with "reduce motion". */
const cv = document.getElementById('air'), hero = document.getElementById('hero'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ctx = cv && !calm ? cv.getContext('2d') : null, tints = {}, R = (a, b) => a + Math.random() * (b - a);
let slow = 0, frames = 0, W = 0, H = 0, dust = [], wisps = [], bits = [], loop = 0, last = 0, seen = true, off = false, near = 0, aim = 0, tx = 0, ty = 0;
function sprite(c) {
  if (tints[c]) return tints[c]; const s = document.createElement('canvas'); s.width = 96; s.height = 96; const x = s.getContext('2d'), g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, c); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(48, 48, 48, 0, 7); x.fill(); tints[c] = s; return s;
}
function size() {
  const w = cv.offsetWidth, h = cv.offsetHeight; if (!w || (w === W && h === H)) return; W = w; H = h; const k = W > 900 ? 0.75 : 1.25; cv.width = W * k; cv.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0);
  dust = Array.from({ length: W > 900 ? 54 : 30 }, () => ({ x: R(0, W), y: R(0, H), z: R(0.3, 1), v: R(4, 15), f: R(0, 7), s: R(0.8, 2.6) }));
  wisps = Array.from({ length: 6 }, (_, i) => ({ x: R(0, W * 0.75), y: H * R(0.35, 0.95), r: H * R(0.28, 0.5), v: (i % 2 ? 1 : -1) * R(6, 15), f: R(0, 7) }));
}
const put = (s, x, y, r, a) => { ctx.globalAlpha = a; ctx.drawImage(s, x - r, y - r, r * 2, r * 2); };
function tick(now) {
  if (!seen || document.hidden) { loop = 0; return; } loop = requestAnimationFrame(tick);
  if (last && frames < 90) { frames += 1; if (now - last > 55) slow += 1; if (slow > 40) { cancelAnimationFrame(loop); loop = 0; off = true; cv.style.display = 'none'; return; } } // a weak device keeps the still picture
  const dt = Math.min(0.05, (now - (last || now)) / 1000), t = now / 1000, gold = sprite('rgba(255,214,150,1)'), smoke = sprite('rgba(255,228,192,.55)'); last = now; near += (aim - near) * Math.min(1, dt * 3);
  ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
  wisps.forEach((w) => { w.x += w.v * dt; if (w.x < -w.r) w.x = W * 0.8; if (w.x > W * 0.85) w.x = -w.r; put(smoke, w.x - near * 22, w.y + Math.sin(t * 0.3 + w.f) * 16, w.r, 0.12 + 0.06 * Math.sin(t * 0.5 + w.f)); });
  dust.forEach((d) => { d.y -= d.v * dt; d.x += Math.sin(t * 0.6 + d.f) * 7 * dt; if (d.y < -6) { d.y = H + 6; d.x = R(0, W); } put(gold, d.x - near * 34 * d.z, d.y, d.s * (1 + d.z), (0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + d.f))) * d.z); });
  bits = bits.filter((b) => (b.a += dt) < b.l); bits.forEach((b) => { if (b.a < 0) return; const q = b.a / b.l, e = 1 - Math.exp(-q * 3); ctx.globalCompositeOperation = b.big ? 'source-over' : 'lighter'; put(b.big ? smoke : gold, b.x + b.vx * e, b.y + b.vy * e + (b.big ? 0 : q * q * 40), b.big ? b.s * (0.3 + e) : b.s, (b.big ? 0.2 * Math.min(1, e * 1.6) : 0.95) * (1 - q) * Math.min(1, q * 8)); });
  ctx.globalCompositeOperation = 'source-over';
}
const go = () => { if (ctx && !off && !loop && seen && !document.hidden) { size(); last = 0; loop = requestAnimationFrame(tick); } };
/* a puff of scent from the top of a bottle */
export function puff(el) {
  if (!ctx || !loop) return; const b = el.getBoundingClientRect(), c = cv.getBoundingClientRect(), x = b.left - c.left + b.width * 0.55, y = b.top - c.top + b.height * 0.06, u = W / 100;
  for (let i = 0; i < 16; i += 1) { const f = R(0.15, 1); bits.push({ big: 1, x, y, vx: f * 19 * u, vy: (R(-3.2, 1.6) - 1.2) * f * u, s: (1.6 + f * 4.6) * u, a: -R(0, 0.45), l: R(1.3, 2.3) }); }
  for (let i = 0; i < 46; i += 1) { const f = R(0.12, 1); bits.push({ x, y, vx: f * 25 * u, vy: (R(-4.4, 2) - 1) * f * u, s: R(0.8, 2.4), a: -R(0, 0.45), l: R(0.8, 1.7) }); }
}
export function air() {
  if (!ctx) return; hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; aim = e.clientX / innerWidth * 2 - 1;
    if (!loop || bits.length > 260 || Math.hypot(e.clientX - tx, e.clientY - ty) < 9) return; const c = cv.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top, sx = (e.clientX - tx) * 0.7, sy = (e.clientY - ty) * 0.7; tx = e.clientX; ty = e.clientY;
    for (let i = 0; i < 3; i += 1) bits.push({ x: x + R(-5, 5), y: y + R(-5, 5), vx: Math.max(-70, Math.min(70, sx)) + R(-26, 26), vy: Math.max(-60, Math.min(60, sy)) + R(-34, 12), s: R(0.9, 3), a: 0, l: R(0.6, 1.4) }); });
  if ('IntersectionObserver' in window) new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; go(); }).observe(hero);
  addEventListener('scroll', () => { const was = seen; seen = scrollY < hero.offsetHeight; if (seen && !was) go(); }, { passive: true }); // the page slides over the banner, so it can be covered while still "in view"
  document.addEventListener('visibilitychange', go); addEventListener('resize', () => size()); go();
}
