import { $, fa, latin } from '../assets/js/util.js';
import { banner } from './hero.js';
import { GENDERS, TYPES, cards, products, toast } from './core.js';

const q = $('#q'), grid = $('#grid'), url = new URLSearchParams(location.search), state = { g: url.get('g') || '', f: url.get('f') || '', q: url.get('q') || '' };
q.value = state.q; let all = [];
const norm = (s) => latin(String(s)).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\s’'-]+/g, '');
const ALIAS = { delina: 'دلینا پارفومز د مارلی', aventus: 'اونتوس کرید', baccarat: 'باکارات روژ باکارا', bleu: 'بلو چنل شنل', coco: 'کوکو چنل شنل مادمازل', sauvage: 'ساواج دیور سواج', libre: 'لیبره لیبر ایوسن لورن', tobacco: 'توباکو تامفورد', opium: 'بلک اپیوم اوپیوم ایوسن لورن', terre: 'تق تره هرمس', oudwood: 'عود وود تامفورد', layton: 'لیتون مارلی' };
function match(p) {
  if (state.g && p.gender !== state.g) return false; if (state.f && p.family !== state.f) return false;
  const text = norm([p.name, p.latin, p.brand, p.top, p.heart, p.base, GENDERS[p.gender], TYPES[p.family], ALIAS[p.slug] || ''].join(' '));
  return state.q.trim().split(/\s+/).every((x) => text.includes(norm(x)));
}
function draw() {
  const list = all.filter(match); cards(grid, list);
  $('#none').hidden = list.length > 0 || !all.length; $('#found').textContent = all.length ? `${fa(list.length)} عطر` : '';
  document.querySelectorAll('[data-f] button').forEach((b) => b.setAttribute('aria-pressed', state[b.parentNode.dataset.f] === b.dataset.v));
  const s = new URLSearchParams(); ['g', 'f', 'q'].forEach((k) => state[k] && s.set(k, state[k])); const t = s.toString();
  history.replaceState(null, '', location.pathname + (t ? `?${t}` : '') + location.hash);
}
document.querySelectorAll('[data-f]').forEach((box) => box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const k = box.dataset.f; state[k] = state[k] === b.dataset.v ? '' : b.dataset.v; draw(); }));
const toList = () => $('#products').scrollIntoView();
q.addEventListener('input', () => { state.q = q.value; draw(); });
$('.find').addEventListener('submit', (e) => { e.preventDefault(); q.blur(); toList(); });
$('#clear').addEventListener('click', () => { state.g = state.f = state.q = q.value = ''; draw(); });
$('#orgGo').addEventListener('click', () => { try { sessionStorage.setItem('azira-shop-kind', 'org'); } catch (e) { /* the choice is also in the cart */ } toList(); toast('عطرها را انتخاب کنید؛ تعداد را در سبد می‌نویسید.'); });
products((list) => { all = list; banner(list); draw(); if (state.q || state.g || state.f) toList(); }).then(() => { if (!all.length) { $('#none').hidden = false; $('#none p').textContent = 'فهرست عطرها نیامد. صفحه را دوباره باز کنید.'; } });
