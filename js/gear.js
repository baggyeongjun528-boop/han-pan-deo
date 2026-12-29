// 기구 그림: 바벨과 원판, 덤벨, 케틀벨, 머신 스택
import { solvePlates, usesPlates, barOf, bodyLoad } from './logic.js';
import { S } from './store.js';
import { fmt } from './ui.js';

// 국제 규격 색. d: 지름 비율(20kg 이상 450mm 기준), t: 두께
const PLATE = {
  25:   { c: 'red',    d: 1,    t: 21 }, 20:  { c: 'blue',  d: 1,    t: 19 }, 15:   { c: 'yellow', d: 0.89, t: 17 },
  10:   { c: 'green',  d: 0.74, t: 15 }, 5:   { c: 'white', d: 0.55, t: 13 }, 2.5:  { c: 'black',  d: 0.45, t: 12 },
  1.25: { c: 'chrome', d: 0.37, t: 11 }, 0.5: { c: 'chrome', d: 0.3, t: 9 },
};
const spec = kg => PLATE[kg] ?? PLATE[0.5];

export function barbellSvg(plates, { bar = 20, compact = false } = {}) {
  const W = 360, H = compact ? 96 : 176, mid = H / 2, R = compact ? 42 : 80;
  const inner = compact ? 46 : 40;             // 가운데 손잡이 절반 길이
  const sleeve = W / 2 - inner - 14;
  const need = plates.reduce((a, kg) => a + spec(kg).t + 1.5, 0);
  const k = Math.min(1, (sleeve - 14) / Math.max(need, 1));
  const parts = [];
  for (const side of [1, -1]) {
    let x = inner + 7;
    const rect = (x0, w, h, cls, r = 2) => `<rect x="${(W / 2 + (side > 0 ? x0 : -x0 - w)).toFixed(1)}" y="${(mid - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" class="${cls}"/>`;
    if (bar > 0) parts.push(rect(inner + 6, sleeve, compact ? 9 : 14, 'steel', 2));
    for (const kg of plates) {
      const p = spec(kg), w = p.t * k, h = p.d * R * 2;
      parts.push(rect(x, w, h, `plate ${p.c}`, Math.min(4, w / 3)));
      parts.push(`<rect x="${(W / 2 + (side > 0 ? x + w * 0.16 : -x - w * 0.34)).toFixed(1)}" y="${(mid - h / 2 + 5).toFixed(1)}" width="${(w * 0.18).toFixed(1)}" height="${(h - 10).toFixed(1)}" rx="1" class="shine"/>`);
      if (!compact && w > 9) {
        const cx = W / 2 + side * (x + w / 2);
        parts.push(`<text x="${cx.toFixed(1)}" y="${mid}" transform="rotate(-90 ${cx.toFixed(1)} ${mid})" class="plate-t ${p.c}">${kg}</text>`);
      }
      x += w + 1.5 * k;
    }
    if (bar > 0) parts.push(rect(x + 1, compact ? 5 : 8, compact ? 16 : 26, 'collar', 2), rect(inner, 6, compact ? 18 : 28, 'collar', 1.5));
  }
  const shaft = bar > 0 ? `<rect x="${W / 2 - inner}" y="${mid - (compact ? 2.5 : 4)}" width="${inner * 2}" height="${compact ? 5 : 8}" class="steel"/>` : '';
  return `<svg class="barbell" viewBox="0 0 ${W} ${H}" role="img" aria-label="바벨 양쪽에 각각 ${plates.length ? plates.map(p => `${p}kg`).join(', ') : '원판 없음'}">${shaft}${parts.join('')}</svg>`;
}

// 앞에서 본 원판
export function discSvg(kg) {
  const p = spec(kg), r = 20 + 28 * p.d;
  return `<svg class="disc" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" class="plate ${p.c}"/><circle cx="50" cy="50" r="${r * 0.8}" class="groove"/><circle cx="50" cy="50" r="5" class="hole"/><text x="50" y="${50 - r * 0.42}" class="disc-t ${p.c}" style="font-size:${kg < 5 ? 13 : 20}px">${kg}</text></svg>`;
}

export const solve = (total, bar) => solvePlates(total, bar, S.settings.plates);

const stackSvg = (w, inc) => {
  const n = 10, step = Math.max(1, Math.ceil(w / inc / n));
  const sel = Math.min(n, Math.ceil(w / (inc * step)));
  const rows = Array.from({ length: n }, (_, i) => `<rect x="130" y="${4 + i * 9}" width="100" height="7.5" rx="1.5" class="${i < sel ? 'plate blue' : 'stack'}"/>`).join('');
  return `<svg class="barbell" viewBox="0 0 360 96" aria-hidden="true">${rows}${sel ? `<path d="M230 ${7.7 + (sel - 1) * 9}h26" class="pin"/><circle cx="262" cy="${7.7 + (sel - 1) * 9}" r="5" class="plate yellow"/>` : ''}</svg>`;
};
const dumbbellSvg = (w, n) => {
  const s = 0.55 + Math.min(1, w / 40) * 0.45;
  const one = cx => `<g transform="translate(${cx} 48) scale(${s})"><rect x="-26" y="-5" width="52" height="10" class="steel"/><path d="M-28-30h-16l-10 10v40l10 10h16zM28-30h16l10 10v40l-10 10h-16z" class="plate black"/></g>`;
  return `<svg class="barbell" viewBox="0 0 360 96" aria-hidden="true">${n === 2 ? one(110) + one(250) : one(180)}</svg>`;
};
const kettleSvg = w => {
  const s = 0.6 + Math.min(1, w / 40) * 0.4;
  return `<svg class="barbell" viewBox="0 0 360 96" aria-hidden="true"><g transform="translate(180 92) scale(${s})"><path d="M-17-48C-24-66-22-86-10-86H10C22-86 24-66 17-48" class="handle"/><circle cy="-28" r="28" class="plate black"/><circle cy="-28" r="13" class="plate yellow"/></g></svg>`;
};

// 무게 입력판에 붙는 그림과 설명
export function gearArt(ex, w) {
  if (usesPlates(ex)) {
    const bar = barOf(ex), r = solve(w || 0, bar);
    const side = r.plates.length ? `한쪽 ${groupText(r.plates)}` : bar ? '빈 봉' : '원판 없음';
    const note = r.exact ? side : r.tooLight ? `봉이 ${fmt(bar)}kg이에요` : `가진 원판으로는 ${fmt(r.total)}kg까지 · ${side}`;
    return { art: barbellSvg(r.plates, { bar, compact: true }), note, warn: !r.exact };
  }
  if (ex.type === 'dumbbell') return { art: dumbbellSvg(w || 0, ex.pieces || 1), note: ex.pieces === 2 ? '한 개 무게로 적어요' : '덤벨 한 개를 두 손으로' };
  if (ex.type === 'kettlebell') return { art: kettleSvg(w || 0), note: '케틀벨 한 개 무게' };
  if (ex.type === 'machine' || ex.type === 'cable') return { art: stackSvg(w || 0, ex.inc), note: '핀을 꽂은 칸의 무게' };
  if (ex.type === 'bodyweight') {
    const kg = S.profile?.weight;
    return { art: '', note: kg ? `실제 부하 약 ${fmt(bodyLoad(ex, w, kg), 0)}kg (체중 ${fmt(kg)}kg의 ${Math.round((ex.bw || 0) * 100)}%${w ? ` ${w > 0 ? '+' : '−'} ${fmt(Math.abs(w))}kg` : ''})` : '중량을 더하면 +, 보조를 받으면 −' };
  }
  return { art: '', note: ex.type === 'band' ? '1단계가 가장 약한 밴드' : '들고 버티는 무게' };
}

export function groupText(plates) {
  const m = new Map();
  for (const p of plates) m.set(p, (m.get(p) || 0) + 1);
  return [...m].map(([kg, n]) => (n > 1 ? `${kg}×${n}` : `${kg}`)).join(' + ');
}
