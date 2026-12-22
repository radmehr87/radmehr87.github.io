/* The brand window of the first page: choose a house, its bottles come forward. */
import { $, esc, fa } from '../assets/js/util.js';
import { cost, from, inStock, page, photo, toman } from './core.js?v=14';
import { FEEL, SEASON_FA, call, cut, ratio } from './season.js?v=14';

const FA = {
  "Parfums de Marly": "پارفومز د مارلی", "Xerjoff": "زرجوف", "Tom Ford": "تام فورد", "Giorgio Armani": "جورجیو آرمانی", "Lattafa": "لطافه", "Louis Vuitton": "لویی ویتون", "Yves Saint Laurent": "ایو سن لورن", "Versace": "ورساچه", "Jean Paul Gaultier": "ژان پل گوتیه", "Lancôme": "لانکوم", "Burberry": "باربری", "Chanel": "شنل", "Kilian Paris": "بای کیلیان", "Amouage": "آمواج", "Carolina Herrera": "کارولینا هررا", "Creed": "کرید", "Nasomatto": "ناسوماتو", "Victoria's Secret": "ویکتوریا سکرت", "Narciso Rodriguez": "نارسیسو رودریگز", "Hermès": "هرمس", "Tiziana Terenzi": "تیزیانا ترنزی", "Bvlgari": "بولگاری", "Dior": "دیور", "Alfred Dunhill": "دانهیل", "Paco Rabanne": "پاکو رابان", "Gucci": "گوچی", "Ariana Grande": "آریانا گرانده", "Kayali": "کایالی", "Memo Paris": "ممو پاریس", "Lalique": "لالیک", "Azzaro": "آزارو", "Ex Nihilo": "اکس نیهیلو", "Shiseido": "شیسیدو", "Tommy Hilfiger": "تامی هیلفیگر", "Penhaligon's": "پنهالیگونز", "Playboy": "پلی‌بوی", "Captain Black": "کاپیتان بلک", "Aurora Scents": "آرورا سنتس", "Escentric Molecules": "اسنتریک مولکولز", "Armaf": "آرماف", "Marc-Antoine Barrois": "مارک آنتوان باروا", "Cartier": "کارتیه", "Le Labo": "لی لابو", "Jacques Bogart": "ژاک بوگارت", "Nikos": "نیکوس", "Jesus Del Pozo": "خسوس دل پوزو", "Lacoste": "لاگوست", "Evaflor": "اوافلور", "Sospiro": "سوسپیرو", "Calvin Klein": "کالوین کلاین", "Orto Parisi": "اورتو پاریسی", "Davidoff": "دیویدف", "Hugo Boss": "هوگو باس"};
export const brandFa = (b) => FA[b] || b;
const box = $('#brands'), stage = $('.bst', box), cells = $('.bcs', box), rest = $('.brest', box), TOP = 17;
let houses = [], at = '', timer, sum = '';
const link = (b) => `./?b=${encodeURIComponent(b)}`, and = (l) => l.join(' و ');

/* what the perfumes of a house have in common, read from their scent profiles */
function taste(list) {
  const x = list.map((p) => p.profile).filter(Boolean); if (!x.length) return '';
  const mean = (f) => x.reduce((a, p) => a + (f(p) || 0), 0) / x.length, feel = Object.keys(FEEL).map((k) => [k, mean((p) => p.feel[k])]).sort((a, b) => b[1] - a[1]).slice(0, 2).filter((f) => f[1] >= 25).map((f) => FEEL[f[0]].split(' و ')[0]);
  const every = x.length ? SEASON_FA.map((n, i) => mean((p) => p.seasons[i])) : []; if (Math.max(...every) - Math.min(...every) < 22) return feel.length ? `بیشتر ${and(feel)}، برای همهٔ سال` : '';
  const sea = SEASON_FA.map((n, i) => [n, mean((p) => p.seasons[i])]).sort((a, b) => b[1] - a[1]), good = sea.slice(0, 2).filter((s) => s[1] >= sea[0][1] - 18).map((s) => s[0]);
  return feel.length ? `بیشتر ${and(feel)}، مناسب ${and(good)}` : '';
}
function word() { const w = $('.bw', stage); if (w) w.style.fontSize = `${Math.min(230, stage.clientWidth * 0.93 / (at.length * 0.6))}px`; }
function show(b) {
  if (b === at) return; const h = houses.find((x) => x[0] === b); if (!h) return; at = b;
  const list = h[1], ready = list.filter(inStock), five = ready.concat(list.filter((p) => !inStock(p))).sort((x, y) => (ratio(y) > 0) - (ratio(x) > 0)).slice(0, 5), low = Math.min(...ready.map((p) => from(p) || Infinity)), t = taste(list);
  stage.innerHTML = `<span class="bw" aria-hidden="true" dir="ltr">${esc(b)}</span><ul class="bbs n${five.length}">${five.map((p, i) => `<li style="--i:${i};--r:${ratio(p) || 0.8}"><a href="${page(p)}"><span class="bp">${cut(p) || `<img class="sq" src="${esc(photo(p, true))}" alt="">`}</span><span class="cp"><b>${esc(call(p))}</b><small>${inStock(p) ? cost(p) : 'ناموجود'}</small></span></a></li>`).join('')}</ul>
    <div class="bi"><h3>${esc(brandFa(b))}</h3><p>${fa(list.length)} عطر${Number.isFinite(low) ? `، از ${toman(low)}` : ''}</p>${t ? `<p class="bt1">${t}</p>` : ''}<a class="btn" href="${link(b)}">${list.length > 1 ? `همهٔ عطرهای ${esc(brandFa(b))}` : 'دیدن این عطر'}</a></div>`;
  word(); cells.querySelectorAll('[data-b]').forEach((c) => c.setAttribute('aria-pressed', c.dataset.b === b));
}
export function brands(all) {
  const m = {}; all.forEach((p) => { if (/^[A-Z]/.test(p.brand || '')) (m[p.brand] = m[p.brand] || []).push(p); });
  houses = Object.keys(m).map((b) => [b, m[b]]).sort((a, b) => b[1].length - a[1].length); box.hidden = !houses.length; if (!houses.length) return;
  const key = JSON.stringify(houses.map(([b, l]) => [b, l.map((p) => [p.slug, cost(p), inStock(p)])])); if (key === sum) return; sum = key;
  cells.innerHTML = houses.slice(0, TOP).map(([b, l]) => `<button type="button" data-b="${esc(b)}" aria-pressed="false"><b dir="ltr">${esc(b)}</b><span>${esc(brandFa(b))}، ${fa(l.length)} عطر</span></button>`).join('') + (houses.length > TOP ? `<button type="button" class="every" aria-expanded="${!rest.hidden}" aria-controls="brest"><b>همهٔ برندها</b><span>${fa(houses.length)} برند</span></button>` : '');
  rest.innerHTML = houses.map((h) => h).sort((a, b) => a[0].localeCompare(b[0], 'en')).map(([b, l]) => `<li><a href="${link(b)}"><b dir="ltr">${esc(b)}</b><span>${esc(brandFa(b))}</span><small>${fa(l.length)}</small></a></li>`).join('');
  const was = at; at = ''; show(houses.some((h) => h[0] === was) ? was : houses[0][0]);
}
cells.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; clearTimeout(timer);
  if (b.dataset.b) show(b.dataset.b); else { rest.hidden = !rest.hidden; b.setAttribute('aria-expanded', !rest.hidden); }
});
/* with a mouse, resting on a name is enough */
if (matchMedia('(hover:hover)').matches) cells.addEventListener('mouseover', (e) => { const b = e.target.closest('[data-b]'); clearTimeout(timer); if (b) timer = setTimeout(() => show(b.dataset.b), 140); });
cells.addEventListener('mouseleave', () => clearTimeout(timer)); addEventListener('resize', word);
