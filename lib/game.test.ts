import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, currentRound, deadline, addDays, fmtHMS, HANDONG_EMAIL, withRo, greedLevel } from './game';

const at = (iso: string) => Date.parse(iso);

test('판 날짜: 한국 시각 밤 12시 전후로 바뀐다', () => {
  assert.equal(currentRound(at('2026-12-28T14:59:59Z')), '2026-12-28'); // 23:59:59 KST
  assert.equal(currentRound(at('2026-12-28T15:00:00Z')), '2026-12-29'); // 00:00 KST
  assert.equal(currentRound(at('2026-12-28T13:30:00Z')), '2026-12-28'); // 22:30 KST (예전엔 다음 날 판)
  assert.equal(currentRound(at('2026-12-27T16:00:00Z')), '2026-12-28'); // 01:00 KST
  assert.equal(currentRound(at('2026-12-31T15:30:00Z')), '2027-01-01'); // 연말 넘김
});

test('욕심 지수 단계', () => {
  assert.deepEqual([0, 0.59, 0.6, 1.49, 1.5, 2.99, 3, 8].map((b) => greedLevel(b).step), [1, 1, 2, 2, 3, 3, 4, 4]);
});

test('숫자 뒤 조사', () => {
  const r = (n: number) => withRo(n);
  assert.deepEqual([1, 2, 3, 6, 7, 8, 10, 98, 100, 53].map(r), ['1로', '2로', '3으로', '6으로', '7로', '8로', '10으로', '98로', '100으로', '53으로']);
});

test('마감 시각은 다음 날 0시 KST', () => {
  assert.equal(new Date(deadline('2026-12-28')).toISOString(), '2026-12-28T15:00:00.000Z');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(fmtHMS(3725), '01:02:05');
});

test('승자: 혼자 고른 숫자 중 가장 큰 숫자', () => {
  const counts = Array(100).fill(0);
  counts[99] = 3; // 100: 3명
  counts[97] = 1; // 98: 1명
  counts[89] = 1; // 90: 1명
  counts[49] = 2; // 50: 2명
  const a = analyze(counts, 98);
  assert.equal(a.total, 7);
  assert.equal(a.winner, 98);
  assert.equal(a.uniqueCount, 2);
  assert.equal(a.myResult, 'win');
  assert.equal(analyze(counts, 90).myResult, 'alive');
  assert.equal(analyze(counts, 100).myResult, 'bust');
  assert.equal(analyze(counts, 100).myCount, 3);
});

test('승자가 없을 수도 있다', () => {
  const counts = Array(100).fill(0);
  counts[99] = 2; counts[0] = 2;
  assert.equal(analyze(counts).winner, null);
});

test('욕심 지수와 절반 기준', () => {
  const uniform = Array(100).fill(1);
  const a = analyze(uniform);
  assert.ok(Math.abs((a.greed as number) - 0) < 0.1, `고르게 고르면 b≈0, got ${a.greed}`);
  assert.equal(a.median, 51);
  const top = Array(100).fill(0); top[99] = 10; top[89] = 10;
  assert.ok((analyze(top).greed as number) > 5);
});

test('내 위치와 유형', () => {
  const counts = Array(100).fill(0);
  for (let k = 1; k <= 100; k++) counts[k - 1] = 1;
  assert.equal(analyze(counts, 100).myType, '도전형');
  assert.equal(analyze(counts, 70).myType, '균형형');
  assert.equal(analyze(counts, 10).myType, '안정형');
});

test('한동대 메일만', () => {
  assert.ok(HANDONG_EMAIL.test('a@handong.ac.kr'));
  assert.ok(HANDONG_EMAIL.test('A@Handong.EDU'));
  assert.ok(!HANDONG_EMAIL.test('a@gmail.com'));
  assert.ok(!HANDONG_EMAIL.test('a@handong.ac.kr.evil.com'));
});
