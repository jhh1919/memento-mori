import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, FACTORS, estimate, CAP } from '../js/survey.js';
import { endDateFromLifespan } from '../js/time.js';

const now = new Date('2026-12-16T00:00:00+09:00');
const p50 = { birthISO: '1976-12-16T00:00:00+09:00', sex: 'M' };
const p70 = { birthISO: '1956-12-16T00:00:00+09:00', sex: 'M' };
const BEST = { smoking: 'never', alcohol: 'g5_15', activity: 'h6', bmi: { height: 175, weight: 70 }, diet: 'q5' };
const WORST = { smoking: 'cur25', alcohol: 'g0', activity: 'h0', bmi: { height: 175, weight: 120 }, diet: 'q1' };

test('문항은 10개 이하, 모든 요인에 출처 링크', () => {
  assert.ok(QUESTIONS.length <= 10);
  for (const f of Object.values(FACTORS)) assert.match(f.url, /^https:\/\//);
});

test('모든 답이 "잘 모르겠음"(평균)이면 가감 0', () => {
  const r = estimate(p50, {}, now);
  assert.equal(r.adjustYears, 0);
});

test('최선·최악도 상한을 넘지 않는다', () => {
  for (const [p, sex] of [[p50, 'M'], [{ ...p50, sex: 'F' }, 'F'], [{ ...p50, sex: 'X' }, 'X']]) {
    for (const a of [BEST, WORST]) {
      const r = estimate(p, a, now);
      assert.ok(Math.abs(r.adjustYears) <= CAP[sex] + 1e-9, `${sex} ${r.adjustYears}`);
    }
  }
  assert.ok(estimate(p50, BEST, now).adjustYears > 0);
  assert.ok(estimate(p50, WORST, now).adjustYears < 0);
});

test('나이가 많으면 같은 답의 효과가 작다', () => {
  assert.ok(Math.abs(estimate(p70, WORST, now).adjustYears) < Math.abs(estimate(p50, WORST, now).adjustYears));
});

test('같은 입력은 같은 결과', () => {
  assert.deepEqual(estimate(p50, BEST, now), estimate(p50, BEST, now));
});

test('endDate는 생일 + (나이 + 기준 + 가감)', () => {
  const r = estimate(p50, BEST, now);
  assert.equal(r.endDate.getTime(), endDateFromLifespan(p50.birthISO, r.lifespanYears).getTime());
  assert.ok(Math.abs(r.lifespanYears - (50 + r.baseYears + r.adjustYears)) < 0.01);
});

test('항목별 가감표에 출처가 붙는다', () => {
  const r = estimate(p50, WORST, now);
  assert.equal(r.breakdown.length, 5);
  for (const b of r.breakdown) assert.match(b.url, /^https:\/\//);
});
