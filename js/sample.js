// 둘러보기용 예시 기록. sample 표시가 붙어 설정에서 한 번에 지울 수 있다.
import { DEFAULT_ROUTINES } from './exercises.js';
import { planSets, historyOf } from './logic.js';
import { exOf } from './store.js';

export function sampleSessions(now, profile) {
  const who = profile ?? { sex: null, height: 170, weight: 68, build: 'normal', exp: 'some' };
  const days = [35, 33, 31, 28, 26, 24, 21, 19, 17, 14, 12, 10, 7, 5, 3, 1.2, 0.2], order = ['push', 'pull', 'legs'];
  const out = [];
  days.forEach((ago, n) => {
    const r = DEFAULT_ROUTINES.find(x => x.id === order[n % 3]), start = now - ago * 864e5;
    out.push({
      id: `sample-${n}`, name: r.name, routine: r.id, start, end: start + (52 + (n * 7) % 19) * 60e3, bw: who.weight, sample: true,
      items: r.items.map(({ ex: id, sets }) => {
        const ex = exOf(id), wave = (n + id.length) % 4 === 0 ? 1 : 0; // 가끔 목표보다 한 번 덜 한다
        return { ex: id, sets: planSets(ex, sets, historyOf(id, out), who).map((s, i) => ({ ...s, r: Math.max(1, Math.min(ex.hi, s.r + (n % 5 === 0 ? 1 : 2) - (i > 1 ? wave : 0))), done: true })) };
      }),
    });
  });
  return out;
}
