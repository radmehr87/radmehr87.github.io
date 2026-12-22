/* The first page in parts: one dark panel for every main category ("ردیف اصلی" in the admin), each with its own tabs. */
import { $, esc, fa } from '../assets/js/util.js';
import { cards, cat, children, cost, family, find, inStock, mini, page, photo, shop, viewed } from './core.js?v=9';
import { home, play, reveal } from './motion.js?v=9';

const box = $('#parts'), jump = $('#jump'), MAX = 12;
let tab = {}; try { tab = JSON.parse(sessionStorage.getItem('azira-shop-tabs')) || {}; } catch (e) { /* private mode */ }
const SEASON = ['winter', 'spring', 'summer', 'autumn'][Math.floor(((new Date().getMonth() + 1) % 12) / 3)];
const has = (p, slug) => family(slug).some((c) => p.cats.includes(c));
export const shared = (p) => has(p, 'unisex');
/* how well a perfume suits a season compared with the rest of the year */
const fit = (p, s) => { const v = p.profile && p.profile.seasons; return v ? v[s] * 2 - v.reduce((a, b) => a + b, 0) / 4 : -1; };
/* a perfume for everyone belongs to the unisex panel only, so the three stay apart */
const pick = (all, root, slug) => { const l = all.filter((p) => has(p, slug) && !((root === 'women' || root === 'men') && shared(p))); const s = ['spring', 'summer', 'autumn', 'winter'].indexOf(slug); if (s >= 0) l.sort((a, b) => fit(b, s) - fit(a, s)); return l.filter(inStock).concat(l.filter((p) => !inStock(p))); };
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
const roots = () => shop.cats.filter((c) => c.menu && !children(c.slug).some((x) => x.menu));

function fill(sec, all) {
  const root = sec.dataset.part, on = tab[root], row = $('.row-x', sec);
  sec.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === on));
  const bar = $('.tabs', sec), me = $('[aria-pressed=true]', sec); if (bar && me) { const b = bar.getBoundingClientRect(), m = me.getBoundingClientRect(); if (m.left < b.left || m.right > b.right) bar.scrollLeft += m.left - b.left - (b.width - m.width) / 2; }
  row.innerHTML = pick(all, root, on).slice(0, MAX).map(mini).join(''); [...row.children].forEach((li, i) => li.style.setProperty('--i', Math.min(i, 4))); row.scrollLeft = 0; ends(sec);
  const a = $('.all', sec); a.href = `./?c=${encodeURIComponent(on)}`; a.setAttribute('aria-label', `دیدن همهٔ ${cat(on).name}`);
}
function ends(sec) { const r = $('.row-x', sec), x = Math.abs(r.scrollLeft), max = r.scrollWidth - r.clientWidth; $('.prev', sec).disabled = x < 4; $('.next', sec).disabled = x > max - 4; }
const ARROW = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${d}"/></svg>`;

/* the scroll scene in index.html is written for Libre; name, notes and price come from the shop */
function story(all) {
  const s = $('#story-home'), p = find(all, 'libre'); s.hidden = !p || !inStock(p); if (s.hidden) return;
  [['top', p.top], ['heart', p.heart], ['base', p.base]].forEach(([k, v]) => { if (v) $(`[data-n=${k}]`, s).textContent = v; }); $('[data-n=price]', s).textContent = cost(p); $('[data-n=go]', s).href = page(p);
}
/* a family is worth showing from 70 of 100 in the scent profile, as in the finder */
function scents(all) { document.querySelectorAll('.fam a').forEach((a) => { const n = all.filter((p) => inStock(p) && p.profile && p.profile.feel[a.dataset.f] >= 70).length; $('small', a).textContent = n ? `${fa(n)} عطر` : ''; }); }
function brands(all) {
  const m = {}; all.forEach((p) => { if (p.brand && /^[A-Z]/.test(p.brand)) m[p.brand] = (m[p.brand] || 0) + 1; }); const top = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 16);
  const one = (off) => top.map((b) => `<a href="./?b=${encodeURIComponent(b)}"${off ? ' tabindex="-1" aria-hidden="true"' : ''}>${esc(b)}</a>`).join(''); $('#brands .run').innerHTML = one(false) + one(true);
}
function recent(all) { const l = viewed().map((s) => find(all, s)).filter(Boolean).slice(0, 4); $('#recent').hidden = l.length < 2; if (l.length > 1) cards($('#recent ul'), l); }

export function parts(all) {
  const used = [], list = roots().map((c) => [c, pick(all, c.slug, c.slug)]).filter((x) => x[1].length);
  jump.innerHTML = list.map(([c, l]) => { const p = l.find((x) => !used.includes(x.slug)) || l[0]; used.push(p.slug); return `<a href="#part-${esc(c.slug)}"><img src="${esc(photo(p, true))}" alt="" width="480" height="600"><span><b>${esc(c.name)}</b><small>${fa(l.length)} عطر</small></span></a>`; }).join('')
    + '<a class="ask" href="finder.html"><span><b>عطر مناسب من</b><small>با بو و نُت پیدا کنید</small></span></a>';
  const html = list.map(([c], n) => {
    const kids = children(c.slug).filter((k) => pick(all, c.slug, k.slug).length), names = short(kids);
    if (!tab[c.slug] || !cat(tab[c.slug])) tab[c.slug] = kids.some((k) => k.slug === SEASON) ? SEASON : c.slug;
    const at = n < 2 ? n : n - 2; // place in its own stack
    return `<span class="anch" id="part-${esc(c.slug)}" style="--at:${at}"></span><section class="part${at % 2 ? ' alt' : ''}" style="--at:${at}" data-part="${esc(c.slug)}" aria-labelledby="h-${esc(c.slug)}"><div class="ph"><h2 id="h-${esc(c.slug)}">${esc(c.name)}</h2>
      ${kids.length ? `<div class="tabs" role="group" aria-label="بوی ${esc(c.name)}"><button type="button" data-t="${esc(c.slug)}">همه</button>${kids.map((k, i) => `<button type="button" data-t="${esc(k.slug)}">${esc(names[i])}</button>`).join('')}</div>` : ''}
      <div class="go"><button type="button" class="prev" aria-label="قبلی">${ARROW('m9 5 7 7-7 7')}</button><button type="button" class="next" aria-label="بعدی">${ARROW('m15 5-7 7 7 7')}</button><a class="all">دیدن همه</a></div></div><ul class="row-x"></ul></section>`;
  });
  box.innerHTML = html.slice(0, 2).join(''); $('#parts2').innerHTML = html.slice(2).join('');
  $('#spy').innerHTML = `<i aria-hidden="true"></i>${list.map(([c], n) => `${n === 2 ? '<a href="#scents">با بو</a>' : ''}<a href="#part-${esc(c.slug)}">${esc(c.name.replace(/^عطر(های)? /, ''))}</a>`).join('')}`;
  document.querySelectorAll('.part').forEach((sec) => {
    const row = $('.row-x', sec); let t; fill(sec, all);
    sec.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { tab[sec.dataset.part] = b.dataset.t; try { sessionStorage.setItem('azira-shop-tabs', JSON.stringify(tab)); } catch (x) { /* private mode */ } fill(sec, all); } else row.scrollLeft += (b.classList.contains('next') ? -1 : 1) * row.clientWidth; // right to left
    });
    row.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => ends(sec), 80); }, { passive: true });
  });
  story(all); scents(all); brands(all); recent(all); reveal(jump.children); play(document.querySelectorAll('.part')); home();
}
addEventListener('resize', () => document.querySelectorAll('.part').forEach(ends));
