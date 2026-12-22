import { $, api, copy, esc, fa, latin, plain } from '../assets/js/util.js';
import { startHall } from './hall.js';
import * as sound from './sound.js';

const SCENES = {aventus:{cx:0.354,top:0.19,bottom:0.815,tint:'#aeb9cf'},baccarat:{cx:0.349,top:0.268,bottom:0.805,tint:'#ff4a3a'},tobacco:{cx:0.328,top:0.24,bottom:0.8,tint:'#d08a45'},bleu:{cx:0.311,top:0.35,bottom:0.77,tint:'#5f93f0'},sauvage:{cx:0.328,top:0.185,bottom:0.775,tint:'#86acd0'},delina:{cx:0.324,top:0.3,bottom:0.795,tint:'#d98aa4'}};
const ORDER = [...Object.keys(SCENES), 'box'], hall = $('#hall'), stage = $('.stage'), form = $('#ask'), name = $('#name'), name2 = $('#name2');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let at = 'door', view = null;

/* scroll is the only state: 0 to 1 opens the doors, then one screen per perfume, the box last */
const top = () => hall.getBoundingClientRect().top, unit = () => stage.offsetHeight;
function show(key) {
  if (key === at) return; const was = at; at = key; stage.dataset.at = key;
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('on', p.dataset.key === key));
  document.querySelectorAll('[data-go]').forEach((b) => b.setAttribute('aria-current', b.dataset.go === key));
  if (key !== 'door') {
    if (view) { view.go(key); const n = ORDER[ORDER.indexOf(key) + 1]; if (n) setTimeout(() => at === key && view && view.preload(n), 500); } else still(key);
    if (was !== 'door') sound.thud();
  } else { if (view) view.go(ORDER[0]); else still('door'); }
}
function read() {
  const p = -top() / unit(), x = Math.max(0, Math.min(1, p / 0.92));
  if (view) view.door(x, p > 0.97);
  const g = Math.max(0, 1 - p / 0.2); $('#gate').style.opacity = at === 'door' && p > 0 ? g : ''; $('#gate').style.visibility = p > 0.2 ? 'hidden' : '';
  show(p < 0.72 ? 'door' : ORDER[Math.max(0, Math.min(6, Math.round(p) - 1))]);
}
let gliding = 0;
function glide(to, ms) {
  const y0 = scrollY, y1 = y0 + top() + to * unit(), id = ++gliding; if (calm || !ms) { scrollTo(0, y1); return; }
  const t0 = performance.now(); (function f(now) { if (id !== gliding) return; const x = Math.min(1, (now - t0) / ms), e = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; scrollTo(0, y0 + (y1 - y0) * e); if (x < 1) requestAnimationFrame(f); })(t0);
}
['wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, () => { gliding++; }, { passive: true, capture: true }));
const jump = (key) => glide(ORDER.indexOf(key) + 1, 0);
const move = (d) => { const i = ORDER.indexOf(at) + d; if (at !== 'door' && i >= 0 && i < ORDER.length) jump(ORDER[i]); };

function still(key) { const s = $('#still'); s.hidden = false; s.src = `img/${key}-s.webp`; }
const flat = () => { view = null; $('#view').hidden = true; $('#save').hidden = true; document.querySelectorAll('[data-spray]').forEach((b) => { b.hidden = true; }); still(at === 'door' ? 'door' : at); };
view = startHall($('#view'), { scenes: SCENES, first: ORDER[0], name: 'آذیرا', onLost: flat });
if (!view) flat();
if (location.hash === '#test') window.hall = view;
addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); read();

/* organisation name, shared by the doors, the box and the form */
let timer;
function setName(v, from) {
  for (const el of [name, name2, form.org]) if (el !== from) el.value = v;
  clearTimeout(timer); timer = setTimeout(() => view && view.setName(v.replace(/\s+/g, ' ').trim().slice(0, 28) || 'آذیرا'), 140);
}
[name, name2, form.org].forEach((el) => el.addEventListener('input', () => setName(el.value, el)));
$('#nameForm').addEventListener('submit', (e) => { e.preventDefault(); name.blur(); sound.stone(); glide(1, 3000); });

/* controls */
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => jump(b.dataset.go)));
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea,select') || e.altKey || e.ctrlKey || e.metaKey || at === 'door' || top() < -7.5 * unit()) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); move(1); } if (e.key === 'ArrowRight') { e.preventDefault(); move(-1); }
});
let sx = 0, sy = 0;
stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
stage.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8 && !e.target.closest('input,.roster')) move(dx > 0 ? 1 : -1); }, { passive: true });
const spray = () => { if (view && view.spray()) sound.mist(); };
document.querySelectorAll('[data-spray]').forEach((b) => b.addEventListener('click', spray));
const over = (e) => { const b = stage.getBoundingClientRect(); return view && !e.target.closest('a,button,input,.panel') && view.onBottle((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); };
stage.addEventListener('click', (e) => over(e) && spray());
stage.addEventListener('pointermove', (e) => { stage.style.cursor = over(e) ? 'pointer' : ''; }, { passive: true });
$('#sound').addEventListener('click', (e) => { const on = sound.toggle(); e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'صدا: روشن' : 'صدا: خاموش'; });
$('#save').addEventListener('click', async (e) => {
  const b = e.currentTarget, blob = await view.save(); if (!blob) { b.textContent = 'ذخیره نشد'; return; }
  const url = URL.createObjectURL(blob); Object.assign(document.createElement('a'), { href: url, download: 'azira-box.jpg' }).click(); b.textContent = 'ذخیره شد'; setTimeout(() => { URL.revokeObjectURL(url); b.textContent = 'ذخیرهٔ تصویر جعبه'; }, 2500);
});

/* gift list */
const qty = Object.fromEntries(Object.keys(SCENES).map((k) => [k, 0])), row = (k) => $(`[data-row="${k}"]`);
function set(k, n, typing) {
  qty[k] = Math.max(0, Math.min(100000, Math.floor(n) || 0)); const r = row(k), total = Object.values(qty).reduce((a, b) => a + b, 0);
  if (!typing) $('input', r).value = plain(qty[k]); r.classList.toggle('has', qty[k] > 0); $('#sum').textContent = fa(total); $('#count').textContent = fa(total); if (total) $('#e-items').textContent = '';
  const b = $(`[data-add="${k}"]`); b.setAttribute('aria-pressed', qty[k] > 0); b.textContent = qty[k] ? `${fa(qty[k])} عدد در فهرست` : 'افزودن به فهرست هدیه';
}
document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => set(b.dataset.add, qty[b.dataset.add] ? 0 : 10)));
document.querySelectorAll('[data-row]').forEach((r) => {
  const k = r.dataset.row, i = $('input', r);
  r.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => set(k, qty[k] + Number(b.dataset.d))));
  i.addEventListener('focus', () => i.select()); i.addEventListener('input', () => set(k, Number(latin(i.value).replace(/\D/g, '')), true)); i.addEventListener('blur', () => set(k, qty[k]));
});

/* contact details come from the admin panel */
api('/catalog').then(({ contact }) => {
  const li = [];
  if (contact.phone) li.push(`<li><a href="tel:${esc(latin(contact.phone).replace(/[^\d+]/g, ''))}">${esc(contact.phone)}</a></li>`);
  if (contact.email) li.push(`<li><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>`);
  if (contact.address) li.push(`<li><span>${esc(contact.address)}</span></li>`);
  $('#contacts').insertAdjacentHTML('beforeend', li.join(''));
}).catch(() => {});

/* request */
function check() {
  const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()])), e = {}, items = Object.entries(qty).filter(([, n]) => n > 0).map(([scent, n]) => ({ scent, qty: n }));
  const phone = latin(d.phone).replace(/[\s\-()]/g, '').replace(/^(\+98|0098)/, '0');
  if (!items.length) e.items = 'دست‌کم یک عطر انتخاب کنید.';
  if (d.org.length < 2) e.org = 'نام سازمان را بنویسید.';
  if (d.contact.length < 2) e.contact = 'نام خودتان را بنویسید.';
  if (!/^0[1-9]\d{9}$/.test(phone)) e.phone = 'شماره را با کد شهر یا به شکل ۰۹۱۲۱۲۳۴۵۶۷ بنویسید.';
  return { e, body: { ...d, phone, items, qty: Math.max(1, items.reduce((a, x) => a + x.qty, 0)), engraving: d.pack !== 'hamrah', edition: 'hall' } };
}
function errors(e) {
  form.querySelectorAll('.err').forEach((p) => { const k = p.id.slice(2); p.textContent = e[k] || ''; if (form[k]) form[k].setAttribute('aria-invalid', Boolean(e[k])); });
  if (e.items) $('#rows input').focus(); else { const f = [...form.elements].find((x) => e[x.name]); if (f) f.focus(); }
}
form.addEventListener('input', (ev) => { const p = ev.target.name && $(`#e-${ev.target.name}`); if (p && p.textContent) { p.textContent = ''; ev.target.removeAttribute('aria-invalid'); } });
form.addEventListener('submit', async (ev) => {
  ev.preventDefault(); const { e, body } = check(), fail = $('#fail'), send = $('#send'); fail.hidden = true; errors(e); if (Object.keys(e).length) return;
  send.disabled = true; send.textContent = 'در حال ثبت…';
  try {
    const { code } = await api('/requests', { method: 'POST', body }), done = $('#done');
    done.innerHTML = `<h2>درخواستتان ثبت شد</h2><p class="code">${esc(code)}</p><p class="lead">این کد پیگیری شماست. با همین کد و چهار رقم آخر شماره‌تان وضعیت درخواست را می‌بینید.</p><div class="acts"><button class="btn" type="button">کپی کد</button><a class="txt" style="display:inline-flex;align-items:center" href="track.html#${esc(code)}">پیگیری درخواست</a></div>`;
    $('button', done).addEventListener('click', async (c) => { const b = c.currentTarget; b.textContent = (await copy(code)) ? 'کپی شد' : 'کپی نشد؛ یادداشتش کنید'; });
    form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); $('#list').scrollIntoView(); sound.thud();
  } catch (err) {
    const f = err.fields || {}; if (f.qty) f.items = f.qty; errors(f); fail.hidden = false;
    fail.textContent = err.message + (err.status === 0 ? ' ثبت درخواست تأیید نشد، ولی نوشته‌هایتان همین‌جا مانده است. اتصال یا فیلترشکن را عوض کنید و دوباره بزنید.' : '');
  } finally { send.disabled = false; send.textContent = 'ثبت درخواست'; }
});
