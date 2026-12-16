// 날짜별 명언 선택. 위젯(widget/)도 이 규칙을 그대로 복사해 쓴다. 바꾸면 둘 다 바꿀 것.
const EPOCH = Date.UTC(2026, 0, 1);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function quoteIndexForDate(dateYMD, n) {
  const [y, m, d] = dateYMD.split('-').map(Number);
  const day = Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / 86400000);
  const cycle = Math.floor(day / n);
  const pos = ((day % n) + n) % n;
  const order = Array.from({ length: n }, (_, i) => i);
  const rnd = mulberry32(cycle + 1000003);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order[pos];
}
