/* The opening of the first page: the mark is drawn, its nozzle is pressed, and the spray clears the dark away from the shop.
   The class "intro" is set in index.html before the first paint; without it, or with "reduce motion", nothing here runs.
   Any touch, key or scroll skips it. */
const root = document.documentElement, box = document.getElementById('intro'), T0 = performance.now();
const lim = (v) => Math.max(0, Math.min(1, v)), out = (v) => 1 - (1 - lim(v)) ** 3;
if (box && root.classList.contains('intro')) run(); else if (box) box.remove();

function sprite(rgb, solid) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(solid ? 0.45 : 0.3, `rgba(${rgb},${solid ? 0.92 : 0.5})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
}
function run() {
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), logo = box.querySelector('svg'), W = innerWidth, H = innerHeight, k = W > 900 ? 0.5 : 0.8;
  cv.width = Math.round(W * k); cv.height = Math.round(H * k); ctx.setTransform(k, 0, 0, k, 0, 0);
  const dark = ctx.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.max(W, H) * 0.7); dark.addColorStop(0, '#3a2116'); dark.addColorStop(0.55, '#22120b'); dark.addColorStop(1, '#160a05');
  const night = () => { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H); }; night();
  const hole = sprite('0,0,0', true), mist = sprite('255,226,184'), drop = sprite('255,214,150', true);
  let puffs = [], drops = [], t0 = 0, over = false, flown = false;

  /* wait until the picture behind the dark is ready, but not for long */
  const pics = [...document.querySelectorAll('.hero .b picture:first-child img')], sc = new Image(); sc.src = `img/w/idle${W > 900 ? '' : '-s'}.jpg?v=1`;
  const ready = () => sc.complete && pics.every((i) => i.complete) && document.querySelector('.part');
  const poll = setInterval(() => { const t = performance.now() - T0; if ((t > 1250 && ready()) || t > 3600) { clearInterval(poll); spray(); } }, 40);

  function spray() {
    if (over || t0) return; box.classList.add('press');
    const r = logo.getBoundingClientRect(), nx = r.left + r.width * (471.5 - 138) / 582, ny = r.top + r.height * (219 - 153) / 1125, cell = Math.max(150, Math.min(W, H) / 3.4), cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1, far = Math.hypot(W, H);
    for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
      const x = (i + (Math.random() - 0.5) * 0.5) * W / (cols - 1), y = (j + (Math.random() - 0.5) * 0.5) * H / (rows - 1), d = Math.hypot(x - nx, y - ny), back = x < nx ? 0.3 : 0; // the jet goes right first, then the cloud rolls back over the bottles
      puffs.push({ x, y, b: 90 + (d / far + back) * 720 + Math.random() * 110, r: cell * (1.15 + Math.random() * 0.35), w: (Math.random() - 0.5) * cell * 1.1 });
    }
    for (let i = 0; i < (W > 900 ? 150 : 90); i += 1) { const a = (Math.random() + Math.random() - 1) * 0.5 - 0.14, v = (0.25 + Math.random() * 0.75) * Math.max(420, W * 0.5); drops.push({ a, v, b: Math.random() * 420, s: 1.2 + Math.random() ** 3 * 5, l: 700 + Math.random() * 900 }); }
    t0 = performance.now() + 70; box.nx = nx; box.ny = ny;
    setTimeout(() => { if (over || !root.classList.contains('intro')) return; root.classList.remove('intro'); root.classList.add('opening'); dispatchEvent(new Event('azira-open')); }, 330);
    setTimeout(fly, 620); setTimeout(end, 2300); requestAnimationFrame(draw);
  }
  function draw(now) {
    if (over) return; const t = now - t0; night();
    ctx.globalCompositeOperation = 'destination-out';
    puffs.forEach((p) => { const a = t - p.b; if (a <= 0) return; const e = out(a / 780), r = p.r * (0.16 + 0.84 * out(a / 900)), s = Math.sin(e * Math.PI) * p.w, x = box.nx + (p.x - box.nx) * e + s * 0.4, y = box.ny + (p.y - box.ny) * e + s; ctx.globalAlpha = lim(a / 260); ctx.drawImage(hole, x - r, y - r, r * 2, r * 2); });
    ctx.globalAlpha = lim((t - 1150) / 450); if (ctx.globalAlpha > 0) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'source-over';
    puffs.forEach((p, i) => { const a = t - p.b + 60; if (a <= 0 || a > 1500 || i % 2) return; const e = out(a / 900), r = p.r * (0.2 + 0.75 * e), s = Math.sin(e * Math.PI) * p.w; ctx.globalAlpha = Math.sin(lim(a / 1500) ** 0.6 * Math.PI) * 0.22; ctx.drawImage(mist, box.nx + (p.x - box.nx) * e + s * 0.4 - r, box.ny + (p.y - box.ny) * e + s - r, r * 2, r * 2); });
    drops.forEach((d) => { const a = t - d.b, q = a / d.l; if (a <= 0 || q >= 1) return; const e = 1 - Math.exp(-q * 3.2), x = box.nx + Math.cos(d.a) * d.v * e, y = box.ny + Math.sin(d.a) * d.v * e + q * q * 70; ctx.globalAlpha = (1 - q) * 0.95; ctx.drawImage(drop, x - d.s, y - d.s, d.s * 2, d.s * 2); });
    requestAnimationFrame(draw);
  }
  /* the mark travels to its place in the header */
  function fly() {
    const to = document.querySelector('.top .brand svg'); if (over || flown || !to) return; flown = true; const a = logo.getBoundingClientRect(), b = to.getBoundingClientRect();
    logo.style.transform = `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`; box.classList.add('fly');
  }
  function end() { if (over) return; over = true; clearInterval(poll); ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((e) => removeEventListener(e, skip)); const early = root.classList.contains('intro'); root.classList.remove('intro', 'opening'); if (early) dispatchEvent(new Event('azira-open')); box.remove(); }
  function skip() { if (over) return; box.classList.add('skip'); if (root.classList.contains('intro')) { root.classList.remove('intro'); root.classList.add('opening'); dispatchEvent(new Event('azira-open')); } setTimeout(end, 260); }
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((e) => addEventListener(e, skip, { passive: true }));
}
