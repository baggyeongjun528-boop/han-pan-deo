// 화면 공통 도구: 이벤트 위임, 시트, 토스트, 서식
export const app = { render() {} };

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = (x, digits = 2) => Number(x).toLocaleString('ko-KR', { maximumFractionDigits: digits }).replace('-', '−');
export const clock = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const restText = sec => (sec % 60 ? (sec > 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`) : `${sec / 60}분`);
export const dateText = ts => new Date(ts).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
export const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function agoText(ts, now = Date.now()) {
  const day = t => new Date(t).setHours(0, 0, 0, 0);
  const n = Math.round((day(now) - day(ts)) / 864e5);
  return n <= 0 ? '오늘' : n === 1 ? '어제' : n < 14 ? `${n}일 전` : n < 60 ? `${Math.floor(n / 7)}주 전` : `${Math.floor(n / 30)}달 전`;
}
// 받침에 맞는 조사
export const josa = (word, a, b) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 ? a : b);
};

const ICONS = {
  today: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>',
  muscles: '<circle cx="12" cy="4.5" r="2.5"/><path d="M5 9.5c4-1.5 10-1.5 14 0M9 9v6l-1 7M15 9v6l1 7M9 15h6"/>',
  plates: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5"/>',
  log: '<path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-7"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  next: '<path d="M9 5l7 7-7 7"/>', prev: '<path d="M15 5l-7 7 7 7"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5"/>',
  back: '<path d="M9 7l-5 5 5 5M4 12h16"/>',
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// ─── 이벤트 위임 ─────────────────────────────────────────
const acts = {}, ins = {};
export const on = (name, fn) => { acts[name] = fn; };
export const onInput = (name, fn) => { ins[name] = fn; };

document.addEventListener('click', e => {
  const el = e.target.closest?.('[data-act]');
  if (el && !el.disabled) acts[el.dataset.act]?.(el, e);
});
document.addEventListener('keydown', e => {
  // SVG 근육은 버튼이 아니므로 키보드 동작을 직접 붙인다
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('path[data-act]')) {
    e.preventDefault();
    acts[e.target.dataset.act]?.(e.target, e);
  }
});
for (const type of ['input', 'change']) {
  document.addEventListener(type, e => {
    const el = e.target.closest?.('[data-in]');
    if (el && (el.dataset.on ?? 'input') === type) ins[el.dataset.in]?.(el, e);
  });
}

document.addEventListener('focusin', e => { if (e.target.matches('[data-select]')) requestAnimationFrame(() => e.target.select()); });

// 다시 그려도 키보드 초점과 스크롤을 유지한다
const keyOf = el => el.id || JSON.stringify({ ...el.dataset });
export function paint(root, html) {
  const f = document.activeElement;
  const key = f && root.contains(f) && f.matches('[data-act],[data-in]') ? keyOf(f) : null;
  const scrolls = [...root.querySelectorAll('[data-scroll]')].map(e => [e.dataset.scroll, e.scrollLeft, e.scrollTop]);
  root.innerHTML = html;
  for (const [k, l, t] of scrolls) {
    const e = root.querySelector(`[data-scroll="${k}"]`);
    if (e) { e.scrollLeft = l; e.scrollTop = t; }
  }
  if (key) [...root.querySelectorAll('[data-act],[data-in]')].find(e => keyOf(e) === key)?.focus({ preventScroll: true });
}

// ─── 시트 ───────────────────────────────────────────────
const stack = [];
export function sheet(render, { cls = '', onClose, locked = false } = {}) {
  const d = document.createElement('dialog');
  d.className = `sheet ${cls}`;
  const self = {
    el: d,
    paint: () => paint(d, `<div class="sheet-in" data-scroll="sheet">${render()}</div>`),
    close: () => finish(),
  };
  // close 이벤트는 늦게 올 수 있다. 바로 정리해야 이어서 연 시트의 상태를 건드리지 않는다.
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (d.open) d.close();
    stack.splice(stack.indexOf(self), 1);
    d.remove();
    onClose?.();
  };
  d.addEventListener('close', finish); // Esc와 안드로이드 뒤로 가기
  d.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
  let downOnBackdrop = false;
  d.addEventListener('pointerdown', e => { downOnBackdrop = e.target === d; });
  d.addEventListener('click', e => { if (e.target === d && downOnBackdrop && !locked) finish(); });
  document.body.append(d);
  stack.push(self);
  self.paint();
  d.showModal();
  return self;
}
export const topSheet = () => stack.at(-1);
export const repaintSheets = () => stack.forEach(s => s.paint());
on('close', () => topSheet()?.close());

export const sheetHead = (title, right = '') =>
  `<header class="sheet-head"><h2 tabindex="-1" autofocus>${esc(title)}</h2>${right}<button class="ic" data-act="close" aria-label="닫기">${icon('x')}</button></header>`;

export function ask({ title, body = '', yes, danger = false, no = '취소' }) {
  return new Promise(ok => {
    let answer = false;
    const s = sheet(() => `${sheetHead(title)}${body ? `<p class="lead">${esc(body)}</p>` : ''}
      <div class="btns"><button class="btn ghost" data-act="close">${esc(no)}</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${esc(yes)}</button></div>`,
    { cls: 'small', onClose: () => ok(answer) });
    s.el.querySelector('[data-yes]').addEventListener('click', () => { answer = true; s.close(); });
  });
}

let toastTimer, undoFn;
export function toast(text, undo, label = '되돌리기') {
  const t = document.getElementById('toast');
  undoFn = undo;
  t.innerHTML = `<span>${esc(text)}</span>${undo ? `<button data-act="undo">${esc(label)}</button>` : ''}`;
  if (t.matches(':popover-open')) t.hidePopover();
  t.showPopover(); // 열린 시트보다 위에 뜨도록 맨 위 레이어에 다시 올린다
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.matches(':popover-open') && t.hidePopover(), undo ? 6000 : 3200);
}
on('undo', () => { document.getElementById('toast').hidePopover(); undoFn?.(); undoFn = null; });

export const seg = (act, options, value, label) =>
  `<div class="seg" role="group" aria-label="${esc(label)}">${options.map(([v, t]) => `<button data-act="${act}" data-v="${esc(v)}" aria-pressed="${v === value}">${esc(t)}</button>`).join('')}</div>`;
