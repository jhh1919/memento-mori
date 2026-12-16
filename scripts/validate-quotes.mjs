// 명언 목록 검사. 출처 없는 명언이 올라가지 않게 막는다.
import { readFileSync } from 'node:fs';

const file = new URL('../data/quotes.json', import.meta.url);
const list = JSON.parse(readFileSync(file, 'utf8'));
const errors = [];
const seen = new Set();
list.forEach((q, i) => {
  const at = `#${i + 1} (${q.author || '?'})`;
  for (const k of ['ko', 'author', 'source', 'url']) if (!q[k] || typeof q[k] !== 'string') errors.push(`${at}: ${k} 없음`);
  if (q.lang && q.lang !== 'ko' && !q.original) errors.push(`${at}: 외국어 명언은 original(원문) 필요`);
  if (q.url && !q.url.startsWith('https://')) errors.push(`${at}: url은 https`);
  if (q.ko && q.ko.length > 120) errors.push(`${at}: ko ${q.ko.length}자 (120자 이하)`);
  if (q.ko && seen.has(q.ko)) errors.push(`${at}: 중복`);
  seen.add(q.ko);
});
if (list.length < 50) errors.push(`명언 ${list.length}개 (50개 이상 필요)`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK ${list.length}개`);
