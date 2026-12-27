/* The comparing table: two perfumes stand on one walnut table, and only what sets them apart is written under them.
   Every card has a small scale button; the first press puts a perfume on the table, the second opens it in place.
   The address keeps the table (#table=one~two), so Back closes it and the link can be sent to somebody. */
import { $, esc, plain } from '../assets/js/util.js';
import { GENDERS, GRADES, SCALE, add, inStock, open as ready, page, photo, shop, sizeKey, sizeName, toman, viewed } from './core.js?v=35';
import { cutout, hue, notes } from './notes.js?v=35';

const KEY = 'azira-shop-pair', root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const here = $('#p') ? new URLSearchParams(location.search).get('p') : ''; // the perfume of this page
const TOP = ['delina', 'by-kilian-angels-share', 'bleu', 'libre', 'aventus', 'tom-ford-oud-wood', 'terre', 'yves-saint-laurent-black-opium'];
const get = (s) => (shop.list || []).find((p) => p.slug === s), name = (p) => p.name.replace(/^عطر\s+/, '');
let pair = [], size = '', side = -1, box = null, pushed = false, from = null;
try { pair = (JSON.parse(localStorage.getItem(KEY)) || []).slice(0, 2); } catch (e) { /* private mode */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(pair)); } catch (e) { /* only for this page */ } };

/* perfumes that feel close to this one */
export function near(p, list, n = 4) {
  const far = (x) => (p.profile && x.profile ? Object.keys(p.profile.feel).reduce((a, k) => a + Math.abs(p.profile.feel[k] - (x.profile.feel[k] || 0)), 0) : 900) + (x.gender === p.gender || x.gender === 'u' ? 0 : 160) - (x.brand === p.brand ? 20 : 0);
  return list.filter((x) => x.slug !== p.slug && inStock(x)).map((x) => [far(x), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
}

/* 1. What sets them apart. v is how far the bead leans: above zero to the first perfume, below zero to the second. */
const MORE = { sweet: 'شیرین‌تر', warm_spicy: 'گرم‌تر', woody: 'چوبی‌تر', fresh: 'خنک‌تر', floral: 'گلی‌تر', fruity: 'میوه‌ای‌تر', bitter: 'تلخ‌تر', aquatic: 'دریایی‌تر', powdery: 'پودری‌تر', aromatic: 'سبزتر' };
const part = (f) => (f.day >= 60 ? 'بیشتر روز' : f.day <= 40 ? 'بیشتر شب' : 'روز و شب');
function apart(a, b) {
  const x = a.profile, y = b.profile; if (!x || !y) return [];
  const l = Object.keys(MORE).map((k) => ({ v: (x.feel[k] || 0) - (y.feel[k] || 0), w: MORE[k] })).filter((r) => Math.abs(r.v) >= 25).sort((r, s) => Math.abs(s.v) - Math.abs(r.v)).slice(0, 3);
  const t = (x.lasting || 0) - (y.lasting || 0); if (Math.abs(t) >= 8 && x.longevity !== y.longevity) l.push({ v: Math.max(-100, Math.min(100, t * 2)), w: 'ماندگارتر' });
  const d = y.day - x.day; if (Math.abs(d) >= 20 && part(x) !== part(y)) l.push({ v: d, w: 'شبانه‌تر', o: 'روزانه‌تر' });
  return l;
}
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join('، ')} و ${l[l.length - 1]}` : l[0] || '');
function lead(a, b, l) {
  if (!l.length) return a.profile && b.profile ? 'بوی این دو خیلی به هم نزدیک است؛ با قیمت و بطری انتخاب کنید.' : '';
  const of = (s) => l.map((r) => (r.v * s > 0 ? r.w : r.o)).filter(Boolean).slice(0, 3), x = of(1), y = of(-1), b1 = (p) => `<b>${esc(name(p))}</b>`;
  return x.length && y.length ? `${b1(a)} ${and(x)} است؛ ${b1(b)} ${and(y)}.` : `${b1(x.length ? a : b)} ${and(x.length ? x : y)} است.`;
}
const SEASON = ['بهار', 'تابستان', 'پاییز', 'زمستان'];
function when(p) {
  const f = p.profile; if (!f) return ''; const s = SEASON.filter((n, i) => f.seasons[i] >= 65);
  return `${s.length === 4 || !s.length ? 'همهٔ سال' : and(s)}، ${part(f)}`;
}
const air = (p) => (p.profile && p.profile.longevity ? `ماندگاری ${p.profile.longevity}${p.profile.sillage ? `، پخش بوی ${p.profile.sillage}` : ''}` : '');
/* notes of both, and the notes only one of them has; a picture that stands for two different names belongs to neither list */
function split(a, b) {
  const x = notes(a), y = notes(b), like = (m, n) => m.f === n.f && (m.n.includes(n.n) || n.n.includes(m.n));
  return { both: x.filter((m) => y.some((n) => like(m, n))), a: x.filter((m) => !y.some((n) => n.f === m.f)), b: y.filter((m) => !x.some((n) => n.f === m.f)) };
}

/* 2. The table */
const bottle = (p, i) => { const c = cutout(p, true); return `<div class="tb-b${c ? '' : ' flat'}" data-i="${i}" style="--c:${hue(p)[0]}"><i>${c || `<img src="${esc(photo(p, true))}" alt="">`}${c ? `<span class="rf" aria-hidden="true">${c}</span>` : ''}</i></div>`; };
const seat = (i) => `<button type="button" class="tb-b seat" data-seat="${i}"><i><span>+</span>${i ? 'عطر دوم' : 'عطر اول'}</i></button>`;
const sizes = (l) => { const m = {}; l.forEach((p) => p.sizes.forEach((s) => { m[sizeKey(s)] = s; })); return Object.keys(m).map((k) => m[k]); };
const at = (p) => p.sizes.find((s) => sizeKey(s) === size);
function sum(p, i) { const s = at(p); return `<p class="tb-pr">${!s ? 'این حجم را ندارد' : s.price ? toman(s.price) : 'قیمت هنگام تأیید سفارش'}</p><button type="button" class="btn" data-add="${i}" ${s && ready(s) ? '' : 'disabled'}>${s && !ready(s) ? 'ناموجود' : 'افزودن به سبد'}</button>`; }
function cheaper(a, b) {
  const x = at(a), y = at(b); if (!x || !y || !x.price || !y.price) return ''; const d = y.price - x.price;
  return d ? `در ${sizeName(x)}، <b>${esc(name(d > 0 ? a : b))}</b> ${toman(Math.abs(d))} ارزان‌تر است.` : `در ${sizeName(x)}، قیمت هر دو یکی است.`;
}
const pics = (l, t) => (l.length ? `<h4>${t}</h4><ul>${l.slice(0, 6).map((n) => `<li>${n.i}<span>${esc(n.n)}</span></li>`).join('')}</ul>` : '');
function draw(quiet) {
  if (!box) return; const l = [get(pair[0]), get(pair[1])], full = l[0] && l[1], ask = side >= 0 ? side : full ? -1 : l[0] ? 1 : 0;
  const who = (p, i) => (p ? `<div class="tb-w" data-i="${i}"><h3><a href="${page(p)}">${esc(name(p))}</a></h3><span class="lat">${esc(p.latin || p.brand)}</span><p>${GENDERS[p.gender]}${p.scents.length ? `، ${p.scents.map(esc).join('، ')}` : ''}</p>${full && when(l[0]) !== when(l[1]) ? `<p class="tb-t">${when(p)}</p>` : ''}${full && air(l[0]) !== air(l[1]) ? `<p class="tb-t">${esc(air(p))}</p>` : ''}${full ? `<div class="tb-buy">${sum(p, i)}</div>` : ''}<button type="button" class="tb-x" data-seat="${i}">عوض کردن</button></div>` : `<div class="tb-w" data-i="${i}"></div>`);
  let mid = '', na = '', nb = '';
  if (ask < 0) {
    const d = apart(l[0], l[1]), n = split(l[0], l[1]), z = sizes(l); if (!z.some((s) => sizeKey(s) === size)) { const s = z.find((x) => l.every((p) => p.sizes.some((y) => sizeKey(y) === sizeKey(x) && ready(y)))) || z[0]; size = s ? sizeKey(s) : ''; }
    const now = z.find((s) => sizeKey(s) === size), gr = [...new Set(z.map((s) => s.grade || ''))], ml = z.filter((s) => now && (s.grade || '') === (now.grade || '')).sort((x, y) => x.ml - y.ml), same = [when(l[0]) && when(l[0]) === when(l[1]) ? when(l[0]) : '', n.both.length ? `${n.both.length > 1 ? 'نُت‌های' : 'نُت'} ${and(n.both.slice(0, 5).map((x) => esc(x.n)))}` : ''].filter(Boolean);
    const pill = (nm, v, t, on) => `<label><input type="radio" name="${nm}" value="${esc(v)}" ${on ? 'checked' : ''}><span>${t}</span></label>`;
    mid = `<p class="tb-lead">${lead(l[0], l[1], d)}</p>${d.length ? `<ul class="tb-r">${d.map((r, k) => { const w = r.v > 0; return `<li style="--v:${(50 + Math.sign(r.v) * (10 + Math.abs(r.v) * 0.36)).toFixed(1)}%;--k:${k}"><span class="vh">${esc(name(l[w ? 0 : 1]))} ${r.w} است.</span><em aria-hidden="true">${w ? r.w : r.o || ''}</em><i aria-hidden="true"><b></b></i><em aria-hidden="true">${w ? r.o || '' : r.w}</em></li>`; }).join('')}</ul>` : ''}
      <div class="tb-s">${gr.length > 1 ? `<div role="radiogroup" aria-label="نوع عطر">${gr.map((g) => pill('tg', g, GRADES[g] || 'اصلی', now && g === (now.grade || ''))).join('')}</div>` : ''}<div role="radiogroup" aria-label="حجم">${ml.map((s) => pill('tm', sizeKey(s), `${plain(s.ml)} میل`, s === now)).join('')}</div></div><p class="tb-c" role="status">${cheaper(l[0], l[1])}</p>${same.length ? `<p class="tb-e"><b>هر دو:</b> ${same.join('؛ ')}</p>` : ''}`;
    na = pics(n.a, 'فقط در این عطر'); nb = pics(n.b, 'فقط در این عطر');
  } else mid = `<div class="tb-p"><h3>${ask ? 'کدام عطر کنارش بنشیند؟' : 'کدام عطر روی میز بیاید؟'}</h3><input type="search" id="tq" placeholder="نام عطر یا برند" aria-label="جست‌وجوی عطر برای مقایسه" autocomplete="off"><ul></ul>${full ? '<button type="button" class="tb-x" data-back>همین دو خوب‌اند</button>' : ''}</div>`;
  box.classList.toggle('asks', ask >= 0); box.classList.toggle('still', Boolean(quiet));
  $('.tb-in', box).innerHTML = `<div class="tb-g">${[0, 1].map((i) => (l[i] && ask !== i ? bottle(l[i], i) : seat(i))).join('')}</div>${who(l[0], 0)}${who(l[1], 1)}<div class="tb-m">${mid}</div><div class="tb-n" data-i="0">${na}</div><div class="tb-n" data-i="1">${nb}</div>`;
  if (ask >= 0) { const q = $('#tq', box); q.oninput = () => offer(ask, q.value); offer(ask, ''); }
}
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/[\u200c\s’'‘&.-]+/g, '');
function offer(i, q) {
  const ul = $('.tb-p ul', box), other = get(pair[1 - i]), all = (shop.list || []).filter((p) => !pair.includes(p.slug)), w = q.trim().split(/\s+/).map(norm).filter(Boolean); let l;
  if (w.length) l = all.filter((p) => { const t = norm(`${p.name} ${p.latin} ${p.brand}`); return w.every((x) => t.includes(x)); });
  else { const seen = viewed().map((s) => all.find((p) => p.slug === s)).filter(Boolean); l = [...new Set([...seen.slice(0, 3), ...(other ? near(other, all, 8) : TOP.map((s) => all.find((p) => p.slug === s)).filter(Boolean)), ...all])]; }
  ul.innerHTML = l.slice(0, 8).map((p) => `<li><button type="button" data-put="${esc(p.slug)}"><span>${cutout(p) || `<img src="${esc(photo(p, true))}" alt="">`}</span>${esc(name(p))}</button></li>`).join('') || '<li class="no">عطری با این نام نداریم.</li>';
}

/* 3. Opening and closing */
const hash = () => `#table${pair.length ? `=${pair.map(encodeURIComponent).join('~')}` : ''}`, asked = () => /^#table(=|$)/.test(location.hash);
const write = () => { if (box) history.replaceState(history.state, '', hash()); };
export function table() {
  if (box) { draw(); write(); return; }
  hint(); from = document.activeElement; box = document.createElement('div'); box.className = 'table'; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'tb-h');
  box.innerHTML = '<div class="tb-bg" aria-hidden="true"></div><header><h2 id="tb-h">میز مقایسه</h2><button type="button" class="tb-close">بستن <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="tb-in"></div>';
  document.body.append(box); root.classList.add('tabled'); if (!asked()) { history.pushState(null, '', hash()); pushed = true; } else write();
  box.addEventListener('click', tap); box.addEventListener('change', choose); box.addEventListener('keydown', keys); box.addEventListener('scroll', () => { if (box) box.classList.toggle('deep', box.scrollTop > 12); }, { passive: true }); draw(); void box.offsetWidth; box.classList.add('on'); box.focus({ preventScroll: true });
}
function hide() {
  if (!box) return; const b = box; box = null; side = -1; pushed = false; root.classList.remove('tabled'); b.classList.remove('on'); setTimeout(() => b.remove(), calm ? 0 : 320);
  if (from && from.isConnected) from.focus({ preventScroll: true }); hint();
}
function shut() { if (pushed) history.back(); else { history.replaceState(null, '', location.pathname + location.search); hide(); } }
function put(i, slug) { if (i > pair.length) i = pair.length; pair[i] = slug; side = -1; keep(); write(); draw(); mark(); box.scrollTop = 0; box.focus({ preventScroll: true }); }
function tap(e) {
  const t = e.target.closest('button'); if (!t) return;
  if (t.matches('.tb-close')) shut(); else if (t.dataset.put) put(side >= 0 ? side : pair.length, t.dataset.put);
  else if (t.dataset.seat) { const i = Number(t.dataset.seat); if (i < pair.length) side = i; draw(true); const q = $('#tq', box); if (q && matchMedia('(hover:hover)').matches) q.focus(); else if (q) q.scrollIntoView({ block: 'center' }); }
  else if (t.hasAttribute('data-back')) { side = -1; draw(true); } else if (t.dataset.add) { const p = get(pair[t.dataset.add]); add(p, at(p), 1); }
}
function choose(e) {
  const l = pair.map(get), z = sizes(l), v = e.target.value; if (e.target.name === 'tm') size = v; else if (e.target.name === 'tg') { const now = z.find((s) => sizeKey(s) === size); size = sizeKey(z.find((s) => (s.grade || '') === v && now && s.ml === now.ml) || z.find((s) => (s.grade || '') === v)); } else return;
  const y = box.scrollTop, n = e.target.name; draw(true); box.scrollTop = y; const c = $(`[name=${n}]:checked`, box); if (c) c.focus({ preventScroll: true });
}
function keys(e) {
  if (e.key === 'Escape') { e.preventDefault(); if (side >= 0 && pair.length === 2) { side = -1; draw(true); box.focus({ preventScroll: true }); } else shut(); }
  if (e.key !== 'Tab') return; const f = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([type=radio]),input:checked')].filter((x) => x.offsetWidth), a = f[0], z = f[f.length - 1], o = document.activeElement;
  if (e.shiftKey && (o === a || o === box)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && o === z) { e.preventDefault(); a.focus(); }
}
function follow() { if (asked()) { const s = decodeURIComponent(location.hash.slice(7)).split('~').filter(get); if (s.length) { pair = [...new Set(s)].slice(0, 2); keep(); } if (!box) table(); else draw(true); } else hide(); }
addEventListener('popstate', follow);

/* 4. The scale on every card, and the line that says one perfume is waiting on the table */
let dock = null;
const waiting = () => (!here && pair.length === 1 && get(pair[0])) || null;
function mark() { const w = waiting(); document.querySelectorAll('.vs').forEach((b) => { const c = b.closest('.card'), on = Boolean(w && c && c.dataset.slug === w.slug); b.setAttribute('aria-pressed', on); }); }
function hint() {
  const p = box ? null : waiting(); mark(); root.classList.toggle('docked', Boolean(p)); if (!p) { if (dock) dock.classList.remove('on'); return; }
  if (!dock) { dock = document.createElement('div'); dock.className = 'dock'; document.body.append(dock); dock.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.do === 'open') table(); else { pair = []; keep(); hint(); } }); void dock.offsetWidth; }
  dock.innerHTML = `<span class="dk-b">${cutout(p) || ''}</span><p role="status"><b>${esc(name(p))}</b> روی میز است.<span> عطر دوم را انتخاب کنید.</span></p><button type="button" data-do="open">دیدن میز</button><button type="button" data-do="clear" aria-label="برداشتن از روی میز"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>`; dock.classList.add('on');
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-table]'); if (go && shop.list) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (go.dataset.table === 'here') { pair = [here]; keep(); } table(); return; }
  const b = e.target.closest('.vs'); if (!b) return; e.preventDefault(); const s = b.closest('.card').dataset.slug;
  if (here) { pair = [here, s].filter((x, i, l) => l.indexOf(x) === i); keep(); table(); return; }
  if (pair.length === 1 && pair[0] === s) pair = []; else if (pair.length === 1 && get(pair[0])) pair = [pair[0], s]; else pair = [s];
  keep(); if (pair.length === 2) table(); else hint();
});
/* the list came, or came again with new prices */
let came = false;
document.addEventListener('azira-list', () => { pair = pair.filter(get); if (!came) { came = true; if (asked()) { follow(); return; } } if (box) { if (!$('#tq', box)) draw(true); } else hint(); });
export { SCALE };
