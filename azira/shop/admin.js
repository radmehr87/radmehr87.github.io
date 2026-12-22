import { $, api, esc, fa, latin, plain, when } from '../assets/js/util.js';
import { GENDERS, TYPES, photo, toman } from './core.js';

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
  $('#pane').innerHTML = `<h2>${esc(who(o))}</h2><dl>${o.items.map((i) => `<div><dt>${fa(i.qty)} عدد</dt><dd>${esc(i.name)}، ${plain(i.ml)} میل${i.price ? `، هر عدد ${toman(i.price)}` : ''}</dd></div>`).join('')}<div><dt>جمع</dt><dd><b>${o.total ? toman(o.total) : 'هنوز قیمت ندارد'}</b></dd></div></dl>
    <dl>${rows.map(([k, v, tel]) => `<div><dt>${k}</dt><dd>${tel ? `<a href="tel:${esc(v)}" dir="ltr">${esc(v)}</a>` : esc(v)}</dd></div>`).join('')}</dl>
    <form method="post"><div class="field"><label for="os2">وضعیت</label><select id="os2">${Object.entries(st.names).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('') || `<option value="${o.status}">${o.status_label}</option>`}</select></div><div class="field"><label for="ot">مبلغ نهایی، تومان <span>(با هزینهٔ ارسال؛ مشتری در پیگیری می‌بیند)</span></label><input id="ot" inputmode="numeric" maxlength="20" value="${o.total ? fa(o.total) : ''}"></div><div class="field"><label for="om">پیام برای مشتری <span>(در صفحهٔ پیگیری دیده می‌شود)</span></label><textarea id="om" maxlength="600"></textarea></div><div class="field"><label for="on">یادداشت خودمان</label><textarea id="on" maxlength="3000">${esc(o.internal_note)}</textarea></div><p class="ok" role="status">${done ? 'ذخیره شد.' : ''}</p><button class="btn">ذخیره</button></form>
    <dl>${o.events.map((e) => `<div><dt>${esc(e.label)}</dt><dd>${when(e.at)}${e.message ? `<br>${esc(e.message)}` : ''}</dd></div>`).join('')}</dl>`;
  money($('#ot')); $('#pane form').addEventListener('submit', async (e) => { e.preventDefault(); const b = $('#pane .btn'), total = num($('#ot').value); if (Number.isNaN(total) || total === 0) { say($('#pane [role=status]'), 'مبلغ را فقط با عدد بنویسید.'); return; } b.disabled = true; try { const next = await call(`${A}/orders/${id}`, { method: 'PUT', body: { status: $('#os2').value, message: $('#om').value, internal_note: $('#on').value, total } }); order(id, next); load(); } catch (err) { say($('#pane [role=status]'), err.message); b.disabled = false; } });
  if (innerWidth <= 860 && !done) $('#pane').scrollIntoView();
}

/* products: prices and stock of everything on one page */
let list = [];
async function goods(msg) {
  $('#toast').classList.remove('on'); mark('products'); app.innerHTML = '<h1>محصول‌ها</h1><p id="pe" role="alert"></p>'; try { list = (await call(`${A}/products`)).products; } catch (err) { say($('#pe'), err.message); return; }
  dirty = false;
  app.innerHTML = `<div class="ptop"><h1>محصول‌ها</h1><button class="btn line" type="button" id="new">افزودن عطر تازه</button></div><p>قیمت را به تومان بنویسید. موجودیِ خالی یعنی بدون محدودیت و صفر یعنی ناموجود.</p>
    <form id="pf" method="post"><div class="prow heads"><span></span><span></span><div class="sz"><span>حجم</span><span>قیمت (تومان)</span><span>موجودی</span></div><span></span></div>${list.map((p) => `<div class="prow ${p.active ? '' : 'off'}" data-id="${p.id}"><img src="${esc(photo(p, true))}" alt=""><div><b>${esc(p.name)}</b><br><button class="rm" type="button" data-edit="${p.id}" style="padding:0">ویرایش</button></div><div class="szs">${p.sizes.map((s) => `<div class="sz" data-ml="${s.ml}"><span>${plain(s.ml)} میل</span><input data-k="price" inputmode="numeric" maxlength="16" value="${s.price ? fa(s.price) : ''}" placeholder="قیمت" aria-label="قیمت ${esc(p.name)} ${plain(s.ml)} میل"><input data-k="stock" inputmode="numeric" maxlength="7" value="${s.stock === null ? '' : plain(s.stock)}" placeholder="موجودی" aria-label="موجودی ${esc(p.name)} ${plain(s.ml)} میل"></div>`).join('')}</div><label class="tick"><input type="checkbox" ${p.active ? 'checked' : ''}><span>در سایت</span></label></div>`).join('')}<div class="savebar"><button class="btn">ذخیرهٔ همه</button><p class="ok" role="status">${esc(msg || '')}</p></div></form>`;
  const f = $('#pf'); f.querySelectorAll('[data-k=price]').forEach(money); f.addEventListener('input', () => { dirty = true; say($('[role=status]', f), 'هنوز ذخیره نشده است.'); });
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b && leave()) edit(list.find((p) => p.id === Number(b.dataset.edit))); });
  $('#new').addEventListener('click', () => leave() && edit(null));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); let bad = null;
    const rows = [...f.querySelectorAll('[data-id]')].map((r) => ({ id: Number(r.dataset.id), active: $('[type=checkbox]', r).checked, sizes: [...r.querySelectorAll('[data-ml]')].map((z) => { const g = (k) => { const i = $(`[data-k=${k}]`, z), n = num(i.value); if (Number.isNaN(n) || (k === 'price' && n === 0)) bad = bad || i; return n; }; return { ml: Number(z.dataset.ml), price: g('price'), stock: g('stock') }; }) }));
    if (bad) { bad.focus(); say($('[role=status]', f), 'قیمت و موجودی را فقط با عدد بنویسید.'); return; }
    const b = $('.savebar .btn', f); b.disabled = true; try { await call(`${A}/prices`, { method: 'PUT', body: { rows } }); goods('ذخیره شد و روی سایت است.'); } catch (err) { say($('[role=status]', f), err.message); b.disabled = false; }
  });
}
let armed = 0;
function leave() { if (!dirty) return true; if (Date.now() - armed < 5000) { dirty = false; return true; } armed = Date.now(); const t = $('#toast'); t.textContent = 'تغییرها ذخیره نشده‌اند. اگر لازمشان ندارید، دوباره بزنید.'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 4500); return false; }

function edit(p) {
  mark('products'); const x = p || { name: '', latin: '', brand: '', gender: 'u', family: 'floral', type: 'ادو پرفیوم', blurb: '', top: '', heart: '', base: '', image: '', sizes: [{ ml: 100, price: null, stock: null }], active: true }; let image = x.image;
  const inp = (k, l, m, h) => `<div class="field"><label for="x-${k}">${l}${h ? ` <span>${h}</span>` : ''}</label><input id="x-${k}" maxlength="${m}" value="${esc(x[k])}"></div>`, sel = (k, l, o) => `<div class="field"><label for="x-${k}">${l}</label><select id="x-${k}">${Object.entries(o).map(([v, t]) => `<option value="${v}" ${v === x[k] ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const row = (s) => `<div class="szr"><input data-k="ml" inputmode="numeric" maxlength="5" value="${s.ml ? plain(s.ml) : ''}" placeholder="میل" aria-label="حجم به میل"><input data-k="price" inputmode="numeric" maxlength="16" value="${s.price ? fa(s.price) : ''}" placeholder="قیمت (تومان)" aria-label="قیمت"><input data-k="stock" inputmode="numeric" maxlength="7" value="${s.stock === null ? '' : plain(s.stock)}" placeholder="موجودی" aria-label="موجودی"><button class="rm" type="button">حذف</button></div>`;
  app.innerHTML = `<h1>${p ? esc(p.name) : 'عطر تازه'}</h1><form class="edit" method="post"><div><div class="tile"><img id="pv" alt="" src="${esc(photo(x, true))}"></div><label class="btn line" style="width:100%" for="file">انتخاب عکس</label><input id="file" class="vh" type="file" accept="image/*"><p id="fe" role="status"></p></div>
    <div>${inp('name', 'نام فارسی', 80)}<div class="half">${inp('latin', 'نام انگلیسی', 80)}${inp('brand', 'برند', 80)}${sel('gender', 'برای', GENDERS)}${sel('family', 'بو', TYPES)}</div>${inp('type', 'نوع', 40, '(مثل ادو پرفیوم)')}<div class="field"><label for="x-blurb">توضیح کوتاه</label><textarea id="x-blurb" maxlength="600">${esc(x.blurb)}</textarea></div>${inp('top', 'بوی شروع', 160)}${inp('heart', 'بوی میانی', 160)}${inp('base', 'بوی پایانی', 160)}
    <span class="lab">حجم، قیمت و موجودی</span><div id="szs">${x.sizes.map(row).join('')}</div><button class="rm" type="button" id="more">افزودن حجم</button><label class="tick"><input type="checkbox" id="x-active" ${x.active ? 'checked' : ''}><span>در سایت نشان داده شود</span></label>
    <p class="ok" id="xe" role="status"></p><div class="ends"><button class="btn">ذخیره</button><button class="btn line" type="button" id="back">برگشت</button>${p ? '<button class="rm" type="button" id="del">حذف محصول</button>' : ''}</div></div></form>`;
  scrollTo(0, 0); const f = $('.edit'), box = $('#szs'); box.querySelectorAll('[data-k=price]').forEach(money); f.addEventListener('input', () => { dirty = true; });
  $('#more').addEventListener('click', () => { box.insertAdjacentHTML('beforeend', row({ ml: 0, price: null, stock: null })); money($('.szr:last-child [data-k=price]', box)); });
  box.addEventListener('click', (e) => { if (e.target.closest('.rm') && box.children.length > 1) { e.target.closest('.szr').remove(); dirty = true; } });
  $('#back').addEventListener('click', () => leave() && goods());
  $('#file').addEventListener('change', async (e) => {
    const file = e.target.files[0], m = $('#fe'); if (!file) return; say(m, 'در حال فرستادن…', true);
    try { image = await upload(file); $('#pv').src = photo({ image }); dirty = true; say(m, 'عکس آمد. حالا ذخیره را بزنید.', true); } catch (err) { say(m, err.message || 'این عکس باز نشد. عکس دیگری انتخاب کنید.'); }
  });
  if (p) { let sure = 0; $('#del').addEventListener('click', async (e) => { if (!sure) { sure = 1; e.target.textContent = 'مطمئنید؟ برای حذف دوباره بزنید'; setTimeout(() => { sure = 0; if (e.target.isConnected) e.target.textContent = 'حذف محصول'; }, 5000); return; } try { await call(`${A}/products/${p.id}`, { method: 'DELETE' }); goods(`${p.name} حذف شد.`); } catch (err) { say($('#xe'), err.message); } }); }
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = (k) => $(`#x-${k}`).value.trim(), m = $('#xe');
    const sizes = [...box.children].map((r) => ({ ml: num($('[data-k=ml]', r).value), price: num($('[data-k=price]', r).value), stock: num($('[data-k=stock]', r).value) }));
    if (v('name').length < 2) { say(m, 'نام فارسی را بنویسید.'); $('#x-name').focus(); return; }
    if (sizes.some((s) => !s.ml || Number.isNaN(s.price) || s.price === 0 || Number.isNaN(s.stock))) { say(m, 'حجم، قیمت و موجودی را فقط با عدد بنویسید. حجم نباید خالی باشد.'); return; }
    if (new Set(sizes.map((s) => s.ml)).size !== sizes.length) { say(m, 'هر حجم را فقط یک بار بنویسید.'); return; }
    const body = { image, sizes, active: $('#x-active').checked }; ['name', 'latin', 'brand', 'gender', 'family', 'type', 'blurb', 'top', 'heart', 'base'].forEach((k) => { body[k] = v(k); });
    const b = $('.ends .btn', f); b.disabled = true; try { await call(p ? `${A}/products/${p.id}` : `${A}/products`, { method: p ? 'PUT' : 'POST', body }); goods(`${body.name} ذخیره شد.`); } catch (err) { say(m, err.message); b.disabled = false; }
  });
}
async function upload(file) { // resized here, so a phone photo of any size works
  const src = URL.createObjectURL(file), img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('این عکس باز نشد. عکس دیگری انتخاب کنید.')); img.src = src; });
  const k = Math.min(1, 1500 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#e9ecf0'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(src);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88)); let r;
  try { r = await fetch(`${window.AZIRA_API || ''}/api/shop/admin/media`, { method: 'POST', headers: { 'X-Admin-Token': token, 'Content-Type': 'image/jpeg' }, body: blob }); } catch (e) { throw new Error('ارتباط با سرور برقرار نشد.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'عکس فرستاده نشد.'); return d.image;
}

/* settings */
async function settings() {
  mark('settings'); app.innerHTML = '<h1>تنظیمات</h1><p id="se" role="alert"></p>'; let c; try { c = (await call(`${A}/products`)).contact; } catch (err) { say($('#se'), err.message); return; }
  app.innerHTML = `<h1>تنظیمات</h1><form class="login" id="cf" method="post"><h2>تماس در پایین سایت</h2><div class="field"><label for="cp">تلفن</label><input id="cp" maxlength="40" value="${esc(c.phone)}"></div><div class="field"><label for="ce">ایمیل</label><input id="ce" maxlength="120" dir="ltr" value="${esc(c.email)}"></div><div class="field"><label for="ca">نشانی</label><input id="ca" maxlength="200" value="${esc(c.address)}"></div><p class="ok" role="status"></p><button class="btn">ذخیره</button></form>
    <form class="login" id="wf" method="post" style="margin-top:44px"><h2>تغییر رمز پنل</h2><div class="field"><label for="np">رمز تازه <span>(دست‌کم ۱۰ نویسه)</span></label><input id="np" type="password" autocomplete="new-password"></div><p class="ok" role="status"></p><button class="btn line">تغییر رمز</button></form><p style="margin-top:44px"><a href="../admin.html">درخواست‌های دو سایت قبلی</a></p>`;
  $('#cf').addEventListener('submit', async (e) => { e.preventDefault(); const m = $('#cf [role=status]'); try { await call(`${A}/contact`, { method: 'PUT', body: { phone: $('#cp').value, email: $('#ce').value, address: $('#ca').value } }); say(m, 'ذخیره شد.', true); } catch (err) { say(m, err.message); } });
  $('#wf').addEventListener('submit', async (e) => { e.preventDefault(); const m = $('#wf [role=status]'); if ($('#np').value.length < 10) { say(m, 'رمز باید دست‌کم ۱۰ نویسه باشد.'); return; } try { await call('/admin/password', { method: 'PUT', body: { password: $('#np').value } }); token = ''; sessionStorage.removeItem(KEY); login('رمز عوض شد. با رمز تازه وارد شوید.'); } catch (err) { say(m, err.message); } });
}
tabs.addEventListener('click', async (e) => {
  const v = e.target.dataset.v; if (!v || !leave()) return; dirty = false;
  if (v === 'orders') orders(); else if (v === 'products') goods(); else if (v === 'settings') settings(); else { try { await call('/admin/logout', { method: 'POST' }); } catch (err) { /* already closed */ } token = ''; sessionStorage.removeItem(KEY); login(); }
});
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
if (token) orders(); else login();
