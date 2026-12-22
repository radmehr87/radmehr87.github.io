import { $, esc, plain } from '../assets/js/util.js';
import { GENDERS, TYPES, add, cards, find, first, open, photo, products, step, stepper, toman } from './core.js';

const slug = new URLSearchParams(location.search).get('p'), box = $('#p'); let ml = null, qty = 1, lastList = [];
function draw(list) {
  lastList = list; const p = find(list, slug); document.body.classList.toggle('has-buy', Boolean(p));
  if (!p) { box.innerHTML = '<div class="none"><p>این عطر پیدا نشد.</p><a class="btn" href="./#products">دیدن عطرها</a></div>'; $('#like').hidden = true; return; }
  document.title = `${p.name} | آذیرا`;
  let s = p.sizes.find((x) => x.ml === ml); if (!s || !open(s)) s = first(p); ml = s.ml;
  const rows = [['اول که می‌زنید', p.top], ['کمی بعد', p.heart], ['آخر شب', p.base]].filter((r) => r[1]);
  box.innerHTML = `<div class="tile"><img src="${esc(photo(p))}" alt="بطری ${esc(p.name)}" width="1200" height="1500"></div>
    <div><h1>${esc(p.name)}</h1><span class="lat">${esc([p.brand, p.latin].filter(Boolean).join(', '))}</span>
    <p>${[GENDERS[p.gender], TYPES[p.family], p.type].filter(Boolean).map(esc).join('، ')}</p>
    <p class="cost" id="cost"></p><span class="lab" id="ml-l">حجم</span><div class="ml" role="radiogroup" aria-labelledby="ml-l">${p.sizes.map((x) => `<label><input type="radio" name="ml" value="${x.ml}" ${x.ml === ml ? 'checked' : ''} ${open(x) ? '' : 'disabled'}><span>${plain(x.ml)} میل</span></label>`).join('')}</div>
    <div class="buy">${stepper(qty, 'تعداد')}<button class="btn" type="button" id="add"></button></div>
    <p class="about">${esc(p.blurb)}</p>${rows.length ? `<dl class="notes">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}</div>`;
  const paint = () => {
    const x = p.sizes.find((i) => i.ml === ml), c = $('#cost'), b = $('#add');
    c.textContent = x.price ? toman(x.price) : 'قیمت را هنگام تأیید سفارش می‌گوییم'; c.className = x.price ? 'cost' : 'cost ask';
    b.disabled = !open(x); b.textContent = open(x) ? 'افزودن به سبد' : 'ناموجود';
  };
  paint(); const read = step($('.step', box), (n) => { qty = n; });
  $('.ml', box).addEventListener('change', (e) => { ml = Number(e.target.value); paint(); });
  $('#add').addEventListener('click', () => add(p, ml, read()));
  const near = list.filter((x) => x.slug !== p.slug && x.family === p.family).concat(list.filter((x) => x.slug !== p.slug && x.family !== p.family && x.gender === p.gender)).slice(0, 4);
  $('#like').hidden = !near.length; cards($('#near'), near);
}
products(draw).then(() => { if (!lastList.length) draw([]); });
