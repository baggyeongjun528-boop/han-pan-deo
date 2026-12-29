// 오늘 탭: 루틴 고르기와 운동 기록
import { S, save, putSession, dropSessions, exOf, newId } from '../store.js';
import { MUSCLES, TYPES } from '../exercises.js';
import {
  historyOf, suggest, planSets, isRecord, isWeighted, e1rm, muscleFatigue, muscleVolume, levelOf, sessionStats, sessionRecords,
  workSets, VOLUME_STEPS, RECOVERED,
} from '../logic.js';
import { app, on, onInput, esc, fmt, icon, sheet, sheetHead, ask, toast, topSheet, clock, restText, agoText, josa, dayKey } from '../ui.js';
import { bodySvg } from '../body.js';
import { startRest, stopRest, unlockSound, openTimer } from '../timer.js';
import { pickExercise } from './picker.js';
import { openPad } from './pad.js';
import { openExercise, openExerciseSettings } from './exercise.js';

export const cur = () => S.edit ?? S.active;
export const persist = () => { if (!S.edit) save('active'); };
export const pastOf = exId => { const c = cur(); return historyOf(exId, S.sessions.filter(s => s.id !== c?.id), c?.start ?? Infinity); };

// ─── 표시 서식 ──────────────────────────────────────────
export const hasLoad = ex => ex.type !== 'time' || !!ex.loadable;
export function loadText(ex, w) {
  if (w == null) return '무게';
  if (ex.type === 'band') return `${w}단계`;
  if (ex.type === 'bodyweight' || ex.type === 'time') return w ? `${w > 0 ? '+' : ''}${fmt(w)}` : ex.type === 'time' ? '+0' : '맨몸';
  return fmt(w);
}
export const repUnit = ex => (ex.type === 'time' ? '초' : '회');
export function setText(ex, s) {
  const reps = `${s.r}${repUnit(ex)}`;
  if (!hasLoad(ex) || ((ex.type === 'bodyweight' || ex.type === 'time') && !s.w)) return reps;
  return `${loadText(ex, s.w)}${ex.type === 'band' ? '' : 'kg'} × ${reps}`;
}

const WHY = {
  first: s => (s.w == null ? '첫 기록이에요. 가볍게 시작해 보세요' : s.tooHeavy ? '빈 봉이나 가장 가벼운 무게도 버거울 수 있어요. 덤벨이나 머신으로 시작해도 좋아요' : '내 몸에 맞춘 시작 무게예요. 가벼우면 다음 세트에 올리세요'),
  up: () => '지난번 모든 세트가 목표에 닿아 무게를 올려요',
  reps: () => '같은 무게로 세트마다 조금 더',
  beyond: () => '목표 상한을 넘겼어요. 더 늘리거나 어려운 동작으로 바꿔 보세요',
  deload: () => '3번 연속 제자리예요. 약 10% 낮춰 다시 쌓아요',
};
const WHY_ICON = { up: 'up', reps: 'up', beyond: 'up', deload: 'down', first: 'today' };
export function adviceHtml(ex, past) {
  const s = suggest(ex, past, S.profile);
  const target = s.w == null && hasLoad(ex) && ex.type !== 'bodyweight' ? `${ex.lo}~${ex.hi}회` : setText(ex, { w: s.w ?? 0, r: s.reps[0] });
  const verb = s.kind === 'first' && s.w == null ? '되는 무게 찾기' : '';
  return `<p class="advice ${s.kind}">${icon(WHY_ICON[s.kind])}<span><b>${target} ${verb}</b> ${WHY[s.kind](s)}</span></p>`;
}

// ─── 루틴 고르기 ────────────────────────────────────────
const usable = r => r.items.every(i => { const e = exOf(i.ex); return e && S.settings.gear.includes(e.type); });
const lastDone = r => S.sessions.find(s => s.routine === r.id)?.start ?? 0;

function rankRoutines() {
  const fat = muscleFatigue(S.sessions, exOf, Date.now());
  return S.routines.map(r => {
    const ms = [...new Set(r.items.flatMap(i => exOf(i.ex)?.primary ?? []))];
    const pct = ms.length ? ms.reduce((a, m) => a + fat[m].pct, 0) / ms.length : 100;
    return { r, ms, pct, tired: ms.filter(m => fat[m].pct >= RECOVERED), ok: usable(r) && r.items.length > 0, last: lastDone(r) };
  }).sort((a, b) => b.ok - a.ok || Math.round(a.pct / 5) - Math.round(b.pct / 5) || a.last - b.last);
}

const names = (ids, max = 3) => ids.slice(0, max).map(m => MUSCLES[m].name).join(', ') + (ids.length > max ? ` 외 ${ids.length - max}곳` : '');

function pickHtml() {
  const ranked = rankRoutines();
  const [top, ...rest] = ranked;
  const hero = top?.ok ? `<section class="hero">
      <div class="hero-t"><p>${top.pct < RECOVERED ? '지금 가장 회복된 루틴' : '그나마 덜 지친 루틴'}</p><h2>${esc(top.r.name)}</h2>
      <p>${names(top.ms)}<br>${top.r.items.length}종목 · ${top.r.items.reduce((a, i) => a + i.sets, 0)}세트${top.last ? `<br>${agoText(top.last)}에 했어요` : ''}</p>
      <button class="btn white" data-act="start" data-id="${esc(top.r.id)}">시작하기</button></div>
      <div class="hero-b">${['front', 'back'].map(v => bodySvg(v, { profile: S.profile, levels: Object.fromEntries(top.ms.map(m => [m, 5])) })).join('')}</div>
    </section>` : '';
  const rows = (top?.ok ? rest : ranked).map(({ r, ms, ok, last, tired }) => `<li><button class="row" data-act="start" data-id="${esc(r.id)}" ${r.items.length ? '' : 'disabled'}>
      <span><b>${esc(r.name)}</b><small>${!r.items.length ? '종목이 없어요' : !ok ? '없는 기구가 들어 있어요' : tired.length ? `${names(tired, 2)} 아직 회복 중` : names(ms)}</small></span><em>${last ? agoText(last) : ''}</em></button>
      <button class="ic" data-act="routine-edit" data-id="${esc(r.id)}" aria-label="${esc(r.name)} 루틴 수정">${icon('dots')}</button></li>`).join('');
  return `<header class="top"><h1>오늘 운동</h1>${top?.ok ? `<button class="ic" data-act="routine-edit" data-id="${esc(top.r.id)}" aria-label="${esc(top.r.name)} 루틴 수정">${icon('dots')}</button>` : ''}<button class="ic" data-act="settings" aria-label="설정">${icon('gear')}</button></header>
    ${hero}
    <section class="pad-x"><ul class="list">${rows}</ul>
    <div class="btns"><button class="btn ghost" data-act="start">빈 운동 시작</button><button class="btn ghost" data-act="routine-new">루틴 만들기</button></div>
    ${S.sessions.length ? '' : `<p class="note">기록이 쌓이면 회복된 부위에 맞춰 루틴을 골라 드려요. 먼저 어떤 모습인지 보고 싶다면 <button class="link" data-act="sample">예시 기록으로 둘러보기</button></p>`}</section>`;
}

// ─── 운동 기록 화면 ─────────────────────────────────────
function itemHtml(item, i, editing) {
  const ex = exOf(item.ex);
  if (!ex) return '';
  const past = pastOf(item.ex), prev = past[0]?.sets ?? [];
  let n = 0;
  const best = item.sets.filter(s => s.done && !s.warm).map(s => (isWeighted(ex) ? e1rm(s.w, s.r) : null)).filter(Boolean);
  const load = hasLoad(ex);
  const rows = item.sets.map((s, j) => {
    const label = s.warm ? '준비' : ++n;
    const before = s.warm ? null : prev[n - 1];
    const rec = s.done && isRecord(ex, s, past);
    return `<div class="set ${s.done ? 'done' : ''} ${load ? '' : 'noload'}">
      <button class="no" data-act="set-menu" data-i="${i}" data-j="${j}" aria-label="${label}${s.warm ? '' : '세트'} 메뉴">${label}</button>
      <span class="prev">${rec ? '<strong class="rec">신기록</strong>' : before ? setText(ex, before) : '–'}</span>
      ${load ? `<button class="val ${s.w == null ? 'empty' : ''}" data-act="pad" data-i="${i}" data-j="${j}" data-f="w" aria-label="무게 ${loadText(ex, s.w)}">${loadText(ex, s.w)}</button>` : ''}
      <button class="val" data-act="pad" data-i="${i}" data-j="${j}" data-f="r" aria-label="${ex.type === 'time' ? '시간' : '반복'} ${s.r ?? ''}">${s.r ?? ''}</button>
      <button class="chk" data-act="check" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="${label}${s.warm ? '' : '세트'} 완료">${icon('check')}</button></div>`;
  }).join('');
  return `<section class="item"><header><button class="ex-name" data-act="ex-open" data-id="${esc(ex.id)}"><b>${esc(ex.name)}</b><small>${TYPES[ex.type].name}${load ? ` · ${TYPES[ex.type].how}` : ''}</small></button>
      <button class="ic" data-act="item-menu" data-i="${i}" aria-label="${esc(ex.name)} 메뉴">${icon('dots')}</button></header>
    ${editing ? '' : adviceHtml(ex, past)}
    ${item.note ? `<p class="memo">${esc(item.note)}</p>` : ''}
    <div class="set head ${load ? '' : 'noload'}"><span>세트</span><span class="prev">지난번</span>${load ? `<span>${ex.type === 'band' ? '세기' : ex.type === 'bodyweight' || ex.type === 'time' ? '+kg' : 'kg'}</span>` : ''}<span>${repUnit(ex)}</span><span></span></div>
    ${rows}
    <footer><button class="link" data-act="set-add" data-i="${i}">${icon('plus')}세트 추가</button>${best.length ? `<span>추정 1RM <b>${fmt(Math.max(...best), 1)}kg</b></span>` : ''}</footer></section>`;
}

export function sessionHtml() {
  const s = cur(), editing = !!S.edit;
  const total = s.items.reduce((a, i) => a + i.sets.length, 0), done = s.items.reduce((a, i) => a + i.sets.filter(x => x.done).length, 0);
  const head = editing
    ? `<header class="top bar"><button class="ic" data-act="edit-cancel" aria-label="취소">${icon('x')}</button><div><h1>기록 수정</h1></div><button class="btn sm" data-act="edit-save">저장</button></header>
       <div class="pad-x fields two"><label>이름<input type="text" id="edit-name" data-in="edit-name" maxlength="40" value="${esc(s.name)}"></label><label>날짜<input type="date" id="edit-date" data-in="edit-date" data-on="change" max="${dayKey(Date.now())}" value="${dayKey(s.start)}"></label></div>`
    : `<header class="top bar"><div><h1>${esc(s.name)}</h1><p><span data-elapsed></span> · ${done}/${total}세트</p></div><button class="ic" data-act="rest-open2" aria-label="휴식 타이머">${icon('timer')}</button><button class="btn sm" data-act="finish">끝내기</button><i class="prog" style="width:${total ? (done / total) * 100 : 0}%"></i></header>`;
  return `${head}${s.items.map((it, i) => itemHtml(it, i, editing)).join('') || '<p class="empty">아직 종목이 없어요. 첫 종목을 골라 주세요.</p>'}
    <div class="pad-x btns"><button class="btn ${s.items.length ? 'ghost' : ''}" data-act="item-add">종목 추가</button>${editing ? '' : '<button class="btn ghost" data-act="discard">운동 취소</button>'}</div>`;
}

export const workoutView = () => (S.active ? sessionHtml() : pickHtml());

// ─── 동작 ───────────────────────────────────────────────
const refresh = () => { persist(); app.render(); };
export const newItem = (ex, sets = 3) => ({ ex: ex.id, sets: planSets(ex, sets, pastOf(ex.id), S.profile) });

on('start', el => {
  unlockSound();
  const r = S.routines.find(x => x.id === el.dataset.id);
  S.active = { id: newId(), name: r?.name ?? '자유 운동', routine: r?.id, start: Date.now(), bw: S.profile?.weight, items: [] };
  S.active.items = (r?.items ?? []).filter(i => exOf(i.ex)).map(i => newItem(exOf(i.ex), i.sets));
  refresh();
  window.scrollTo(0, 0);
});

on('rest-open2', openTimer);
on('ex-open', el => openExercise(el.dataset.id));

on('item-add', async () => {
  const picked = await pickExercise({ multi: true, title: '종목 추가' });
  if (!picked.length || !cur()) return;
  cur().items.push(...picked.map(id => newItem(exOf(id))));
  refresh();
});

export function markDone(i, j) {
  const c = cur(), item = c.items[i], s = item.sets[j], ex = exOf(item.ex);
  s.done = true;
  if (S.edit) return;
  s.t = Date.now();
  const past = pastOf(item.ex);
  if (isRecord(ex, s, past) && !item.sets.some((x, k) => k !== j && x.done && isRecord(ex, x, past))) toast(`${ex.name} 신기록 ${setText(ex, s)}`);
  const left = c.items.some(it => it.sets.some(x => !x.done));
  if (!left) stopRest();
  else if (S.settings.autoRest && ex.rest > 0) {
    const next = item.sets.findIndex(x => !x.done);
    const nextItem = c.items.find(it => it.sets.some(x => !x.done));
    startRest(ex.rest, next >= 0 ? `${ex.name} ${next + 1}번째 세트` : `다음은 ${exOf(nextItem.ex)?.name ?? ''}`);
  }
}

on('check', el => {
  const i = +el.dataset.i, j = +el.dataset.j, item = cur().items[i], s = item.sets[j], ex = exOf(item.ex);
  unlockSound();
  if (s.done) { s.done = false; delete s.t; return refresh(); }
  if (hasLoad(ex) && s.w == null) return openPad(i, j, 'w');
  if (!(s.r > 0)) return openPad(i, j, 'r');
  markDone(i, j);
  refresh();
});
on('pad', el => openPad(+el.dataset.i, +el.dataset.j, el.dataset.f));

on('set-add', el => {
  const item = cur().items[+el.dataset.i], last = item.sets.at(-1), ex = exOf(item.ex);
  item.sets.push(last ? { w: last.w, r: last.r, done: false } : planSets(ex, 1, pastOf(ex.id), S.profile)[0]);
  refresh();
});

const menuBtn = (act, text, data = '', cls = '') => `<button class="menu ${cls}" data-act="${act}" ${data}>${text}</button>`;
on('set-menu', el => {
  const d = `data-i="${el.dataset.i}" data-j="${el.dataset.j}"`, s = cur().items[+el.dataset.i].sets[+el.dataset.j];
  sheet(() => `${sheetHead('세트')}${menuBtn('set-warm', s.warm ? '본 세트로 바꾸기' : '준비 운동 세트로 바꾸기', d)}${menuBtn('set-del', '세트 삭제', d, 'red')}<p class="note">준비 운동 세트는 볼륨, 1RM, 다음 목표 계산에서 빠져요.</p>`, { cls: 'small' });
});
on('set-warm', el => { const s = cur().items[+el.dataset.i].sets[+el.dataset.j]; s.warm = !s.warm; topSheet().close(); refresh(); });
on('set-del', el => {
  const c = cur(), sets = c.items[+el.dataset.i].sets, j = +el.dataset.j, [gone] = sets.splice(j, 1);
  topSheet().close(); refresh();
  toast('세트를 지웠어요', () => { sets.splice(j, 0, gone); refresh(); });
});

on('item-menu', el => {
  const i = +el.dataset.i, c = cur(), item = c.items[i], ex = exOf(item.ex), d = `data-i="${i}"`;
  sheet(() => `${sheetHead(ex.name)}
    ${menuBtn('item-swap', '같은 부위의 다른 기구로 바꾸기', d)}
    ${menuBtn('ex-set', `목표·증량·휴식 설정 <small>${ex.lo}~${ex.hi}${repUnit(ex)} · ${restText(ex.rest)}</small>`, `data-id="${esc(ex.id)}"`)}
    ${i > 0 ? menuBtn('item-move', '위로 옮기기', `${d} data-v="-1"`) : ''}${i < c.items.length - 1 ? menuBtn('item-move', '아래로 옮기기', `${d} data-v="1"`) : ''}
    <label class="field">메모<textarea id="item-note" data-in="item-note" ${d} rows="2" maxlength="300" placeholder="그립, 의자 높이, 느낌">${esc(item.note)}</textarea></label>
    ${menuBtn('item-del', '종목 빼기', d, 'red')}`, { onClose: refresh });
});
onInput('item-note', el => { cur().items[+el.dataset.i].note = el.value; persist(); });
on('ex-set', el => { topSheet()?.close(); openExerciseSettings(el.dataset.id); });
on('item-move', el => { const a = cur().items, i = +el.dataset.i, to = i + +el.dataset.v; [a[i], a[to]] = [a[to], a[i]]; topSheet().close(); refresh(); });
on('item-del', el => {
  const a = cur().items, i = +el.dataset.i, [gone] = a.splice(i, 1);
  topSheet().close(); refresh();
  toast(`${josa(exOf(gone.ex).name, '을', '를')} 뺐어요`, () => { a.splice(i, 0, gone); refresh(); });
});
on('item-swap', async el => {
  const i = +el.dataset.i, item = cur().items[i], ex = exOf(item.ex);
  topSheet().close();
  const [id] = await pickExercise({ title: `${ex.name} 대신`, similar: ex });
  if (!id || !cur()) return;
  const done = item.sets.filter(s => s.done), next = newItem(exOf(id), Math.max(1, item.sets.length - done.length));
  // 이미 끝낸 세트가 있으면 남겨 두고 바로 뒤에 새 종목을 넣는다
  if (done.length) { item.sets = done; cur().items.splice(i + 1, 0, next); } else cur().items[i] = next;
  refresh();
});

on('discard', async () => {
  const s = S.active;
  if (s.items.some(i => i.sets.some(x => x.done)) && !(await ask({ title: '운동을 취소할까요?', body: '지금까지 체크한 세트가 저장되지 않아요.', yes: '취소하고 지우기', no: '계속 운동', danger: true }))) return;
  S.active = null; stopRest(); refresh();
  toast('운동을 취소했어요', () => { S.active = s; refresh(); });
});

on('finish', async () => {
  const s = S.active;
  const left = s.items.reduce((a, i) => a + i.sets.filter(x => !x.done).length, 0);
  const did = s.items.some(i => i.sets.some(x => x.done));
  if (!did) return toast('완료한 세트가 없어요. 세트 오른쪽 체크를 눌러 기록하세요');
  if (left && !(await ask({ title: '운동을 끝낼까요?', body: `체크하지 않은 ${left}세트는 저장되지 않아요.`, yes: '끝내기', no: '계속 운동' }))) return;
  const lastSet = Math.max(...s.items.flatMap(i => i.sets.map(x => x.t || 0)));
  const now = Date.now();
  // 끝내기를 잊었다면 마지막 세트 시각을 종료 시각으로 본다
  const end = lastSet && now - lastSet > 3600e3 ? lastSet : now;
  const out = { ...s, end, items: s.items.map(i => ({ ...i, sets: i.sets.filter(x => x.done) })).filter(i => i.sets.length) };
  S.active = null;
  stopRest();
  await putSession(out);
  refresh();
  openSummary(out, true);
});

export function openSummary(s, fresh = false) {
  const st = sessionStats(s, exOf), recs = sessionRecords(s, S.sessions, exOf);
  const vol = muscleVolume([s], exOf);
  // 한 번의 운동이라 주간 기준의 절반으로 색을 나눈다
  const levels = Object.fromEntries(Object.entries(vol).map(([m, v]) => [m, levelOf(v.sets, VOLUME_STEPS.map(x => x / 2))]));
  sheet(() => `${sheetHead(fresh ? '수고했어요' : s.name)}
    <p class="lead">${new Date(s.start).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })}${fresh ? ` · ${esc(s.name)}` : ''}</p>
    <div class="bodies short">${bodySvg('front', { levels, profile: S.profile })}${bodySvg('back', { levels, profile: S.profile })}</div>
    <dl class="nums"><div><dt>시간</dt><dd>${st.minutes}<small>분</small></dd></div><div><dt>본 세트</dt><dd>${st.sets}</dd></div><div><dt>총 볼륨</dt><dd>${fmt(st.volume, 0)}<small>kg</small></dd></div></dl>
    ${recs.length ? `<h3>신기록</h3><ul class="plain">${recs.map(r => `<li><b>${esc(r.ex.name)}</b><span>${setText(r.ex, r.set)}${isWeighted(r.ex) ? ` · 추정 1RM ${fmt(r.value, 1)}kg` : ''}</span></li>`).join('')}</ul>` : ''}
    <h3>세트 기록</h3><ul class="plain">${s.items.map(i => { const ex = exOf(i.ex); return ex ? `<li><b>${esc(ex.name)}</b><span>${i.sets.map(x => (x.warm ? '준비 ' : '') + setText(ex, x)).join('<br>')}</span>${i.note ? `<p class="memo">${esc(i.note)}</p>` : ''}</li>` : ''; }).join('')}</ul>
    ${fresh ? '<div class="btns"><button class="btn" data-act="close">확인</button></div>' : `<div class="btns"><button class="btn ghost" data-act="session-edit" data-id="${esc(s.id)}">수정</button><button class="btn ghost" data-act="session-routine" data-id="${esc(s.id)}">루틴으로 저장</button></div><button class="menu red" data-act="session-del" data-id="${esc(s.id)}">이 기록 삭제</button>`}`);
}
on('session-open', el => { const s = S.sessions.find(x => x.id === el.dataset.id); if (s) openSummary(s); });
on('session-del', el => {
  const s = S.sessions.find(x => x.id === el.dataset.id);
  topSheet().close(); dropSessions([s.id]); app.render();
  toast('기록을 지웠어요', () => { putSession(s); app.render(); });
});
on('session-routine', el => {
  const s = S.sessions.find(x => x.id === el.dataset.id);
  const r = { id: newId(), name: s.name, items: s.items.map(i => ({ ex: i.ex, sets: workSets(i).length || 1 })) };
  S.routines.push(r); save('routines'); topSheet().close(); app.render(); openRoutine(r.id);
});

// ─── 지난 기록 수정 ─────────────────────────────────────
on('session-edit', el => {
  topSheet().close();
  S.edit = structuredClone(S.sessions.find(x => x.id === el.dataset.id));
  app.render(); window.scrollTo(0, 0);
});
on('session-past', () => {
  const start = new Date(); start.setHours(12, 0, 0, 0);
  const t = Math.min(start.getTime(), Date.now() - 3600e3);
  S.edit = { id: newId(), name: '운동', start: t, end: t + 3600e3, bw: S.profile?.weight, items: [] };
  app.render(); window.scrollTo(0, 0);
});
onInput('edit-name', el => { S.edit.name = el.value; });
onInput('edit-date', el => {
  const [y, m, d] = el.value.split('-').map(Number);
  if (!y) return;
  const t = new Date(S.edit.start), len = S.edit.end - S.edit.start;
  t.setFullYear(y, m - 1, d);
  S.edit.start = t.getTime(); S.edit.end = S.edit.start + len;
});
on('edit-cancel', async () => {
  if (await ask({ title: '수정한 내용을 버릴까요?', yes: '버리기', no: '계속 수정', danger: true })) { S.edit = null; app.render(); }
});
on('edit-save', async () => {
  const s = S.edit;
  s.items = s.items.map(i => ({ ...i, sets: i.sets.filter(x => x.done && x.r > 0) })).filter(i => i.sets.length);
  if (!s.items.length) { app.render(); return toast('체크한 세트가 있어야 저장할 수 있어요'); }
  s.name = s.name.trim() || '운동';
  S.edit = null;
  await putSession(s); app.render(); toast('저장했어요');
});

// ─── 루틴 편집 ──────────────────────────────────────────
function openRoutine(id) {
  const r = S.routines.find(x => x.id === id);
  if (!r) return;
  const s = sheet(() => `${sheetHead('루틴 수정')}
    <label class="field">이름<input type="text" id="rt-name" data-in="rt-name" maxlength="40" value="${esc(r.name)}"></label>
    <ul class="list rt">${r.items.map((it, i) => { const ex = exOf(it.ex); return ex ? `<li><span class="grow"><b>${esc(ex.name)}</b><small>${TYPES[ex.type].name}</small></span>
      <span class="step"><button data-act="rt-sets" data-i="${i}" data-v="-1" aria-label="세트 줄이기">${icon('minus')}</button><b>${it.sets}세트</b><button data-act="rt-sets" data-i="${i}" data-v="1" aria-label="세트 늘리기">${icon('plus')}</button></span>
      <button class="ic" data-act="rt-up" data-i="${i}" aria-label="위로" ${i ? '' : 'disabled'}>${icon('up')}</button><button class="ic" data-act="rt-del" data-i="${i}" aria-label="빼기">${icon('x')}</button></li>` : ''; }).join('')}</ul>
    <div class="btns"><button class="btn ghost" data-act="rt-add">종목 추가</button><button class="btn" data-act="close">완료</button></div>
    <button class="menu red" data-act="rt-drop">루틴 삭제</button>`, { onClose: () => { r.name = r.name.trim() || '루틴'; save('routines'); app.render(); } });
  const upd = () => { save('routines'); s.paint(); };
  on('rt-sets', el => { const it = r.items[+el.dataset.i]; it.sets = Math.max(1, Math.min(12, it.sets + +el.dataset.v)); upd(); });
  on('rt-up', el => { const i = +el.dataset.i; [r.items[i - 1], r.items[i]] = [r.items[i], r.items[i - 1]]; upd(); });
  on('rt-del', el => { r.items.splice(+el.dataset.i, 1); upd(); });
  on('rt-add', async () => { r.items.push(...(await pickExercise({ multi: true, title: '종목 추가' })).map(ex => ({ ex, sets: 3 }))); upd(); });
  on('rt-drop', () => {
    const at = S.routines.indexOf(r);
    S.routines.splice(at, 1); s.close();
    toast('루틴을 지웠어요', () => { S.routines.splice(at, 0, r); save('routines'); app.render(); });
  });
  onInput('rt-name', el => { r.name = el.value; });
}
on('routine-edit', el => openRoutine(el.dataset.id));
on('routine-new', () => { const r = { id: newId(), name: '새 루틴', items: [] }; S.routines.push(r); save('routines'); openRoutine(r.id); });

export function tickElapsed() {
  const el = document.querySelector('[data-elapsed]');
  if (el && S.active) el.textContent = clock((Date.now() - S.active.start) / 1000);
}
