import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECK_DAYS, isCheckupDue, lastCheckup, history, compareCheckup, nextCheckupDate } from '../js/checkup.js';
import { estimate } from '../js/survey.js';

const profile = { name: '디보트', birthISO: '1979-11-24T13:15:00+09:00', sex: 'M' };
const avg = { smoking: 'never', alcohol: 'g5_15', activity: 'h1', bmi: { height: 175, weight: 72 }, diet: 'q3' };
const rec = (at, answers) => ({ at, answers, lifespanYears: estimate(profile, answers, new Date(at)).lifespanYears });

test('점검 주기는 3개월(91일)', () => {
  assert.equal(CHECK_DAYS, 91);
});

test('마지막 점검 후 91일이 지나야 점검할 때', () => {
  const h = [rec('2026-09-01T09:00:00+09:00', avg)];
  assert.equal(isCheckupDue(h, new Date('2026-11-30T09:00:00+09:00')), false);
  assert.equal(isCheckupDue(h, new Date('2026-12-01T09:00:00+09:00')), true);
  assert.equal(nextCheckupDate(h).toISOString(), new Date('2026-12-01T09:00:00+09:00').toISOString());
});

test('점검 기록이 하나도 없으면 바로 점검할 때(첫 기준점)', () => {
  assert.equal(isCheckupDue([], new Date()), true);
});

test('history: 저장된 점검이 없으면 처음 설문 결과를 첫 기록으로 쓴다', () => {
  const p = { ...profile, method: 'survey', lifespanYears: 82.5, survey: { answers: avg, at: '2026-12-16T12:00:00Z' } };
  assert.deepEqual(history(p, []), [{ at: '2026-12-16T12:00:00Z', answers: avg, lifespanYears: 82.5 }]);
  assert.deepEqual(history({ ...profile, method: 'manual', lifespanYears: 80 }, []), []);
  const saved = [rec('2026-01-01T00:00:00Z', avg)];
  assert.equal(history(p, saved), saved);
});

test('lastCheckup은 가장 최근 기록', () => {
  const a = rec('2026-01-01T00:00:00Z', avg), b = rec('2026-04-02T00:00:00Z', avg);
  assert.equal(lastCheckup([b, a]), b);
  assert.equal(lastCheckup([]), null);
});

test('습관이 같으면 습관 효과 0, 변화는 전부 나이 효과', () => {
  const prev = rec('2026-01-01T00:00:00Z', avg);
  const now = new Date('2027-01-01T00:00:00Z');
  const c = compareCheckup(profile, prev, avg, now);
  assert.ok(Math.abs(c.habitYears) < 1e-9, String(c.habitYears));
  assert.deepEqual(c.changed, []);
  assert.ok(Math.abs(c.prevYears + c.habitYears + c.ageYears - c.nextYears) < 1e-9);
  assert.ok(Math.abs(c.ageYears) < 1, '시간이 지나며 바뀐 몫은 작다');
});

test('운동을 늘리면 습관 효과가 플러스, 바뀐 항목만 목록에', () => {
  const prev = rec('2026-01-01T00:00:00Z', avg);
  const c = compareCheckup(profile, prev, { ...avg, activity: 'h3_5' }, new Date('2026-04-02T00:00:00Z'));
  assert.ok(c.habitYears > 0);
  assert.deepEqual(c.changed.map(x => x.id), ['activity']);
  assert.ok(c.changed[0].years > 0);
  assert.ok(Math.abs(c.prevYears + c.habitYears + c.ageYears - c.nextYears) < 1e-9);
});

test('담배를 다시 피우면 습관 효과가 마이너스', () => {
  const prev = rec('2026-01-01T00:00:00Z', avg);
  const c = compareCheckup(profile, prev, { ...avg, smoking: 'cur15' }, new Date('2026-04-02T00:00:00Z'));
  assert.ok(c.habitYears < 0);
  assert.deepEqual(c.changed.map(x => x.id), ['smoking']);
});

test('이전 기록이 없으면(직접 입력) 비교 없이 기준점', () => {
  const c = compareCheckup(profile, null, avg, new Date('2026-04-02T00:00:00Z'));
  assert.equal(c.prevYears, null);
  assert.equal(c.habitYears, null);
});
