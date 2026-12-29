// 기록 탭: 달력과 일지, 종목별 성장
import { S, exOf } from '../store.js';
import { STANDARDS } from '../exercises.js';
import { historyOf, sessionBest, sessionStats, isWeighted } from '../logic.js';
import { app, on, seg, icon, esc, fmt, dateText, dayKey, agoText } from '../ui.js';
import { sessionHtml, repUnit } from './workout.js';
import { levelHtml } from './exercise.js';

const st = { tab: 'log', month: 0 };

function calendar() {
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + st.month, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
  const did = new Map(S.sessions.map(s => [dayKey(s.start), s.id])), today = dayKey(now);
  const list = S.sessions.filter(s => { const d = new Date(s.start); return d.getFullYear() === first.getFullYear() && d.getMonth() === first.getMonth(); });
  const cells = Array.from({ length: days }, (_, i) => {
    const k = dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1)), id = did.get(k), c = `${k === today ? 'today' : ''}`;
    return id ? `<button class="on ${c}" data-act="session-open" data-id="${esc(id)}" aria-label="${i + 1}일 운동 보기">${i + 1}</button>` : `<span class="${c}">${i + 1}</span>`;
  }).join('');
  return `<div class="weeknav"><button class="ic" data-act="log-month" data-v="-1" aria-label="이전 달">${icon('prev')}</button><b>${first.getFullYear()}년 ${first.getMonth() + 1}월</b><span>${list.length}회</span><button class="ic" data-act="log-month" data-v="1" aria-label="다음 달" ${st.month === 0 ? 'disabled' : ''}>${icon('next')}</button></div>
    <div class="cal">${['월', '화', '수', '목', '금', '토', '일'].map(d => `<small>${d}</small>`).join('')}${'<i></i>'.repeat(pad)}${cells}</div>
    <ul class="list">${list.map(s => { const x = sessionStats(s, exOf); return `<li><button class="row" data-act="session-open" data-id="${esc(s.id)}"><span><b>${esc(s.name)}${s.sample ? ' <small class="tag">예시</small>' : ''}</b><small>${dateText(s.start)} · ${x.minutes}분 · ${x.sets}세트</small></span><em>${fmt(x.volume, 0)}kg</em></button></li>`; }).join('')}</ul>
    ${list.length ? '' : '<p class="empty">이 달에는 기록이 없어요.</p>'}
    <button class="link" data-act="session-past">${icon('plus')}지난 운동 추가</button>`;
}

function growth() {
  const ids = [...new Set(S.sessions.flatMap(s => s.items.map(i => i.ex)))].filter(id => exOf(id));
  if (!ids.length) return '<p class="empty">운동을 기록하면 종목마다 추정 1RM이 어떻게 변하는지 볼 수 있어요.</p>';
  const rows = ids.map(id => {
    const ex = exOf(id), h = historyOf(id, S.sessions), vals = h.map(x => sessionBest(ex, x.sets)?.value).filter(v => v != null);
    return { ex, n: h.length, last: h[0]?.start, best: Math.max(...vals), diff: vals.length > 1 ? vals[0] - vals.at(-1) : null };
  }).filter(r => r.n && Number.isFinite(r.best)).sort((a, b) => b.n - a.n || b.last - a.last);
  const lifts = rows.filter(r => STANDARDS.m[r.ex.id]);
  return `${lifts.length ? `<h2 class="sec">체중 대비 근력 수준</h2>${S.profile ? lifts.map(r => `<button class="lift" data-act="ex-open" data-id="${r.ex.id}"><span><b>${esc(r.ex.name)}</b><em>${fmt(r.best, 1)}kg</em></span>${levelHtml(r.ex.id, r.best)}</button>`).join('') + '<p class="note">내 성별과 몸무게로 계산한 대략의 위치예요. 공개된 기준표마다 값이 조금씩 달라요.</p>' : '<p class="note">몸무게를 입력하면 체중 대비 수준을 보여 드려요. <button class="link" data-act="profile">내 몸 입력하기</button></p>'}` : ''}
    <h2 class="sec">종목별 최고 기록</h2><ul class="list">${rows.map(({ ex, n, last, best, diff }) => { const u = isWeighted(ex) ? 'kg' : repUnit(ex); return `<li><button class="row" data-act="ex-open" data-id="${esc(ex.id)}"><span><b>${esc(ex.name)}</b><small>${n}번 · ${agoText(last)}</small></span><em>${fmt(best, 1)}${u}${diff ? `<small class="${diff > 0 ? 'plus' : ''}">${diff > 0 ? '+' : ''}${fmt(diff, 1)}${u}</small>` : ''}</em></button></li>`; }).join('')}</ul>
    <p class="note">kg 종목은 추정 1RM, 맨몸·밴드·버티기는 최고 반복이나 시간이에요. 작은 숫자는 첫 기록과 가장 최근 기록의 차이예요.</p>`;
}

export const logView = () => (S.edit ? sessionHtml() : `<header class="top"><h1>기록</h1><button class="ic" data-act="settings" aria-label="설정">${icon('gear')}</button></header>
  <div class="pad-x">${seg('log-tab', [['log', '운동 일지'], ['grow', '성장']], st.tab, '기록 보기')}${st.tab === 'log' ? calendar() : growth()}</div>`);
on('log-tab', el => { st.tab = el.dataset.v; app.render(); });
on('log-month', el => { st.month = Math.min(0, st.month + +el.dataset.v); app.render(); });
