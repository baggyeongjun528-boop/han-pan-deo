// 종목 고르기와 직접 만들기
import { S, save, allExercises, newId } from '../store.js';
import { GROUPS, TYPES, MUSCLES, TYPE_DEFAULTS } from '../exercises.js';
import { on, onInput, sheet, sheetHead, esc, icon, toast } from '../ui.js';

let st = null;

export function pickExercise({ title, multi = false, similar = null }) {
  return new Promise(ok => {
    st = { q: '', group: null, type: null, sel: [], multi, similar };
    const mine = st;
    st.sheet = sheet(() => `${sheetHead(title)}
      <input type="search" id="pick-q" class="search" data-in="pick-q" placeholder="종목 이름 찾기" aria-label="종목 이름 찾기" value="${esc(mine.q)}" autocomplete="off">
      ${similar ? '' : `<div class="chips scroll" data-scroll="g">${Object.keys(GROUPS).map(g => chip('pick-g', g, g, mine.group === g)).join('')}</div>`}
      <div class="chips scroll" data-scroll="t">${Object.entries(TYPES).filter(([t]) => S.settings.gear.includes(t)).map(([t, v]) => chip('pick-t', t, v.name, mine.type === t)).join('')}</div>
      <div id="pick-list">${listHtml()}</div>
      ${multi ? `<div class="sticky"><button class="btn wide" data-act="pick-ok" ${mine.sel.length ? '' : 'disabled'}>${mine.sel.length ? `${mine.sel.length}개 추가` : '종목을 고르세요'}</button></div>` : ''}`,
    { cls: 'tall', onClose: () => { ok(mine.ok ?? []); if (st === mine) st = null; } });
  });
}

const chip = (act, v, text, on) => `<button data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${esc(text)}</button>`;

function listHtml() {
  const { q, group, type, sel, similar, multi } = st, words = q.trim().replace(/\s/g, '').toLowerCase();
  const used = new Map();
  S.sessions.slice(0, 40).forEach(s => s.items.forEach(i => used.set(i.ex, (used.get(i.ex) || 0) + 1)));
  const list = allExercises().filter(e => S.settings.gear.includes(e.type)
    && (!type || e.type === type) && (!group || e.primary.some(m => GROUPS[group].includes(m)))
    && (!similar || (e.id !== similar.id && e.primary.some(m => similar.primary.includes(m))))
    && (!words || e.name.replace(/\s/g, '').toLowerCase().includes(words)))
    .sort((a, b) => (used.get(b.id) || 0) - (used.get(a.id) || 0));
  return `<ul class="list">${list.map(e => `<li><button class="row" data-act="pick" data-id="${esc(e.id)}" ${multi ? `aria-pressed="${sel.includes(e.id)}"` : ''}><span><b>${esc(e.name)}</b><small>${TYPES[e.type].name} · ${e.primary.map(m => MUSCLES[m].name).join(', ')}</small></span>${multi ? `<i class="tick">${icon('check')}</i>` : ''}</button></li>`).join('')}</ul>
    ${list.length ? '' : '<p class="empty">맞는 종목이 없어요.</p>'}<button class="link" data-act="ex-new">${icon('plus')}종목 직접 만들기</button>`;
}

onInput('pick-q', el => { st.q = el.value; document.getElementById('pick-list').innerHTML = listHtml(); });
on('pick-g', el => { st.group = st.group === el.dataset.v ? null : el.dataset.v; st.sheet.paint(); });
on('pick-t', el => { st.type = st.type === el.dataset.v ? null : el.dataset.v; st.sheet.paint(); });
on('pick', el => {
  const id = el.dataset.id;
  if (!st.multi) { st.ok = [id]; return st.sheet.close(); }
  st.sel = st.sel.includes(id) ? st.sel.filter(x => x !== id) : [...st.sel, id];
  st.sheet.paint();
});
on('pick-ok', () => { st.ok = st.sel; st.sheet.close(); });

// ─── 직접 만들기 ────────────────────────────────────────
let mk = null;
on('ex-new', () => {
  mk = { name: st?.q.trim() || '', type: st?.type || 'machine', m: {} };
  mk.sheet = sheet(() => `${sheetHead('종목 만들기')}
    <label class="field">이름<input type="text" id="mk-name" data-in="mk-name" maxlength="40" value="${esc(mk.name)}" placeholder="예: 벨트 스쿼트"></label>
    <p class="label">기구</p><div class="chips">${Object.entries(TYPES).map(([t, v]) => chip('mk-t', t, v.name, mk.type === t)).join('')}</div>
    <p class="label">쓰는 근육 <small>한 번 누르면 주로 쓰는 근육, 두 번 누르면 보조 근육</small></p>
    <div class="chips">${Object.entries(MUSCLES).map(([m, v]) => `<button data-act="mk-m" data-v="${m}" class="${mk.m[m] === 2 ? 'half' : ''}" aria-pressed="${!!mk.m[m]}">${v.name}${mk.m[m] === 2 ? ' 보조' : ''}</button>`).join('')}</div>
    <div class="btns"><button class="btn" data-act="mk-ok">만들기</button></div>`, { onClose: () => { mk = null; } });
});
onInput('mk-name', el => { mk.name = el.value; });
on('mk-t', el => { mk.type = el.dataset.v; mk.sheet.paint(); });
on('mk-m', el => { const m = el.dataset.v; mk.m[m] = ((mk.m[m] || 0) + 1) % 3; mk.sheet.paint(); });
on('mk-ok', () => {
  const of = n => Object.keys(mk.m).filter(m => mk.m[m] === n);
  if (!mk.name.trim()) return toast('이름을 적어 주세요');
  if (!of(1).length) return toast('주로 쓰는 근육을 하나 이상 골라 주세요');
  const ex = { ...TYPE_DEFAULTS[mk.type], id: `c-${newId()}`, name: mk.name.trim(), type: mk.type, primary: of(1), secondary: of(2), custom: true, ...(mk.type === 'dumbbell' ? { pieces: 2 } : {}), ...(mk.type === 'bodyweight' ? { bw: 0.6, loadable: true } : {}) };
  S.custom.push(ex); save('custom');
  if (!S.settings.gear.includes(ex.type)) { S.settings.gear.push(ex.type); save('settings'); }
  mk.sheet.close();
  if (!st) return;
  if (st.multi) { st.sel.push(ex.id); st.q = ''; st.group = st.type = null; st.sheet.paint(); } else { st.ok = [ex.id]; st.sheet.close(); }
});
