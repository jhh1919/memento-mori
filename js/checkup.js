// 생활습관 점검: 3개월마다 설문을 다시 하고, 기대수명이 얼마나 바뀌었는지 습관 효과와 나이 효과로 나눠 보여준다.
import { estimate, QUESTIONS } from './survey.js';

export const CHECK_DAYS = 91;
const DAY = 86400000;

// 점검 기록(오래된 것부터). 저장된 점검이 없으면 처음 설문 결과를 첫 기록으로 쓴다.
export function history(profile, saved) {
  if (saved.length) return saved;
  const s = profile?.survey;
  return s?.answers && s.at ? [{ at: s.at, answers: s.answers, lifespanYears: profile.lifespanYears }] : [];
}

export function lastCheckup(list) {
  return list.reduce((a, b) => (!a || Date.parse(b.at) > Date.parse(a.at) ? b : a), null);
}

export function nextCheckupDate(list) {
  const last = lastCheckup(list);
  return last ? new Date(Date.parse(last.at) + CHECK_DAYS * DAY) : null;
}

export function isCheckupDue(list, now) {
  const next = nextCheckupDate(list);
  return !next || now.getTime() >= next.getTime();
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// prev: 지난 점검 기록. answers: 이번 답. 반환: 지난 기대수명 → 이번 기대수명, 그 차이의 내역.
//  ageYears  = 지난 답 그대로 지금 나이에 다시 계산한 값 − 지난 값 (나이를 먹어 바뀐 몫)
//  habitYears = 이번 답 − 지난 답(둘 다 지금 나이) (습관이 바꾼 몫)
export function compareCheckup(profile, prev, answers, now) {
  const next = estimate(profile, answers, now);
  if (!prev) return { prevYears: null, nextYears: next.lifespanYears, habitYears: null, ageYears: null, changed: [], estimate: next };
  const old = estimate(profile, prev.answers, now);
  const changed = QUESTIONS.filter(q => !same(prev.answers[q.id], answers[q.id])).map(q => {
    const a = next.breakdown.find(b => b.id === q.id), b = old.breakdown.find(x => x.id === q.id);
    return { id: q.id, label: a.label, years: a.years - b.years };
  });
  return {
    prevYears: prev.lifespanYears,
    nextYears: next.lifespanYears,
    ageYears: old.lifespanYears - prev.lifespanYears,
    habitYears: next.lifespanYears - old.lifespanYears,
    changed,
    estimate: next,
  };
}
