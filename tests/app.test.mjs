import test from 'node:test';
import assert from 'node:assert/strict';
import { S, parseBackup, exportData, exOf } from '../js/store.js';
import { sampleSessions } from '../js/sample.js';
import { bodySvg } from '../js/body.js';
import { MUSCLES } from '../js/exercises.js';
import { stamp } from '../tools/stamp.mjs';

test('백업: 내보낸 파일을 다시 읽으면 기록이 그대로', () => {
  S.sessions = sampleSessions(Date.now(), null);
  const back = parseBackup(exportData());
  assert.equal(back.sessions.length, S.sessions.length);
  assert.deepEqual(back.sessions[4].items[0].sets.map(s => [s.w, s.r]), S.sessions[4].items[0].sets.map(s => [s.w, s.r]));
  S.sessions = [];
});

test('백업: 잘못된 값은 버린다', () => {
  assert.throws(() => parseBackup('{"a":1}'), /백업 파일이 아닙니다/);
  assert.throws(() => parseBackup('x'), SyntaxError);
  const d = parseBackup(JSON.stringify({
    app: 'hanpandeo', profile: { height: 9999, weight: 70 }, over: { bench: { inc: -5, rest: 60 }, nope: { inc: 1 } },
    custom: [{ id: 'c-1', type: 'constructor', primary: ['chest'] }],
    sessions: [{ id: '"><b>', start: 1 }, { id: 'ok', start: 1000, items: [{ ex: 'nope', sets: [] }, { ex: 'bench', sets: [{ w: 60, r: 1e9 }, { w: 60, r: 5 }] }] }],
  }));
  assert.equal(d.profile, null);
  assert.deepEqual(d.over, { bench: { rest: 60 } });
  assert.equal(d.custom.length, 0);
  assert.equal(d.sessions.length, 1);
  assert.equal(d.sessions[0].items[0].sets.length, 1);
});

test('예시 기록: 모두 표시가 붙고 미래 날짜가 없다', () => {
  const now = Date.now(), list = sampleSessions(now, null);
  assert.ok(list.every(s => s.sample && s.start < s.end && s.end < now));
  assert.ok(list.every(s => s.items.every(i => exOf(i.ex) && i.sets.every(x => x.w != null && x.r > 0))));
});

test('도식: 모든 근육이 그려지고 어떤 체형에서도 그림 밖으로 나가지 않는다', () => {
  const all = bodySvg('front', { act: true }) + bodySvg('back', { act: true });
  for (const m in MUSCLES) assert.ok(all.includes(`data-m="${m}"`), m);
  for (const sex of ['m', 'f', null]) for (const build of ['lean', 'normal', 'muscular', 'heavy']) for (const weight of [40, 75, 160]) {
    const svg = bodySvg('front', { profile: { sex, build, height: 170, weight } });
    assert.ok(!svg.includes('NaN'));
    const xs = [...svg.matchAll(/ d="([^"]+)"/g)].flatMap(m => m[1].match(/-?[\d.]+/g).filter((_, i) => i % 2 === 0).map(Number));
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= 210, `${sex} ${build} ${weight}kg: ${Math.min(...xs)}~${Math.max(...xs)}`);
  }
});

test('배포: sw.js의 캐시 버전이 파일 내용과 맞는다 (틀리면 npm run stamp)', async () => {
  assert.equal((await stamp({ write: false })).fresh, true);
});
