// 수명·남은 시간 계산. DOM에 의존하지 않는 순수 함수만 둔다.

const DAY_MS = 86400000;
const YEAR_DAYS = 365.2425;

export function endDateFromLifespan(birthISO, years) {
  const birth = new Date(birthISO);
  return new Date(birth.getTime() + years * YEAR_DAYS * DAY_MS);
}

// 매 호출마다 now에서 새로 계산한다. 누적 감소 방식이 아니어서 앱을 오래 꺼둬도 어긋나지 않는다.
export function remaining(now, end) {
  const diff = end.getTime() - now.getTime();
  return { overtime: diff < 0, ms: Math.abs(diff) };
}

export function formatDHMS(ms) {
  let s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  return { d, h, m, s };
}

export function formatSeconds(ms) {
  return Math.floor(ms / 1000);
}

// from에 개월을 더한 날짜. 해당 월에 그 날이 없으면 월말로 맞춘다(1/31 + 1개월 = 2/28).
function addMonths(from, months) {
  const y = from.getFullYear();
  const m = from.getMonth() + months;
  const lastDay = new Date(y, m + 1, 0).getDate();
  const r = new Date(from);
  r.setFullYear(y, m, Math.min(from.getDate(), lastDay));
  return r;
}

export function formatYMDHMS(from, to) {
  if (to < from) [from, to] = [to, from];
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  while (months > 0 && addMonths(from, months) > to) months--;
  const anchor = addMonths(from, months);
  const rest = formatDHMS(to.getTime() - anchor.getTime());
  return { y: Math.floor(months / 12), mo: months % 12, d: rest.d, h: rest.h, m: rest.m, s: rest.s };
}

export function percentLived(birth, end, now) {
  const total = end.getTime() - birth.getTime();
  const lived = now.getTime() - birth.getTime();
  if (total <= 0 || lived >= total) return 100;
  if (lived <= 0) return 0;
  return Math.round((lived / total) * 1000) / 10;
}
