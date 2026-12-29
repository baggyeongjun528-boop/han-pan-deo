// 내 몸(프로필)과 앱 설정, 백업
import { S, save, putSessions, dropSessions, exportData, parseBackup } from '../store.js';
import { TYPES } from '../exercises.js';
import { app, on, onInput, sheet, sheetHead, seg, esc, icon, fmt, toast, ask, repaintSheets, topSheet, dayKey } from '../ui.js';
import { bodySvg } from '../body.js';
import { sampleSessions } from '../sample.js';

const BUILDS = [['lean', '마른 편'], ['normal', '보통'], ['muscular', '근육 많은 편'], ['heavy', '체지방 많은 편']];
const EXPS = [['new', '처음이에요'], ['some', '1년 미만'], ['trained', '1년 이상']];

export function openProfile(first = false) {
  const p = { sex: null, height: '', weight: '', build: 'normal', exp: 'new', ...S.profile };
  const n = (v, lo, hi) => { const x = Number(String(v).replace(',', '.')); return x >= lo && x <= hi ? x : null; };
  const live = b => ({ ...p, height: n(p.height, 100, 250), weight: n(p.weight, 25, 300), build: b });
  const builds = () => BUILDS.map(([v, t]) => `<button data-act="pf-build" data-v="${v}" aria-pressed="${p.build === v}">${bodySvg('front', { profile: live(v) })}<span>${t}</span></button>`).join('');
  // 입력 중에 시트 전체를 다시 그리면 다음에 누른 버튼이 사라지므로 그림만 바꾼다
  const redraw = () => { document.getElementById('pf-builds').innerHTML = builds(); };
  const s = sheet(() => `${first ? `<header class="sheet-head"><h2 tabindex="-1" autofocus>내 몸에 맞추기</h2></header>` : sheetHead('내 몸')}
    <p class="lead">시작 무게, 맨몸 운동의 실제 부하, 근력 수준, 근육 그림의 체형에 써요. 이 기기에만 저장돼요.</p>
    <p class="label">성별</p>${seg('pf-sex', [['m', '남성'], ['f', '여성'], ['', '선택 안 함']], p.sex ?? '', '성별')}
    <div class="fields two"><label>키 (cm)<input id="pf-h" data-in="pf-h" inputmode="decimal" autocomplete="off" value="${esc(p.height)}" placeholder="예: 170"></label><label>몸무게 (kg)<input id="pf-w" data-in="pf-w" inputmode="decimal" autocomplete="off" value="${esc(p.weight)}" placeholder="예: 65"></label></div>
    <p class="label">체형</p><div class="builds" id="pf-builds">${builds()}</div>
    <p class="label">근력 운동 경험</p>${seg('pf-exp', EXPS, p.exp, '근력 운동 경험')}
    <p class="label">쓸 수 있는 기구</p><div class="chips">${gearChips()}</div>
    <div class="btns">${first ? '<button class="btn ghost" data-act="close">나중에</button>' : ''}<button class="btn" data-act="pf-ok">${first ? '시작하기' : '저장'}</button></div>
    ${first ? '' : '<p class="note">몸무게를 바꾸면 앞으로의 기록부터 적용돼요. 지난 기록은 그날의 몸무게로 남아요.</p>'}`,
  { cls: 'tall', onClose: () => { if (first) { S.settings.met = true; save('settings'); } app.render(); repaintSheets(); } });
  on('pf-sex', el => { p.sex = el.dataset.v || null; s.paint(); });
  on('pf-build', el => { p.build = el.dataset.v; s.paint(); });
  on('pf-exp', el => { p.exp = el.dataset.v; s.paint(); });
  onInput('pf-h', el => { p.height = el.value.trim(); redraw(); });
  onInput('pf-w', el => { p.weight = el.value.trim(); redraw(); });
  on('pf-ok', () => {
    const height = n(p.height, 100, 250), weight = n(p.weight, 25, 300);
    if (!height || !weight) return toast(!height ? '키를 100~250cm 사이로 적어 주세요' : '몸무게를 25~300kg 사이로 적어 주세요');
    S.profile = { ...p, height, weight }; save('profile'); s.close();
    if (!first) toast('저장했어요');
  });
}
const gearChips = () => Object.entries(TYPES).map(([t, v]) => `<button data-act="gear" data-v="${t}" aria-pressed="${S.settings.gear.includes(t)}">${v.name}</button>`).join('');
on('gear', el => {
  const g = S.settings.gear, t = el.dataset.v;
  if (g.length === 1 && g[0] === t) return toast('기구를 하나 이상 골라 주세요');
  S.settings.gear = g.includes(t) ? g.filter(x => x !== t) : [...g, t];
  save('settings'); repaintSheets();
});
on('profile', () => openProfile());

const toggle = (k, label, small = '') => `<button class="setrow" role="switch" aria-checked="${!!S.settings[k]}" data-act="set" data-k="${k}"><span>${label}${small ? `<small>${small}</small>` : ''}</span><i class="sw"></i></button>`;
on('settings', () => sheet(() => {
  const p = S.profile, samples = S.sessions.filter(s => s.sample).length;
  return `${sheetHead('설정')}
    <button class="setrow" data-act="profile"><span>내 몸<small>${p ? `${p.sex ? (p.sex === 'm' ? '남성 · ' : '여성 · ') : ''}${fmt(p.height)}cm · ${fmt(p.weight)}kg · ${BUILDS.find(b => b[0] === p.build)[1]}` : '아직 입력하지 않았어요'}</small></span>${icon('next')}</button>
    <h3>쓸 수 있는 기구</h3><div class="chips">${gearChips()}</div>
    <h3>휴식 타이머</h3>${toggle('autoRest', '세트를 체크하면 자동으로 시작')}${toggle('sound', '끝날 때 소리')}${toggle('vibrate', '진동', '아이폰은 지원하지 않아요')}${toggle('notify', '다른 앱을 볼 때 알림')}${toggle('wake', '운동 중 화면 켜 두기', '화면이 꺼지면 종료음이 울리지 않을 수 있어요')}
    <h3>화면</h3>${seg('theme', [['system', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']], S.settings.theme, '화면 밝기')}
    <h3>백업</h3><p class="note">기록은 이 기기 안에만 있어요. 브라우저 데이터를 지우거나 휴대폰을 바꾸기 전에 파일로 내보내세요.</p>
    <div class="btns"><button class="btn ghost" data-act="export">내보내기</button><label class="btn ghost">가져오기<input type="file" id="import" data-in="import" data-on="change" accept="application/json,.json" class="vh"></label></div>
    ${samples ? `<button class="menu" data-act="sample-del">예시 기록 ${samples}개 지우기</button>` : S.sessions.length ? '' : '<button class="menu" data-act="sample">예시 기록 넣어 보기</button>'}`;
}, { cls: 'tall' }));

on('set', async el => {
  const k = el.dataset.k, v = !S.settings[k];
  if (k === 'notify' && v) {
    if (!('Notification' in window)) return toast('이 브라우저는 알림을 지원하지 않아요. 홈 화면에 설치하면 될 수 있어요');
    if ((await Notification.requestPermission()) !== 'granted') return toast('브라우저 설정에서 알림을 허용해 주세요');
  }
  S.settings[k] = v; save('settings'); repaintSheets(); app.wake?.();
});
on('theme', el => { S.settings.theme = el.dataset.v; save('settings'); applyTheme(); repaintSheets(); });
export function applyTheme() {
  const t = S.settings.theme;
  if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}

on('export', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }));
  a.download = `한판더-백업-${dayKey(Date.now())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
});
onInput('import', async el => {
  const f = el.files[0];
  if (!f) return;
  let d;
  try { d = parseBackup(await f.text()); } catch (e) { return toast(e instanceof SyntaxError ? '백업 파일을 읽을 수 없어요' : e.message); } finally { el.value = ''; }
  if (!(await ask({ title: '백업을 가져올까요?', body: `운동 ${d.sessions.length}개를 지금 기록에 합쳐요. 루틴과 종목 설정, 내 몸 정보는 백업 내용으로 바뀌어요.`, yes: '가져오기' }))) return;
  if (d.routines.length) S.routines = d.routines;
  const ids = new Set(d.custom.map(e => e.id));
  S.custom = [...S.custom.filter(e => !ids.has(e.id)), ...d.custom];
  S.over = { ...S.over, ...d.over };
  if (d.profile) S.profile = d.profile;
  save('routines', 'custom', 'over', 'profile');
  await putSessions(d.sessions);
  app.render(); repaintSheets(); toast(`운동 ${d.sessions.length}개를 가져왔어요`);
});

on('sample', async () => {
  await putSessions(sampleSessions(Date.now(), S.profile));
  topSheet()?.close(); app.render();
  toast('예시 기록을 넣었어요. 설정에서 언제든 지울 수 있어요');
});
on('sample-del', async () => {
  await dropSessions(S.sessions.filter(s => s.sample).map(s => s.id));
  app.render(); repaintSheets(); toast('예시 기록을 지웠어요');
});
