import { S, load, onSaveError } from './store.js';
import { app, paint, icon, on, toast } from './ui.js';
import { initTimer } from './timer.js';
import { workoutView, tickElapsed } from './views/workout.js';
import { musclesView } from './views/muscles.js';
import { platesView } from './views/plates.js';
import { logView } from './views/log.js';
import { applyTheme, openProfile } from './views/settings.js';

const TABS = { today: ['운동', workoutView], muscles: ['근육', musclesView], plates: ['원판', platesView], log: ['기록', logView] };
const view = document.getElementById('view'), tabs = document.getElementById('tabs');
const route = () => (S.edit ? 'log' : location.hash.slice(1) in TABS ? location.hash.slice(1) : 'today');

app.render = () => {
  const r = route();
  paint(view, TABS[r][1]());
  view.className = `v-${r}`;
  tabs.innerHTML = Object.entries(TABS).map(([id, [name]]) => `<a href="#${id}" ${id === r ? 'aria-current="page"' : ''}>${icon(id)}<span>${name}</span>${id === 'today' && S.active ? '<i class="live"></i>' : ''}</a>`).join('');
  tabs.hidden = !!S.edit;
  tickElapsed();
  app.wake();
};
addEventListener('hashchange', () => { if (S.edit) return; app.render(); window.scrollTo(0, 0); });

// 운동하는 동안 화면이 꺼지지 않게 한다
let lock = null, asking = false;
app.wake = async () => {
  const want = S.active && S.settings.wake && !document.hidden;
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock || asking || !navigator.wakeLock) return;
  asking = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* 배터리 절약 모드 등 */ }
  asking = false;
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) app.render(); });

async function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const offer = w => toast('새 버전이 있어요', () => w.postMessage('update'), '새로고침');
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    const had = !!navigator.serviceWorker.controller;
    let once = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
  } catch (e) { console.warn('오프라인 기능을 켜지 못했습니다', e); }
}

on('reload', () => location.reload());
let opened = false;
try { await load(); opened = true; } catch (e) {
  console.error(e);
  view.innerHTML = '<div class="pad-x"><h1>기록을 열 수 없어요</h1><p class="lead">시크릿 모드이거나 저장 공간이 막혀 있을 수 있어요. 일반 창에서 다시 열어 주세요.</p><button class="btn" data-act="reload">다시 시도</button></div>';
}
if (opened) {
  onSaveError(() => toast('저장하지 못했어요. 저장 공간을 확인해 주세요'));
  applyTheme();
  app.render();
  initTimer();
  setInterval(tickElapsed, 1000);
  navigator.storage?.persist?.().catch(() => {});
  if (!S.profile && !S.settings.met) openProfile(true);
}
registerWorker();
