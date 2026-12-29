// 화면과 무관한 계산 로직. 모두 순수 함수라 tests/에서 그대로 검증한다.
import { MUSCLES, TYPES, KETTLEBELLS, STANDARDS } from './exercises.js';

const HOUR = 3600e3;
const DAY = 24 * HOUR;

// ─── 1RM ────────────────────────────────────────────────
// 10회까지는 Epley와 Brzycki의 평균. 두 식은 10회에서 값이 같아(×1.333)
// 그 위로 Epley만 써도 끊기지 않는다. Brzycki는 고반복에서 발산하므로 쓰지 않는다.
// 20회를 넘으면 근지구력 영역이라 추정하지 않는다.
export const MAX_REPS_FOR_1RM = 20;

export function repFactor(reps) {
  if (!(reps >= 1) || reps > MAX_REPS_FOR_1RM) return null;
  if (reps === 1) return 1;
  const epley = 1 + reps / 30;
  return reps > 10 ? epley : (epley + 36 / (37 - reps)) / 2;
}

export function e1rm(weight, reps) {
  const f = repFactor(reps);
  return f && weight > 0 ? weight * f : null;
}

export const weightForReps = (oneRm, reps) => oneRm / repFactor(reps);

// ─── 원판 ───────────────────────────────────────────────
// 한쪽 무게를 0.125kg 단위 정수로 바꿔 "가장 적은 장수" 조합을 찾는다.
// 보유 수량이 제한되면 큰 것부터 끼우는 방식은 답을 놓칠 수 있어(예: 5kg 없이 한쪽 30kg) 전수 계산한다.
const UNIT = 8;

export function solvePlates(total, bar, inventory) {
  const plates = inventory.filter(p => p.pairs > 0 && p.kg > 0).sort((a, b) => b.kg - a.kg);
  const want = (total - bar) / 2;
  if (want < 0) {
    return { exact: false, tooLight: true, target: total, total: bar, plates: [], above: bar };
  }
  const target = Math.floor(want * UNIT + 1e-6);
  const limit = target + (plates.length ? Math.round(plates[0].kg * UNIT) : 0);

  let best = new Array(limit + 1).fill(Infinity);
  best[0] = 0;
  const used = [];
  for (const { kg, pairs } of plates) {
    const u = Math.round(kg * UNIT);
    const cost = 1 - kg * kg * 1e-6; // 장수가 같으면 무거운 원판을 쓰는 쪽 (20+15+15보다 20+20+10)
    const next = best.slice();
    const take = new Array(limit + 1).fill(0);
    for (let s = u; s <= limit; s++) {
      for (let k = 1; k <= pairs && k * u <= s; k++) {
        const c = best[s - k * u] + k * cost;
        if (c < next[s] - 1e-9) { next[s] = c; take[s] = k; }
      }
    }
    used.push(take);
    best = next;
  }

  const build = s => {
    const out = [];
    for (let i = plates.length - 1; i >= 0; i--) {
      const k = used[i][s];
      for (let n = 0; n < k; n++) out.unshift(plates[i].kg);
      s -= k * Math.round(plates[i].kg * UNIT);
    }
    return out;
  };
  const toTotal = s => bar + (s / UNIT) * 2;

  let lo = target;
  while (lo > 0 && best[lo] === Infinity) lo--;
  const exact = Math.abs(toTotal(lo) - total) < 1e-6;
  let above = null;
  if (!exact) {
    for (let s = target + 1; s <= limit; s++) {
      if (best[s] !== Infinity) { above = toTotal(s); break; }
    }
  }
  return { exact, target: total, total: toTotal(lo), perSide: lo / UNIT, plates: build(lo), above };
}

// ─── 기록 읽기 ──────────────────────────────────────────
export const workSets = item => item.sets.filter(s => s.done && !s.warm && s.r > 0);
// 1RM을 추정할 수 있는 kg 단위 기구인가
export const isWeighted = ex => !['bodyweight', 'band', 'time'].includes(ex.type);

// ─── 기구별 무게 단위 ────────────────────────────────────
export const usesPlates = ex => TYPES[ex.type].bar != null;
export const barOf = ex => ex.bar ?? TYPES[ex.type].bar ?? 0;
const BAND_MAX = 6;
const minWeight = ex => (usesPlates(ex) ? barOf(ex) : isWeighted(ex) ? ex.inc : ex.type === 'band' ? 1 : -Infinity);

// 그 기구로 실제 만들 수 있는 무게로 내림
export function snapDown(ex, w) {
  if (ex.type === 'kettlebell') return KETTLEBELLS.findLast(k => k <= w + 1e-6) ?? KETTLEBELLS[0];
  const base = usesPlates(ex) ? barOf(ex) : 0;
  const v = base + Math.floor((w - base) / ex.inc + 1e-6) * ex.inc;
  return Math.round(Math.max(minWeight(ex), v) * 1000) / 1000;
}

// 한 단계 위(dir 1) 또는 아래(dir -1)
export function stepWeight(ex, w, dir) {
  if (ex.type === 'kettlebell') {
    return dir > 0 ? KETTLEBELLS.find(k => k > w) ?? w : KETTLEBELLS.findLast(k => k < w) ?? w;
  }
  if (ex.type === 'band') return Math.min(BAND_MAX, Math.max(1, w + dir));
  const v = Math.round((w + dir * ex.inc) * 1000) / 1000;
  return dir < 0 ? Math.min(w, Math.max(minWeight(ex), v)) : Math.max(minWeight(ex), v);
}

// ─── 내 몸에 맞추기 ──────────────────────────────────────
// 제지방량: Boer 공식. 평균 체형의 비율로 나눠 "근력에 쓰이는 체중"으로 환산한다.
export function leanMass({ sex, height, weight }) {
  const m = 0.407 * weight + 0.267 * height - 19.2;
  const f = 0.252 * weight + 0.473 * height - 48.3;
  return sex === 'm' ? m : sex === 'f' ? f : (m + f) / 2;
}

const BUILD_FACTOR = { lean: 0.95, normal: 1, muscular: 1.08, heavy: 0.93 };
export function strengthMass(p) {
  const share = p.sex === 'm' ? 0.774 : p.sex === 'f' ? 0.74 : 0.757;
  const kg = (leanMass(p) / share) * (BUILD_FACTOR[p.build] ?? 1);
  return Math.min(p.weight * 1.1, Math.max(p.weight * 0.6, kg));
}

// 체중이 늘어도 근력은 비례해서 늘지 않는다(체중의 0.67제곱).
export function standardOf(lift, tier, p, mass = p.weight) {
  const of = sex => {
    const s = STANDARDS[sex];
    return s[lift][tier] * s.ref * (mass / s.ref) ** 0.67;
  };
  return p.sex ? of(p.sex) : (of('m') + of('f')) / 2;
}

export function strengthLevel(lift, oneRm, p) {
  if (!p?.weight || !STANDARDS.m[lift]) return null;
  const marks = [0, 1, 2, 3].map(t => standardOf(lift, t, p));
  const level = marks.filter(m => oneRm >= m).length;
  return { level, marks, ratio: oneRm / p.weight, next: marks[level] ?? null };
}

const EXP_FACTOR = { new: 0.7, some: 0.9, trained: 1.1 };
// 첫 무게 추천. 목표 상한까지 반복해도 여유가 남도록 10% 낮춘다.
export function startingWeight(ex, p) {
  if (!ex.ref || !p?.weight || !p?.height) return null;
  const [lift, ratio] = ex.ref;
  const oneRm = standardOf(lift, 0, p, strengthMass(p)) * (EXP_FACTOR[p.exp] ?? EXP_FACTOR.new) * ratio;
  const raw = weightForReps(oneRm, Math.min(ex.hi, MAX_REPS_FOR_1RM)) * 0.9;
  const w = snapDown(ex, raw);
  return { w, tooHeavy: w > raw * 1.15 };
}

// 맨몸 운동에서 실제로 드는 무게
export const bodyLoad = (ex, w, weight) => Math.max(0, (weight || 0) * (ex.bw || 0) + (w || 0));

// 해당 종목을 실제로 한 기록만, 최신순
export function historyOf(exId, sessions, before = Infinity) {
  const out = [];
  for (const s of sessions) {
    if (s.start >= before) continue;
    const sets = s.items.filter(i => i.ex === exId).flatMap(workSets);
    if (sets.length) out.push({ id: s.id, start: s.start, sets });
  }
  return out.sort((a, b) => b.start - a.start);
}

// 한 세션을 대표하는 값: 중량 종목은 추정 1RM, 맨몸·버티기는 최고 반복/초
export function sessionBest(ex, sets) {
  let best = null;
  for (const s of sets) {
    const v = isWeighted(ex) ? e1rm(s.w, s.r) : s.r;
    if (v != null && (best == null || v > best.value)) best = { value: v, set: s };
  }
  return best;
}

// 과거 기록이 있을 때만 신기록으로 친다 (첫 기록은 기준점일 뿐)
export function isRecord(ex, set, history) {
  if (!history.length || set.warm || !(set.r > 0)) return false;
  const past = history.flatMap(h => h.sets);
  if (isWeighted(ex)) {
    const v = e1rm(set.w, set.r);
    if (v == null) return false;
    return past.every(p => (e1rm(p.w, p.r) ?? 0) < v - 1e-6);
  }
  return !past.some(p => (p.w || 0) >= (set.w || 0) && p.r >= set.r);
}

// ─── 점진적 과부하: 이중 점진법 ──────────────────────────
// 목표 범위(lo~hi) 안에서 반복을 먼저 늘리고, 모든 세트가 hi에 닿으면 증량한다.
// 같은 무게로 3번 연속 제자리면 10% 낮춰 다시 쌓는다.
export function suggest(ex, history, profile) {
  if (!history.length) {
    const start = startingWeight(ex, profile);
    return { kind: 'first', w: start?.w ?? (ex.type === 'band' ? 1 : null), tooHeavy: !!start?.tooHeavy, reps: [ex.lo] };
  }

  const top = h => {
    const w = Math.max(...h.sets.map(s => s.w || 0));
    return { w, reps: h.sets.filter(s => (s.w || 0) === w).map(s => s.r) };
  };
  const last = top(history[0]);
  const hitTop = last.reps.every(r => r >= ex.hi);

  if (hitTop) {
    const w = stepWeight(ex, last.w, 1);
    if (w > last.w && (isWeighted(ex) || last.w !== 0 || ex.loadable)) {
      return { kind: 'up', w, reps: [ex.lo], from: last };
    }
    const step = ex.type === 'time' ? 5 : 1;
    return { kind: 'beyond', w: last.w, reps: last.reps.map(r => r + step), from: last };
  }

  const sum = a => a.reduce((x, y) => x + y, 0);
  if (isWeighted(ex) && history.length >= 3) {
    const [a, b, c] = history.slice(0, 3).map(top);
    const flat = a.w === b.w && b.w === c.w && sum(a.reps) <= sum(c.reps) && sum(b.reps) <= sum(c.reps);
    // 가장 작은 단위로도 줄일 수 없을 만큼 가벼우면 감량 제안을 하지 않는다
    const w = snapDown(ex, last.w * 0.9);
    if (flat && w > 0 && w < last.w) return { kind: 'deload', w, reps: [ex.hi], from: last };
  }

  const step = ex.type === 'time' ? 5 : 1;
  return { kind: 'reps', w: last.w, reps: last.reps.map(r => Math.min(ex.hi, r + step)), from: last };
}

// 제안을 세트 수만큼 펼친다. 지난번보다 세트가 많으면 마지막 값을 이어 쓴다.
export function planSets(ex, count, history, profile) {
  const s = suggest(ex, history, profile);
  return Array.from({ length: count }, (_, i) => ({
    w: s.w ?? (isWeighted(ex) ? null : 0),
    r: s.reps[Math.min(i, s.reps.length - 1)],
    done: false,
  }));
}

// ─── 근육 볼륨과 피로도 ──────────────────────────────────
export function startOfWeek(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // 월요일 시작
  return d.getTime();
}

export function addWeeks(ts, n) {
  const d = new Date(ts);
  d.setDate(d.getDate() + n * 7); // 서머타임이 있는 지역에서도 자정 유지
  return d.getTime();
}

export const PRIMARY = 1;
export const SECONDARY = 0.5;

const eachLoad = (session, exOf, fn) => {
  for (const item of session.items) {
    const ex = exOf(item.ex);
    if (!ex) continue;
    const n = workSets(item).length;
    if (!n) continue;
    for (const m of ex.primary) fn(m, n * PRIMARY, ex, n);
    for (const m of ex.secondary) fn(m, n * SECONDARY, ex, n);
  }
};

// 기간 안의 근육별 세트 수 (주동근 1세트, 보조근 0.5세트)
export function muscleVolume(sessions, exOf, from = -Infinity, to = Infinity) {
  const out = {};
  for (const m in MUSCLES) out[m] = { sets: 0, by: {}, last: null };
  for (const s of sessions) {
    if (s.start < from || s.start >= to) continue;
    eachLoad(s, exOf, (m, load, ex) => {
      const o = out[m];
      if (!o) return;
      o.sets += load;
      o.by[ex.id] = (o.by[ex.id] || 0) + load;
      o.last = Math.max(o.last ?? 0, s.start);
    });
  }
  return out;
}

// 지수 감쇠 모델. 큰 근육 10세트는 약 3일, 작은 근육은 약 2일 반 뒤 '회복'(25% 미만)이 된다.
export const HALF_LIFE = { big: 30, small: 22 }; // 시간
const SATURATION = 6;
export const RECOVERED = 25;
const recoveredLoad = -SATURATION * Math.log(1 - RECOVERED / 100);

export function muscleFatigue(sessions, exOf, now) {
  const load = {};
  for (const m in MUSCLES) load[m] = 0;
  for (const s of sessions) {
    const age = now - (s.end || s.start);
    if (age < -HOUR || age > 21 * DAY) continue;
    eachLoad(s, exOf, (m, n) => {
      if (!(m in load)) return;
      const hl = MUSCLES[m].big ? HALF_LIFE.big : HALF_LIFE.small;
      load[m] += n * 0.5 ** (Math.max(0, age) / HOUR / hl);
    });
  }
  const out = {};
  for (const m in MUSCLES) {
    const hl = MUSCLES[m].big ? HALF_LIFE.big : HALF_LIFE.small;
    out[m] = {
      pct: 100 * (1 - Math.exp(-load[m] / SATURATION)),
      hours: load[m] > recoveredLoad ? Math.log2(load[m] / recoveredLoad) * hl : 0,
    };
  }
  return out;
}

// 색 단계 0~5
export const VOLUME_STEPS = [3, 6, 10, 16];
export const FATIGUE_STEPS = [25, 45, 65, 80];
export const levelOf = (v, steps, floor = 0) => (v <= floor ? 0 : 1 + steps.filter(s => v >= s).length);

// ─── 세션 요약 ──────────────────────────────────────────
export function sessionStats(session, exOf, bodyweight = session.bw) {
  let sets = 0, volume = 0;
  for (const item of session.items) {
    const ex = exOf(item.ex);
    if (!ex) continue;
    for (const s of workSets(item)) {
      sets++;
      if (ex.type === 'time' || ex.type === 'band') continue;
      const load = ex.type === 'bodyweight'
        ? bodyLoad(ex, s.w, bodyweight)
        : (s.w || 0) * (ex.pieces || 1);
      volume += load * s.r;
    }
  }
  return { sets, volume, minutes: session.end ? Math.max(1, Math.round((session.end - session.start) / 60e3)) : null };
}

// 기록을 깬 종목별 최고 세트
export function sessionRecords(session, sessions, exOf) {
  const out = [];
  for (const id of new Set(session.items.map(i => i.ex))) {
    const ex = exOf(id);
    if (!ex) continue;
    const past = historyOf(id, sessions.filter(s => s.id !== session.id), session.start);
    const recs = session.items.filter(i => i.ex === id).flatMap(workSets).filter(s => isRecord(ex, s, past));
    if (recs.length) out.push({ ex, ...sessionBest(ex, recs) });
  }
  return out;
}
