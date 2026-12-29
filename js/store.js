// 기록 저장소. 모든 데이터는 이 기기의 IndexedDB에만 저장된다.
import { LIBRARY, DEFAULT_ROUTINES, TYPES, MUSCLES, TYPE_DEFAULTS } from './exercises.js';

export const DEFAULT_SETTINGS = {
  sound: true, vibrate: true, notify: false, wake: true, autoRest: true,
  theme: 'system',
  gear: Object.keys(TYPES),
  calc: { total: 60, bar: 20 },
  plates: [[25, 0], [20, 8], [15, 2], [10, 4], [5, 4], [2.5, 2], [1.25, 2], [0.5, 0]].map(([kg, pairs]) => ({ kg, pairs })),
};

export const S = {
  sessions: [],        // 끝난 운동, 최신순
  routines: [],
  custom: [],          // 직접 만든 종목
  over: {},            // 종목별 설정 덮어쓰기 { 종목id: { inc, lo, hi, rest, bar } }
  profile: null,       // { sex, height, weight, build, exp }
  settings: structuredClone(DEFAULT_SETTINGS),
  active: null,        // 진행 중인 운동
  timer: null,         // { end, total, label }
};
export const KEYS = ['routines', 'custom', 'over', 'profile', 'settings', 'active', 'timer'];

let db = null;
const wrap = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function load() {
  const open = indexedDB.open('hanpandeo', 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('sessions', { keyPath: 'id' });
    open.result.createObjectStore('kv');
  };
  db = await wrap(open);
  const tx = db.transaction(['sessions', 'kv']);
  const kv = tx.objectStore('kv');
  const [sessions, ...vals] = await Promise.all([wrap(tx.objectStore('sessions').getAll()), ...KEYS.map(k => wrap(kv.get(k)))]);
  S.sessions = sortSessions(sessions);
  KEYS.forEach((k, i) => { if (vals[i] !== undefined) S[k] = vals[i]; });
  S.settings = { ...structuredClone(DEFAULT_SETTINGS), ...S.settings };
  if (vals[0] === undefined) S.routines = structuredClone(DEFAULT_ROUTINES);
}

const sortSessions = a => a.sort((x, y) => y.start - x.start);

let onError = () => {};
export const onSaveError = fn => { onError = fn; };

function write(stores, fn) {
  return new Promise(ok => {
    try {
      const tx = db.transaction(stores, 'readwrite');
      fn(tx);
      tx.oncomplete = () => ok(true);
      tx.onerror = tx.onabort = () => { onError(tx.error); ok(false); };
    } catch (e) { onError(e); ok(false); }
  });
}

export const save = (...keys) => write(['kv'], tx => {
  for (const k of keys) tx.objectStore('kv').put(S[k], k);
});

export function putSession(s) {
  S.sessions = sortSessions([...S.sessions.filter(x => x.id !== s.id), s]);
  return write(['sessions'], tx => tx.objectStore('sessions').put(s));
}
export function dropSessions(ids) {
  const gone = new Set(ids);
  S.sessions = S.sessions.filter(s => !gone.has(s.id));
  return write(['sessions'], tx => ids.forEach(id => tx.objectStore('sessions').delete(id)));
}
export function putSessions(list) {
  const ids = new Set(list.map(s => s.id));
  S.sessions = sortSessions([...S.sessions.filter(s => !ids.has(s.id)), ...list]);
  return write(['sessions'], tx => list.forEach(s => tx.objectStore('sessions').put(s)));
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ─── 종목 ───────────────────────────────────────────────
const lib = new Map(LIBRARY.map(e => [e.id, e]));
export function exOf(id) {
  const base = lib.get(id) ?? S.custom.find(e => e.id === id);
  return base && S.over[id] ? { ...base, ...S.over[id] } : base;
}
export const allExercises = () => [...S.custom.filter(e => !e.gone), ...LIBRARY].map(e => exOf(e.id));

// ─── 백업 ───────────────────────────────────────────────
export function exportData() {
  const { sessions, routines, custom, over, profile, settings } = S;
  return JSON.stringify({ app: 'hanpandeo', version: 1, sessions, routines, custom, over, profile, settings });
}

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
const str = (v, max = 80) => (typeof v === 'string' ? v.slice(0, max) : undefined);
const list = v => (Array.isArray(v) ? v : []);
const idOk = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);

// 백업 파일은 외부 입력이므로 아는 필드만 골라 담는다
export function parseBackup(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'hanpandeo') throw new Error('이 앱의 백업 파일이 아닙니다');
  const muscles = v => list(v).filter(m => Object.hasOwn(MUSCLES, m));
  const custom = list(d.custom).filter(e => idOk(e?.id) && Object.hasOwn(TYPES, e.type) && muscles(e.primary).length).map(e => ({
    ...TYPE_DEFAULTS[e.type], id: e.id, name: str(e.name) || '이름 없는 종목', type: e.type, custom: true, gone: !!e.gone,
    primary: muscles(e.primary), secondary: muscles(e.secondary), bw: num(e.bw, 0, 2), pieces: num(e.pieces, 1, 2),
  }));
  const known = new Set([...lib.keys(), ...custom.map(e => e.id)]);
  const over = {};
  for (const [id, o] of Object.entries(d.over ?? {})) {
    if (!known.has(id) || !o) continue;
    const clean = { inc: num(o.inc, 0.25, 50), lo: num(o.lo, 1, 600), hi: num(o.hi, 1, 600), rest: num(o.rest, 0, 900), bar: num(o.bar, 0, 100) };
    over[id] = Object.fromEntries(Object.entries(clean).filter(([, v]) => v !== undefined));
  }
  const sessions = list(d.sessions).filter(s => idOk(s?.id) && num(s.start, 1, 1e14)).map(s => ({
    id: s.id, name: str(s.name) || '운동', start: s.start, end: num(s.end, s.start, 1e14) ?? s.start + 3600e3,
    bw: num(s.bw, 20, 400), sample: !!s.sample,
    items: list(s.items).filter(i => known.has(i?.ex)).map(i => ({
      ex: i.ex, note: str(i.note, 300),
      sets: list(i.sets).map(x => ({ w: num(x?.w, -300, 2000) ?? 0, r: num(x?.r, 1, 3600) ?? 0, done: x?.done !== false, warm: !!x?.warm })).filter(x => x.r > 0),
    })),
  }));
  const routines = list(d.routines).filter(r => idOk(r?.id)).map(r => ({
    id: r.id, name: str(r.name) || '루틴', items: list(r.items).filter(i => known.has(i?.ex)).map(i => ({ ex: i.ex, sets: num(i.sets, 1, 20) ?? 3 })),
  }));
  const p = d.profile;
  const profile = p && num(p.height, 100, 250) && num(p.weight, 25, 300) ? {
    sex: ['m', 'f'].includes(p.sex) ? p.sex : null, height: p.height, weight: p.weight,
    build: ['lean', 'normal', 'muscular', 'heavy'].includes(p.build) ? p.build : 'normal',
    exp: ['new', 'some', 'trained'].includes(p.exp) ? p.exp : 'new',
  } : null;
  return { sessions, routines, custom, over, profile };
}
