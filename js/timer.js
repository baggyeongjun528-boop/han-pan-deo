// 세트 간 휴식 타이머. 끝나는 시각을 저장하므로 화면이 꺼졌다 켜지거나 새로고침해도 이어진다.
import { S, save } from './store.js';
import { clock, icon, on, sheet, esc, app } from './ui.js';

let ctx = null, nodes = [], full = null, fired = false;

// 소리는 사용자가 누른 순간에 열어 두어야 나중에 재생된다
export function unlockSound() {
  if (!S.settings.sound) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
const cancelBeep = () => { nodes.forEach(n => { try { n.stop(); } catch { /* 이미 끝남 */ } }); nodes = []; };

// 화면이 가려지면 JS 타이머가 느려지므로 종료음을 오디오 시계에 미리 예약한다
function scheduleBeep() {
  cancelBeep();
  if (!ctx || !S.timer || !S.settings.sound) return;
  const left = (S.timer.end - Date.now()) / 1000;
  if (left <= 0) return;
  [0, 0.22, 0.44].forEach((d, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + left + d;
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + (i === 2 ? 0.45 : 0.18));
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.5);
    nodes.push(o);
  });
}

export function startRest(sec, label = '') {
  unlockSound();
  S.timer = { end: Date.now() + sec * 1000, total: sec, label };
  fired = false;
  save('timer');
  scheduleBeep();
  tick();
}
export function stopRest() {
  S.timer = null;
  save('timer');
  cancelBeep();
  tick();
}
function addRest(sec) {
  if (!S.timer) return;
  const left = Math.max(0, S.timer.end - Date.now()) + sec * 1000;
  if (left <= 0) return stopRest();
  S.timer.end = Date.now() + left;
  S.timer.total = Math.max(S.timer.total, Math.ceil(left / 1000));
  fired = false;
  save('timer');
  scheduleBeep();
  tick();
}

function done(late) {
  if (S.settings.vibrate) navigator.vibrate?.([200, 100, 200]);
  if (!late && document.hidden && S.settings.notify && 'Notification' in window && Notification.permission === 'granted') {
    navigator.serviceWorker?.ready.then(r => r.showNotification('휴식 끝', { body: S.timer?.label || '다음 세트를 시작하세요', tag: 'rest', icon: 'icons/icon-192.png' })).catch(() => {});
  }
}

const fullHtml = () => `<button class="ic close" data-act="close" aria-label="닫기">${icon('x')}</button>
  <p class="rest-label" data-rest="label"></p>
  <div class="dial"><svg viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="152" class="rim"/><circle cx="160" cy="160" r="136" class="track"/><circle cx="160" cy="160" r="136" class="arc" pathLength="1" transform="rotate(-90 160 160)"/><circle cx="160" cy="160" r="112" class="face"/></svg>
  <b data-rest="time" role="timer"></b></div>
  <div class="rest-btns" data-rest="on"><button data-act="rest-add" data-v="-15">−15초</button><button data-act="rest-stop">끝내기</button><button data-act="rest-add" data-v="15">+15초</button></div>
  <div class="rest-btns four">${[60, 90, 120, 180].map(s => `<button data-act="rest-start" data-v="${s}">${s / 60}분</button>`).join('')}</div>`;

export function openTimer() {
  if (full) return;
  full = sheet(fullHtml, { cls: 'rest-full', onClose: () => { full = null; } });
  tick();
}

let last = '';
export function tick() {
  const t = S.timer, bar = document.getElementById('rest');
  const left = t ? (t.end - Date.now()) / 1000 : 0;
  const over = t && left <= 0;
  const text = !t ? '0:00' : over ? `+${clock(-left)}` : clock(Math.ceil(left));
  const ratio = t ? Math.max(0, Math.min(1, left / t.total)) : 0;

  if (over && !fired) { fired = true; done(left < -3); }
  // 자리를 비운 채 10분이 지나면 조용히 치운다
  if (over && left < -600) return stopRest();

  const state = `${!!t}${over}${t?.label}`;
  if (state !== last) {
    last = state;
    bar.hidden = !t;
    document.body.classList.toggle('resting', !!t);
    if (t) {
      bar.innerHTML = `<i class="fill"></i><button class="rest-open" data-act="rest-open" aria-label="타이머 크게 보기"><b data-rest="time"></b><span>${over ? '휴식 끝' : '휴식'}${t.label ? ` · ${esc(t.label)}` : ''}</span></button>
        ${over ? '' : '<button data-act="rest-add" data-v="-15" aria-label="15초 줄이기">−15</button><button data-act="rest-add" data-v="15" aria-label="15초 늘리기">+15</button>'}<button data-act="rest-stop" aria-label="타이머 닫기">${icon('x')}</button>`;
    }
  }
  bar.classList.toggle('over', !!over);
  bar.style.setProperty('--left', ratio);
  document.querySelectorAll('[data-rest="time"]').forEach(e => { if (e.textContent !== text) e.textContent = text; });
  if (full) {
    full.el.classList.toggle('over', !!over);
    full.el.querySelector('.arc').style.strokeDashoffset = 1 - ratio;
    full.el.querySelector('[data-rest="label"]').textContent = !t ? '쉴 시간을 고르세요' : over ? '휴식 끝, 다음 세트' : t.label || '휴식 중';
    full.el.querySelector('[data-rest="on"]').style.visibility = t ? '' : 'hidden';
  }
}

export function initTimer() {
  if (S.timer && S.timer.end < Date.now()) { fired = true; if (S.timer.end < Date.now() - 600e3) S.timer = null; }
  setInterval(tick, 200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { scheduleBeep(); tick(); } });
  tick();
}

on('rest-open', openTimer);
on('rest-add', el => addRest(Number(el.dataset.v)));
on('rest-stop', stopRest);
on('rest-start', el => startRest(Number(el.dataset.v)));
