/* The scroll scene of the first page: which scents suit which season. It starts with the season we are in. */
import { $, esc, fa } from '../assets/js/util.js';
import CUTS from './cuts.js?v=19';
import { cost, find, inStock, page } from './core.js?v=19';

export const ORDER = ['spring', 'summer', 'autumn', 'winter'], SEASON_FA = ['بهار', 'تابستان', 'پاییز', 'زمستان'];
export const NOW = ['winter', 'spring', 'summer', 'autumn'][Math.floor(((new Date().getMonth() + 1) % 12) / 3)];
export const FEEL = { sweet: 'شیرین', warm_spicy: 'گرم و ادویه‌ای', woody: 'چوبی', fresh: 'خنک و مرکباتی', floral: 'گلی', fruity: 'میوه‌ای', bitter: 'تلخ و چرمی', aquatic: 'دریایی', powdery: 'پودری', aromatic: 'سبز و معطر' };
/* pick: the three bottles, left to right; when one is sold out the best fitting perfume takes its place.
   ing: file, x, y, size (1 = 1% of the stage around the bottles), turn, depth */
const DATA = {
  winter: { adj: 'زمستانی', smell: 'شیرین، گرم و کهربایی', text: 'سرما بو را آرام‌تر پخش می‌کند. وانیل، قهوه و کهربا آن‌قدر گرم‌اند که از روی پالتو هم حس شوند.', tip: 'سه تا چهار پاف، بیشتر برای عصر و شب.', feel: ['sweet', 'warm_spicy'], pick: ['yves-saint-laurent-black-opium', 'khamrah-qahwa-lattafa', 'emporio-armani-stronger-with-you-intensely'],
    ing: [['vanilla', -39, -17, 33, -8, 1.2], ['coffee', 37, -25, 25, 8, 0.8], ['amber', -36, 27, 16, 12, 1.5], ['amber', 41, 17, 11, -30, 0.6]] },
  spring: { adj: 'بهاری', smell: 'گلی، سبز و معطر', text: 'هوای ملایم بوی گل را خوب پخش می‌کند. رز، یاس و شکوفهٔ پرتقال در بهار سبک و تمیز می‌مانند.', tip: 'سه پاف، برای روز و محل کار.', feel: ['floral', 'aromatic'], pick: ['giorgio-armani-my-way', 'creed-silver-mountain-water', 'chanel-egoiste-platinum'],
    ing: [['rose', -37, -20, 28, -10, 1.1], ['jasmine', 38, 20, 25, 10, 1.4], ['blossom', 35, -26, 27, 6, 0.8], ['petit', -40, 22, 19, 20, 0.6]] },
  summer: { adj: 'تابستانی', smell: 'خنک، مرکباتی و دریایی', text: 'گرما بو را تندتر پخش می‌کند. لیمو، نعناع و بوی دریا در هوای داغ هم سنگین نمی‌شوند.', tip: 'دو پاف کافی است؛ اگر زود پرید، ظهر یک بار دیگر بزنید.', feel: ['fresh', 'aquatic'], pick: ['versace-bright-crystal', 'louis-vuitton-afternoon-swim', 'bvlgari-aqva-pour-homme'],
    ing: [['lemon', -37, -21, 25, -8, 1.1], ['splash', 36, 22, 30, 6, 1.4], ['mint', 38, -23, 24, 12, 0.8], ['mandarin', -39, 23, 19, 10, 0.6]] },
  autumn: { adj: 'پاییزی', smell: 'چوبی، ادویه‌ای و چرمی', text: 'هوا که خنک می‌شود، بوهای عمیق‌تر جا می‌افتند. سدر، دارچین و چرم به عصرهای پاییز می‌آیند.', tip: 'سه پاف، از بعدازظهر تا شب.', feel: ['woody', 'warm_spicy', 'bitter'], pick: ['xerjoff-casamorati-bouquet-ideale', 'le-labo-santal-33', 'paco-rabanne-1-million'],
    ing: [['cinnamon', -37, -19, 28, -6, 1.2], ['cedar', 38, 21, 26, 8, 1.4], ['leather', 37, -25, 24, 10, 0.8], ['cardamom', -39, 24, 18, -10, 0.6]] },
};
const pic = (src, attr) => `<picture><source srcset="img/${src}.webp" type="image/webp"><img src="img/${src}.png" alt="" ${attr || ''}></picture>`;
export const cut = (p, attr) => (CUTS[p.slug] ? pic(`c/${p.slug}`, attr) : '');
export const ratio = (p) => CUTS[p.slug] || 0;
export const call = (p) => p.name.replace(/^عطر /, '');

let drawn = '';
export function seasons(all) {
  const s = $('#story-home'), at = ORDER.indexOf(NOW), list = ORDER.slice(at).concat(ORDER.slice(0, at)), used = [];
  const html = `<div class="sh"><h2 id="sh">هر فصل، چه بویی؟</h2><div class="stabs" role="group" aria-label="فصل">${list.map((k, n) => `<button type="button" data-go="${n}">${SEASON_FA[ORDER.indexOf(k)]}${n ? '' : ' <small>الان</small>'}<i></i></button>`).join('')}</div></div>${list.map((k, n) => {
    const d = DATA[k], i = ORDER.indexOf(k), ok = (p) => p && inStock(p) && ratio(p) && !used.includes(p.slug);
    const rest = all.filter((p) => ok(p) && p.profile).sort((a, b) => b.profile.seasons[i] + b.profile.feel[d.feel[0]] - a.profile.seasons[i] - a.profile.feel[d.feel[0]]);
    const three = d.pick.map((x) => { let p = find(all, x); if (!ok(p)) p = rest.find((y) => !used.includes(y.slug) && !d.pick.includes(y.slug)); if (p) used.push(p.slug); return p; }).filter(Boolean);
    const count = all.filter((p) => inStock(p) && p.cats.includes(k)).length;
    return `<article class="ch c-${k}" data-k="${n}"><i class="sg"></i><span class="sw" aria-hidden="true">${SEASON_FA[i]}</span><div class="ings" aria-hidden="true">${d.ing.map((g) => pic(`st/${g[0]}`, `loading="lazy" data-g="${g.slice(1).join(',')}"`)).join('')}</div>
      <div class="bts">${three.map((p, j) => `<a class="bt b${j}" href="${page(p)}" data-r="${ratio(p)}">${cut(p, 'loading="lazy"')}<span><b>${esc(call(p))}</b><small>${cost(p)}</small></span></a>`).join('')}</div>
      <div class="tx"><h3>بوی ${SEASON_FA[i]}</h3><p class="nn">${d.smell}</p><p>${d.text}</p><p class="tip">${d.tip}</p><div class="fc">${d.feel.map((f) => `<a href="finder.html?f=${f}&amp;s=${i}">${FEEL[f]}</a>`).join('')}</div>${count ? `<a class="btn" href="./?c=${k}">${fa(count)} عطر ${d.adj}</a>` : ''}</div></article>`;
  }).join('')}`;
  if (html !== drawn) { drawn = html; $('.stage', s).innerHTML = html; } s.hidden = false;
}
