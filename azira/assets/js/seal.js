// The ring seal: one ring per year. The same name and year always give the same drawing.
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

export function sealSvg(name, years) {
  const count = Math.max(1, Math.min(150, years));
  const rnd = seeded(name.trim() + count);
  // Good years grow wide rings, dry years narrow ones.
  const widths = Array.from({ length: count }, () => 0.45 + rnd() * rnd() * 1.7);
  const total = widths.reduce((a, b) => a + b, 0);
  const waves = [2, 3, 5, 7].map((k) => ({ k, a: (0.05 / k) * (0.6 + rnd()), p: rnd() * 6.283 }));
  const split = rnd() * 6.283;
  let r = 0, paths = '';
  widths.forEach((width, i) => {
    r += (width / total) * 188;
    const grow = 0.35 + 0.65 * (r / 188);
    const pts = [];
    for (let s = 0; s < 72; s++) {
      const t = (s / 72) * Math.PI * 2;
      let k = 1 + grow * waves.reduce((sum, v) => sum + v.a * Math.sin(v.k * t + v.p), 0);
      let d = Math.abs(t - split); d = Math.min(d, 6.283 - d);
      k *= 1 - 0.05 * Math.exp(-d * d * 60) * (r / 188); // the rings dip where the wood split
      pts.push([200 + 6 * (1 - r / 188) + Math.cos(t) * r * k, 200 + Math.sin(t) * r * k]);
    }
    const n = pts.length, f = (v) => v.toFixed(1);
    let d = '';
    for (let s = 0; s < n; s++) { // Catmull-Rom to Bezier, closed
      const [a, b, c, e] = [pts[(s - 1 + n) % n], pts[s], pts[(s + 1) % n], pts[(s + 2) % n]];
      if (!s) d = `M${f(b[0])} ${f(b[1])}`;
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    const last = i === count - 1, decade = (i + 1) % 10 === 0;
    const thin = Math.min(2, 60 / count + 0.5);
    paths += `<path d="${d}Z" stroke-width="${last ? 5 : (decade ? thin * 1.9 : thin).toFixed(2)}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" fill="none" stroke="currentColor"><circle cx="206" cy="200" r="2.600" fill="currentColor" stroke="none"/>${paths}</svg>`;
}
