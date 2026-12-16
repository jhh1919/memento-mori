import { test } from 'node:test';
import assert from 'node:assert/strict';
import table from '../data/lifetable-2025.js';
import { lifeExpectancyAt } from '../js/lifetable.js';

test('생명표 0~100세, 3계열', () => {
  for (const k of ['M', 'F', 'X']) assert.equal(table[k].length, 101);
});

test('출생 시 기대수명이 보도 수치와 같다', () => {
  assert.ok(Math.abs(lifeExpectancyAt(0, 'M') - 81.2) <= 0.05);
  assert.ok(Math.abs(lifeExpectancyAt(0, 'F') - 86.9) <= 0.05);
  assert.ok(Math.abs(lifeExpectancyAt(0, 'X') - 84.0) <= 0.05);
});

test('나이가 들수록 기대여명이 줄어든다', () => {
  for (let a = 1; a <= 100; a++) assert.ok(lifeExpectancyAt(a, 'M') <= lifeExpectancyAt(a - 1, 'M'));
});

test('정수 나이 사이는 보간, 100세 초과는 100세 값', () => {
  const v = lifeExpectancyAt(50.5, 'M');
  assert.ok(v < lifeExpectancyAt(50, 'M') && v > lifeExpectancyAt(51, 'M'));
  assert.equal(lifeExpectancyAt(105, 'F'), lifeExpectancyAt(100, 'F'));
});

import { remainingYearsWithHazard } from '../js/lifetable.js';

test('위험비 1이면 생명표 기대여명과 거의 같다', () => {
  for (const age of [0, 30, 50, 80]) {
    assert.ok(Math.abs(remainingYearsWithHazard(age, 'M', 1) - lifeExpectancyAt(age, 'M')) < 0.6, `age ${age}`);
  }
});

test('위험비가 크면 남은 연수가 줄고, 작으면 늘어난다', () => {
  const base = remainingYearsWithHazard(50, 'F', 1);
  assert.ok(remainingYearsWithHazard(50, 'F', 2) < base);
  assert.ok(remainingYearsWithHazard(50, 'F', 0.5) > base);
});
