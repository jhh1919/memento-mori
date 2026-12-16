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
