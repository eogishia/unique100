'use client';
import { useEffect, useRef, useState } from 'react';
import { fmtHMS } from '@/lib/game';

const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** 자릿수가 위로 굴러 올라가는 숫자 */
export function Odometer({ value, style }: { value: number; style?: React.CSSProperties }) {
  return (
    <span className="odo" style={style} aria-label={String(value)}>
      {String(value).split('').map((d, i, arr) => (
        <span className="odo-col" key={arr.length - i} aria-hidden="true">
          <span style={{ transform: `translateY(-${Number(d) * 1.15}em)` }}>
            {TEN.map((x) => <i key={x}>{x}</i>)}
          </span>
        </span>
      ))}
    </span>
  );
}

/** 바뀐 자리만 탁 뒤집히는 전광판 시계 */
export function FlipClock({ seconds }: { seconds: number }) {
  const text = fmtHMS(seconds);
  return (
    <div className="flip" role="timer" aria-label={text}>
      {text.split('').map((ch, i) =>
        ch === ':' ? (
          <span className="flip-colon" key={i} aria-hidden="true">:</span>
        ) : (
          <span className="flip-tile" key={i} aria-hidden="true"><span key={ch}>{ch}</span></span>
        ),
      )}
    </div>
  );
}

/** 값이 오를 때 잠깐 켜지는 표시 */
export function useBump(value: number) {
  const prev = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (value > prev.current) {
      setOn(true);
      const t = setTimeout(() => setOn(false), 900);
      prev.current = value;
      return () => clearTimeout(t);
    }
    prev.current = value;
  }, [value]);
  return on;
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(m.matches);
    const f = () => setReduced(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return reduced;
}
