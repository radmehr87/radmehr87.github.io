import { $, esc, fa, latin } from '../assets/js/util.js';
import { cards, inStock, products } from './core.js?v=34';
import './notes.js?v=34';
import './compare.js?v=34';

const FEEL = { sweet: 'شیرین', warm_spicy: 'گرم و ادویه‌ای', woody: 'چوبی', fresh: 'خنک و مرکباتی', floral: 'گلی', fruity: 'میوه‌ای', bitter: 'تلخ و چرمی', aquatic: 'دریایی', powdery: 'پودری', aromatic: 'سبز و معطر' };
const f = $('#ff'), grid = $('#grid'), SEASON = ['بهار', 'تابستان', 'پاییز', 'زمستان']; let all = [], names = {}, n = 12;
const vals = (k) => [...f.querySelectorAll(`[name=${k}]:checked`)].map((i) => i.value);
$('#feel').innerHTML = Object.entries(FEEL).map(([k, v]) => `<label><input type="checkbox" name="f" value="${k}"><span>${v}</span></label>`).join('');
fetch('notes.json?v=34').then((r) => r.json()).then((g) => {
  g.forEach(([, l]) => l.forEach(([k, v]) => { names[k] = v; }));
  $('#notes').innerHTML = g.map(([t, l]) => `<details><summary>${esc(t)} <b></b></summary><div class="pick">${l.map(([k, v]) => `<label><input type="checkbox" name="n" value="${esc(k)}"><span>${esc(v)}</span></label>`).join('')}</div></details>`).join('');
}).catch(() => { $('#nbox').hidden = true; });
/* The same weights as the shop's earlier finder: feeling 38, notes 42, season 10, time of day 5, lasting 5. */
function score(p, w) {
  const x = p.profile; if (!x || !inStock(p) || (w.g && p.gender !== 'u' && p.gender !== w.g)) return null; const part = [], why = [];
  if (w.f.length) { let s = 0; w.f.forEach((k) => { const v = x.feel[k] || 0; s += v; if (v >= 60) why.push(FEEL[k]); }); part.push([s / w.f.length, 0.38]); }
  if (w.n.length) { let s = 0; w.n.forEach((k) => { const v = x.notes[k] || 0; s += v; if (v >= 0.6) why.push(names[k]); }); part.push([s / w.n.length * 100, 0.42]); }
  if (w.s) { const v = x.seasons[w.s]; part.push([v, 0.1]); if (v >= 70) why.push(SEASON[w.s]); }
  if (w.t) { const v = w.t === 'day' ? x.day : 100 - x.day; part.push([Math.min(100, v * 1.4), 0.05]); if (v >= 55) why.push(w.t === 'day' ? 'روز' : 'شب'); }
  if (w.l) { const d = Math.abs(x.lasting - w.l); part.push([Math.max(0, 100 - d * 1.6), 0.05]); }
  const sum = part.reduce((a, b) => a + b[1], 0); return { p, m: Math.round(part.reduce((a, b) => a + b[0] * b[1], 0) / sum), why };
}
function draw() {
  const w = { g: vals('g')[0], f: vals('f'), n: vals('n'), s: vals('s')[0], t: vals('t')[0], l: vals('l')[0] }, ready = w.f.length || w.n.length;
  f.querySelectorAll('details').forEach((d) => { const c = d.querySelectorAll('input:checked').length; $('summary b', d).textContent = c ? fa(c) : ''; });
  const res = ready ? all.map((p) => score(p, w)).filter((r) => r && r.m > 0).sort((a, b) => b.m - a.m) : [], good = res.filter((r) => r.m >= 50), show = good.length >= 3 ? good : res.slice(0, 3);
  $('#hint').hidden = Boolean(ready); $('#rt').textContent = !ready ? '' : good.length ? `${fa(good.length)} عطر به سلیقهٔ شما می‌خورد` : 'نزدیک‌ترین‌ها به سلیقهٔ شما';
  const by = new Map(show.map((r) => [r.p.slug, r])); cards(grid, show.slice(0, n).map((r) => r.p), (p) => { const r = by.get(p.slug); return `<span class="fit"><b>${fa(r.m)}٪</b>${r.why.length ? ` ${r.why.slice(0, 3).map(esc).join('، ')}` : ''}</span>`; });
  $('#more').hidden = show.length <= n; $('#seen').hidden = !ready; $('#seen').textContent = `دیدن ${fa(show.length)} عطر`;
}
f.addEventListener('change', () => { n = 12; draw(); }); f.addEventListener('submit', (e) => e.preventDefault());
f.addEventListener('reset', () => setTimeout(() => { n = 12; find(''); draw(); }));
f.addEventListener('click', (e) => { const i = e.target; if (i.type === 'radio') { if (i.dataset.on) { i.checked = false; delete i.dataset.on; draw(); } else { f.querySelectorAll(`[name=${i.name}]`).forEach((x) => delete x.dataset.on); i.dataset.on = 1; } } }); // a second tap clears a choice
$('#more').addEventListener('click', () => { n += 12; draw(); }); $('#seen').addEventListener('click', () => $('#res').scrollIntoView());
const norm = (s) => latin(s).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\s]+/g, '');
function find(v) { const t = norm(v); let hit = 0; f.querySelectorAll('details').forEach((d) => { let any = 0; d.querySelectorAll('label').forEach((l) => { const ok = !t || norm(l.textContent).includes(t); l.hidden = !ok; if (ok) any += 1; }); d.hidden = !any; if (t) d.open = any > 0; else if (!d.querySelector('input:checked')) d.open = false; hit += any; }); $('#nn').hidden = hit > 0; }
$('#nq').addEventListener('input', (e) => find(e.target.value));
/* finder.html?f=sweet comes from the scent tiles of the first page */
const ask = new URLSearchParams(location.search).get('f'), box = ask && FEEL[ask] ? f.querySelector(`[name=f][value=${ask}]`) : null; const sea = f.querySelector(`[name=s][value="${(new URLSearchParams(location.search).get('s') || '').replace(/\D/g, '') || 'x'}"]`); let went = false; if (box) box.checked = true; if (box && sea) { sea.checked = true; sea.dataset.on = 1; }
products((l) => { all = l; draw(); if (box && !went && innerWidth < 761) { went = true; $('#res').scrollIntoView(); } });
if ('IntersectionObserver' in window) new IntersectionObserver((e) => $('#seen').classList.toggle('there', e[0].isIntersecting), { rootMargin: '0px 0px -45% 0px' }).observe($('#res'));
