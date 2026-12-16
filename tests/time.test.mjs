import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  endDateFromLifespan, remaining, formatDHMS, formatYMDHMS, formatSeconds, percentLived,
} from '../js/time.js';

const DAY = 86400000;

test('endDateFromLifespan: 80년 뒤 날짜', () => {
  const end = endDateFromLifespan('1979-01-01T00:00:00+09:00', 80);
  const target = new Date('2059-01-01T00:00:00+09:00').getTime();
  assert.ok(Math.abs(end.getTime() - target) <= DAY);
});

test('remaining은 now만으로 결정된다', () => {
  const end = new Date('2060-01-01T00:00:00Z');
  const now = new Date('2026-12-16T00:00:00Z');
  assert.deepEqual(remaining(now, end), remaining(new Date(now), end));
});

test('remaining: 마지막 날 전후', () => {
  const end = new Date('2060-01-01T00:00:00Z');
  assert.deepEqual(remaining(new Date(end.getTime() - 1000), end), { overtime: false, ms: 1000 });
  assert.deepEqual(remaining(new Date(end.getTime() + 5000), end), { overtime: true, ms: 5000 });
});

test('formatDHMS', () => {
  assert.deepEqual(formatDHMS(90061000), { d: 1, h: 1, m: 1, s: 1 });
});

test('formatSeconds', () => {
  assert.equal(formatSeconds(90061999), 90061);
});

test('formatYMDHMS: 2월 29일생', () => {
  const r = formatYMDHMS(new Date(2028, 1, 29), new Date(2029, 1, 28));
  assert.deepEqual(r, { y: 1, mo: 0, d: 0, h: 0, m: 0, s: 0 });
});

test('formatYMDHMS: 월말', () => {
  const r = formatYMDHMS(new Date(2026, 0, 31), new Date(2026, 2, 1));
  assert.deepEqual(r, { y: 0, mo: 1, d: 1, h: 0, m: 0, s: 0 });
});

test('formatYMDHMS: 년과 시분초', () => {
  const r = formatYMDHMS(new Date(2026, 0, 1, 0, 0, 0), new Date(2030, 3, 2, 3, 4, 5));
  assert.deepEqual(r, { y: 4, mo: 3, d: 1, h: 3, m: 4, s: 5 });
});

test('percentLived', () => {
  const b = new Date('2000-01-01T00:00:00Z');
  const e = new Date('2000-01-11T00:00:00Z');
  assert.equal(percentLived(b, e, b), 0);
  assert.equal(percentLived(b, e, new Date('2000-01-06T00:00:00Z')), 50);
  assert.equal(percentLived(b, e, new Date('2001-01-01T00:00:00Z')), 100);
});

test('formatYMDHMS 카운트다운(끝 기준): 시간이 흐르면 남은 값이 절대 늘지 않는다', () => {
  for (const end of [new Date(2027, 1, 28, 15, 0, 0), new Date(2027, 2, 5, 9, 30, 0), new Date(2027, 2, 31, 0, 0, 0)]) {
    let prev = null;
    for (let t = new Date(2026, 11, 20).getTime(); t < end.getTime(); t += 3600000) {
      const r = formatYMDHMS(new Date(t), end, { anchor: 'to' });
      const key = [r.y, r.mo, r.d, r.h, r.m, r.s];
      if (prev) {
        const cmp = key.findIndex((v, i) => v !== prev[i]);
        assert.ok(cmp === -1 || key[cmp] < prev[cmp], `늘어남: ${new Date(t).toString()} ${prev} -> ${key}`);
      }
      prev = key;
    }
  }
});

test('formatYMDHMS 카운트다운(끝 기준): 월말 예시', () => {
  const r = formatYMDHMS(new Date(2027, 0, 30, 0, 0, 0), new Date(2027, 1, 28, 15, 0, 0), { anchor: 'to' });
  assert.deepEqual([r.y, r.mo, r.d, r.h], [0, 0, 29, 15]);
});
