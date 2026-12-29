// 종목 상세: 성장 그래프, 근력 수준, 반복별 예상 무게, 설정
import { S, save, exOf } from '../store.js';
import { MUSCLES, TYPES, LEVELS } from '../exercises.js';
import { historyOf, sessionBest, isWeighted, weightForReps, strengthLevel, usesPlates, barOf } from '../logic.js';
import { app, on, sheet, sheetHead, esc, fmt, dateText, icon, restText, toast, repaintSheets, topSheet } from '../ui.js';
import { setText, repUnit, adviceHtml } from './workout.js';

export function levelHtml(lift, oneRm) {
  const lv = strengthLevel(lift, oneRm, S.profile);
  if (!lv) return '';
  const [a, b, c, d] = lv.marks, max = d * 1.15;
  const pos = v => Math.min(100, (v / max) * 100);
  return `<div class="level"><p><b>${LEVELS[lv.level]}</b> 체중의 ${fmt(lv.ratio, 2)}배${lv.next ? ` · ${LEVELS[lv.level + 1]}까지 ${fmt(Math.max(0.1, lv.next - oneRm), 1)}kg` : ''}</p>
    <div class="track">${[a, b, c, d].map(m => `<i style="left:${pos(m)}%"></i>`).join('')}<b style="width:${pos(oneRm)}%"></b></div>
    <div class="marks">${[0, a, b, c, d].map((m, i) => `<span style="left:${pos(m)}%">${LEVELS[i]}</span>`).join('')}</div></div>`;
}

function chart(ex, pts) {
  const W = Math.min(520, window.innerWidth) - 40, H = 170, L = 38, R = 14, T = 22, B = 24;
  const vals = pts.map(p => p.v), lo = Math.min(...vals), hi = Math.max(...vals);
  const raw = Math.max((hi - lo) / 3, isWeighted(ex) ? 1 : 1), mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(k => k * mag).find(s => s >= raw);
  const y0 = Math.max(0, Math.floor(lo / step) * step), y1 = Math.max(y0 + step, Math.ceil(hi / step) * step);
  const t0 = pts[0].t, t1 = pts.at(-1).t;
  const x = t => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R), y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const ticks = []; for (let v = y0; v <= y1 + 1e-9; v += step) ticks.push(v);
  const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
  const data = pts.map(p => [+x(p.t).toFixed(1), +y(p.v).toFixed(1), `${dateText(p.t)} · ${fmt(p.v, 1)}${isWeighted(ex) ? 'kg' : repUnit(ex)} (${setText(ex, p.set)})`]);
  const last = data.at(-1);
  return `<p class="readout" id="readout">${esc(last[2])}</p>
    <svg class="chart" viewBox="0 0 ${W} ${H}" data-chart="${esc(JSON.stringify(data))}" role="img" aria-label="${isWeighted(ex) ? '추정 1RM' : '최고 기록'} 변화. ${esc(data[0][2])}부터 ${esc(last[2])}까지">
    ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v, 1)}</text>`).join('')}
    <text x="${L}" y="${H - 5}">${day(t0)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${day(t1)}</text>
    <path d="M${data.map(p => `${p[0]} ${p[1]}`).join('L')}" class="line"/>
    <line class="cross" x1="${last[0]}" x2="${last[0]}" y1="${T - 6}" y2="${H - B}"/><circle class="dot" cx="${last[0]}" cy="${last[1]}" r="5"/></svg>`;
}
for (const ev of ['pointermove', 'pointerdown']) {
  document.addEventListener(ev, e => {
    const svg = e.target.closest?.('[data-chart]');
    if (!svg) return;
    const box = svg.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * svg.viewBox.baseVal.width;
    const p = JSON.parse(svg.dataset.chart).reduce((a, b) => (Math.abs(b[0] - px) < Math.abs(a[0] - px) ? b : a));
    const c = svg.querySelector('.cross'), d = svg.querySelector('.dot');
    c.setAttribute('x1', p[0]); c.setAttribute('x2', p[0]); d.setAttribute('cx', p[0]); d.setAttribute('cy', p[1]);
    svg.parentElement.querySelector('.readout').textContent = p[2];
  });
}

export function openExercise(id) {
  sheet(() => {
    const ex = exOf(id), hist = historyOf(id, S.sessions);
    const pts = hist.map(h => ({ t: h.start, b: sessionBest(ex, h.sets) })).filter(p => p.b).map(p => ({ t: p.t, v: p.b.value, set: p.b.set })).reverse();
    const best = pts.length ? pts.reduce((a, b) => (b.v > a.v ? b : a)) : null, w = isWeighted(ex);
    return `${sheetHead(ex.name)}<p class="lead">${TYPES[ex.type].name} · ${ex.primary.map(m => MUSCLES[m].name).join(', ')}${ex.secondary.length ? ` <span class="mute">+ ${ex.secondary.map(m => MUSCLES[m].name).join(', ')}</span>` : ''}</p>
      ${best ? `<div class="hero-num"><b>${fmt(best.v, 1)}</b><span>${w ? 'kg<br>최고 추정 1RM' : `${repUnit(ex)}<br>최고 기록`}</span><small>${setText(ex, best.set)}<br>${dateText(best.t)}</small></div>` : '<p class="empty">아직 기록이 없어요.</p>'}
      ${best && w ? levelHtml(id, best.v) : ''}
      <h3>다음 목표</h3>${adviceHtml(ex, hist)}
      ${pts.length > 1 ? `<h3>${w ? '추정 1RM 변화' : '최고 기록 변화'}</h3><div>${chart(ex, pts)}</div>` : ''}
      ${best && w ? `<h3>반복 수별 예상 무게</h3><div class="rm">${[1, 3, 5, 8, 10, 12].map(r => `<div><small>${r}회</small><b>${fmt(weightForReps(best.v, r), 0)}</b></div>`).join('')}</div><p class="note">1RM은 Epley·Brzycki 공식으로 계산한 추정치예요. 반복이 많을수록 오차가 커지고, 20회를 넘으면 계산하지 않아요.</p>` : ''}
      ${hist.length ? `<h3>지난 기록</h3><ul class="plain">${hist.slice(0, 12).map(h => `<li><b>${dateText(h.start)}</b><span>${h.sets.map(s => setText(ex, s)).join('<br>')}</span></li>`).join('')}</ul>` : ''}
      <div class="btns"><button class="btn ghost" data-act="ex-settings" data-id="${esc(id)}">목표·증량·휴식 설정</button></div>
      ${ex.custom ? `<button class="menu red" data-act="ex-del" data-id="${esc(id)}">이 종목 삭제</button>` : ''}`;
  }, { cls: 'tall' });
}
on('ex-settings', el => openExerciseSettings(el.dataset.id));
on('ex-del', el => {
  const e = S.custom.find(x => x.id === el.dataset.id);
  e.gone = true; save('custom'); // 지난 기록에서 이름을 보여야 하므로 목록에서만 숨긴다
  topSheet()?.close(); app.render();
  toast('종목을 지웠어요. 지난 기록은 남아 있어요', () => { e.gone = false; save('custom'); app.render(); });
});

export function openExerciseSettings(id) {
  const steps = {
    lo: v => (exOf(id).type === 'time' ? 5 : 1), hi: v => (exOf(id).type === 'time' ? 5 : 1), rest: () => 15, bar: () => 0.5,
  };
  const INC = [0.5, 1, 1.25, 2, 2.5, 4, 5, 7.5, 10, 15, 20];
  const s = sheet(() => {
    const ex = exOf(id), u = repUnit(ex);
    const row = (k, label, text) => `<div class="setrow"><span>${label}</span><span class="step"><button data-act="ov" data-k="${k}" data-v="-1" aria-label="${label} 줄이기">${icon('minus')}</button><b>${text}</b><button data-act="ov" data-k="${k}" data-v="1" aria-label="${label} 늘리기">${icon('plus')}</button></span></div>`;
    return `${sheetHead(ex.name)}
      ${row('lo', '목표 하한', `${ex.lo}${u}`)}${row('hi', '목표 상한', `${ex.hi}${u}`)}
      ${['band', 'kettlebell'].includes(ex.type) || (ex.type === 'time' && !ex.loadable) ? '' : row('inc', ex.type === 'machine' || ex.type === 'cable' ? '한 칸 무게' : '한 번에 올릴 무게', `${fmt(ex.inc)}kg`)}
      ${usesPlates(ex) ? row('bar', ex.type === 'plated' ? '기구 기본 무게' : '봉 무게', `${fmt(barOf(ex))}kg`) : ''}
      ${row('rest', '세트 간 휴식', ex.rest ? restText(ex.rest) : '없음')}
      <p class="note">모든 세트에서 상한까지 반복하면 다음 운동 때 무게를 올리도록 제안해요. 헬스장마다 머신 한 칸 무게와 스미스 봉 무게가 다르니 여기서 맞춰 주세요.</p>
      <div class="btns"><button class="btn ghost" data-act="ov-reset">기본값으로</button><button class="btn" data-act="close">완료</button></div>`;
  }, { onClose: () => { app.render(); repaintSheets(); } });
  on('ov', el => {
    const ex = exOf(id), k = el.dataset.k, dir = +el.dataset.v, o = { ...S.over[id] };
    if (k === 'inc') {
      const at = INC.findIndex(v => v >= ex.inc);
      o.inc = INC[Math.max(0, Math.min(INC.length - 1, at + dir))];
    } else {
      const now = k === 'bar' ? barOf(ex) : ex[k], v = now + dir * steps[k]();
      if (k === 'lo') o.lo = Math.max(1, Math.min(ex.hi - 1, v));
      if (k === 'hi') o.hi = Math.max(ex.lo + 1, Math.min(600, v));
      if (k === 'rest') o.rest = Math.max(0, Math.min(600, v));
      if (k === 'bar') o.bar = Math.max(0, Math.min(60, v));
    }
    S.over[id] = o; save('over'); s.paint();
  });
  on('ov-reset', () => { delete S.over[id]; save('over'); s.paint(); });
}
