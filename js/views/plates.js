// 원판 탭: 양쪽에 끼울 원판을 그림으로
import { S, save } from '../store.js';
import { app, on, onInput, icon, fmt, seg } from '../ui.js';
import { barbellSvg, discSvg, solve } from '../gear.js';

const BARS = [[20, '20'], [15, '15'], [10, '10'], [0, '원판 머신']];

function resultHtml() {
  const { total, bar } = S.settings.calc, r = solve(total, bar);
  const groups = [...new Set(r.plates)].map(kg => [kg, r.plates.filter(p => p === kg).length]);
  return `${r.exact ? '' : `<p class="alert">${r.tooLight ? `봉만 ${fmt(bar)}kg이라 더 가볍게 만들 수 없어요.` : `가진 원판으로 ${fmt(total)}kg은 딱 맞출 수 없어요. 그림은 ${fmt(r.total)}kg이에요.`}${r.above ? ` <button class="link" data-act="pl-set" data-v="${r.above}">${fmt(r.above)}kg로 맞추기</button>` : ''}</p>`}
    <h2 class="sec">한쪽에 끼울 원판 <small>${r.plates.length ? `${fmt(r.perSide)}kg, 안쪽부터` : ''}</small></h2>
    ${groups.length ? `<ol class="discs">${groups.map(([kg, n]) => `<li>${discSvg(kg)}<b>${kg}kg × ${n}</b></li>`).join('')}</ol>` : `<p class="empty">${bar ? '원판 없이 빈 봉이에요.' : '원판이 필요 없어요.'}</p>`}`;
}
const rackHtml = () => { const { total, bar } = S.settings.calc; return barbellSvg(solve(total, bar).plates, { bar }); };
const barSeg = () => seg('pl-bar', BARS.map(([b, t]) => [String(b), t]), String(S.settings.calc.bar), '봉 무게');

export function platesView() {
  const { total, bar } = S.settings.calc;
  const known = BARS.some(([b]) => b === bar);
  return `<header class="top"><h1>원판 계산기</h1><button class="ic" data-act="settings" aria-label="설정">${icon('gear')}</button></header>
    <section class="rack" id="pl-rack">${rackHtml()}</section>
    <div class="pad-x">
    <div class="target"><button class="round" data-act="pl-step" data-v="-2.5" aria-label="2.5kg 줄이기">${icon('minus')}</button>
      <label><input id="pl-total" data-in="pl-total" data-select inputmode="decimal" autocomplete="off" value="${fmt(total).replaceAll(',', '')}" aria-label="목표 무게(kg)"><span>kg</span></label>
      <button class="round" data-act="pl-step" data-v="2.5" aria-label="2.5kg 늘리기">${icon('plus')}</button></div>
    <div class="chips center">${[-20, -10, -5, 5, 10, 20].map(v => `<button data-act="pl-step" data-v="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`).join('')}</div>
    <div id="pl-out">${resultHtml()}</div>
    <h2 class="sec">봉 무게</h2><div id="pl-seg">${barSeg()}</div>
    <label class="setrow"><span>다른 봉 무게 <small>스미스, EZ바 등</small></span><span class="unit"><input id="pl-bar" data-in="pl-bar" data-select inputmode="decimal" value="${known ? '' : bar}" placeholder="직접 입력" aria-label="다른 봉 무게(kg)">kg</span></label>
    <h2 class="sec">가지고 있는 원판 <small>한쪽에 낄 수 있는 장수</small></h2>
    ${S.settings.plates.map((p, i) => `<div class="setrow ${p.pairs ? '' : 'off'}"><span>${p.kg}kg</span><span class="step"><button data-act="pl-inv" data-i="${i}" data-v="-1" aria-label="${p.kg}kg 줄이기">${icon('minus')}</button><b>${p.pairs ? `${p.pairs}장` : '없음'}</b><button data-act="pl-inv" data-i="${i}" data-v="1" aria-label="${p.kg}kg 늘리기">${icon('plus')}</button></span></div>`).join('')}
    <p class="note">여기서 정한 원판은 운동 기록의 무게 입력 그림에도 똑같이 쓰여요. 집에 있는 원판에 맞춰 두면 만들 수 있는 무게만 알려 드려요.</p></div>`;
}
const set = (k, v) => { S.settings.calc[k] = v; save('settings'); app.render(); };
const parse = (text, max) => { const v = Number(String(text).replace(',', '.')); return text.trim() !== '' && v >= 0 && v <= max ? Math.round(v * 100) / 100 : null; };
on('pl-step', el => set('total', Math.max(S.settings.calc.bar, Math.min(500, Math.round((S.settings.calc.total + +el.dataset.v) * 100) / 100))));
on('pl-set', el => set('total', +el.dataset.v));
on('pl-bar', el => { const b = +el.dataset.v; S.settings.calc.total = Math.max(b, S.settings.calc.total); set('bar', b); });
// 입력 중에는 입력칸을 건드리지 않고 결과만 바꾼다
const typed = (k, max) => el => {
  const v = parse(el.value, max);
  if (v == null) return;
  S.settings.calc[k] = v;
  save('settings');
  document.getElementById('pl-rack').innerHTML = rackHtml();
  document.getElementById('pl-out').innerHTML = resultHtml();
  document.getElementById('pl-seg').innerHTML = barSeg();
};
onInput('pl-total', typed('total', 500));
onInput('pl-bar', typed('bar', 60));
on('pl-inv', el => { const p = S.settings.plates[+el.dataset.i]; p.pairs = Math.max(0, Math.min(12, p.pairs + +el.dataset.v)); save('settings'); app.render(); });
