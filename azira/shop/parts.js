/* The first page in parts: one dark panel for every main category ("ردیف اصلی" in the admin), each with its own tabs. */
import { $, esc, fa } from '../assets/js/util.js';
import { cat, children, family, inStock, mini, photo, shop } from './core.js?v=7';

const box = $('#parts'), jump = $('#jump'), MAX = 12;
let tab = {}; try { tab = JSON.parse(sessionStorage.getItem('azira-shop-tabs')) || {}; } catch (e) { /* private mode */ }
const SEASON = ['winter', 'spring', 'summer', 'autumn'][Math.floor(((new Date().getMonth() + 1) % 12) / 3)];
const has = (p, slug) => family(slug).some((c) => p.cats.includes(c));
export const shared = (p) => has(p, 'unisex');
/* a perfume for everyone belongs to the unisex panel only, so the three stay apart */
const pick = (all, root, slug) => { const l = all.filter((p) => has(p, slug) && !((root === 'women' || root === 'men') && shared(p))); return l.filter(inStock).concat(l.filter((p) => !inStock(p))); };
/* "عطر زنانه گرم" beside "عطر زنانه خنک" is shown as "گرم" and "خنک" */
export function short(list) {
  const w = list.map((c) => c.name.split(' ')); let k = 0; while (list.length > 1 && w.every((x) => x.length > k + 1 && x[k] === w[0][k])) k += 1; return w.map((x) => x.slice(k).join(' '));
}
/* banners between the panels and inside the long list */
const BANNERS = [
  ['find', 'finder.html', 'بویی که مال شماست', 'بو، فصل و نُت دلخواه را بگویید تا عطرهای نزدیک به سلیقه‌تان بیاید.', 'پیدا کردن عطر من'],
  ['gift', './?v=all', 'هدیه می‌دهید؟', 'عطر را انتخاب کنید و متن کارت تبریک را در سبد خرید بنویسید.', 'انتخاب هدیه'],
  ['winter', './?c=winter', 'عطرهای روزهای سرد', 'بوهای گرم و ماندگار برای زمستان.', 'دیدن عطرهای زمستانی'],
];
/* the winter banner is only for autumn and winter, and only while that category exists */
export const banners = () => BANNERS.filter((b) => b[0] !== 'winter' || (/winter|autumn/.test(SEASON) && cat('winter')));
export const banner = ([k, href, h, t, go]) => `<a class="bnr" href="${href}"><img src="img/bn-${k}.jpg?v=7" alt="" loading="lazy" width="1900" height="806"><span><b>${h}</b><small>${t}</small><i>${go}</i></span></a>`;
const ORN = '<div class="orn" aria-hidden="true"><svg viewBox="0 0 34 40" fill="currentColor"><path d="M1 6 14 0v40L1 34zM33 6 20 0v40l13-6z"/></svg></div>';
const roots = () => shop.cats.filter((c) => c.menu && !children(c.slug).some((x) => x.menu));

function fill(sec, all) {
  const root = sec.dataset.part, on = tab[root], row = $('.row-x', sec);
  sec.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === on));
  const bar = $('.tabs', sec), me = $('[aria-pressed=true]', sec); if (bar && me) { const b = bar.getBoundingClientRect(), m = me.getBoundingClientRect(); if (m.left < b.left || m.right > b.right) bar.scrollLeft += m.left - b.left - (b.width - m.width) / 2; }
  row.innerHTML = pick(all, root, on).slice(0, MAX).map(mini).join(''); row.scrollLeft = 0; ends(sec);
  const a = $('.all', sec); a.href = `./?c=${encodeURIComponent(on)}`; a.setAttribute('aria-label', `دیدن همهٔ ${cat(on).name}`);
}
function ends(sec) { const r = $('.row-x', sec), x = Math.abs(r.scrollLeft), max = r.scrollWidth - r.clientWidth; $('.prev', sec).disabled = x < 4; $('.next', sec).disabled = x > max - 4; }
const ARROW = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${d}"/></svg>`;

export function parts(all) {
  const used = [], list = roots().map((c) => [c, pick(all, c.slug, c.slug)]).filter((x) => x[1].length);
  jump.innerHTML = list.map(([c, l]) => { const p = l.find((x) => !used.includes(x.slug)) || l[0]; used.push(p.slug); return `<a href="#part-${esc(c.slug)}"><img src="${esc(photo(p, true))}" alt="" width="480" height="600"><span><b>${esc(c.name)}</b><small>${fa(l.length)} عطر</small></span></a>`; }).join('')
    + '<a class="ask" href="finder.html"><span><b>عطر مناسب من</b><small>با بو و نُت پیدا کنید</small></span></a>';
  const between = banners();
  box.innerHTML = list.map(([c], n) => {
    const kids = children(c.slug).filter((k) => pick(all, c.slug, k.slug).length), names = short(kids);
    if (!tab[c.slug] || !cat(tab[c.slug])) tab[c.slug] = kids.some((k) => k.slug === SEASON) ? SEASON : c.slug;
    return `${n ? (between[n - 1] ? banner(between[n - 1]) : ORN) : ''}<section class="part${n % 2 ? ' alt' : ''}" id="part-${esc(c.slug)}" data-part="${esc(c.slug)}" aria-labelledby="h-${esc(c.slug)}"><div class="ph"><h2 id="h-${esc(c.slug)}">${esc(c.name)}</h2>
      ${kids.length ? `<div class="tabs" role="group" aria-label="بوی ${esc(c.name)}"><button type="button" data-t="${esc(c.slug)}">همه</button>${kids.map((k, i) => `<button type="button" data-t="${esc(k.slug)}">${esc(names[i])}</button>`).join('')}</div>` : ''}
      <div class="go"><button type="button" class="prev" aria-label="قبلی">${ARROW('m9 5 7 7-7 7')}</button><button type="button" class="next" aria-label="بعدی">${ARROW('m15 5-7 7 7 7')}</button><a class="all">دیدن همه</a></div></div><ul class="row-x"></ul></section>`;
  }).join('');
  box.querySelectorAll('.part').forEach((sec) => {
    const row = $('.row-x', sec); let t; fill(sec, all);
    sec.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { tab[sec.dataset.part] = b.dataset.t; try { sessionStorage.setItem('azira-shop-tabs', JSON.stringify(tab)); } catch (x) { /* private mode */ } fill(sec, all); } else row.scrollLeft += (b.classList.contains('next') ? -1 : 1) * row.clientWidth; // right to left
    });
    row.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => ends(sec), 80); }, { passive: true });
  });
}
addEventListener('resize', () => box.querySelectorAll('.part').forEach(ends));
