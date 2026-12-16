// 기대수명 설문. 생명표 기대여명(평균)에 생활습관 위험비를 반영해 가감한다.
import FACTORS from '../data/survey-factors.js';
import { lifeExpectancyAt, remainingYearsWithHazard } from './lifetable.js';
import { endDateFromLifespan } from './time.js';

export { FACTORS };

// 생활습관 5요인 전체 차이(50세 기준). Li 외 2018 본문. X는 남녀 평균.
export const CAP = { M: 12.2, F: 14.0, X: 13.1 };
const YEAR_MS = 365.2425 * 86400000;
export const UNKNOWN = 'unknown';

export const QUESTIONS = ['smoking', 'alcohol', 'activity', 'bmi', 'diet'].map(id => {
  const f = FACTORS[id];
  return id === 'bmi'
    ? { id, label: f.label, type: 'number' }
    : { id, label: f.label, type: 'choice', options: Object.entries(f.options).map(([value, o]) => ({ value, label: o.label })) };
});

function weightedAvgHR(entries) {
  let w = 0, s = 0;
  for (const e of entries) { w += e.py; s += e.py * e.hr; }
  return s / w;
}

function relativeHR(id, answer) {
  const f = FACTORS[id];
  if (id === 'bmi') {
    if (!answer || !(answer.height > 0) || !(answer.weight > 0)) return 1;
    const bmi = answer.weight / (answer.height / 100) ** 2;
    const band = f.bands.find(b => bmi < b.max);
    return band.hr / weightedAvgHR(f.bands);
  }
  const opt = f.options[answer];
  if (!opt) return 1;
  return opt.hr / weightedAvgHR(Object.values(f.options));
}

export function estimate(profile, answers, now) {
  const sex = CAP[profile.sex] ? profile.sex : 'X';
  const age = (now.getTime() - new Date(profile.birthISO).getTime()) / YEAR_MS;
  const baseYears = lifeExpectancyAt(age, sex);
  const ref = remainingYearsWithHazard(age, sex, 1);

  let hr = 1;
  const breakdown = QUESTIONS.map(({ id }) => {
    const r = relativeHR(id, answers[id]);
    hr *= r;
    const f = FACTORS[id];
    return { id, label: f.label, hr: r, years: remainingYearsWithHazard(age, sex, r) - ref, source: f.source, url: f.url };
  });

  const scale = Math.min(1, lifeExpectancyAt(age, sex) / lifeExpectancyAt(50, sex));
  const cap = CAP[sex] * scale;
  const raw = hr === 1 ? 0 : remainingYearsWithHazard(age, sex, hr) - ref;
  const adjustYears = Math.max(-cap, Math.min(cap, raw));
  const lifespanYears = age + baseYears + adjustYears;
  return { baseYears, adjustYears, breakdown, hr, lifespanYears, endDate: endDateFromLifespan(profile.birthISO, lifespanYears) };
}
