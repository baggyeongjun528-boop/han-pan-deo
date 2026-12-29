// 근육 탭: 이번 주 볼륨 / 지금 피로도 히트맵
import { S, exOf } from '../store.js';
import { MUSCLES } from '../exercises.js';
import { muscleVolume, muscleFatigue, levelOf, startOfWeek, addWeeks, VOLUME_STEPS, FATIGUE_STEPS, RECOVERED } from '../logic.js';
import { app, on, seg, icon, fmt, sheet, sheetHead, esc, agoText, josa } from '../ui.js';
import { bodySvg } from '../body.js';

const st = { mode: 'week', off: 0 };
const WORDS = ['안 씀', '가볍게', '조금', '적당히', '충분히', '아주 많이'];

function data() {
  const now = Date.now(), from = addWeeks(startOfWeek(now), st.off), to = addWeeks(from, 1);
  const vol = muscleVolume(S.sessions, exOf, from, to), fat = muscleFatigue(S.sessions, exOf, now);
  const rows = Object.keys(MUSCLES).map(m => {
    const v = st.mode === 'week' ? vol[m].sets : fat[m].pct;
    return { m, v, level: st.mode === 'week' ? levelOf(v, VOLUME_STEPS) : levelOf(v, FATIGUE_STEPS, 5), hours: fat[m].hours };
  }).sort((a, b) => b.v - a.v);
  return { from, to, vol, rows };
}
const hoursText = h => (h < 1 ? '1시간 안' : h < 24 ? `${Math.round(h)}시간` : `${Math.floor(h / 24)}일${Math.round(h % 24) ? ` ${Math.round(h % 24)}시간` : ''}`);
const valueText = r => (st.mode === 'week' ? `${fmt(r.v, 1)}세트` : `${Math.round(r.v)}%`);

export function musclesView() {
  const { from, to, rows } = data(), week = st.mode === 'week', top = rows[0];
  const when = st.off === 0 ? '이번 주' : st.off === -1 ? '지난주' : `${-st.off}주 전`;
  const tired = rows.filter(r => r.v >= RECOVERED);
  const title = week
    ? (top.v ? `${when}엔 ${josa(MUSCLES[top.m].name, '을', '를')} 가장 많이 썼어요` : `${when} 기록이 없어요`)
    : (tired.length ? `${josa(MUSCLES[top.m].name, '이', '가')} 가장 지쳐 있어요` : '모든 부위가 회복됐어요');
  const levels = Object.fromEntries(rows.map(r => [r.m, r.level]));
  const labels = Object.fromEntries(rows.map(r => [r.m, `${MUSCLES[r.m].name} ${valueText(r)}`]));
  const steps = week ? VOLUME_STEPS : FATIGUE_STEPS;
  const max = week ? Math.max(20, top.v) : 100;
  const d = t => new Date(t).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
  const idle = rows.filter(r => !r.level);
  return `<header class="top"><h1>${title}</h1><button class="ic" data-act="settings" aria-label="설정">${icon('gear')}</button></header>
    <div class="pad-x">${seg('mus-mode', [['week', '주간 볼륨'], ['now', '지금 피로도']], st.mode, '히트맵 기준')}
    ${week ? `<div class="weeknav"><button class="ic" data-act="mus-week" data-v="-1" aria-label="이전 주">${icon('prev')}</button><b>${when}</b><span>${d(from)}~${d(to - 1)}</span><button class="ic" data-act="mus-week" data-v="1" aria-label="다음 주" ${st.off === 0 ? 'disabled' : ''}>${icon('next')}</button></div>` : ''}
    <div class="bodies">${['front', 'back'].map(v => bodySvg(v, { levels, labels, profile: S.profile, act: true })).join('')}</div>
    <div class="scale" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(i => `<i class="h${i}"></i>`).join('')}${steps.map((s, i) => `<span style="left:${((i + 2) / 6) * 100}%">${s}</span>`).join('')}<span style="left:0" class="l">${week ? '세트' : '%'}</span></div>
    <h2 class="sec">부위별 ${week ? '세트' : '피로도'}</h2>
    <ul class="bars">${rows.filter(r => r.level).map(r => `<li><button data-act="muscle" data-m="${r.m}" data-k="row"><span>${MUSCLES[r.m].name}</span><i><b class="h${r.level}" style="width:${Math.max(2, (r.v / max) * 100)}%"></b></i><em>${valueText(r)}</em></button></li>`).join('')}</ul>
    ${idle.length && idle.length < rows.length ? `<p class="idle"><b>${week ? '아직 안 한 부위' : '완전히 회복된 부위'}</b> ${idle.map(r => MUSCLES[r.m].name).join(', ')}</p>` : ''}
    <p class="note">${week ? '주로 쓰는 근육은 1세트, 보조 근육은 0.5세트로 셉니다. 월요일에 새로 시작해요.' : '세트 수와 지난 시간으로 계산한 추정치예요. 수면이나 통증은 반영되지 않으니 몸 상태를 먼저 믿으세요.'}</p>
    ${S.sessions.length ? '' : `<button class="link" data-act="sample">예시 기록으로 둘러보기</button>`}</div>`;
}

on('mus-mode', el => { st.mode = el.dataset.v; app.render(); });
on('mus-week', el => { st.off = Math.min(0, st.off + +el.dataset.v); app.render(); });
on('muscle', el => {
  const m = el.dataset.m;
  sheet(() => {
    const { vol, rows } = data(), v = vol[m], f = muscleFatigue(S.sessions, exOf, Date.now())[m], r = rows.find(x => x.m === m);
    const last = S.sessions.find(s => s.items.some(i => { const e = exOf(i.ex); return e && (e.primary.includes(m) || e.secondary.includes(m)); }));
    const by = Object.entries(v.by).sort((a, b) => b[1] - a[1]), when = st.off === 0 ? '이번 주' : '이 주';
    return `${sheetHead(MUSCLES[m].name)}
      <dl class="nums"><div><dt>${when}</dt><dd>${fmt(v.sets, 1)}<small>세트</small></dd></div><div><dt>피로도</dt><dd>${Math.round(f.pct)}<small>%</small></dd></div><div><dt>마지막</dt><dd class="t">${last ? agoText(last.start) : '없음'}</dd></div></dl>
      <p class="lead">${f.hours ? `회복까지 약 ${hoursText(f.hours)} 남았어요.` : '다시 운동해도 좋은 상태예요.'}${st.mode === 'week' ? ` ${when}엔 ${r.level ? `${WORDS[r.level]} 썼어요` : '쓰지 않았어요'}.` : ''}</p>
      ${by.length ? `<h3>${when} 한 종목</h3><ul class="plain">${by.map(([id, n]) => `<li><b>${esc(exOf(id).name)}</b><span>${fmt(n, 1)}세트</span></li>`).join('')}</ul>` : ''}`;
  }, { cls: 'small' });
});
