/* The first page in parts: one dark panel for every main category ("ردیف اصلی" in the admin), each with its own tabs. */
import { $, esc, fa } from '../assets/js/util.js';
import { cards, cat, children, family, find, inStock, mini, page, photo, shop, viewed } from './core.js?v=29';
import { arrows, go, home, reveal } from './motion.js?v=29';
import { brands } from './brands.js?v=29';
import { NOW as SEASON, ORDER as YEAR, SEASON_FA, cut, seasons } from './season.js?v=29';
import PLACE from './place.js?v=29';
import { show } from './show.js?v=29';

const box = $('#parts'), jump = $('#jump'), MAX = 12;
let tab = {}; try { tab = JSON.parse(sessionStorage.getItem('azira-shop-tabs')) || {}; } catch (e) { /* private mode */ }
const has = (p, slug) => family(slug).some((c) => p.cats.includes(c));
export const shared = (p) => has(p, 'unisex');
/* how well a perfume suits a season compared with the rest of the year */
const fit = (p, s) => { const v = p.profile && p.profile.seasons; return v ? v[s] * 2 - v.reduce((a, b) => a + b, 0) / 4 : -1; };
/* a perfume for everyone belongs to the unisex panel only, so the three stay apart */
const pick = (all, root, slug) => { const l = all.filter((p) => has(p, slug) && !((root === 'women' || root === 'men') && shared(p))); const s = YEAR.indexOf(slug); if (s >= 0) l.sort((a, b) => fit(b, s) - fit(a, s)); return l.filter(inStock).concat(l.filter((p) => !inStock(p))); };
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

/* the moving light lies between the photo and its bottle, so it passes behind the glass */
const lit = (p) => { const b = PLACE[p.slug], c = b && p.image === `p/${p.slug}` && cut(p, 'loading="lazy"'); return c ? `<i class="am"></i><span class="ct" style="left:${b[0]}%;top:${b[1]}%;width:${b[2]}%;height:${b[3]}%">${c}</span>` : ''; };
function fill(sec, all) {
  const root = sec.dataset.part, on = tab[root], row = $('.row-x', sec);
  sec.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === on));
  const bar = $('.tabs', sec), me = $('[aria-pressed=true]', sec); if (bar && me) { const b = bar.getBoundingClientRect(), m = me.getBoundingClientRect(); if (m.left < b.left || m.right > b.right) bar.scrollLeft += m.left - b.left - (b.width - m.width) / 2; }
  row.innerHTML = pick(all, root, on).slice(0, MAX).map((p) => mini(p, lit(p))).join(''); [...row.children].forEach((li, i) => li.style.setProperty('--i', Math.min(i, 4))); row.scrollLeft = 0; ends(sec); go();
  const a = $('.all', sec); a.href = `./?c=${encodeURIComponent(on)}`; a.setAttribute('aria-label', `دیدن همهٔ ${cat(on).name}`);
}
/* the arrows stand beside the middle of the photos; a row that fits needs none */
function ends(sec) { const r = $('.row-x', sec), pic = $('.tile', r), all = r.scrollWidth - r.clientWidth < 5; if (pic) r.parentElement.style.setProperty('--ty', `${Math.round(pic.offsetHeight / 2)}px`); sec.querySelectorAll('.rs').forEach((b) => { b.hidden = all; }); }
const ARROW = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${d}"/></svg>`;

/* a family is worth showing from 70 of 100 in the scent profile, as in the finder; beside it, the seasons those perfumes suit best */
function scents(all) {
  document.querySelectorAll('.fam a').forEach((a) => {
    const l = all.filter((p) => inStock(p) && p.profile && p.profile.feel[a.dataset.f] >= 70), s = YEAR.map((x, i) => [i, l.reduce((n, p) => n + p.profile.seasons[i], 0)]).sort((x, y) => y[1] - x[1]).slice(0, 2).sort((x, y) => x[0] - y[0]);
    $('small', a).textContent = l.length ? `${fa(l.length)} عطر، بیشتر ${s.map((x) => SEASON_FA[x[0]]).join(' و ')}` : '';
  });
}
function recent(all) { const l = viewed().map((s) => find(all, s)).filter(Boolean).slice(0, 4); $('#recent').hidden = l.length < 2; if (l.length > 1) cards($('#recent ul'), l); }

export function parts(all) {
  const used = [], list = roots().map((c) => [c, pick(all, c.slug, c.slug)]).filter((x) => x[1].length);
  jump.innerHTML = list.map(([c, l], n) => { const free = l.filter((x) => !used.includes(x.slug)), p = free.find((x) => cut(x)) || free[0] || l[0], b = cut(p); used.push(p.slug); return `<a href="#part-${esc(c.slug)}" style="--i:${n}"><span class="jb" aria-hidden="true">${b || `<img class="sq" src="${esc(photo(p, true))}" alt="">`}</span><span class="jt"><b>${esc(c.name)}</b><small>${fa(l.length)} عطر</small></span></a>`; }).join('')
    + `<a class="ask" href="finder.html" style="--i:${list.length}"><span class="jb orb" aria-hidden="true">${['rose', 'lemon', 'vanilla', 'cinnamon'].map((f) => `<i><picture><source srcset="img/st/${f}.webp" type="image/webp"><img src="img/st/${f}.png" alt=""></picture></i>`).join('')}</span><span class="jt"><b>عطر مناسب من</b><small>با بو و نُت پیدا کنید</small></span></a>`;
  const html = list.map(([c], n) => {
    const kids = children(c.slug).filter((k) => pick(all, c.slug, k.slug).length), names = short(kids);
    if (!tab[c.slug] || !cat(tab[c.slug])) tab[c.slug] = kids.some((k) => k.slug === SEASON) ? SEASON : c.slug;
    return `<span class="anch" id="part-${esc(c.slug)}"></span><section class="part${n % 2 ? ' alt' : ''}" data-part="${esc(c.slug)}" aria-labelledby="h-${esc(c.slug)}"><span class="gl" aria-hidden="true"><i></i></span><div class="ph"><h2 id="h-${esc(c.slug)}">${esc(c.name)}</h2>
      ${kids.length ? `<div class="tabs" role="group" aria-label="بوی ${esc(c.name)}"><button type="button" data-t="${esc(c.slug)}">همه</button>${kids.map((k, i) => `<button type="button" data-t="${esc(k.slug)}">${esc(names[i])}</button>`).join('')}</div>` : ''}
      <a class="all">دیدن همه</a></div><div class="rx"><button type="button" class="rs rp0" aria-label="عطرهای قبلی">${ARROW('m9 5 7 7-7 7')}</button><ul class="row-x"></ul><button type="button" class="rs rn" aria-label="عطرهای بعدی">${ARROW('m15 5-7 7 7 7')}</button></div></section>`;
  });
  box.innerHTML = html.slice(0, 2).join(''); $('#parts2').innerHTML = html.slice(2).join('');
  $('#spy').innerHTML = `<i aria-hidden="true"></i>${list.map(([c], n) => `${n === 2 ? '<a href="#scents">با بو</a>' : ''}<a href="#part-${esc(c.slug)}">${esc(c.name.replace(/^عطر(های)? /, ''))}</a>`).join('')}`;
  document.querySelectorAll('.part').forEach((sec) => {
    const row = $('.row-x', sec), show = arrows(sec); let t, aim = null; fill(sec, all);
    sec.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { tab[sec.dataset.part] = b.dataset.t; try { sessionStorage.setItem('azira-shop-tabs', JSON.stringify(tab)); } catch (x) { /* private mode */ } sec.classList.add('swap'); fill(sec, all); } else { // one screen of cards; after the last ones it starts again
        const max = row.scrollWidth - row.clientWidth, x = aim === null ? Math.abs(row.scrollLeft) : aim; aim = b.classList.contains('rn') ? (x > max - 5 ? 0 : Math.min(max, x + row.clientWidth)) : x < 5 ? max : Math.max(0, x - row.clientWidth); row.scrollLeft = -aim; // right to left
      } show();
    });
    row.addEventListener('scroll', () => { go(); clearTimeout(t); t = setTimeout(() => { aim = null; }, 140); }, { passive: true });
  });
  seasons(all); scents(all); brands(all); recent(all); home(); show();
}
addEventListener('resize', () => document.querySelectorAll('.part').forEach(ends));
