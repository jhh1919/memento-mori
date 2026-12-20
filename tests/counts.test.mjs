import test from 'node:test';
import assert from 'node:assert/strict';
import { weeksGrid, countAnnual, countSundays, countFullMoons, dailyCount } from '../js/counts.js';

const birth = new Date('1979-11-24T13:15:00+09:00');
const end = new Date('2061-09-01T05:23:16.637Z');
const now = new Date('2026-12-19T09:00:00+09:00');
const DAY = 86400000;

// 하루씩 세는 느린 정답(서울 0시 기준)
function brute(now, end, pred) {
  let n = 0;
  const t0 = Math.floor((now.getTime() + 9 * 3600000) / DAY) * DAY - 9 * 3600000;
  for (let t = t0; t <= end.getTime(); t += DAY) {
    if (t <= now.getTime()) continue;
    const d = new Date(t + 9 * 3600000);
    if (pred(d)) n++;
  }
  return n;
}

test('주 단위 지도: 시안 값', () => {
  assert.deepEqual(weeksGrid(birth, end, now), { total: 4267, lived: 2455, current: 2455 });
});

test('주 단위 지도: 마지막 날 이후', () => {
  const g = weeksGrid(birth, end, new Date('2070-01-01T00:00:00Z'));
  assert.equal(g.current, null);
  assert.equal(g.lived, g.total);
});

test('계절·일요일 횟수는 하루씩 센 값과 같다', () => {
  assert.equal(countAnnual(3, 1, now, end), 35);
  assert.equal(countAnnual(3, 1, now, end), brute(now, end, d => d.getUTCMonth() === 2 && d.getUTCDate() === 1));
  assert.equal(countAnnual(11, 24, now, end), brute(now, end, d => d.getUTCMonth() === 10 && d.getUTCDate() === 24));
  assert.equal(countSundays(now, end), brute(now, end, d => d.getUTCDay() === 0));
});

test('2월 29일생: 평년에는 2월 28일로 센다', () => {
  assert.equal(countAnnual(2, 29, new Date('2027-01-01T00:00:00+09:00'), new Date('2029-01-01T00:00:00+09:00')), 2);
});

test('보름달: 평균 주기로 약 429번', () => {
  const n = countFullMoons(now, end);
  assert.ok(n >= 428 && n <= 430, String(n));
  assert.equal(countFullMoons(end, now), 0);
});

test('오늘의 횟수 문장: 단위가 날마다 바뀌고 조사가 맞다', () => {
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    const t = new Date(now.getTime() + i * DAY);
    const r = dailyCount(t, birth, end);
    assert.match(r.text, /^(봄은|여름은|가을은|겨울은|일요일은|보름달은|새해는|생일은) 이제 [\d,]+번 남았습니다\.$/);
    seen.add(r.text.split(' ')[0]);
  }
  assert.equal(seen.size, 8);
  const sun = [...Array(8)].map((_, i) => dailyCount(new Date(now.getTime() + i * DAY), birth, end)).find(r => r.text.startsWith('일요일'));
  assert.equal(sun.text, `일요일은 이제 ${countSundays(new Date(now.getTime() + [...Array(8)].findIndex((_, i) => dailyCount(new Date(now.getTime() + i * DAY), birth, end).text.startsWith('일요일')) * DAY), end).toLocaleString('en-US')}번 남았습니다.`);
});

test('오늘의 횟수 문장: 마지막 날 이후', () => {
  assert.deepEqual(dailyCount(new Date('2070-01-01T00:00:00Z'), birth, end), { text: '오늘도 덤으로 받은 하루입니다.', n: null });
});
