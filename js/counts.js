// 남은 삶을 셀 수 있는 단위로 바꾸는 계산. 시각 기준은 서울(UTC+9).
const DAY = 86400000;
const WEEK = 7 * DAY;
const KST = 9 * 3600000;

// 주 단위 지도: 한 칸 = 한 주. current는 이번 주 칸(마지막 날이 지나면 null).
export function weeksGrid(birth, end, now) {
  const total = Math.max(1, Math.ceil((end - birth) / WEEK));
  const lived = Math.min(total, Math.max(0, Math.floor((now - birth) / WEEK)));
  const current = now < end && lived < total ? lived : null;
  return { total, lived: current === null ? total : lived, current };
}

const seoulYear = t => new Date(t + KST).getUTCFullYear();
const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

// (now, end] 안에 서울 0시로 오는 그 월·일의 개수. 2월 29일은 평년에 2월 28일로 센다.
export function countAnnual(month, day, now, end) {
  let n = 0;
  for (let y = seoulYear(now.getTime()); y <= seoulYear(end.getTime()); y++) {
    const d = month === 2 && day === 29 && !isLeap(y) ? 28 : day;
    const t = Date.UTC(y, month - 1, d) - KST;
    if (t > now.getTime() && t <= end.getTime()) n++;
  }
  return n;
}

// (now, end] 안의 서울 일요일 0시 개수.
export function countSundays(now, end) {
  let start = Math.floor((now.getTime() + KST) / DAY) * DAY - KST;
  if (start <= now.getTime()) start += DAY;
  const first = start + ((7 - new Date(start + KST).getUTCDay()) % 7) * DAY;
  return first > end.getTime() ? 0 : Math.floor((end.getTime() - first) / WEEK) + 1;
}

// 평균 삭망월로 센 보름달 개수. 실제와 1회 차이 날 수 있다.
const FULL_MOON_REF = Date.UTC(2000, 0, 21, 4, 40);
const SYNODIC = 29.530588853 * DAY;
export function countFullMoons(now, end) {
  if (end <= now) return 0;
  return Math.floor((end - FULL_MOON_REF) / SYNODIC) - Math.floor((now - FULL_MOON_REF) / SYNODIC);
}

const nf = new Intl.NumberFormat('ko-KR');
const UNITS = [
  ['봄은', (now, birth, end) => countAnnual(3, 1, now, end)],
  ['여름은', (now, birth, end) => countAnnual(6, 1, now, end)],
  ['가을은', (now, birth, end) => countAnnual(9, 1, now, end)],
  ['겨울은', (now, birth, end) => countAnnual(12, 1, now, end)],
  ['일요일은', (now, birth, end) => countSundays(now, end)],
  ['보름달은', (now, birth, end) => countFullMoons(now, end)],
  ['새해는', (now, birth, end) => countAnnual(1, 1, now, end)],
  ['생일은', (now, birth, end) => {
    const b = new Date(birth.getTime() + KST);
    return countAnnual(b.getUTCMonth() + 1, b.getUTCDate(), now, end);
  }],
];

// 오늘의 횟수 한 줄. 단위는 서울 날짜마다 바뀐다.
export function dailyCount(now, birth, end) {
  if (now >= end) return { text: '오늘도 덤으로 받은 하루입니다.', n: null };
  const i = ((Math.floor((now.getTime() + KST) / DAY) % UNITS.length) + UNITS.length) % UNITS.length;
  const [word, count] = UNITS[i];
  const n = count(now, birth, end);
  return { text: `${word} 이제 ${nf.format(n)}번 남았습니다.`, n };
}
