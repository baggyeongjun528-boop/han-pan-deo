// 무게·반복 입력판. 기구마다 그림과 버튼이 다르다.
import { exOf } from '../store.js';
import { TYPES, KETTLEBELLS } from '../exercises.js';
import { stepWeight } from '../logic.js';
import { app, on, sheet, esc, icon, fmt } from '../ui.js';
import { gearArt } from '../gear.js';
import { cur, persist, markDone, hasLoad, loadText, repUnit } from './workout.js';

let p = null;

export function openPad(i, j, field) {
  const item = cur().items[i], ex = exOf(item.ex), s = item.sets[j];
  p = { i, j, item, ex, s, field, buf: null, w0: s.w };
  p.sheet = sheet(html, { cls: 'padsheet', onClose: () => { p = null; persist(); app.render(); } });
}

const signed = ex => ex.type === 'bodyweight';
const LIMIT = { w: 1000, r: 999 };

function html() {
  const { ex, s, field, j } = p, load = hasLoad(ex);
  const shown = f => (p.field === f && p.buf != null ? p.buf.replace('-', '−') || '0' : f === 'w' ? (s.w == null ? '–' : loadText(ex, s.w)) : s.r ?? '–');
  const unit = f => (f === 'w' ? (ex.type === 'band' || (ex.type === 'bodyweight' && !s.w && p.buf == null) ? '' : TYPES[ex.type].unit) : repUnit(ex));
  const g = field === 'w' ? gearArt(ex, s.w) : null;
  const tab = f => `<button class="big" data-act="pad-f" data-f="${f}" aria-pressed="${field === f}"><small>${f === 'w' ? '무게' : ex.type === 'time' ? '시간' : '반복'}</small><b>${shown(f)}</b><i>${unit(f)}</i></button>`;
  const step = field === 'w' ? (ex.type === 'kettlebell' || ex.type === 'band' ? '' : fmt(ex.inc)) : ex.type === 'time' ? '5' : '1';
  const chips = field === 'w' && ex.type === 'kettlebell' ? KETTLEBELLS : field === 'w' && ex.type === 'band' ? [1, 2, 3, 4, 5, 6] : null;
  const keys = chips
    ? `<div class="chips grid">${chips.map(v => `<button data-act="pad-set" data-v="${v}" aria-pressed="${s.w === v}">${v}</button>`).join('')}</div>`
    : `<div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-act="key" data-v="${k}">${k}</button>`).join('')}
        ${field === 'w' ? (signed(ex) ? '<button data-act="key" data-v="±" aria-label="보조와 추가 바꾸기">±</button>' : '<button data-act="key" data-v=".">.</button>') : '<span></span>'}
        <button data-act="key" data-v="0">0</button><button data-act="key" data-v="back" aria-label="지우기">${icon('back')}</button></div>`;
  return `<header class="sheet-head"><h2 tabindex="-1" autofocus>${esc(ex.name)} <small>${j + 1}번째 세트</small></h2><button class="ic" data-act="close" aria-label="닫기">${icon('x')}</button></header>
    <div class="bigs">${load ? tab('w') : ''}${tab('r')}</div>
    ${g ? `${g.art}<p class="gear-note ${g.warn ? 'warn' : ''}">${esc(g.note)}</p>` : ''}
    <div class="steps"><button data-act="pad-step" data-v="-1" aria-label="줄이기">${icon('minus')}${step}</button><button data-act="pad-step" data-v="1" aria-label="늘리기">${icon('plus')}${step}</button></div>
    ${keys}
    <button class="btn wide" data-act="pad-ok">${field === 'w' ? '반복 입력' : s.done ? '확인' : '세트 완료'}</button>`;
}

// 같은 무게로 계획된 다음 세트들도 함께 바꾼다
function setW(v) {
  const before = p.s.w;
  p.s.w = v;
  p.item.sets.forEach((x, k) => { if (k > p.j && !x.done && !x.warm && !p.s.warm && x.w === before) x.w = v; });
}
function apply(v) { if (p.field === 'w') setW(v); else p.s.r = v; }

on('pad-f', el => { p.field = el.dataset.f; p.buf = null; p.sheet.paint(); });
on('pad-set', el => { setW(+el.dataset.v); p.sheet.paint(); });
on('pad-step', el => {
  const dir = +el.dataset.v, { ex, s } = p;
  p.buf = null;
  if (p.field === 'w') setW(stepWeight(ex, s.w ?? 0, dir));
  else { const by = ex.type === 'time' ? 5 : 1; s.r = Math.max(1, Math.min(LIMIT.r, (s.r ?? 0) + dir * by)); }
  p.sheet.paint();
});
function key(k) {
  const isW = p.field === 'w';
  // 첫 입력은 기존 값을 대신한다
  let b = p.buf ?? (k === 'back' || k === '±' ? String((isW ? p.s.w : p.s.r) ?? '') : '');
  if (k === 'back') b = b.slice(0, -1);
  else if (k === '±') b = b.startsWith('-') ? b.slice(1) : `-${b === '0' ? '' : b}`;
  else if (k === '.') { if (b.includes('.')) return; b = (b || '0') + '.'; }
  else {
    if (/\.\d\d$/.test(b)) return;
    b = (b === '0' ? '' : b === '-0' ? '-' : b) + k;
  }
  const v = Number(b === '' || b === '-' ? 0 : b);
  if (!Number.isFinite(v) || Math.abs(v) > LIMIT[p.field]) return;
  p.buf = b;
  apply(isW ? v : v || null);
  p.sheet.paint();
}
on('key', el => key(el.dataset.v));
on('pad-ok', () => {
  if (p.field === 'w') { p.field = 'r'; p.buf = null; return p.sheet.paint(); }
  const { i, j, s, sheet: sh } = p;
  if (!(s.r > 0)) return;
  if (hasLoad(p.ex) && s.w == null) { p.field = 'w'; p.buf = null; return p.sheet.paint(); }
  if (!s.done) markDone(i, j);
  sh.close();
});
document.addEventListener('keydown', e => {
  if (!p || e.ctrlKey || e.metaKey) return;
  if (p.field === 'w' && ['kettlebell', 'band'].includes(p.ex.type)) return;
  if (/^\d$/.test(e.key) || (e.key === '.' && p.field === 'w')) { e.preventDefault(); key(e.key); }
  else if (e.key === 'Backspace') { e.preventDefault(); key('back'); }
  else if (e.key === '-' && p.field === 'w' && signed(p.ex)) { e.preventDefault(); key('±'); }
});
