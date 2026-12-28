// 유니크 100 게임 규칙. 화면과 서버(schema.sql)가 같은 규칙을 쓴다.

export const HOUR = 3600e3;
export const DAY = 24 * HOUR;
export const MAX_N = 100;

const pad = (v: number) => String(v).padStart(2, '0');
const keyOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (key: string) => key.split('-').map(Number) as [number, number, number];

/** 지금 열려 있는 판의 날짜 = 한국 날짜. 밤 12시가 지나면 다음 날 판. (schema.sql current_round와 같음) */
export function currentRound(ms: number): string {
  return keyOf(new Date(ms + 9 * HOUR));
}

/** 숫자 뒤 조사: 98로, 100으로, 3으로, 7로 (읽는 소리의 받침 기준, ㄹ 받침은 '로') */
export function withRo(n: number): string {
  const last = n % 10;
  const euro = last === 0 || last === 3 || last === 6; // 십·백, 삼, 육
  return `${n}${euro ? '으로' : '로'}`;
}

/** 욕심 지수(b)를 말로: 0이면 고르게, 클수록 큰 숫자에 몰림. 평균 위치가 대략 50% → 67% → 80%로 올라가는 구간 */
export function greedLevel(b: number): { step: 1 | 2 | 3 | 4; word: string; desc: string } {
  if (b < 0.6) return { step: 1, word: '낮음', desc: '숫자가 고르게 흩어졌어요' };
  if (b < 1.5) return { step: 2, word: '보통', desc: '큰 숫자 쪽으로 조금 몰렸어요' };
  if (b < 3) return { step: 3, word: '높음', desc: '큰 숫자에 많이 몰렸어요' };
  return { step: 4, word: '폭주', desc: '거의 다 큰 숫자를 노렸어요' };
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = parse(key);
  return keyOf(new Date(Date.UTC(y, m - 1, d + n)));
}

/** 그 판의 마감 시각(다음 날 한국 시각 0시 = 그 날짜 UTC 15:00) */
export function deadline(key: string): number {
  const [y, m, d] = parse(key);
  return Date.UTC(y, m - 1, d, 15);
}

export function roundLabel(key: string): string {
  const [, m, d] = parse(key);
  return `${m}월 ${d}일`;
}

export function fmtHMS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export const HANDONG_EMAIL = /@(handong\.ac\.kr|handong\.edu)$/i;

export type PlayType = '도전형' | '균형형' | '안정형';

export interface Analysis {
  total: number;
  winner: number | null;
  /** 혼자 고른 숫자의 개수 */
  uniqueCount: number;
  /** 욕심 지수 b: 고를 확률이 x^b에 비례한다고 볼 때의 쏠림 세기 */
  greed: number | null;
  /** 낸 사람의 절반이 이 숫자 이상을 골랐다 */
  median: number | null;
  mine: number | null;
  /** 내 숫자를 고른 사람 수(나 포함) */
  myCount: number;
  /** 낸 숫자 중 위에서 몇 % */
  myPct: number | null;
  myType: PlayType | null;
  myResult: 'win' | 'alive' | 'bust' | null;
}

/** counts[i] = 숫자 i+1을 고른 사람 수 (길이 100) */
export function analyze(counts: number[], mine: number | null = null): Analysis {
  const c = [0, ...counts.slice(0, MAX_N)];
  while (c.length < MAX_N + 1) c.push(0);
  const total = c.reduce((a, b) => a + b, 0);
  let winner: number | null = null;
  for (let k = MAX_N; k >= 1; k--) if (c[k] === 1) { winner = k; break; }
  const uniqueCount = c.filter((v, i) => i > 0 && v === 1).length;

  let greed: number | null = null, median: number | null = null;
  if (total > 0) {
    let sumLn = 0;
    for (let k = 1; k <= MAX_N; k++) sumLn += c[k] * Math.log(k / MAX_N);
    const meanLn = sumLn / total;
    greed = meanLn < 0 ? -1 / meanLn - 1 : null;
    const half = Math.ceil(total / 2);
    let acc = 0;
    for (let k = MAX_N; k >= 1; k--) { acc += c[k]; if (acc >= half) { median = k; break; } }
  }

  let myCount = 0, myPct: number | null = null, myType: PlayType | null = null, myResult: Analysis['myResult'] = null;
  if (mine && total > 0) {
    myCount = c[mine];
    let higher = 0;
    for (let k = mine + 1; k <= MAX_N; k++) higher += c[k];
    myPct = Math.max(1, Math.round(((higher + myCount / 2) / total) * 100));
    myType = myPct <= 15 ? '도전형' : myPct <= 45 ? '균형형' : '안정형';
    myResult = mine === winner ? 'win' : myCount === 1 ? 'alive' : 'bust';
  }
  return { total, winner, uniqueCount, greed, median, mine, myCount, myPct, myType, myResult };
}
