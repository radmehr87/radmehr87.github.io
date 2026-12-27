/* The notes of a perfume in pictures. With a mouse over a card, on phones for the cards in view one after the other, and always
   on the page of a perfume: the tile takes the colour of its scent and what it smells of opens around the bottle, with its name.
   Top row: the start, middle: the heart, bottom: the end. */
import CUTS from './cuts.js?v=34';
import PLACE from './place.js?v=34';
import { known } from './core.js?v=34';
import { esc } from '../assets/js/util.js';

/* words of a note -> picture in img/st and a short name; the first match wins, '' has no picture */
const PICS = [
  ['ماهونیا|گل هلو|شکوفه (سیب|زردآلو|تنباکو)|برگ (انجیر|موز|بو|گوجه)|اقاقیا|گل پنبه|خرمالو|نخود|یاس (آبی|بنفش)|سنبل|نیمفئال|لاستیک|پلاستیک|باروت', ''],
  ['علف لیمو|چمن|گالبانوم|نت های سبز|برگ های سبز', 'grass'], ['چای', 'tea'], ['سرو کوهی|ژونیپر', 'juniper', 'سرو کوهی'], ['مریم گلی', 'sage'], ['نعناع هندی|پچولی', 'patchouli', 'پچولی'], ['نعناع', 'mint'],
  ['موگه|زنبق دره|گل برف', 'muguet', 'زنبق دره'], ['زنبق', 'iris'], ['رزماری', 'rosemary'], ['گایاک|ماهون|ساج|آبنوس|تاج خروس|آکیگالا|چوب رز|چوب بلوط', 'darkwood'], ['شاه بلوط', 'chestnut'], ['خزه|گلسنگ', 'moss', 'خزه بلوط'], ['^(چوب )?(درخت )?(توس|قان)', 'birch', 'توس'],
  ['ترنج|برگاموت|بالنگ', 'bergamot', 'ترنج'], ['گریپ', 'grapefruit'], ['شکوفه پرتقال|بهارنارنج', 'blossom', 'بهارنارنج'], ['(پرتقال|نارنگی) خونی', 'bloodorange'], ['نارنگی|ماندارین', 'mandarin', 'نارنگی'], ['پرتقال|مرکبات', 'orange', 'پرتقال'], ['لیمو|یوزو', 'lemon', 'لیمو'], ['پتی', 'petit'],
  ['سیب سبز', 'apple'], ['سیب', 'redapple'], ['گلابی', 'pear'], ['زردآلو', 'apricot'], ['هلو|شلیل|نت های میوه', 'peach', 'هلو'], ['توت فرنگی', 'strawberry'], ['توت سیاه|شاه توت', 'blackberry'], ['تمشک|توت های|توت قرمز', 'raspberry', 'توت قرمز'], ['انگور فرنگی|کشمش', 'currant', 'انگور فرنگی'], ['آناناس|گرمسیری', 'pineapple'], ['نارگیل', 'coconut'], ['لیچی|سرخالو', 'lychee', 'لیچی'], ['انار', 'pomegranate'], ['پشن', 'passion'], ['گیلاس|آلبالو', 'cherry'], ['ریواس', 'rhubarb'], ['خربزه', 'melon'], ['میوه های خشک|^خرما$', 'dried'],
  ['فلفل (صورتی|سیچوان)', 'pinkpepper'], ['فلفل', 'pepper'], ['زنجبیل', 'ginger'], ['زعفران', 'saffron'], ['جوز', 'nutmeg'], ['میخک', 'clove'], ['گشنیز', 'coriander'], ['زیره', 'cumin'], ['بادیان|رازیانه|شیرین بیان|ادویه', 'anise'], ['دارچین', 'cinnamon', 'دارچین'], ['^هل$', 'cardamom'], ['ریحان', 'basil'], ['اسطوخودوس', 'lavender'],
  ['ارکیده', 'orchid'], ['وانیل', 'vanilla', 'وانیل'], ['تونکا|کومارین', 'tonka', 'تونکا'], ['پرالین', 'praline'], ['کارامل|تافی', 'caramel'], ['کاکائو|شکلات', 'cacao'], ['قهوه', 'coffee'], ['عسل', 'honey'], ['کنیاک|^رام|ویسکی', 'cognac', 'کنیاک'], ['شکر|مرنگ|آب نبات|مارشمالو|نت های شیرین', 'sugar'], ['بادام', 'almond'],
  ['صدتومانی', 'peony', 'گل صدتومانی'], ['بنفشه', 'violet'], ['شمعدانی', 'geranium', 'شمعدانی'], ['گل مریم', 'tuberose'], ['گاردنیا|گل های سفید', 'gardenia'], ['فریزیا', 'freesia'], ['نیلوفر', 'lotus'], ['مگنولیا|میشلیا', 'magnolia'], ['یاس', 'jasmine', 'یاس'], ['رز|نت های گلی|روایح گلی', 'rose', 'گل رز'],
  ['مشک|آمبرت', 'musk', 'مشک'], ['عنبر سائل|بنزوئین|لابدان|لادن|^مر$|اوپوپوناکس', 'resin'], ['کهربا|چوب عنبر', 'amber'], ['عنبر|آمبروکسان', 'ambergris'], ['چرم|جیر', 'leather'], ['بخور|کندر|المی|دود', 'incense'], ['صندل|سانتال|کشمیر|کاشمران|نت های چوبی|روایح چوبی|چوب های', 'sandalwood'], ['سدر', 'cedar'], ['وتیور|خس خس', 'vetiver', 'وتیور'], ['تنباکو', 'tobacco'], ['پاپیروس', 'papyrus'], ['عود', 'oud'],
  ['جلبک|نمک', 'seaweed'], ['دریا|نت های (آبی|خنک)|^آب$|کالون', 'splash'],
].map(([r, f, n]) => [new RegExp(r), f, n]);
const tidy = (s) => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
const read = (raw) => { const s = tidy(raw), hit = PICS.find((p) => p[0].test(s)); if (!hit || !hit[1]) return null; const own = raw.replace(/\s*\(.*?\)/g, '').trim(); return { f: hit[1], n: own.length > 11 && hit[2] ? hit[2] : own }; };
/* two different pictures from every stage; a stage with fewer gives its place to another one */
export function mix(p) {
  const used = {}, all = [p.top, p.heart, p.base].map((t) => String(t || '').split(/[،,]/).map(read).filter((x) => { if (!x || used[x.f]) return false; used[x.f] = true; return true; })), out = all.map((l) => l.splice(0, 2));
  out.forEach((l) => { while (l.length < 2) { const from = all.find((x) => x.length); if (!from) break; l.push(from.shift()); } });
  return out;
}
/* every note that has a picture, once, with its picture (for compare.js) */
export function notes(p) { const used = {}; return [p.top, p.heart, p.base].join('،').split(/[،,]/).map(read).filter((n) => { if (!n || used[n.f]) return false; used[n.f] = true; n.i = pic(`st/${n.f}`); return true; }); }
const FINE = { delina: 'delina', 'by-kilian-angels-share': 'angels', bleu: 'bleu', libre: 'libre', aventus: 'aventus' }; // the large cuts of the banner
export const cutout = (p, large) => (large && FINE[p.slug] && p.image === `p/${p.slug}` ? pic(`b-${FINE[p.slug]}`) : p.image === `p/${p.slug}` && CUTS[p.slug] ? pic(`c/${p.slug}`) : '');
/* the colour of the tile comes from what the perfume feels like most: middle, edge */
const HUES = { sweet: ['#a4602f', '#4a2412'], warm_spicy: ['#a8502a', '#4b1d0d'], woody: ['#86683f', '#3a2917'], fresh: ['#4f8a78', '#163a33'], floral: ['#a85a6b', '#4c1f2c'], fruity: ['#b0524a', '#501a1c'], bitter: ['#6f4d3a', '#291812'], aquatic: ['#3f7f98', '#12343f'], powdery: ['#866a90', '#36263f'], aromatic: ['#6d8450', '#27351c'] };
export function hue(p) { const f = p.profile && p.profile.feel, k = f ? Object.keys(HUES).sort((a, b) => (f[b] || 0) - (f[a] || 0))[0] : 'woody'; return HUES[k]; }

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover:none)').matches;
const pic = (src) => `<picture><source srcset="img/${src}.webp" type="image/webp"><img src="img/${src}.png" alt=""></picture>`;
/* where the notes stand, measured from the middle of the tile in 1% of its width: six on a wide tile, four on a narrow one */
function spots(p, hh, small, name) { // name: the height of one line of text; the three rows share what is left
  const m = mix(p), s = Math.min(25, (hh * 2 - 9) / 3 - name - 1), up = s / 2 + 2 - hh, low = hh - name - s / 2 - 5, at = (x, i, j) => (small ? { ...x, x: j ? -31 : 31, y: i ? hh - 27 : 18 - hh, s: 31 } : { ...x, x: (j ? -1 : 1) * [33, 35, 32][i], y: [up, (up + low) / 2, low][i] + (j ? 3 : 0), s });
  if (!small) return m.reduce((a, l, i) => a.concat(l.map((x, j) => at(x, i, l.length > 1 ? j : i % 2))), []);
  const l = [m[0][0], m[1][0], m[2][0], m[1][1] || m[0][1]].filter(Boolean); return l.map((x, k) => at(x, k > 1 ? 1 : 0, k % 2));
}
/* adds the layers to a tile once: the colour and the notes go between the photo and the bottle cut out of it */
function dress(tile, p, foot) {
  const pf = tile.querySelector('.pf'), w = tile.offsetWidth; if (!pf || !w) return null; const hh = tile.offsetHeight / w * 50, small = w < 230, size = `${w}x${tile.offsetHeight}`;
  if (tile.dressed === size) return pf; tile.dressed = size; pf.querySelectorAll('.hue,.ntes').forEach((e) => e.remove());
  const b = p.image === `p/${p.slug}` && CUTS[p.slug] && PLACE[p.slug], c = hue(p); let ct = pf.querySelector('.ct');
  if (b && !ct) { pf.insertAdjacentHTML('beforeend', `<span class="ct late" style="left:${b[0]}%;top:${b[1]}%;width:${b[2]}%;height:${b[3]}%">${pic(`c/${p.slug}`)}</span>`); ct = pf.lastElementChild; }
  tile.style.setProperty('--t', `${w / 100}px`); tile.style.setProperty('--fs', `${Math.max(10.5, Math.min(16.5, w * 0.04)).toFixed(1)}px`); tile.classList.toggle('bare', !b);
  if (b) { const room = foot ? 25 : small ? 22 : 14, k = Math.min(1.25, (small ? 38 : 40) / b[2], (hh * 2 - room) / (b[3] * 1.25)); ct.style.setProperty('--cx', (50 - b[0] - b[2] / 2).toFixed(2)); ct.style.setProperty('--cy', (62.5 - (b[1] + b[3] / 2) * 1.25 - (foot ? 5 : small ? 3 : 0)).toFixed(2)); ct.style.setProperty('--cs', k.toFixed(3)); }
  const layer = document.createElement('span'), line = Math.max(10.5, Math.min(16.5, w * 0.04)) * 150 / w; layer.innerHTML = `${b ? `<span class="hue" style="background-image:radial-gradient(62% 46% at 50% 48%,${c[0]},${c[1]})"></span>` : ''}<span class="ntes" aria-hidden="true">${spots(p, hh, small, line).map((x, n) => `<span class="nte" style="--x:${x.x};--y:${x.y.toFixed(1)};--s:${x.s};--d:${n * 60}ms"><i style="animation-delay:-${(n * 1.3).toFixed(1)}s">${pic(`st/${x.f}`)}</i><b>${esc(x.n)}</b></span>`).join('')}</span>`;
  while (layer.firstChild) pf.insertBefore(layer.firstChild, ct && b ? ct : null);
  pf.querySelectorAll('.nte').forEach((e) => { const i = e.querySelector('img'), on = () => e.classList.add('has'); if (i.complete && i.naturalWidth) on(); else { i.onload = on; i.onerror = () => { i.style.visibility = 'hidden'; on(); }; } });
  return pf;
}
/* opens the notes around a bottle; the photo stays until the cut-out bottle is here */
export function open(tile, p, foot) {
  if (!dress(tile, p, foot)) return; tile.want = true; const im = tile.querySelector('.ct img'), go = () => { if (!tile.want) return; tile.classList.add('primed'); void tile.offsetWidth; tile.classList.add('blown'); };
  if (!im || tile.classList.contains('bare') || (im.complete && im.naturalWidth)) go(); else im.addEventListener('load', go, { once: true });
}
export function close(tile) { tile.want = false; tile.classList.remove('blown'); }

/* cards: the mouse or the keyboard opens one at a time */
let now = null, timer = 0;
function turn(card) {
  if (card === now) return; if (now) close(now.querySelector('.tile')); now = card; if (!card) return; const p = known.get(card.dataset.slug); if (p) open(card.querySelector('.tile'), p);
}
const later = (card, ms) => { clearTimeout(timer); timer = setTimeout(() => turn(card), ms); };
let aim = null;
document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const c = e.target.closest('.card[data-slug]'); if (c === aim) return; aim = c; later(c, c ? 70 : 160); });
document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { aim = null; later(null, 160); } });
document.addEventListener('focusin', (e) => { const c = e.target.closest('.card[data-slug]'); if (e.target.matches(':focus-visible')) later(c, 60); });
/* a phone has no mouse: the cards in view open in turn, and a touched one opens at once */
if (touch && !calm) {
  let hold = 0, last = -1, y = scrollY;
  document.addEventListener('touchstart', (e) => { const c = e.target.closest('.card[data-slug]'); if (c) { hold = Date.now() + 4000; turn(c); } }, { passive: true });
  setInterval(() => {
    const moved = Math.abs(scrollY - y) > 30; y = scrollY; if (document.hidden || moved || Date.now() < hold) return;
    const see = [...document.querySelectorAll('.card[data-slug]')].filter((c) => { const r = c.firstElementChild.getBoundingClientRect(); return r.width && r.left > -8 && r.right < innerWidth + 8 && r.top > 90 && r.bottom < innerHeight - 10; });
    if (!see.length) { turn(null); return; } last = see.indexOf(now); turn(see[(last + 1) % see.length]);
  }, 2700);
}
/* the page of a perfume: open from the start, and a button for the plain photo */
let plain = false, first = true;
export function stage(tile, p) {
  if (!mix(p).some((l) => l.length)) return; const b = document.createElement('button'), name = () => { b.textContent = plain ? 'دیدن نُت‌ها' : 'دیدن عکس'; }; b.type = 'button'; b.className = 'swap-pic'; name();
  const show = () => { if (plain) close(tile); else open(tile, p, true); };
  b.addEventListener('click', () => { plain = !plain; name(); show(); }); if (!(p.image === `p/${p.slug}` && PLACE[p.slug])) b.hidden = true; tile.append(b);
  if (first && !calm) { first = false; setTimeout(show, 520); } else { tile.classList.add('atonce'); show(); setTimeout(() => tile.classList.remove('atonce'), 60); }
  if (!tile.watch) { tile.watch = true; let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w && tile.isConnected) { w = innerWidth; show(); } }); }
}
