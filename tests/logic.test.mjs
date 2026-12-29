import test from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY, MUSCLES, GROUPS, DEFAULT_ROUTINES, TYPES, STANDARDS } from '../js/exercises.js';
import {
  e1rm, repFactor, weightForReps, solvePlates, suggest, planSets, isRecord, historyOf,
  muscleVolume, muscleFatigue, startOfWeek, addWeeks, levelOf, VOLUME_STEPS, sessionStats, sessionRecords,
  snapDown, stepWeight, startingWeight, strengthLevel, leanMass, bodyLoad, usesPlates, barOf, isWeighted,
} from '../js/logic.js';

const byId = Object.fromEntries(LIBRARY.map(e => [e.id, e]));
const exOf = id => byId[id];
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const HOUR = 3600e3;

const FULL = [25, 20, 15, 10, 5, 2.5, 1.25].map(kg => ({ kg, pairs: 10 }));
const set = (w, r, extra = {}) => ({ w, r, done: true, ...extra });
const sess = (id, start, ex, sets) => ({ id, start, end: start + HOUR, items: [{ ex, sets }] });
const hist = (...sessions) => sessions.map((sets, i) => ({ id: i, start: 100 - i, sets }));

test('1RM: 알려진 값', () => {
  assert.equal(e1rm(100, 1), 100);
  near(e1rm(100, 5), (100 * (1 + 5 / 30) + 100 * 36 / 32) / 2);
  near(e1rm(100, 10), 133.333);
  assert.equal(e1rm(100, 21), null);
  assert.equal(e1rm(0, 5), null);
  assert.equal(e1rm(100, 0), null);
});

test('1RM: 반복이 늘면 항상 커지고, 역산하면 원래 무게가 나온다', () => {
  for (let r = 2; r <= 20; r++) assert.ok(repFactor(r) > repFactor(r - 1), `${r}회`);
  for (let r = 1; r <= 20; r++) near(weightForReps(e1rm(82.5, r), r), 82.5);
});

test('원판: 흔한 무게', () => {
  assert.deepEqual(solvePlates(60, 20, FULL).plates, [20]);
  assert.deepEqual(solvePlates(100, 20, FULL).plates, [25, 15]);
  assert.deepEqual(solvePlates(120, 20, FULL.filter(p => p.kg < 25)).plates, [20, 20, 10]); // 20+15+15보다
  assert.deepEqual(solvePlates(142.5, 20, FULL).plates, [25, 25, 10, 1.25]);
  assert.deepEqual(solvePlates(20, 20, FULL).plates, []);
  assert.equal(solvePlates(20, 20, FULL).exact, true);
});

test('원판: 큰 것부터 끼우면 놓치는 조합을 찾는다', () => {
  const inv = [{ kg: 25, pairs: 1 }, { kg: 20, pairs: 1 }, { kg: 10, pairs: 1 }];
  const r = solvePlates(80, 20, inv); // 한쪽 30: 25를 먼저 끼우면 5가 없어 실패
  assert.equal(r.exact, true);
  assert.deepEqual(r.plates, [20, 10]);
});

test('원판: 보유 수량을 넘지 않는다', () => {
  const r = solvePlates(100, 20, [{ kg: 20, pairs: 1 }, { kg: 10, pairs: 4 }]);
  assert.deepEqual(r.plates, [20, 10, 10]);
});

test('원판: 딱 맞지 않으면 아래·위 무게를 알려준다', () => {
  const r = solvePlates(61, 20, FULL);
  assert.equal(r.exact, false);
  assert.equal(r.total, 60);
  assert.equal(r.above, 62.5);
  const light = solvePlates(15, 20, FULL);
  assert.equal(light.tooLight, true);
  assert.equal(light.above, 20);
  const none = solvePlates(60, 20, []);
  assert.equal(none.total, 20);
  assert.equal(none.above, null);
});

test('원판: 20~300kg 모든 2.5kg 단위에서 합이 맞고 무거운 것이 안쪽', () => {
  for (let t = 20; t <= 300; t += 2.5) {
    const r = solvePlates(t, 20, FULL);
    assert.equal(r.exact, true, `${t}kg`);
    near(20 + 2 * r.plates.reduce((a, b) => a + b, 0), t);
    assert.deepEqual(r.plates, [...r.plates].sort((a, b) => b - a));
  }
});

test('과부하: 모든 세트가 상한에 닿으면 증량, 아니면 반복 +1', () => {
  const b = byId.bench; // 6~10회, +2.5
  assert.deepEqual(suggest(b, []).kind, 'first');
  const up = suggest(b, hist([set(80, 10), set(80, 10), set(80, 11)]));
  assert.equal(up.kind, 'up');
  assert.equal(up.w, 82.5);
  assert.deepEqual(up.reps, [6]);
  const reps = suggest(b, hist([set(80, 10), set(80, 9), set(80, 8)]));
  assert.equal(reps.kind, 'reps');
  assert.equal(reps.w, 80);
  assert.deepEqual(reps.reps, [10, 10, 9]);
});

test('과부하: 같은 무게로 3번 제자리면 약 10% 감량, 감량 직후 또 감량하지 않는다', () => {
  const b = byId.bench;
  const flat = [set(80, 7), set(80, 6)];
  const d = suggest(b, hist(flat, flat, flat));
  assert.equal(d.kind, 'deload');
  assert.equal(d.w, 70); // 72kg를 2.5kg 단위로 내림
  assert.equal(suggest(b, hist([set(70, 8)], flat, flat, flat)).kind, 'reps');
  assert.equal(suggest(b, hist([set(80, 8), set(80, 7)], flat, flat)).kind, 'reps');
});

test('과부하: 맨몸과 버티기', () => {
  const p = suggest(byId.pushup, hist([set(0, 20), set(0, 20)]));
  assert.equal(p.kind, 'beyond');
  assert.deepEqual(p.reps, [21, 21]);
  const pull = suggest(byId.pullup, hist([set(0, 10), set(0, 10)]));
  assert.equal(pull.kind, 'up');
  assert.equal(pull.w, 2.5);
  assert.deepEqual(suggest(byId.plank, hist([set(0, 40)])).reps, [45]);
});

test('과부하: 세트 계획은 요청한 수만큼, 모두 미완료', () => {
  const p = planSets(byId.bench, 4, hist([set(80, 8), set(80, 7)]));
  assert.deepEqual(p.map(s => [s.w, s.r, s.done]), [[80, 9, false], [80, 8, false], [80, 8, false], [80, 8, false]]);
  assert.equal(planSets(byId.bench, 3, [])[0].w, null);
});

test('기록: 완료하지 않은 세트와 워밍업은 세지 않는다', () => {
  const s = sess('a', 1000, 'bench', [set(40, 10, { warm: true }), set(80, 8), { w: 80, r: 8, done: false }]);
  assert.equal(historyOf('bench', [s])[0].sets.length, 1);
  assert.equal(sessionStats(s, exOf).sets, 1);
  assert.equal(sessionStats(s, exOf).volume, 640);
});

test('기록: 신기록 판정', () => {
  const h = hist([set(80, 8)]);
  assert.equal(isRecord(byId.bench, set(80, 9), h), true);
  assert.equal(isRecord(byId.bench, set(80, 8), h), false);
  assert.equal(isRecord(byId.bench, set(80, 9), []), false);
  assert.equal(isRecord(byId.pullup, set(5, 5), hist([set(0, 10)])), true);
  assert.equal(isRecord(byId.pullup, set(0, 9), hist([set(0, 10)])), false);
  const a = sess('a', 1000, 'bench', [set(80, 8)]);
  const b = sess('b', 2000, 'bench', [set(80, 9), set(82.5, 8)]);
  const r = sessionRecords(b, [a, b], exOf);
  assert.equal(r.length, 1);
  assert.equal(r[0].set.w, 82.5);
});

test('주간: 월요일 0시에 시작하고 일요일은 그 주에 속한다', () => {
  const mon = new Date(2026, 11, 28).getTime();
  assert.equal(startOfWeek(new Date(2026, 11, 28, 0, 0).getTime()), mon);
  assert.equal(startOfWeek(new Date(2027, 0, 3, 23, 59).getTime()), mon);
  assert.equal(startOfWeek(new Date(2027, 0, 4).getTime()), addWeeks(mon, 1));
});

test('볼륨: 주동근 1, 보조근 0.5세트', () => {
  const v = muscleVolume([sess('a', 1000, 'bench', [set(80, 8), set(80, 8), set(80, 8), set(80, 8)])], exOf);
  assert.equal(v.chest.sets, 4);
  assert.equal(v.triceps.sets, 2);
  assert.equal(v.quads.sets, 0);
  assert.equal(v.chest.by.bench, 4);
  assert.equal(muscleVolume([sess('a', 1000, 'bench', [set(80, 8)])], exOf, 2000).chest.sets, 0);
});

test('피로도: 운동 직후 가장 높고 시간이 지나면 회복된다', () => {
  const s = sess('a', 0, 'bench', Array(10).fill(set(80, 8)));
  const at = h => muscleFatigue([s], exOf, s.end + h * HOUR).chest;
  assert.ok(at(0).pct > 75);
  assert.ok(at(24).pct < at(0).pct);
  assert.ok(at(at(0).hours + 0.1).pct < 25);
  assert.ok(at(0).hours > 60 && at(0).hours < 90, `${at(0).hours}시간`);
  assert.equal(at(100).hours, 0);
  assert.equal(muscleFatigue([], exOf, 0).chest.pct, 0);
});

test('색 단계', () => {
  assert.deepEqual([0, 0.5, 3, 6, 10, 16, 40].map(v => levelOf(v, VOLUME_STEPS)), [0, 1, 2, 3, 4, 5, 5]);
});

test('종목 데이터: 중복 id 없음, 근육·루틴 참조가 모두 유효', () => {
  assert.equal(new Set(LIBRARY.map(e => e.id)).size, LIBRARY.length);
  for (const e of LIBRARY) {
    assert.ok(e.primary.length && e.lo < e.hi, e.name);
    for (const m of [...e.primary, ...e.secondary]) assert.ok(MUSCLES[m], `${e.name}: ${m}`);
    assert.ok(!e.primary.some(m => e.secondary.includes(m)), e.name);
  }
  assert.deepEqual(new Set(Object.values(GROUPS).flat()), new Set(Object.keys(MUSCLES)));
  for (const m in MUSCLES) assert.ok(LIBRARY.some(e => e.primary.includes(m)), `${m} 주동 종목 없음`);
  for (const r of DEFAULT_ROUTINES) for (const i of r.items) assert.ok(byId[i.ex], i.ex);
});

const man = { sex: 'm', height: 175, weight: 75, build: 'normal', exp: 'new' };
const woman = { sex: 'f', height: 162, weight: 58, build: 'normal', exp: 'new' };

test('기구별 단위: 케틀벨은 규격, 스미스는 봉 무게 기준, 밴드는 1~6단계', () => {
  assert.equal(stepWeight(byId['kb-swing'], 20, 1), 24);
  assert.equal(stepWeight(byId['kb-swing'], 24, -1), 20);
  assert.equal(stepWeight(byId['kb-swing'], 48, 1), 48);
  assert.equal(snapDown(byId['kb-swing'], 23), 20);
  assert.equal(snapDown(byId['smith-bench'], 41), 40);
  assert.equal(snapDown(byId['smith-bench'], 5), 15);
  assert.equal(stepWeight(byId.bench, 20, -1), 20);
  assert.equal(stepWeight(byId['band-row'], 6, 1), 6);
  assert.equal(stepWeight(byId.pullup, 0, -1), -2.5);
  assert.equal(suggest(byId['kb-swing'], hist([set(20, 20)])).w, 24);
  assert.equal(suggest(byId['band-row'], hist([set(6, 20)])).kind, 'beyond');
  assert.equal(suggest(byId.pullup, hist([set(-10, 10)])).w, -7.5);
});

test('내 몸: 제지방량 공식', () => {
  near(leanMass(man), 58.05);
  near(leanMass(woman), 42.942);
});

test('내 몸: 시작 무게는 몸무게·경험에 따라 커지고 기구에서 만들 수 있는 값', () => {
  for (const p of [man, woman, { ...man, sex: null }]) {
    for (const e of LIBRARY.filter(isWeighted)) {
      const s = startingWeight(e, p);
      assert.ok(s && s.w > 0, e.name);
      assert.equal(snapDown(e, s.w), s.w, `${e.name} ${s.w}`);
      if (usesPlates(e)) assert.ok(s.w >= barOf(e), e.name);
      assert.ok(startingWeight(e, { ...p, exp: 'trained' }).w >= s.w, e.name);
      assert.ok(startingWeight(e, { ...p, weight: p.weight + 20 }).w >= s.w, e.name);
    }
  }
  assert.equal(startingWeight(byId.bench, woman).tooHeavy, true); // 빈 봉도 무겁다고 알려야 한다
  assert.equal(startingWeight(byId.bench, {}), null);
});

test('내 몸: 근력 수준은 1RM이 오르면 올라간다', () => {
  assert.equal(strengthLevel('bench', 40, man).level, 0);
  assert.equal(strengthLevel('bench', 75, man).level, 2);
  assert.equal(strengthLevel('bench', 200, man).next, null);
  assert.equal(strengthLevel('bench', 75, {}), null);
  for (const s of Object.values(STANDARDS)) for (const l of ['bench', 'squat', 'deadlift', 'ohp']) {
    assert.deepEqual(s[l], [...s[l]].sort((a, b) => a - b));
  }
});

test('내 몸: 맨몸 운동 부하와 볼륨에 체중이 들어간다', () => {
  assert.equal(bodyLoad(byId.pushup, 0, 75), 48);
  assert.equal(bodyLoad(byId.pullup, -100, 75), 0);
  const s = { ...sess('a', 0, 'pullup', [set(5, 10)]), bw: 75 };
  assert.equal(sessionStats(s, exOf).volume, 800);
  assert.equal(sessionStats(sess('b', 0, 'db-bench', [set(20, 10)]), exOf).volume, 400);
});

test('종목 데이터: 모든 기구 종류에 종목이 있고, kg 종목은 시작 무게 기준을 가진다', () => {
  for (const t in TYPES) assert.ok(LIBRARY.some(e => e.type === t), t);
  for (const e of LIBRARY.filter(isWeighted)) assert.ok(e.ref, e.name);
});
