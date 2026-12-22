import { $, api, copy, esc, fa, jalaliYear, latin, plain } from '../assets/js/util.js';
import { startStage } from './stage.js';

const root = document.documentElement, live = $('#live'), form = $('#askForm'), input = $('#name');
const SCENTS = {
  zaferan: { field: '#f7b51b', pig: '#7a3fb0', mist: '#fff0bd', liq: '#e0720c', ink: '#35104f' },
  golab: { field: '#f5a9bc', pig: '#c4184f', mist: '#fff1f4', liq: '#d5335e', ink: '#4e0620' },
  naranj: { field: '#cfe07a', pig: '#f1f0d8', mist: '#ffffff', liq: '#93b52c', ink: '#17351f' },
  yas: { field: '#1e2a78', pig: '#a9c8f2', mist: '#dfe4ff', liq: '#5f70ea', ink: '#0c1240' },
};
const KEYS = Object.keys(SCENTS);
// Bottle position, calm area behind the text, and how the vapour behaves, per screen (fractions of the viewport).
const S = (x, y, h, rot, q, qa, text, puff, fade) => ({ x, y, h, rot, qx0: q[0], qy0: q[1], qx1: q[2], qy1: q[3], qa, text, puff, fade });
const right = [0.5, 0.12, 1.2, 0.9], low = [-0.2, 0.55, 1.2, 1.2];
const stages = {
  wide: {
    hero: S(0.24, 1.21, 1.15, 0, [0.56, 0.68, 1.2, 1.2], 0.95, 1, 0, 0.42), name: S(0.27, 0.53, 0.86, -0.05, right, 0.9, 0, 0.35, 0.5),
    first: S(0.27, 1.12, 1.75, 0.1, right, 0.8, 0, 0.5, 0.45), hour: S(0.27, 0.30, 1.75, 0, right, 0.9, 0, 0.8, 0.3), night: S(0.27, 0.52, 0.74, -0.16, right, 0.9, 0, 0.12, 0.35),
    zaferan: S(0.27, 0.52, 0.80, 0.07, right, 0.92, 0, 1.15, 0.22), golab: S(0.27, 0.52, 0.80, -0.07, right, 0.92, 0, 1.15, 0.22), naranj: S(0.27, 0.52, 0.80, 0.07, right, 0.92, 0, 1.15, 0.22), yas: S(0.27, 0.52, 0.80, -0.07, right, 0.92, 0, 1.15, 0.22),
  },
  tall: {
    hero: S(0.5, 1.4, 0.7, 0, [-0.2, 0.6, 1.2, 1.2], 0.95, 1, 0, 0.42), name: S(0.5, 0.32, 0.5, -0.05, low, 0.95, 0, 0.35, 0.5),
    first: S(0.5, 0.37, 0.72, 0.1, low, 0.95, 0, 0.5, 0.45), hour: S(0.5, 0.17, 0.95, 0, low, 0.95, 0, 0.8, 0.3), night: S(0.5, 0.31, 0.42, -0.16, low, 0.95, 0, 0.12, 0.35),
    zaferan: S(0.5, 0.265, 0.42, 0.07, low, 0.95, 0, 1, 0.25), golab: S(0.5, 0.265, 0.42, -0.07, low, 0.95, 0, 1, 0.25), naranj: S(0.5, 0.265, 0.42, 0.07, low, 0.95, 0, 1, 0.25), yas: S(0.5, 0.265, 0.42, -0.07, low, 0.95, 0, 1, 0.25),
  },
};

let picked = 'zaferan', stage = null;
function scent(k) {
  if (root.dataset.scent === k) return;
  root.dataset.scent = k; $('meta[name=theme-color]').content = SCENTS[k].field; if (stage) stage.setScent(k);
}
function pick(k) { picked = k; form.scent.value = k; }
stage = startStage($('#air'), live, {
  scents: SCENTS, stages, scent: 'zaferan', name: 'آذیرا',
  onStage(k) {
    $('#float').classList.toggle('on', ['first', 'hour', 'night'].includes(k));
    if (SCENTS[k]) { scent(k); const n = KEYS[KEYS.indexOf(k) + 1]; if (n && stage) stage.preload(n); } else { scent(k === 'night' ? 'zaferan' : picked); if (k === 'night' && stage) stage.preload('golab'); }
  },
});
// Below the live part the page keeps the colour of the chosen scent.
new IntersectionObserver(([e]) => { if (e.isIntersecting && form.scent.value) scent(form.scent.value); }, { rootMargin: '0px 0px -55% 0px' }).observe($('#ask'));
form.addEventListener('change', (e) => { if (e.target.name === 'scent') { picked = e.target.value; scent(picked); } });
document.querySelectorAll('[data-pick]').forEach((a) => a.addEventListener('click', () => pick(a.dataset.pick)));

/* name */
if (location.hash === '#test') window.azira = stage;
let timer;
const clean = () => input.value.replace(/\s+/g, ' ').trim();
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { stage && stage.setName(clean() || 'آذیرا'); $('#flatName').textContent = clean() || 'آذیرا'; form.org.value = clean(); }, 160); });
$('#nameForm').addEventListener('submit', (e) => { e.preventDefault(); input.blur(); $('#bottle').scrollIntoView(); });
$('#rename').addEventListener('click', () => { scrollTo({ top: 0 }); input.focus({ preventScroll: true }); input.select(); });
if (!stage) { // no WebGL: a still bottle, and the page colour still follows the scents
  $('#save').hidden = true;
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && scent(e.target.id)), { rootMargin: '-50% 0px' });
  KEYS.forEach((k) => io.observe(document.getElementById(k)));
}
$('#save').addEventListener('click', async (e) => {
  const b = e.currentTarget, blob = await stage.save();
  if (!blob) { b.textContent = 'ذخیره نشد'; return; }
  const url = URL.createObjectURL(blob); Object.assign(document.createElement('a'), { href: url, download: 'azira-bottle.jpg' }).click();
  b.textContent = 'ذخیره شد'; setTimeout(() => { URL.revokeObjectURL(url); b.textContent = 'ذخیرهٔ تصویر'; }, 2500);
});

{
  const md = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Tehran' });
  for (let d = 1; d <= 120; d++) {
    const p = Object.fromEntries(md.formatToParts(new Date(Date.now() + d * 864e5)).map((x) => [x.type, x.value]));
    if (p.month === '1' && p.day === '1') { $('#days').innerHTML = `<b>${fa(d)} روز</b>تا نوروز ${plain(jalaliYear() + 1)}`; $('#days').hidden = false; break; }
  }
}

/* prices and contact come from the admin panel */
let packs = null;
function estimate() {
  const p = packs && packs[form.pack.value], n = Number(latin(form.qty.value)), out = [];
  if (p && p.min_qty) out.push(`حداقل ${fa(p.min_qty)} عدد`); if (p && p.price && n > 0) out.push(`برآورد: ${fa(p.price * n)} تومان`);
  $('#est').textContent = out.join('؛ '); $('#est').hidden = !out.length;
}
api('/catalog').then(({ packs: list, contact }) => {
  packs = list;
  for (const [k, p] of Object.entries(list)) { const el = $(`[data-price="${k}"]`); if (el && (p.price || p.min_qty)) el.textContent = [p.price ? `هر عدد ${fa(p.price)} تومان` : 'قیمت در پیش‌فاکتور', p.min_qty && `از ${fa(p.min_qty)} عدد`].filter(Boolean).join('، '); }
  const li = [];
  if (contact.phone) li.push(`<li><a class="link" href="tel:${esc(latin(contact.phone).replace(/[^\d+]/g, ''))}">${esc(contact.phone)}</a></li>`);
  if (contact.email) li.push(`<li><a class="link" href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>`);
  if (contact.address) li.push(`<li><span class="link">${esc(contact.address)}</span></li>`);
  $('#contacts').insertAdjacentHTML('beforeend', li.join('')); estimate();
}).catch(() => {});
form.pack.addEventListener('change', estimate); form.qty.addEventListener('input', estimate);
document.querySelectorAll('[data-pack]').forEach((a) => a.addEventListener('click', () => { form.pack.value = a.dataset.pack; estimate(); }));

/* request */
const read = () => ({ ...Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()])), engraving: form.engraving.checked, sample: form.sample.checked });
function check(d) {
  const e = {}, n = Number(latin(d.qty)), phone = latin(d.phone).replace(/[\s\-()]/g, '').replace(/^(\+98|0098)/, '0');
  if (!Number.isInteger(n) || n < 1 || n > 100000) e.qty = 'تعداد را با عدد بنویسید؛ مثلاً ۱۰۰.';
  if (d.org.length < 2) e.org = 'نام سازمان را بنویسید.';
  if (d.contact.length < 2) e.contact = 'نام خودتان را بنویسید.';
  if (!/^0[1-9]\d{9}$/.test(phone)) e.phone = 'شماره را با کد شهر یا به شکل ۰۹۱۲۱۲۳۴۵۶۷ بنویسید.';
  return { e, body: { ...d, qty: n, phone, scent: d.scent || 'undecided', edition: 'color' } };
}
function errors(e) {
  form.querySelectorAll('.err').forEach((p) => { const k = p.id.slice(2); p.textContent = e[k] || ''; form[k].setAttribute('aria-invalid', Boolean(e[k])); });
  const first = [...form.elements].find((x) => e[x.name]); if (first) first.focus();
}
form.addEventListener('input', (e) => { const p = $(`#e-${e.target.name}`); if (p && p.textContent) { p.textContent = ''; e.target.removeAttribute('aria-invalid'); } });
form.addEventListener('submit', async (ev) => {
  ev.preventDefault(); const { e, body } = check(read()), fail = $('#fail'), send = $('#send'); fail.hidden = true; errors(e); if (Object.keys(e).length) return;
  send.disabled = true; send.textContent = 'در حال ثبت…';
  try {
    const { code } = await api('/requests', { method: 'POST', body }), done = $('#done');
    done.innerHTML = `<h2>درخواستتان ثبت شد</h2><p class="code">${esc(code)}</p><p class="lead">این کد پیگیری شماست. با همین کد و چهار رقم آخر شماره‌تان وضعیت درخواست را می‌بینید.</p><div class="acts"><button class="btn" type="button">کپی کد</button><a class="btn line" href="track.html#${esc(code)}">پیگیری درخواست</a></div>`;
    $('button', done).addEventListener('click', async (c) => { const b = c.currentTarget; b.textContent = (await copy(code)) ? 'کپی شد' : 'کپی نشد؛ یادداشتش کنید'; });
    form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); $('#ask').scrollIntoView();
  } catch (err) {
    errors(err.fields || {}); fail.hidden = false;
    fail.textContent = err.message + (err.status === 0 ? ' ثبت درخواست تأیید نشد، ولی نوشته‌هایتان همین‌جا مانده است. اتصال یا فیلترشکن را عوض کنید و دوباره بزنید.' : '');
  } finally { send.disabled = false; send.textContent = 'ثبت درخواست'; }
});
