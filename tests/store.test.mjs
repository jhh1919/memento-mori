import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, todayKST } from '../js/store.js';

function fakeStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    key: i => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}
const d1 = new Date('2026-12-16T10:00:00+09:00');
const d2 = new Date('2026-12-17T10:00:00+09:00');

test('오늘은 한국 시간 기준', () => {
  assert.equal(todayKST(new Date('2026-12-15T16:00:00Z')), '2026-12-16');
});

test('프로필 저장과 읽기', () => {
  const s = createStore(fakeStorage());
  assert.equal(s.getProfile(), null);
  s.saveProfile({ name: '디보트', birthISO: '1979-01-01', sex: 'M', method: 'manual', lifespanYears: 80, endDateISO: '2059-01-01' });
  assert.equal(s.getProfile().name, '디보트');
});

test('같은 날 두 번 저장하면 1개, 두 번째 내용', () => {
  const s = createStore(fakeStorage());
  s.saveToday('첫 생각', d1, 100);
  s.saveToday('고친 생각', d1, 100);
  assert.deepEqual(s.getJournal(), [{ date: '2026-12-16', text: '고친 생각', daysLeft: 100 }]);
  s.saveToday('다음 날', d2, 99);
  assert.equal(s.getJournal().length, 2);
  assert.equal(s.getJournal()[0].date, '2026-12-17');
});

test('300자 초과는 저장 거부', () => {
  const s = createStore(fakeStorage());
  assert.throws(() => s.saveToday('가'.repeat(301), d1, 1));
  s.saveToday('가'.repeat(300), d1, 1);
});

test('지난 기록은 바뀌지 않는다', () => {
  const s = createStore(fakeStorage());
  s.saveToday('어제', d1, 100);
  s.saveToday('오늘', d2, 99);
  assert.equal(s.getJournal().find(e => e.date === '2026-12-16').text, '어제');
});

test('설정 값', () => {
  const s = createStore(fakeStorage());
  assert.equal(s.getSetting('format', 'dhms'), 'dhms');
  s.setSetting('format', 'ymd');
  assert.equal(s.getSetting('format', 'dhms'), 'ymd');
});

test('백업 내보내기 → 불러오기', () => {
  const a = createStore(fakeStorage());
  a.saveProfile({ name: 'x', birthISO: '1980-01-01', sex: 'F', method: 'manual', lifespanYears: 90, endDateISO: '2070-01-01' });
  a.saveToday('기록', d1, 5);
  a.setSetting('format', 'sec');
  const b = createStore(fakeStorage());
  assert.deepEqual(b.importBackup(a.exportBackup()), { ok: true });
  assert.deepEqual(b.getProfile(), a.getProfile());
  assert.deepEqual(b.getJournal(), a.getJournal());
  assert.equal(b.getSetting('format'), 'sec');
});

test('깨진 백업은 거부하고 기존 데이터 유지', () => {
  const s = createStore(fakeStorage());
  s.saveToday('소중한 기록', d1, 5);
  for (const bad of ['{깨짐', '{"app":"other"}', '[]', '{"app":"memento-mori","version":1,"journal":"x"}']) {
    const r = s.importBackup(bad);
    assert.equal(r.ok, false);
    assert.ok(r.error);
  }
  assert.equal(s.getJournal()[0].text, '소중한 기록');
});

test('importBackup: 프로필 값이 손상되면 거절하고 기존 데이터 유지', () => {
  const s = createStore(fakeStorage());
  const good = { name: '디보트', birthISO: '1980-01-01T00:00:00+09:00', endDateISO: '2060-01-01T00:00:00.000Z', lifespanYears: 80, method: 'manual' };
  s.saveProfile(good);
  const base = { app: 'memento-mori', version: 1, journal: [], settings: {} };
  for (const profile of [{}, null, { ...good, endDateISO: 'x' }, { ...good, lifespanYears: 'a' }, { ...good, method: 'zz' }, { ...good, endDateISO: '1970-01-01T00:00:00Z' }]) {
    const r = s.importBackup(JSON.stringify({ ...base, profile }));
    assert.equal(r.ok, false, JSON.stringify(profile));
  }
  for (const journal of [[{ date: 'x', text: 'y', daysLeft: 1 }], [{ date: '2026-12-16', text: 'y' }]]) {
    assert.equal(s.importBackup(JSON.stringify({ ...base, profile: good, journal })).ok, false);
  }
  assert.deepEqual(s.getProfile(), good);
});

test('점검 기록: 저장·조회·백업 포함, 예전 백업(기록 없음)도 받는다', () => {
  const s = createStore(fakeStorage());
  assert.deepEqual(s.getCheckups(), []);
  const c = { at: '2026-12-16T12:00:00Z', answers: { smoking: 'never' }, lifespanYears: 82.5 };
  s.addCheckup(c);
  assert.deepEqual(s.getCheckups(), [c]);
  const b = JSON.parse(s.exportBackup());
  assert.deepEqual(b.checkups, [c]);
  const good = { name: '디보트', birthISO: '1980-01-01T00:00:00+09:00', endDateISO: '2060-01-01T00:00:00.000Z', lifespanYears: 80, method: 'manual' };
  const s2 = createStore(fakeStorage());
  assert.equal(s2.importBackup(JSON.stringify({ ...b, profile: good })).ok, true);
  assert.deepEqual(s2.getCheckups(), [c]);
  const old = { app: 'memento-mori', version: 1, profile: good, journal: [], settings: {} };
  assert.equal(s2.importBackup(JSON.stringify(old)).ok, true);
  assert.deepEqual(s2.getCheckups(), []);
  assert.equal(s2.importBackup(JSON.stringify({ ...old, checkups: [{ at: 'x', lifespanYears: 'y' }] })).ok, false);
});
