// 국가데이터처 2025년 완전생명표 기반 기대여명(앞으로 남은 연수) 조회.
import table from '../data/lifetable-2025.js';

export const LIFETABLE_SOURCE = { label: table.source, url: table.url };

export function lifeExpectancyAt(age, sex) {
  const series = table[sex] || table.X;
  if (age <= 0) return series[0];
  if (age >= 100) return series[100];
  const lo = Math.floor(age);
  const t = age - lo;
  return series[lo] + (series[lo + 1] - series[lo]) * t;
}

// 비례위험 가정: 모든 나이의 사망확률에 위험비(hr)를 곱해 남은 기대 연수를 다시 계산한다.
// Li 외(2018)가 미국 생명표에 쓴 방법과 같다.
function remainingFromInt(a0, sex, hr) {
  const q = table['q' + sex] || table.qX;
  const e = table[sex] || table.X;
  let l = 1, sum = 0;
  for (let a = a0; a < 100; a++) {
    const next = l * (1 - Math.min(1, q[a] * hr));
    sum += (l + next) / 2;
    l = next;
  }
  sum += l * (e[100] / hr);
  return sum;
}

export function remainingYearsWithHazard(age, sex, hr) {
  if (age >= 100) return (table[sex] || table.X)[100] / hr;
  const a = Math.max(0, age);
  const lo = Math.floor(a);
  const t = a - lo;
  const v0 = remainingFromInt(lo, sex, hr);
  return t === 0 ? v0 : v0 + (remainingFromInt(lo + 1, sex, hr) - v0) * t;
}
