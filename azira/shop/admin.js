import { $, api, esc, fa, latin, plain, when } from '../assets/js/util.js';
import { GENDERS, GRADES, inStock, numbers, photo, sizeKey, sizeName, toman } from './core.js?v=29';

const app = $('#app'), tabs = $('#tabs'), KEY = 'azira-admin'; let token = sessionStorage.getItem(KEY) || '', dirty = false;
const st = { status: '', q: '', page: 1, id: null, names: {} };
async function call(path, opt) {
  try { return await api(path, { ...opt, token }); } catch (err) { if (err.status === 401 && token) { token = ''; sessionStorage.removeItem(KEY); dirty = false; login('نشست شما تمام شده است. دوباره وارد شوید.'); } throw err; }
}
const A = '/shop/admin', mark = (v) => { tabs.hidden = !v; tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); };
const say = (el, t, ok) => { if (el) { el.className = ok ? 'ok' : 'no'; el.textContent = t; } };
const num = (v) => { const t = latin(v).replace(/[,٬،\s]/g, ''); return t === '' ? null : /^\d+$/.test(t) ? Number(t) : NaN; };
const money = (i) => i.addEventListener('input', () => { const n = num(i.value); if (n !== null && !Number.isNaN(n)) i.value = fa(n); });

function login(msg) {
  mark(''); app.innerHTML = `<form class="login" method="post"><h1>ورود به پنل فروشگاه</h1><div class="field"><label for="p">رمز</label><input id="p" type="password" autocomplete="current-password"></div><p class="no" role="alert">${esc(msg || '')}</p><button class="btn big">ورود</button></form>`;
  $('#p').focus();
  $('form', app).addEventListener('submit', async (e) => { e.preventDefault(); const b = $('.btn', app); b.disabled = true; try { token = (await api('/admin/login', { method: 'POST', body: { password: $('#p').value } })).token; sessionStorage.setItem(KEY, token); orders(); } catch (err) { say($('.no', app), err.message); b.disabled = false; } });
}

/* orders */
function orders() {
  mark('orders'); app.innerHTML = '<h1>سفارش‌ها</h1><div class="tools"><input id="oq" type="search" placeholder="نام، شماره، سازمان یا کد" aria-label="جست‌وجو"><select id="os" aria-label="وضعیت"></select></div><p class="no" id="oe" role="alert"></p><div class="split"><div><div class="olist" id="ol"></div><div class="pager" id="op"></div></div><div class="pane" id="pane"></div></div>';
  $('#oq').value = st.q; let t;
  $('#oq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.page = 1; load(); }, 300); });
  $('#os').addEventListener('change', (e) => { st.status = e.target.value; st.page = 1; load(); });
  $('#ol').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) order(Number(b.dataset.id)); });
  $('#op').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { st.page += Number(b.dataset.d); load(); } });
  load(); if (st.id) order(st.id);
}
let turn = 0;
const who = (o) => (o.kind === 'org' ? o.org : o.contact), count = (o) => o.items.reduce((a, i) => a + i.qty, 0);
async function load() {
  const mine = ++turn; let d; try { d = await call(`${A}/orders?${new URLSearchParams({ status: st.status, q: latin(st.q), page: st.page })}`); } catch (err) { say($('#oe'), err.message); return; }
  if (mine !== turn || !$('#ol')) return; say($('#oe'), ''); st.names = d.statuses; const all = Object.values(d.counts).reduce((a, b) => a + b, 0);
  $('#os').innerHTML = `<option value="">همهٔ وضعیت‌ها (${fa(all)})</option>${Object.entries(d.statuses).map(([k, v]) => `<option value="${k}" ${k === st.status ? 'selected' : ''}>${v} (${fa(d.counts[k] || 0)})</option>`).join('')}`;
  $('#ol').innerHTML = d.items.map((o) => `<button type="button" data-id="${o.id}" aria-current="${o.id === st.id}"><span>${esc(o.status_label)}</span><b>${esc(who(o))}</b><small>${fa(count(o))} عطر${o.total ? `، ${toman(o.total)}` : ''}، ${esc(o.city)}</small><small>${when(o.created_at)}</small></button>`).join('') || `<p>${all ? 'سفارشی با این جست‌وجو پیدا نشد.' : 'هنوز سفارشی نیامده است. سفارش‌های سایت همین‌جا دیده می‌شوند.'}</p>`;
  $('#op').innerHTML = d.pages > 1 ? `${d.page > 1 ? '<button class="rm" data-d="-1">صفحهٔ قبل</button>' : '<span></span>'}<span>${fa(d.page)} از ${fa(d.pages)}</span>${d.page < d.pages ? '<button class="rm" data-d="1">صفحهٔ بعد</button>' : '<span></span>'}` : '';
}
async function order(id, done) {
  st.id = id; document.querySelectorAll('#ol button').forEach((b) => b.setAttribute('aria-current', Number(b.dataset.id) === id));
  let o; try { o = done || await call(`${A}/orders/${id}`); } catch (err) { say($('#oe'), err.message); return; } if (st.id !== id || !$('#pane')) return;
  const rows = [['کد', o.code], ['سازمان', o.org], ['نام', o.contact], ['تلفن', o.phone, 1], ['شهر', o.city], ['نشانی', o.address], ['نام روی جعبه', o.box ? 'می‌خواهد' : ''], ['هدیه', o.gift ? `بله${o.card ? `؛ متن کارت: ${o.card}` : ''}` : ''], ['توضیح', o.note]].filter((r) => r[1]);
  $('#pane').innerHTML = `<h2>${esc(who(o))}</h2><dl>${o.items.map((i) => `<div><dt>${fa(i.qty)} عدد</dt><dd>${esc(i.name)}، ${sizeName(i)}${i.price ? `، هر عدد ${toman(i.price)}` : ''}</dd></div>`).join('')}${o.discount ? `<div><dt>تخفیف</dt><dd>${toman(o.discount)}، کد ${esc(o.coupon)}</dd></div>` : ''}${o.shipping === null ? '' : `<div><dt>ارسال</dt><dd>${o.shipping ? toman(o.shipping) : 'رایگان'}</dd></div>`}<div><dt>جمع</dt><dd><b>${o.total ? toman(o.total) : 'هنوز قیمت ندارد'}</b></dd></div></dl>
    <dl>${rows.map(([k, v, tel]) => `<div><dt>${k}</dt><dd>${tel ? `<a href="tel:${esc(v)}" dir="ltr">${esc(v)}</a>` : esc(v)}</dd></div>`).join('')}</dl>
    <form method="post"><div class="field"><label for="os2">وضعیت</label><select id="os2">${Object.entries(st.names).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('') || `<option value="${o.status}">${o.status_label}</option>`}</select></div><div class="field"><label for="ot">مبلغ نهایی، تومان <span>(با هزینهٔ ارسال؛ مشتری در پیگیری می‌بیند)</span></label><input id="ot" inputmode="numeric" maxlength="20" value="${o.total ? fa(o.total) : ''}"></div><div class="field"><label for="om">پیام برای مشتری <span>(در صفحهٔ پیگیری دیده می‌شود)</span></label><textarea id="om" maxlength="600"></textarea></div><div class="field"><label for="on">یادداشت خودمان</label><textarea id="on" maxlength="3000">${esc(o.internal_note)}</textarea></div><p class="ok" role="status">${done ? 'ذخیره شد.' : ''}</p><button class="btn">ذخیره</button></form>
    <dl>${o.events.map((e) => `<div><dt>${esc(e.label)}</dt><dd>${when(e.at)}${e.message ? `<br>${esc(e.message)}` : ''}</dd></div>`).join('')}</dl>`;
  money($('#ot')); $('#pane form').addEventListener('submit', async (e) => { e.preventDefault(); const b = $('#pane .btn'), total = num($('#ot').value); if (Number.isNaN(total) || total === 0) { say($('#pane [role=status]'), 'مبلغ را فقط با عدد بنویسید.'); return; } b.disabled = true; try { const next = await call(`${A}/orders/${id}`, { method: 'PUT', body: { status: $('#os2').value, message: $('#om').value, internal_note: $('#on').value, total } }); order(id, next); load(); } catch (err) { say($('#pane [role=status]'), err.message); b.disabled = false; } });
  if (innerWidth <= 860 && !done) $('#pane').scrollIntoView();
}

/* products: prices and stock of everything on one page. A grade usually has one price per ml, so that is what is edited. */
let list = [], cats = [];
const view = { q: '', c: '', s: '' };
const perMl = (p, g) => { const s = new Set(p.sizes.filter((x) => x.grade === g).map((x) => (x.price ? x.price / x.ml : null))); return s.size === 1 ? [...s][0] : undefined; };
const kin = (slug) => { const s = [slug]; for (let i = 0; i < s.length; i += 1) cats.filter((c) => c.parent === s[i]).forEach((c) => s.push(c.slug)); return s; };
/* categories in tree order with their depth */
function tree(parent, depth, l) { return (l || cats).filter((c) => c.parent === (parent || '')).reduce((a, c) => a.concat([[c, depth || 0]], tree(c.slug, (depth || 0) + 1, l)), []); }
const catOptions = (sel, none) => `<option value="">${none}</option>${tree().map(([c, d]) => `<option value="${esc(c.slug)}" ${c.slug === sel ? 'selected' : ''}>${'— '.repeat(d)}${esc(c.name)}</option>`).join('')}`;
const numIn = (k, v, label, holder) => `<label class="nf"><span>${holder}</span><input data-k="${k}" inputmode="numeric" maxlength="16" value="${v ? fa(v) : ''}" aria-label="${esc(label)}"></label>`;
function priceCells(p) {
  const g = [...new Set(p.sizes.map((s) => s.grade))];
  return g.map((x) => { const n = p.sizes.filter((s) => s.grade === x), v = perMl(p, x); if (n.length === 1) return numIn(`one:${x}`, n[0].price, `قیمت ${p.name}`, `${sizeName(n[0])}`); return v === undefined ? `<p class="nf"><span>${GRADES[x] || 'قیمت'}</span>هر حجم جدا</p>` : numIn(`per:${x}`, v, `قیمت هر میل ${p.name} ${GRADES[x] || ''}`, `هر میل ${GRADES[x] || ''}`); }).join('');
}
async function goods(msg, data) {
  $('#toast').classList.remove('on'); mark('products'); let d = data; if (!d) { app.innerHTML = '<h1>محصول‌ها</h1><p id="pe" role="alert"></p>'; try { d = await call(`${A}/products`); } catch (err) { say($('#pe'), err.message); return; } }
  list = d.products; cats = d.cats; dirty = false;
  app.innerHTML = `<div class="ptop"><h1>محصول‌ها</h1><button class="btn line" type="button" id="new">افزودن عطر تازه</button></div>
    <div class="tools three"><input id="gq" type="search" placeholder="نام یا برند" aria-label="جست‌وجو" value="${esc(view.q)}"><select id="gc" aria-label="دسته">${catOptions(view.c, 'همهٔ دسته‌ها')}</select><select id="gs" aria-label="وضعیت">${[['', 'همه'], ['in', 'موجود'], ['out', 'ناموجود'], ['off', 'مخفی']].map(([v, n]) => `<option value="${v}" ${v === view.s ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <details class="bulk"><summary>تغییر گروهی قیمت</summary><form id="bf" method="post"><div class="field"><label for="bp">درصد <span>(مثلاً ۵ یا ‎-۵)</span></label><input id="bp" dir="ltr" maxlength="6" inputmode="text"></div><div class="field"><label for="bc">دسته</label><select id="bc">${catOptions('', 'همهٔ محصول‌ها')}</select></div><div class="field"><label for="bg">نوع</label><select id="bg"><option value="">هر دو نوع</option><option value="eco">اقتصادی</option><option value="vip">ویژه</option></select></div><button class="btn">اعمال</button>${d.undo ? '<button class="btn line" type="button" id="bu">برگرداندن آخرین تغییر گروهی</button>' : ''}<p role="status"></p></form><p>قیمت هر میل به هزار تومان گرد می‌شود.</p></details>
    <p id="gn"></p><form id="pf" method="post">${list.map((p) => `<div class="prow ${p.active ? '' : 'off'}" data-id="${p.id}"><img src="${esc(photo(p, true))}" alt="" loading="lazy"><div><b>${esc(p.name)}</b><br><button class="rm" type="button" data-edit="${p.id}" style="padding:0">ویرایش</button></div><div class="szs">${priceCells(p)}</div><div class="flags"><label class="tick"><input type="checkbox" data-k="stock" ${inStock(p) ? 'checked' : ''}><span>موجود</span></label><label class="tick"><input type="checkbox" data-k="active" ${p.active ? 'checked' : ''}><span>در سایت</span></label></div></div>`).join('')}<div class="savebar"><button class="btn">ذخیرهٔ تغییرها</button><p class="ok" role="status">${esc(msg || '')}</p></div></form>`;
  const f = $('#pf'), changed = new Set(), norm = (s) => latin(s).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\s’'-]+/g, '');
  const filter = () => { let n = 0; const fam = view.c && kin(view.c); f.querySelectorAll('[data-id]').forEach((r) => { const p = list.find((x) => x.id === Number(r.dataset.id)); const ok = norm(`${p.name}${p.latin}${p.brand}`).includes(norm(view.q)) && (!fam || p.cats.some((c) => fam.includes(c))) && (!view.s || (view.s === 'in' ? inStock(p) : view.s === 'out' ? !inStock(p) : !p.active)); r.hidden = !ok; n += ok ? 1 : 0; }); $('#gn').textContent = `${fa(n)} محصول`; };
  filter(); $('#gq').addEventListener('input', (e) => { view.q = e.target.value; filter(); }); $('#gc').addEventListener('change', (e) => { view.c = e.target.value; filter(); }); $('#gs').addEventListener('change', (e) => { view.s = e.target.value; filter(); });
  f.querySelectorAll('.nf input').forEach(money); f.addEventListener('input', (e) => { const r = e.target.closest('[data-id]'); if (r) changed.add(r); dirty = true; say($('[role=status]', f), 'هنوز ذخیره نشده است.'); });
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b && leave()) edit(Number(b.dataset.edit)); });
  $('#new').addEventListener('click', () => leave() && edit(null));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); let bad = null;
    const rows = [...changed].map((r) => {
      const p = list.find((x) => x.id === Number(r.dataset.id)), want = $('[data-k=stock]', r).checked; let sizes = p.sizes.map((s) => ({ ...s }));
      r.querySelectorAll('.nf input').forEach((i) => { const [how, g] = i.dataset.k.split(':'), n = num(i.value); if (Number.isNaN(n) || n === 0) bad = bad || i; sizes.filter((s) => s.grade === g).forEach((s) => { s.price = n === null ? null : how === 'per' ? n * s.ml : n; }); });
      if (want !== inStock(p)) sizes = sizes.map((s) => ({ ...s, stock: want ? null : 0 })); return { id: p.id, active: $('[data-k=active]', r).checked, sizes };
    });
    const m = $('[role=status]', f); if (bad) { bad.focus(); say(m, 'قیمت را فقط با عدد بنویسید.'); return; } if (!rows.length) { say(m, 'چیزی عوض نشده است.', true); return; }
    const b = $('.savebar .btn', f); b.disabled = true; try { const y = scrollY; await goods('ذخیره شد و روی سایت است.', await call(`${A}/prices`, { method: 'PUT', body: { rows } })); scrollTo(0, y); } catch (err) { say(m, err.message); b.disabled = false; }
  });
  let sure = ''; const bf = $('#bf'), bm = $('[role=status]', bf);
  bf.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = latin($('#bp').value).replace('٫', '.').replace(/[٪%\s\u200e]/g, '').replace('−', '-'), n = Number(v), c = $('#bc').value, g = $('#bg').value; if (!v || !n || n < -90 || n > 300) { say(bm, 'درصد را مثل ۵ یا ‎-۵ بنویسید.'); return; } if (!leave()) return;
    const key = `${n}|${c}|${g}`, fam = c && kin(c), k = list.filter((p) => (!fam || p.cats.some((x) => fam.includes(x))) && p.sizes.some((s) => s.price && (!g || s.grade === g))).length;
    if (sure !== key) { sure = key; say(bm, `قیمت ${fa(k)} محصول ${fa(Math.abs(n))} درصد ${n > 0 ? 'بیشتر' : 'کمتر'} می‌شود. برای انجامش دوباره اعمال را بزنید.`, true); return; }
    try { const r = await call(`${A}/bulk-price`, { method: 'POST', body: { percent: n, cat: c, grade: g } }); goods(`قیمت ${fa(r.changed)} محصول عوض شد.`, r); } catch (err) { say(bm, err.message); }
  });
  if (d.undo) $('#bu').addEventListener('click', async () => { if (!leave()) return; try { const r = await call(`${A}/bulk-price/undo`, { method: 'POST' }); goods(`قیمت ${fa(r.changed)} محصول برگشت.`, r); } catch (err) { say(bm, err.message); } });
}
let armed = 0;
function leave() { if (!dirty) return true; if (Date.now() - armed < 5000) { dirty = false; return true; } armed = Date.now(); const t = $('#toast'); t.textContent = 'تغییرها ذخیره نشده‌اند. اگر لازمشان ندارید، دوباره بزنید.'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 4500); return false; }

async function edit(id) {
  mark('products'); let p = null; if (id) { try { p = await call(`${A}/products/${id}`); } catch (err) { say($('.savebar p'), err.message); return; } }
  const x = p || { name: '', latin: '', brand: '', gender: 'u', blurb: '', about: '', top: '', heart: '', base: '', image: '', sizes: [], cats: [], tags: [], scents: [], active: true }; let image = x.image;
  const uniq = (k) => [...new Set(list.reduce((a, q) => a.concat(q[k]), []))].sort((a, b) => a.localeCompare(b, 'fa'));
  const inp = (k, l, m, h, v, extra) => `<div class="field"><label for="x-${k}">${l}${h ? ` <span>${h}</span>` : ''}</label><input id="x-${k}" maxlength="${m}" value="${esc(v === undefined ? x[k] : v)}" ${extra || ''}></div>`;
  const row = (s) => `<div class="szr"><input data-k="ml" inputmode="numeric" maxlength="5" value="${s.ml ? plain(s.ml) : ''}" placeholder="میل" aria-label="حجم به میل"><select data-k="grade" aria-label="نوع"><option value="">بدون نوع</option>${Object.entries(GRADES).map(([v, n]) => `<option value="${v}" ${v === s.grade ? 'selected' : ''}>${n}</option>`).join('')}</select><input data-k="price" inputmode="numeric" maxlength="16" value="${s.price ? fa(s.price) : ''}" placeholder="قیمت (تومان)" aria-label="قیمت"><input data-k="stock" inputmode="numeric" maxlength="7" value="${s.stock === null ? '' : plain(s.stock)}" placeholder="موجودی" aria-label="موجودی"><button class="rm" type="button">حذف</button></div>`;
  app.innerHTML = `<h1>${p ? esc(p.name) : 'عطر تازه'}</h1><form class="edit" method="post"><div><div class="tile"><img id="pv" alt="" src="${esc(photo(x, true))}"></div><label class="btn line" style="width:100%" for="file">انتخاب عکس</label><input id="file" class="vh" type="file" accept="image/*"><p id="fe" role="status"></p>
    <span class="lab">دسته‌ها</span><div class="cpick">${tree().map(([c, d]) => `<label class="tick" style="margin-right:${d * 22}px"><input type="checkbox" value="${esc(c.slug)}" ${x.cats.includes(c.slug) ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('')}</div></div>
    <div>${inp('name', 'نام فارسی', 120)}<div class="half">${inp('latin', 'نام انگلیسی', 120)}${inp('brand', 'برند', 80, '', x.brand, 'list="brands"')}</div><datalist id="brands">${[...new Set(list.map((q) => q.brand))].sort().map((b) => `<option value="${esc(b)}">`).join('')}</datalist><div class="field"><label for="x-gender">برای</label><select id="x-gender">${Object.entries(GENDERS).map(([v, n]) => `<option value="${v}" ${v === x.gender ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <span class="lab">حجم، قیمت و موجودی</span><div class="gen">${numIn('g-eco', perMl(x, 'eco') || 0, 'قیمت هر میل اقتصادی', 'هر میل اقتصادی')}${numIn('g-vip', perMl(x, 'vip') || 0, 'قیمت هر میل ویژه', 'هر میل ویژه')}<button class="btn line" type="button" id="gen">ساخت حجم‌های ۱۰ تا ۵۰</button></div><div id="szs">${x.sizes.map(row).join('')}</div><button class="rm" type="button" id="more">افزودن یک حجم</button><p>موجودیِ خالی یعنی بدون محدودیت و صفر یعنی ناموجود.</p>
    <div class="field"><label for="x-blurb">معرفی کوتاه</label><textarea id="x-blurb" maxlength="600">${esc(x.blurb)}</textarea></div>${inp('top', 'بوی شروع', 200)}${inp('heart', 'بوی میانی', 200)}${inp('base', 'بوی پایانی', 200)}${inp('scents', 'رایحه', 300, `(با ویرگول؛ مثل ${uniq('scents').slice(0, 3).join('، ')})`, x.scents.join('، '))}${inp('tags', 'برچسب‌ها', 600, '(با ویرگول)', x.tags.join('، '))}
    <div class="field"><label for="x-about">معرفی کامل <span>(خطی که با # شروع شود تیتر است و با - مورد فهرست)</span></label><textarea id="x-about" maxlength="20000" rows="9">${esc(x.about)}</textarea></div><label class="tick"><input type="checkbox" id="x-active" ${x.active ? 'checked' : ''}><span>در سایت نشان داده شود</span></label>
    <p class="ok" id="xe" role="status"></p><div class="ends"><button class="btn">ذخیره</button><button class="btn line" type="button" id="back">برگشت</button>${p ? '<button class="rm" type="button" id="del">حذف محصول</button>' : ''}</div></div></form>`;
  scrollTo(0, 0); const f = $('.edit'), box = $('#szs'), m = $('#xe'); f.querySelectorAll('[data-k=price],.gen input').forEach(money); f.addEventListener('input', () => { dirty = true; });
  const append = (s) => { box.insertAdjacentHTML('beforeend', row(s)); money($('.szr:last-child [data-k=price]', box)); };
  $('#more').addEventListener('click', () => append({ ml: 0, grade: '', price: null, stock: null }));
  $('#gen').addEventListener('click', () => { const e = num($('[data-k=g-eco]').value), v = num($('[data-k=g-vip]').value); if ((!e && !v) || Number.isNaN(e) || Number.isNaN(v)) { say(m, 'قیمت هر میل را بنویسید.'); $('.gen input').focus(); return; } box.innerHTML = ''; [['eco', e], ['vip', v]].forEach(([g, n]) => n && [10, 15, 20, 30, 50].forEach((ml) => append({ ml, grade: g, price: n * ml, stock: null }))); dirty = true; say(m, ''); });
  box.addEventListener('click', (e) => { if (e.target.closest('.rm')) { e.target.closest('.szr').remove(); dirty = true; } });
  $('#back').addEventListener('click', () => leave() && goods());
  $('#file').addEventListener('change', async (e) => {
    const file = e.target.files[0], n = $('#fe'); if (!file) return; say(n, 'در حال فرستادن…', true);
    try { image = await upload(file); $('#pv').src = photo({ image }); dirty = true; say(n, 'عکس آمد. حالا ذخیره را بزنید.', true); } catch (err) { say(n, err.message || 'این عکس باز نشد. عکس دیگری انتخاب کنید.'); }
  });
  if (p) { let sure = 0; $('#del').addEventListener('click', async (e) => { if (!sure) { sure = 1; e.target.textContent = 'مطمئنید؟ برای حذف دوباره بزنید'; setTimeout(() => { sure = 0; if (e.target.isConnected) e.target.textContent = 'حذف محصول'; }, 5000); return; } try { await call(`${A}/products/${p.id}`, { method: 'DELETE' }); goods(`${p.name} حذف شد.`); } catch (err) { say(m, err.message); } }); }
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = (k) => $(`#x-${k}`).value.trim(), words = (k) => v(k).split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    const sizes = [...box.children].map((r) => ({ ml: num($('[data-k=ml]', r).value), grade: $('[data-k=grade]', r).value, price: num($('[data-k=price]', r).value), stock: num($('[data-k=stock]', r).value) }));
    if (v('name').length < 2) { say(m, 'نام فارسی را بنویسید.'); $('#x-name').focus(); return; } if (!sizes.length) { say(m, 'دست‌کم یک حجم اضافه کنید.'); return; }
    if (sizes.some((s) => !s.ml || Number.isNaN(s.price) || s.price === 0 || Number.isNaN(s.stock))) { say(m, 'حجم، قیمت و موجودی را فقط با عدد بنویسید. حجم نباید خالی باشد.'); return; }
    if (new Set(sizes.map(sizeKey)).size !== sizes.length) { say(m, 'هر حجم از هر نوع را فقط یک بار بنویسید.'); return; }
    const body = { image, sizes, active: $('#x-active').checked, cats: [...f.querySelectorAll('.cpick input:checked')].map((i) => i.value), tags: words('tags'), scents: words('scents') }; ['name', 'latin', 'brand', 'gender', 'blurb', 'about', 'top', 'heart', 'base'].forEach((k) => { body[k] = v(k); });
    const b = $('.ends .btn', f); b.disabled = true; try { await call(p ? `${A}/products/${p.id}` : `${A}/products`, { method: p ? 'PUT' : 'POST', body }); goods(`${body.name} ذخیره شد.`); } catch (err) { say(m, err.message); b.disabled = false; }
  });
}

/* categories: the whole tree is edited here and saved at once */
async function categories(msg) {
  mark('cats'); app.innerHTML = '<h1>دسته‌ها</h1><p id="ce0" role="alert"></p>'; try { const d = await call(`${A}/products`); list = d.products; cats = d.cats; } catch (err) { say($('#ce0'), err.message); return; }
  let l = cats.map((c) => ({ ...c })); dirty = false;
  app.innerHTML = '<div class="ptop"><h1>دسته‌ها</h1><button class="btn line" type="button" id="cn">افزودن دسته</button></div><p>«ردیف اصلی» یعنی دسته در صفحهٔ اول بخش جدا داشته باشد؛ زیردسته‌هایش تب‌های همان بخش می‌شوند. با حذف یک دسته، عطرهایش حذف نمی‌شوند.</p><form id="kf" method="post"><div id="kl"></div><div class="savebar"><button class="btn">ذخیرهٔ دسته‌ها</button><p role="status"></p></div></form>';
  const f = $('#kf'), m = $('[role=status]', f), box = $('#kl'); if (msg) say(m, msg, true);
  const under = (slug) => { const s = [slug]; for (let i = 0; i < s.length; i += 1) l.filter((c) => c.parent === s[i]).forEach((c) => s.push(c.slug)); return s; };
  const paint = (focus) => {
    box.innerHTML = tree('', 0, l).map(([c, d]) => { const mine = under(c.slug), n = list.filter((p) => p.cats.some((s) => mine.includes(s))).length; return `<div class="krow" data-s="${esc(c.slug)}" style="padding-right:${d * 26}px"><input data-k="name" maxlength="60" value="${esc(c.name)}" aria-label="نام دسته"><select data-k="parent" aria-label="زیر کدام دسته"><option value="">دستهٔ اصلی</option>${tree('', 0, l).filter(([o]) => !mine.includes(o.slug)).map(([o, z]) => `<option value="${esc(o.slug)}" ${o.slug === c.parent ? 'selected' : ''}>${'— '.repeat(z)}زیر ${esc(o.name)}</option>`).join('')}</select><label class="tick"><input type="checkbox" data-k="menu" ${c.menu ? 'checked' : ''}><span>ردیف اصلی</span></label><span>${fa(n)} عطر</span><button class="rm" type="button" data-up aria-label="بالا بردن ${esc(c.name)}">بالا</button><button class="rm" type="button" data-del>حذف</button></div>`; }).join('');
    if (focus) { const i = $(`[data-s="${focus}"] input`, box); if (i) { i.focus(); i.select(); } }
  };
  paint(); const touch = () => { dirty = true; say(m, 'هنوز ذخیره نشده است.'); };
  box.addEventListener('input', (e) => { const c = l.find((x) => x.slug === e.target.closest('.krow').dataset.s), k = e.target.dataset.k; c[k] = k === 'menu' ? e.target.checked : e.target.value; touch(); if (k === 'parent') paint(); });
  box.addEventListener('click', (e) => {
    const r = e.target.closest('.krow'); if (!r) return; const c = l.find((x) => x.slug === r.dataset.s);
    if (e.target.closest('[data-del]')) { l.filter((x) => x.parent === c.slug).forEach((x) => { x.parent = c.parent; }); l = l.filter((x) => x !== c); touch(); paint(); }
    if (e.target.closest('[data-up]')) { const s = l.filter((x) => x.parent === c.parent), i = s.indexOf(c); if (i > 0) { const a = l.indexOf(s[i - 1]), b = l.indexOf(c); [l[a], l[b]] = [l[b], l[a]]; touch(); paint(); const u = $(`[data-s="${c.slug}"] [data-up]`, box); if (u) u.focus(); } }
  });
  $('#cn').addEventListener('click', () => { const slug = `c-${Date.now().toString(36)}`; l.push({ slug, name: 'دستهٔ تازه', parent: '', menu: false }); touch(); paint(slug); });
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (l.some((c) => c.name.trim().length < 2)) { say(m, 'نام هر دسته باید دست‌کم دو حرف باشد.'); return; } try { await call(`${A}/categories`, { method: 'PUT', body: { cats: l.map(({ slug, name, parent, menu }) => ({ slug, name, parent, menu })) } }); categories('ذخیره شد و روی سایت است.'); } catch (err) { say(m, err.message); } });
}

/* coupons */
async function coupons(msg, data) {
  mark('coupons'); let d = data; if (!d) { app.innerHTML = '<h1>کد تخفیف</h1><p id="ue" role="alert"></p>'; try { d = await call(`${A}/coupons`); } catch (err) { say($('#ue'), err.message); return; } }
  const day = (s) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeZone: 'Asia/Tehran' }).format(new Date(s * 1000)), amount = (c) => (c.kind === 'percent' ? `${fa(c.amount)}٪` : toman(c.amount));
  app.innerHTML = `<h1>کد تخفیف</h1><div class="split"><form id="uf" method="post"><div class="field"><label for="uc">کد</label><input id="uc" maxlength="40" dir="ltr" autocomplete="off" placeholder="AZIRA10"></div><div class="half"><div class="field"><label for="uk">نوع تخفیف</label><select id="uk"><option value="percent">درصد</option><option value="fixed">مبلغ (تومان)</option></select></div><div class="field"><label for="ua">مقدار</label><input id="ua" inputmode="numeric" maxlength="14"></div><div class="field"><label for="um">حداقل خرید <span>(اختیاری)</span></label><input id="um" inputmode="numeric" maxlength="16"></div><div class="field"><label for="uu">چند بار <span>(اختیاری)</span></label><input id="uu" inputmode="numeric" maxlength="8"></div></div><div class="field"><label for="ud">چند روز اعتبار دارد <span>(اختیاری)</span></label><input id="ud" inputmode="numeric" maxlength="4"></div><p role="status"></p><button class="btn">ذخیرهٔ کد</button></form>
    <div class="ulist">${d.coupons.map((c) => `<div data-c="${esc(c.code)}"><b dir="ltr">${esc(c.code)}</b><p>${amount(c)} تخفیف${c.min_total ? `، خرید بالای ${toman(c.min_total)}` : ''}</p><p>${fa(c.used)} بار استفاده شده${c.max_uses ? ` از ${fa(c.max_uses)}` : ''}${c.expires_at ? `، تا ${day(c.expires_at)}` : ''}</p><button class="rm" type="button" data-t>${c.active ? 'خاموش کردن' : 'روشن کردن'}</button><button class="rm" type="button" data-d>حذف</button></div>`).join('') || '<p>هنوز کدی نساخته‌اید.</p>'}</div></div>`;
  const f = $('#uf'), m = $('[role=status]', f); if (msg) say(m, msg, true); ['#ua', '#um'].forEach((s) => money($(s)));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const code = $('#uc').value.replace(/\s/g, ''), a = num($('#ua').value), min = num($('#um').value), max = num($('#uu').value), days = num($('#ud').value), kind = $('#uk').value;
    if (code.length < 3) { say(m, 'کد باید دست‌کم سه حرف باشد.'); return; } if (!a || [min, max, days].some(Number.isNaN)) { say(m, 'مقدارها را فقط با عدد بنویسید.'); return; } if (kind === 'percent' && a > 100) { say(m, 'درصد تخفیف بیشتر از ۱۰۰ نمی‌شود.'); return; }
    try { coupons('کد ذخیره شد و همین حالا کار می‌کند.', await call(`${A}/coupons`, { method: 'PUT', body: { code, kind, amount: a, min_total: min || 0, max_uses: max || null, expires_at: days ? Math.floor(Date.now() / 1000) + days * 86400 : null } })); } catch (err) { say(m, err.message); }
  });
  $('.ulist').addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; const c = d.coupons.find((x) => x.code === b.closest('[data-c]').dataset.c); try { if ('t' in b.dataset) { const { used, ...rest } = c; coupons('', await call(`${A}/coupons`, { method: 'PUT', body: { ...rest, active: !c.active } })); } else coupons('کد حذف شد.', await call(`${A}/coupons/${encodeURIComponent(c.code)}`, { method: 'DELETE' })); } catch (err) { say(m, err.message); } });
}
async function upload(file) { // resized here, so a phone photo of any size works
  const src = URL.createObjectURL(file), img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('این عکس باز نشد. عکس دیگری انتخاب کنید.')); img.src = src; });
  const k = Math.min(1, 1500 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#ebe0d0'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(src);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88)); let r;
  try { r = await fetch(`${window.AZIRA_API || ''}/api/shop/admin/media`, { method: 'POST', headers: { 'X-Admin-Token': token, 'Content-Type': 'image/jpeg' }, body: blob }); } catch (e) { throw new Error('ارتباط با سرور برقرار نشد.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'عکس فرستاده نشد.'); return d.image;
}

/* settings */
async function settings() {
  mark('settings'); app.innerHTML = '<h1>تنظیمات</h1><p id="se" role="alert"></p>'; let c, sh; try { const d = await call(`${A}/products`); c = d.contact; sh = d.shipping; } catch (err) { say($('#se'), err.message); return; }
  app.innerHTML = `<h1>تنظیمات</h1><form class="login" id="cf" method="post"><h2>تماس در پایین سایت</h2><div class="field"><label for="cp">تلفن</label><input id="cp" maxlength="40" inputmode="tel" dir="ltr" value="${esc(c.phone)}"></div><div class="field"><label for="ce">ایمیل</label><input id="ce" maxlength="120" dir="ltr" value="${esc(c.email)}"></div><div class="field"><label for="ca">نشانی</label><input id="ca" maxlength="200" value="${esc(c.address)}"></div><p class="ok" role="status"></p><button class="btn">ذخیره</button></form>
    <form class="login" id="hf" method="post" style="margin-top:44px"><h2>هزینهٔ ارسال</h2><div class="field"><label for="hs">مبلغ، تومان <span>(خالی یعنی با مشتری هماهنگ می‌شود)</span></label><input id="hs" inputmode="numeric" maxlength="14" value="${sh.fee === null ? '' : fa(sh.fee)}"></div><div class="field"><label for="hr">رایگان برای خرید بالای <span>(اختیاری)</span></label><input id="hr" inputmode="numeric" maxlength="16" value="${sh.free_from ? fa(sh.free_from) : ''}"></div><p class="ok" role="status"></p><button class="btn">ذخیره</button></form>
    <form class="login" id="wf" method="post" style="margin-top:44px"><h2>تغییر رمز پنل</h2><div class="field"><label for="np">رمز تازه <span>(دست‌کم ۱۰ نویسه)</span></label><input id="np" type="password" autocomplete="new-password"></div><p class="ok" role="status"></p><button class="btn line">تغییر رمز</button></form><p style="margin-top:44px"><a href="../admin.html">درخواست‌های دو سایت قبلی</a></p>`;
  $('#cf').addEventListener('submit', async (e) => { e.preventDefault(); const m = $('#cf [role=status]'), bad = numbers($('#cp').value).find((n) => /^09/.test(n) && n.length !== 11); if (bad) { say(m, `شمارهٔ موبایل باید ۱۱ رقم باشد؛ این شماره ${fa(bad.length)} رقم دارد.`); $('#cp').focus(); return; } try { await call(`${A}/contact`, { method: 'PUT', body: { phone: $('#cp').value, email: $('#ce').value, address: $('#ca').value } }); say(m, 'ذخیره شد.', true); } catch (err) { say(m, err.message); } });
  ['#hs', '#hr'].forEach((s) => money($(s)));
  $('#hf').addEventListener('submit', async (e) => { e.preventDefault(); const m = $('#hf [role=status]'), fee = num($('#hs').value), free = num($('#hr').value); if (Number.isNaN(fee) || Number.isNaN(free)) { say(m, 'مبلغ را فقط با عدد بنویسید.'); return; } try { await call(`${A}/shipping`, { method: 'PUT', body: { fee, free_from: free || null } }); say(m, 'ذخیره شد.', true); } catch (err) { say(m, err.message); } });
  $('#wf').addEventListener('submit', async (e) => { e.preventDefault(); const m = $('#wf [role=status]'); if ($('#np').value.length < 10) { say(m, 'رمز باید دست‌کم ۱۰ نویسه باشد.'); return; } try { await call('/admin/password', { method: 'PUT', body: { password: $('#np').value } }); token = ''; sessionStorage.removeItem(KEY); login('رمز عوض شد. با رمز تازه وارد شوید.'); } catch (err) { say(m, err.message); } });
}
tabs.addEventListener('click', async (e) => {
  const v = e.target.dataset.v; if (!v || !leave()) return; dirty = false;
  if (v === 'orders') orders(); else if (v === 'products') goods(); else if (v === 'cats') categories(); else if (v === 'coupons') coupons(); else if (v === 'settings') settings(); else { try { await call('/admin/logout', { method: 'POST' }); } catch (err) { /* already closed */ } token = ''; sessionStorage.removeItem(KEY); login(); }
});
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
if (token) orders(); else login();
