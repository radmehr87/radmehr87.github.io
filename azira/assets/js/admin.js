import { $, api, esc, fa, jalaliYear, latin, plain, when } from './util.js';
import { sealSvg } from './seal.js';

const app = $('#app'), tabs = $('#tabs'), KEY = 'azira-admin';
let token = sessionStorage.getItem(KEY) || '';
const state = { status: '', q: '', page: 1, id: null };
const PACKS = { hamrah: 'همراه', neshan: 'نشان', yadegar: 'یادگار' };

async function call(path, opt = {}) {
  try { return await api('/admin' + path, { ...opt, token }); } catch (err) {
    if (err.status === 401 && token) { token = ''; sessionStorage.removeItem(KEY); login('نشست شما تمام شده است. دوباره وارد شوید.'); }
    throw err;
  }
}
const mark = (v) => { tabs.hidden = !v; tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); };

function login(message = '') {
  mark('');
  app.innerHTML = `<form class="login" method="post"><h1>ورود به پنل</h1><div class="field"><label for="p">رمز</label><input id="p" type="password" autocomplete="current-password" required></div><p class="err" role="alert">${esc(message)}</p><button class="btn">ورود</button></form>`;
  const f = $('form', app); $('#p').focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('.btn', f); b.disabled = true;
    try { token = (await api('/admin/login', { method: 'POST', body: { password: $('#p').value } })).token; sessionStorage.setItem(KEY, token); list(); } catch (err) { $('.err', f).textContent = err.message; b.disabled = false; }
  });
}

function list() {
  mark('list');
  app.innerHTML = `<h1>درخواست‌ها</h1><div class="tools"><input id="q" type="search" placeholder="جست‌وجوی سازمان، نام، شماره یا کد" aria-label="جست‌وجو"><select id="st" aria-label="وضعیت"></select><button class="btn line" id="csv" type="button">خروجی اکسل</button></div><p class="err" id="le" role="alert"></p><div class="cols"><div><div class="list" id="list"></div><div class="pager" id="pager"></div></div><div id="pane"></div></div>`;
  $('#q').value = state.q; let timer;
  $('#q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.page = 1; load(); }, 300); });
  $('#st').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  $('#csv').addEventListener('click', async () => {
    try {
      const url = URL.createObjectURL(await call('/export.csv', { raw: true }));
      Object.assign(document.createElement('a'), { href: url, download: 'azira-requests.csv' }).click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) { if ($('#le')) $('#le').textContent = err.message; }
  });
  $('#list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) open(Number(b.dataset.id)); });
  $('#pager').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.page += Number(b.dataset.d); load(); } });
  load(); if (state.id) open(state.id);
}

let turn = 0;
async function load() {
  const mine = ++turn;
  let d; try { d = await call('/requests?' + new URLSearchParams({ status: state.status, q: state.q, page: state.page })); } catch (err) { if ($('#le')) $('#le').textContent = err.message; return; }
  if (mine !== turn || !$('#list')) return;
  $('#le').textContent = '';
  const all = Object.values(d.counts).reduce((a, b) => a + b, 0);
  $('#st').innerHTML = `<option value="">همهٔ وضعیت‌ها (${fa(all)})</option>` + Object.entries(d.statuses).map(([k, v]) => `<option value="${k}" ${k === state.status ? 'selected' : ''}>${v} (${fa(d.counts[k] || 0)})</option>`).join('');
  state.statuses = d.statuses;
  $('#list').innerHTML = d.items.map((r) => `<button type="button" data-id="${r.id}" aria-current="${r.id === state.id}"><b>${esc(r.org)}</b><span>${esc(r.status_label)}</span><small>${fa(r.qty)} عدد ${esc(r.pack_label)}، ${esc(r.contact)}</small><small>${when(r.created_at)}</small></button>`).join('')
    || `<p class="empty">${all ? 'درخواستی با این جست‌وجو پیدا نشد.' : 'هنوز درخواستی نرسیده است. درخواست‌های فرم سایت همین‌جا می‌آیند.'}</p>`;
  $('#pager').innerHTML = d.pages > 1 ? `${d.page > 1 ? '<button class="link" data-d="-1">صفحهٔ قبل</button>' : ''}<span>${fa(d.page)} از ${fa(d.pages)}</span>${d.page < d.pages ? '<button class="link" data-d="1">صفحهٔ بعد</button>' : ''}` : '';
}

async function open(id) {
  state.id = id;
  document.querySelectorAll('#list button').forEach((b) => b.setAttribute('aria-current', Number(b.dataset.id) === id));
  try { const r = await call('/requests/' + id); if (state.id === id && $('#pane')) pane(r); } catch (err) { if ($('#pane')) $('#pane').innerHTML = `<p class="err">${esc(err.message)}</p>`; }
}
function pane(r, saved) {
  const rows = [['کد', r.code], ['سایت', r.edition_label], ['رابط', r.contact], ['تلفن', r.phone, `tel:${r.phone}`], ['ایمیل', r.email, r.email && `mailto:${r.email}`], ['شهر', r.city], ['پک', r.pack_label], ['رایحه', r.scent_label], ['تعداد', fa(r.qty)], ['زمان', r.timing_label],
    ['قیمت واحد', r.unit_price && `${fa(r.unit_price)} تومان`], [{ color: 'نام روی بطری', hall: 'نام روی جعبه' }[r.edition] || 'نشان حلقه', r.engraving ? 'می‌خواهد' : ''], ['نمونه', r.sample ? 'می‌خواهد' : ''], ['سال تأسیس', r.founded && plain(r.founded)], ['توضیح', r.note]].filter((x) => x[1]);
  $('#pane').innerHTML = `<div class="pane"><div class="head"><h2 style="font-size:2.4rem;overflow-wrap:anywhere">${esc(r.org)}</h2>${r.engraving && r.founded && r.edition === 'wood' ? sealSvg(r.org, Math.max(1, jalaliYear() - r.founded)) : ''}</div>
    <dl>${rows.map(([k, v, h]) => `<dt>${k}</dt><dd>${h ? `<a href="${esc(h)}" dir="ltr">${esc(v)}</a>` : esc(v)}</dd>`).join('')}</dl>
    <form method="post"><div class="field"><label for="ns">وضعیت</label><select id="ns">${Object.entries(state.statuses || { [r.status]: r.status_label }).map(([k, v]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label for="ms">پیام برای مشتری (اختیاری)</label><textarea id="ms" maxlength="600" aria-describedby="msh"></textarea><small id="msh">در صفحهٔ پیگیری مشتری دیده می‌شود.</small></div>
    <div class="field"><label for="in">یادداشت داخلی</label><textarea id="in" maxlength="3000">${esc(r.internal_note)}</textarea></div>
    <p class="${saved ? 'ok' : 'err'}" role="status">${saved ? 'ذخیره شد.' : ''}</p><button class="btn">ذخیره</button></form>
    <dl>${r.events.map((e) => `<dt>${when(e.at)}</dt><dd>${esc(e.label)}${e.message ? `: ${esc(e.message)}` : ''}</dd>`).join('')}</dl></div>`;
  $('#pane form').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget, b = $('.btn', f); b.disabled = true;
    try { const next = await call('/requests/' + r.id, { method: 'PUT', body: { status: $('#ns').value, message: $('#ms').value, internal_note: $('#in').value } }); if (state.id === r.id && $('#pane')) pane(next, true); load(); } catch (err) { const m = $('[role=status]', f); m.className = 'err'; m.textContent = err.message; b.disabled = false; }
  });
  if (innerWidth <= 900 && !saved) $('#pane').scrollIntoView();
}

async function settings() {
  mark('set'); app.innerHTML = '<h1>تنظیمات</h1>';
  let d; try { d = await call('/settings'); } catch (err) { if (token) app.insertAdjacentHTML('beforeend', `<p class="err">${esc(err.message)}</p>`); return; }
  const v = (x) => (x ? plain(x) : '');
  app.innerHTML = `<h1>تنظیمات</h1><form class="set" id="sf" method="post"><p class="soft">تا وقتی قیمت پکی خالی باشد، سایت برای آن «قیمت در پیش‌فاکتور» می‌نویسد.</p>
    ${Object.entries(PACKS).map(([k, n]) => `<div class="row"><b>${n}</b><div class="field"><label for="pr-${k}">قیمت هر عدد (تومان)</label><input id="pr-${k}" inputmode="numeric" value="${v(d.packs[k].price)}"></div><div class="field"><label for="mn-${k}">حداقل تعداد</label><input id="mn-${k}" inputmode="numeric" value="${v(d.packs[k].min_qty)}"></div></div>`).join('')}
    <h2>تماس در پایین سایت</h2><div class="field"><label for="cp">تلفن</label><input id="cp" maxlength="40" value="${esc(d.contact.phone)}"></div><div class="field"><label for="ce">ایمیل</label><input id="ce" maxlength="120" dir="ltr" value="${esc(d.contact.email)}"></div><div class="field"><label for="ca">نشانی</label><input id="ca" maxlength="200" value="${esc(d.contact.address)}"></div>
    <p role="status"></p><div><button class="btn">ذخیرهٔ تنظیمات</button></div></form>
    <form class="set" id="pf" method="post"><h2>تغییر رمز پنل</h2><div class="field"><label for="np">رمز تازه (دست‌کم ۱۰ نویسه)</label><input id="np" type="password" minlength="10" autocomplete="new-password" required></div><p role="status"></p><div><button class="btn line">تغییر رمز</button></div></form>`;
  const say = (f, text, ok) => { const m = $('[role=status]', f); m.className = ok ? 'ok' : 'err'; m.textContent = text; };
  $('#sf').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget; let bad = false;
    const num = (id) => { const t = latin($(id).value).replace(/[,٬،\s]/g, ''); if (!t) return null; if (!/^\d+$/.test(t) || Number(t) < 1) bad = true; return Number(t); };
    const packs = Object.fromEntries(Object.keys(PACKS).map((k) => [k, { price: num(`#pr-${k}`), min_qty: num(`#mn-${k}`) }]));
    if (bad) return say(f, 'قیمت و تعداد را فقط با عدد بنویسید.');
    try { await call('/settings', { method: 'PUT', body: { packs, contact: { phone: $('#cp').value, email: $('#ce').value, address: $('#ca').value } } }); say(f, 'ذخیره شد و روی سایت دیده می‌شود.', true); } catch (err) { say(f, err.message); }
  });
  $('#pf').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    try { await call('/password', { method: 'PUT', body: { password: $('#np').value } }); token = ''; sessionStorage.removeItem(KEY); login('رمز عوض شد. با رمز تازه وارد شوید.'); } catch (err) { say(f, err.status === 422 ? 'رمز باید دست‌کم ۱۰ نویسه باشد.' : err.message); }
  });
}
tabs.addEventListener('click', async (e) => {
  const v = e.target.dataset.v;
  if (v === 'list') list(); else if (v === 'set') settings(); else if (v === 'out') { try { await call('/logout', { method: 'POST' }); } catch { /* session already gone */ } token = ''; sessionStorage.removeItem(KEY); login(); }
});
token ? list() : login();
