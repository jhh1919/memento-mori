import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { quoteIndexForDate } from '../js/quotes.js';

function addDays(ymd, n) {
  const d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

test('같은 날짜는 같은 명언', () => {
  assert.equal(quoteIndexForDate('2026-12-16', 50), quoteIndexForDate('2026-12-16', 50));
});

test('한 바퀴(n일) 동안 모든 명언이 정확히 한 번씩', () => {
  for (const start of [0, 50, 100]) {
    const seen = new Set();
    for (let i = 0; i < 50; i++) seen.add(quoteIndexForDate(addDays('2026-01-01', start + i), 50));
    assert.equal(seen.size, 50);
  }
});

test('바퀴마다 순서가 다르다', () => {
  const a = [], b = [];
  for (let i = 0; i < 50; i++) {
    a.push(quoteIndexForDate(addDays('2026-01-01', i), 50));
    b.push(quoteIndexForDate(addDays('2026-01-01', 50 + i), 50));
  }
  assert.notDeepEqual(a, b);
});

test('2026-01-01 이전 날짜도 범위 안', () => {
  const i = quoteIndexForDate('2025-06-01', 50);
  assert.ok(i >= 0 && i < 50);
});

test('명언 목록 검증 통과 (50개 이상)', () => {
  const out = execFileSync('node', ['scripts/validate-quotes.mjs'], { encoding: 'utf8' });
  assert.match(out, /OK/);
});

test('명언 줄바꿈: 원문 보존·줄 길이·핵심 범위', async () => {
  const { readFileSync } = await import('node:fs');
  const list = JSON.parse(readFileSync(new URL('../data/quotes.json', import.meta.url), 'utf8'));
  const norm = s => s.replace(/\s+/g, ' ').trim();
  for (const [i, q] of list.entries()) {
    assert.ok(Array.isArray(q.lines) && q.lines.length > 0, `${i}: lines 없음`);
    assert.equal(norm(q.lines.join(' ')), norm(q.ko), `${i}: 원문과 다름`);
    for (const l of q.lines) assert.ok([...l].length <= 18, `${i}: 줄이 너무 김 "${l}"`);
    assert.ok(Array.isArray(q.key) && q.key[0] >= 0 && q.key[0] < q.key[1] && q.key[1] <= q.lines.length, `${i}: key 범위`);
  }
});
