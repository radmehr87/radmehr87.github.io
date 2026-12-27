import { $, api, esc, fa, plain } from '../assets/js/util.js';
import { fly, play } from './motion.js?v=33';
import { stage } from './notes.js?v=33';
import { GENDERS, GRADES, add, cards, family, find, first, inStock, open, photo, products, sizeKey, step, stepper, toman, trail, viewed } from './core.js?v=33';

const slug = new URLSearchParams(location.search).get('p'), box = $('#p'); let key = '', qty = 1, last = [], story = '';
const SEASONS = ['بهار', 'تابستان', 'پاییز', 'زمستان'], pct = (n) => `${fa(n)}٪`;
const meter = (name, n) => `<li><span>${esc(name)}</span><i><b style="width:${Math.max(3, n)}%"></b></i></li>`;
function traits(p) {
  const f = p.profile; if (!f) return '';
  const facts = [['ماندگاری', f.longevity], ['پخش بو', f.sillage], ['طبع', f.temper]].filter((x) => x[1]), best = f.seasons.indexOf(Math.max(...f.seasons));
  return `<section class="traits"><h2>خصوصیات این عطر</h2><div class="tcols"><div><h3>بوی غالب</h3><ul class="meters">${f.accords.map(([n, v]) => meter(n, v)).join('')}</ul></div>
    <div><h3>بهترین فصل: ${SEASONS[best]}</h3><ul class="meters">${SEASONS.map((n, i) => meter(n, f.seasons[i])).join('')}</ul></div>
    <div><h3>روز یا شب</h3><p class="dn" role="img" aria-label="روز ${pct(f.day)}، شب ${pct(100 - f.day)}"><b style="width:${f.day}%"></b></p><p class="dnl"><span>روز ${pct(f.day)}</span><span>شب ${pct(100 - f.day)}</span></p>${facts.length ? `<dl class="notes">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}</div></div>
    <p class="small">بر پایهٔ هرم بویایی عطر اصلی؛ رایحه روی هر پوست کمی فرق می‌کند.</p></section>`;
}
/* "# " is a heading, "- " a list item, anything else a paragraph */
function rich(t) {
  let h = '', ul = false; t.split('\n').forEach((l) => { const li = l.startsWith('- '); if (li !== ul) { h += li ? '<ul>' : '</ul>'; ul = li; } h += li ? `<li>${esc(l.slice(2))}</li>` : l.startsWith('# ') ? `<h3>${esc(l.slice(2))}</h3>` : `<p>${esc(l)}</p>`; }); return h + (ul ? '</ul>' : '');
}
function tell() { const s = $('#story'); s.hidden = !story; if (story) $('div', s).innerHTML = rich(story); }
function near(p, list) { // same feeling first, using the scent profile when both have one
  const far = (x) => (p.profile && x.profile ? Object.keys(p.profile.feel).reduce((a, k) => a + Math.abs(p.profile.feel[k] - (x.profile.feel[k] || 0)), 0) : 900) + (x.gender === p.gender || x.gender === 'u' ? 0 : 160) - (x.brand === p.brand ? 20 : 0);
  return list.filter((x) => x.slug !== p.slug && inStock(x)).map((x) => [far(x), x]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]);
}
function draw(list) {
  last = list; const p = find(list, slug); document.body.classList.toggle('has-buy', Boolean(p));
  if (!p) { box.innerHTML = '<div class="none"><p>این عطر پیدا نشد.</p><a class="btn" href="./?v=all">دیدن عطرها</a></div>'; $('#like').hidden = true; return; }
  document.title = `${p.name} | آذیرا`;
  const at = () => p.sizes.find((x) => sizeKey(x) === key); if (!at() || !open(at())) key = sizeKey(first(p));
  const grades = [...new Set(p.sizes.map((s) => s.grade))], mls = [...new Set(p.sizes.map((s) => s.ml))].sort((a, b) => a - b);
  const size = (t) => { const k = family(t[t.length - 1].slug); return list.filter((x) => x.cats.some((c) => k.includes(c))).length; };
  const deep = p.cats.map(trail).filter((t) => t.length).sort((a, b) => b.length - a.length || size(a) - size(b))[0] || [], rows = [['شروع', p.top], ['میانه', p.heart], ['پایان', p.base]].filter((r) => r[1]);
  const radio = (name, v, label, on) => `<label><input type="radio" name="${name}" value="${v}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
  $('#crumb').innerHTML = `<a href="./">عطرها</a>${deep.map((c) => `<a href="./?c=${esc(c.slug)}">${esc(c.name)}</a>`).join('')}`;
  box.innerHTML = `<div class="pcol"><div class="tile"><span class="pf"><img src="${esc(photo(p))}" alt="${esc(p.name)}" width="960" height="1200"></span></div></div>
    <div><h1>${esc(p.name)}</h1><span class="lat">${esc(p.latin || p.brand)}</span>
    <p>${GENDERS[p.gender]}${p.scents.length ? `، ${p.scents.map(esc).join('، ')}` : ''}</p>
    <p class="cost" id="cost"></p><p class="small" id="per"></p>
    ${grades.length > 1 ? `<span class="lab" id="gr-l">نوع عطر</span><div class="ml" role="radiogroup" aria-labelledby="gr-l">${grades.map((g) => radio('grade', g, GRADES[g], g === at().grade)).join('')}</div>` : ''}
    <span class="lab" id="ml-l">حجم</span><div class="ml" role="radiogroup" aria-labelledby="ml-l">${mls.map((m) => radio('ml', m, `${plain(m)} میل`, m === at().ml)).join('')}</div>
    <div class="buy">${stepper(qty, 'تعداد')}<button class="btn" type="button" id="add"></button></div>
    <p class="about">${esc(p.blurb)}</p>${rows.length ? `<dl class="notes">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}
    ${grades[0] ? '<p class="small">عکس، بطری برند را برای معرفی عطر نشان می‌دهد. عطر شما در حجم انتخابی و بسته‌بندی آذیرا فرستاده می‌شود.</p>' : ''}
    <p class="links"><a href="./?b=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a>${p.tags.map((t) => `<a href="./?t=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</p></div>${traits(p)}`;
  const paint = () => {
    const x = at(), b = $('#add'), same = p.sizes.filter((s) => s.grade === x.grade);
    $('#cost').textContent = x.price ? toman(x.price) : 'قیمت را هنگام تأیید سفارش می‌گوییم'; $('#cost').className = x.price ? 'cost' : 'cost ask';
    $('#per').textContent = x.price && same.length > 1 ? `هر میل ${toman(Math.round(x.price / x.ml))}` : '';
    box.querySelectorAll('[name=ml]').forEach((i) => { const s = p.sizes.find((z) => z.ml === Number(i.value) && z.grade === x.grade); i.disabled = !s || (!open(s) && inStock(p)); });
    b.disabled = !open(x); b.textContent = open(x) ? 'افزودن به سبد' : 'ناموجود';
  };
  paint(); stage($('.tile', box), p); const read = step($('.step', box), (n) => { qty = n; });
  box.onchange = (e) => {
    if (!['grade', 'ml'].includes(e.target.name)) return; const g = $('[name=grade]:checked', box), m = Number($('[name=ml]:checked', box).value), grade = g ? g.value : at().grade;
    const s = p.sizes.find((x) => x.grade === grade && x.ml === m) || p.sizes.find((x) => x.grade === grade && open(x)) || p.sizes.find((x) => x.grade === grade); key = sizeKey(s); const r = $(`[name=ml][value="${s.ml}"]`, box); r.checked = true; paint();
  };
  $('#add').addEventListener('click', () => { add(p, at(), read()); fly($('.tile img', box)); });
  const like = near(p, list); $('#like').hidden = !like.length; cards($('#near'), like); tell(); play(box.querySelectorAll('.traits')); viewed(p.slug);
}
api(`/shop/products/${encodeURIComponent(slug)}/about`).then((d) => { story = d.about; tell(); }).catch(() => {});
products(draw).then(() => { if (!last.length) draw([]); });
