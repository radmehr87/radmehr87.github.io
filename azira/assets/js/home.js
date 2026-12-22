import { $, api, copy, esc, fa, jalaliYear, latin, plain } from './util.js';
import { sealSvg } from './seal.js';
import { startWood } from './wood.js';

const YEAR = jalaliYear();
const form = $('#askForm');

/* header */
const top = $('#top'), menu = $('.menu');
const shade = () => top.classList.toggle('solid', scrollY > 60);
addEventListener('scroll', shade, { passive: true }); shade();
const setMenu = (open) => { top.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
menu.addEventListener('click', () => setMenu(!top.classList.contains('open')));
$('#nav').addEventListener('click', () => setMenu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && top.classList.contains('open')) { setMenu(false); menu.focus(); } });

/* days to the next Nowruz: 1 Farvardin, found by walking the Persian calendar */
{
  const md = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Tehran' });
  for (let d = 1; d <= 120; d++) {
    const parts = Object.fromEntries(md.formatToParts(new Date(Date.now() + d * 864e5)).map((p) => [p.type, p.value]));
    if (parts.month === '1' && parts.day === '1') {
      $('#count').innerHTML = `<b>${fa(d)}</b> روز تا نوروز ${plain(YEAR + 1)}`; $('#count').hidden = false; break;
    }
  }
}

startWood($('#wood'), $('#rings'));

/* scents */
const SCENTS = {
  sedr: ['سرد، شفاف و بی‌پیرایه؛ مثل اولین نفس در جنگل یخ‌زده. برای جمعی با سلیقه‌های مختلف انتخاب امنی است.', 'سرو کوهی، ترنج', 'سدر، برگ بنفشه', 'خس‌خس، مشک'],
  gerdu: ['تیره و گرم، با دودی که از دور می‌آید. به هدیهٔ مدیران و شب‌های رسمی می‌خورد.', 'هل، فلفل سیاه', 'گردو، چرم', 'عود، کهربا'],
  sandal: ['نرم، روشن و صمیمی. عطری که به کسی تحمیل نمی‌شود و هر روز می‌شود زد.', 'انجیر، چای سفید', 'صندل، زنبق', 'مشک، وانیل'],
  balut: ['سبز و نمناک؛ بوی تنهٔ بلوط بعد از باران. برای کسانی که طبیعت را به شیرینی ترجیح می‌دهند.', 'ترنج، برگ خیس', 'خزهٔ بلوط، شمعدانی', 'خس‌خس، خاکِ باران‌خورده'],
};
let scent = 'sedr';
function showScent(k) {
  scent = k;
  const [text, a, b, c] = SCENTS[k];
  document.querySelectorAll('#names button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.k === k));
  document.querySelectorAll('#shot img').forEach((x) => { x.classList.toggle('on', x.dataset.k === k); x.setAttribute('aria-hidden', x.dataset.k !== k); });
  $('#about').innerHTML = `<p>${text}</p><dl><dt>آغاز</dt><dd>${a}</dd><dt>میانه</dt><dd>${b}</dd><dt>پایه</dt><dd>${c}</dd></dl>`;
}
$('#names').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) showScent(b.dataset.k); });
$('#pick').addEventListener('click', () => { form.scent.value = scent; });
showScent(scent);

/* ring seal */
const sName = $('#s-name'), sYear = $('#s-year');
const seal = { name: '', year: null };
function readYear(value) {
  const text = latin(value).trim();
  if (!text) return { year: null };
  const y = Number(text);
  if (/^(19|20)\d\d$/.test(text)) return { error: 'سال را شمسی بنویسید؛ مثلاً ۱۳۸۰.' };
  if (!/^\d{4}$/.test(text) || y < 1200 || y > YEAR) return { error: `سالی بین ۱۲۰۰ تا ${plain(YEAR)} بنویسید.` };
  return { year: y };
}
function drawSeal() {
  const { year, error } = readYear(sYear.value);
  const partial = latin(sYear.value).trim().length < 4;
  $('#s-err').textContent = error && !partial ? error : '';
  sYear.setAttribute('aria-invalid', Boolean(error && !partial));
  seal.name = sName.value.trim(); seal.year = year ?? null;
  const from = seal.year || 1380, rings = Math.max(1, YEAR - from), svg = sealSvg(seal.name, rings);
  $('#burn').innerHTML = `${svg}<strong>${esc(seal.name || 'نام سازمان شما')}</strong><span>${fa(rings)} حلقه، از سال ${plain(from)}</span>`;
  $('#paper').innerHTML = `با احترام،<br>${esc(seal.name || 'نام سازمان شما')}`;
  $('#mini').innerHTML = svg;
}
sName.addEventListener('input', drawSeal); sYear.addEventListener('input', drawSeal);
$('#sealForm').addEventListener('submit', (e) => e.preventDefault());
drawSeal();
$('#openBox').addEventListener('click', (e) => {
  const open = $('#box').classList.toggle('open');
  e.currentTarget.textContent = open ? 'بستن جعبه' : 'باز کردن جعبه';
  e.currentTarget.setAttribute('aria-pressed', open);
});
$('#saveSeal').addEventListener('click', () => {
  const rings = Math.max(1, YEAR - (seal.year || 1380));
  const url = URL.createObjectURL(new Blob([sealSvg(seal.name, rings).replace('currentColor"', '#2a1006"').replaceAll('currentColor', '#2a1006')], { type: 'image/svg+xml' }));
  Object.assign(document.createElement('a'), { href: url, download: 'azira-seal.svg' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
$('#useSeal').addEventListener('click', () => {
  if (seal.name) form.org.value = seal.name;
  if (seal.year) form.founded.value = plain(seal.year);
  form.engraving.checked = true;
});

/* catalog: prices and contact appear once they are set in the admin panel */
let packs = null;
function estimate() {
  const p = packs && packs[form.pack.value], n = Number(latin(form.qty.value)), box = $('#est'), out = [];
  if (p && p.min_qty) out.push(`حداقل ${fa(p.min_qty)} عدد`);
  if (p && p.price && n > 0) out.push(`برآورد: ${fa(p.price * n)} تومان`);
  box.textContent = out.join('؛ '); box.hidden = !out.length;
}
api('/catalog').then(({ packs: list, contact }) => {
  packs = list;
  for (const [k, p] of Object.entries(list)) {
    const el = $(`[data-price="${k}"]`);
    if (el && (p.price || p.min_qty)) el.innerHTML = `${p.price ? `هر عدد ${fa(p.price)} تومان` : 'قیمت در پیش‌فاکتور'}<small>${p.min_qty ? `حداقل سفارش ${fa(p.min_qty)} عدد` : 'مبلغ نهایی در پیش‌فاکتور'}</small>`;
  }
  if (Object.values(list).some((p) => p.price)) $('#faqPrice').closest('details').hidden = true;
  const items = [];
  if (contact.phone) items.push(`<li><a class="link" href="tel:${esc(latin(contact.phone).replace(/[^\d+]/g, ''))}">${esc(contact.phone)}</a></li>`);
  if (contact.email) items.push(`<li><a class="link" href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>`);
  if (contact.address) items.push(`<li class="link" style="text-decoration:none">${esc(contact.address)}</li>`);
  $('#contactList').insertAdjacentHTML('beforeend', items.join(''));
  estimate();
}).catch(() => {});
form.pack.addEventListener('change', estimate); form.qty.addEventListener('input', estimate);
document.querySelectorAll('[data-pack]').forEach((a) => a.addEventListener('click', () => { form.pack.value = a.dataset.pack; estimate(); }));

/* request form */
const DRAFT = 'azira-draft';
const boxes = ['engraving', 'sample'];
const read = () => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]).concat(boxes.map((k) => [k, form[k].checked])));
try {
  const d = JSON.parse(sessionStorage.getItem(DRAFT) || '{}');
  for (const [k, v] of Object.entries(d)) if (form[k]) boxes.includes(k) ? (form[k].checked = v) : (form[k].value = v);
} catch { /* a broken draft is ignored */ }
form.addEventListener('input', () => { try { sessionStorage.setItem(DRAFT, JSON.stringify(read())); } catch { /* storage may be off */ } });

function check(d) {
  const e = {};
  if (d.org.length < 2) e.org = 'نام سازمان را بنویسید.';
  if (d.contact.length < 2) e.contact = 'نام خودتان را بنویسید.';
  const n = Number(latin(d.qty));
  if (!Number.isInteger(n) || n < 1 || n > 100000) e.qty = 'تعداد را با عدد بنویسید؛ مثلاً ۱۰۰.';
  const y = readYear(d.founded); if (y.error) e.founded = y.error;
  const phone = latin(d.phone).replace(/[\s\-()]/g, '').replace(/^(\+98|0098)/, '0');
  if (!/^0[1-9]\d{9}$/.test(phone)) e.phone = 'شماره را با کد شهر یا به شکل ۰۹۱۲۱۲۳۴۵۶۷ بنویسید.';
  if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(d.email)) e.email = 'نشانی ایمیل کامل نیست.';
  return { e, body: { ...d, qty: n, founded: y.year ?? null, phone } };
}
function showErrors(e) {
  form.querySelectorAll('.err').forEach((p) => { const k = p.id.slice(2); p.textContent = e[k] || ''; form[k].setAttribute('aria-invalid', Boolean(e[k])); });
  const first = [...form.elements].find((x) => e[x.name]); if (first) first.focus();
}
form.addEventListener('input', (e) => { const p = $(`#e-${e.target.name}`); if (p && p.textContent) { p.textContent = ''; e.target.removeAttribute('aria-invalid'); } });
const optionText = (k) => form[k].selectedOptions[0].textContent;
const asText = (d) => [`درخواست پیش‌فاکتور آذیرا`, `سازمان: ${d.org}`, `رابط: ${d.contact}، ${d.phone}`, `پک: ${optionText('pack')}، رایحه: ${optionText('scent')}`, `تعداد: ${d.qty}، زمان: ${optionText('timing')}`,
  d.engraving && 'با نشان حلقه', d.sample && 'با نمونهٔ رایحه', d.email && `ایمیل: ${d.email}`, d.city && `شهر: ${d.city}`, d.founded && `سال تأسیس: ${d.founded}`, d.note && `توضیح: ${d.note}`].filter(Boolean).join('\n');

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const { e, body } = check(read()), fail = $('#fail'), send = $('#send');
  fail.hidden = true; showErrors(e);
  if (Object.keys(e).length) return;
  send.disabled = true; send.textContent = 'در حال ثبت…';
  try {
    const { code } = await api('/requests', { method: 'POST', body });
    try { sessionStorage.removeItem(DRAFT); } catch { /* ignore */ }
    const done = $('#done');
    done.innerHTML = `<h3>درخواست شما ثبت شد</h3><p class="code">${esc(code)}</p><p class="lead">این کد پیگیری شماست؛ آن را نگه دارید. با همین کد و چهار رقم آخر شماره‌تان وضعیت درخواست را می‌بینید.</p><div class="acts" style="margin-top:24px"><button class="btn" type="button" data-copy>کپی کد</button><a class="btn line" href="track.html#${esc(code)}">پیگیری درخواست</a></div>`;
    $('[data-copy]', done).addEventListener('click', async (c) => { const b = c.currentTarget; b.textContent = (await copy(code)) ? 'کپی شد' : 'کپی نشد؛ کد را یادداشت کنید'; });
    form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); $('#ask').scrollIntoView();
  } catch (err) {
    showErrors(err.fields || {});
    fail.hidden = false;
    fail.innerHTML = `<p>${esc(err.message)}${err.status === 0 ? ' ثبت درخواست تأیید نشد، ولی نوشته‌هایتان همین‌جا مانده است. اتصال یا فیلترشکن را عوض کنید و دوباره بزنید. برای اینکه متن از دست نرود، می‌توانید آن را کپی کنید.' : ''}</p>${err.status === 0 ? '<button class="link" type="button">کپی متن درخواست</button>' : ''}`;
    const b = $('button', fail); if (b) b.addEventListener('click', async () => { b.textContent = (await copy(asText(body))) ? 'متن کپی شد' : 'کپی نشد'; });
  } finally { send.disabled = false; send.textContent = 'ثبت درخواست'; }
});
