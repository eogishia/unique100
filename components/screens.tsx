'use client';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { analyze, roundLabel, withRo, greedLevel, HANDONG_EMAIL, MAX_N } from '@/lib/game';
import type { ShareData } from '@/lib/shareCard';
import type { Summary } from '@/lib/api';
import { FlipClock, Odometer, useBump, usePrefersReducedMotion } from './bits';

/* ─────────── 공통 ─────────── */
/** 머리 오른쪽 날짜: 방송 회차 표시처럼 12.28 */
function shortDate(round: string) {
  const [, m, d] = round.split('-').map(Number);
  return `${m}.${String(d).padStart(2, '0')}`;
}

export function Header({ right, onLast }: { right: string; onLast?: (() => void) | null }) {
  return (
    <div className="between">
      <span className="logo">UNIQUE 100</span>
      <span className="row" style={{ gap: 10 }}>
        {onLast && <button className="pill-btn mini-pill" onClick={onLast}>지난 결과</button>}
        <span className="episode">{right}</span>
      </span>
    </div>
  );
}

export function CountdownPanel({ label, left, count, lastHour, extra, bare }: { label: string; left: number; count: number; lastHour: number; extra?: React.ReactNode; bare?: boolean }) {
  const urgent = left < 3600;
  const bump = useBump(count);
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((v) => v + 1), 3500); return () => clearInterval(t); }, []);
  const feeds = [`최근 1시간 동안 ${lastHour}명이 선택했어요`, '밤 12시 전까지 누구나 참여할 수 있어요'];
  const feed = bump ? '방금 누군가 숫자를 선택했어요' : feeds[tick % feeds.length];
  const leftPct = Math.max(1, Math.round(left / 864));
  return (
    <div className={bare ? `strip ${urgent ? 'urgent strip-beat' : ''}` : `panel ${urgent ? 'heartbeat urgent' : 'neon'}`}>
      <div className={bare ? 'strip-top' : 'between'}>
        <span className="panel-label">{label}</span>
        <span className="row" style={{ gap: 8 }}>
          {urgent && <span className="urgent-chip">마감 임박</span>}
          {extra}
        </span>
      </div>
      <FlipClock seconds={left} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
        <div className="between small muted" style={{ fontSize: 12 }}><span className="panel-label" style={{ fontSize: 14 }}>남은 시간</span><span>{leftPct}%</span></div>
        <div className="gauge"><div style={{ width: `${leftPct}%` }} /></div>
      </div>
      <div className={`row ${bare ? 'count-show' : ''}`} style={bare ? undefined : { fontSize: 14, fontWeight: 700 }}>
        <span className="dot" />
        <span className="row" style={{ gap: 0 }}>
          오늘&nbsp;<Odometer value={count} style={{ fontSize: bare ? 24 : 18, color: 'var(--yellow)', marginRight: 2 }} />명이 참여했어요
          <span className={`plus ${bump ? 'on' : ''}`} style={{ marginLeft: 6 }}>+1</span>
        </span>
      </div>
      {!bare && <div className="feed"><span className="live">LIVE</span>{feed}</div>}
    </div>
  );
}

/* ─────────── 로그인 ─────────── */
export function LoginScreen({ demo, initialError, onGoogle, onSend, onVerify }: {
  demo: boolean;
  initialError: string | null;
  onGoogle: () => Promise<string | null>;
  onSend: (email: string) => Promise<string | null>;
  onVerify: (email: string, code: string) => Promise<string | null>;
}) {
  const [mode, setMode] = useState<'google' | 'email' | 'code'>('google');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);
  const google = async () => {
    setBusy(true); setErr(null);
    const r = await onGoogle();
    if (r) { setErr(r); setBusy(false); }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!HANDONG_EMAIL.test(v)) { setErr('한동대 메일(@handong.ac.kr, @handong.edu)을 입력하세요.'); return; }
    setBusy(true); setErr(null);
    const r = await onSend(v);
    setBusy(false);
    if (r) setErr(r); else setMode('code');
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const r = await onVerify(email.trim(), code.trim());
    setBusy(false);
    if (r) setErr(r);
  };
  return (
    <main className="app login" style={{ gap: 22 }}>
      <div aria-hidden="true" style={{ flexGrow: 1, marginBottom: -22 }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <span className="logo" style={{ fontSize: 40 }}>UNIQUE 100</span>
        <p className="head" style={{ margin: 0, fontSize: 26, lineHeight: 1.3 }}>아무와도 안 겹친<br /><span style={{ color: 'var(--yellow)' }}>가장 큰 숫자</span>를 골라라</p>
        <div className="facts" style={{ alignSelf: 'stretch' }}>
          <div className="fact"><span className="fact-v">1~100</span><span className="fact-k">숫자 하나</span></div>
          <div className="fact"><span className="fact-v">하루 1번</span><span className="fact-k">참여</span></div>
          <div className="fact"><span className="fact-v">밤 12시</span><span className="fact-k">결과 발표</span></div>
        </div>
      </div>
      {mode === 'google' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="cta cta-google" disabled={busy} onClick={google}><span className="g-badge" aria-hidden="true"><svg viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></span>{busy ? '구글로 이동하는 중…' : '한동대 메일로 시작하기'}</button>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>한 사람당 한 번씩만 참여할 수 있도록<br />학교 메일로 확인하고 있어요.</p>
          {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
          <div className="fallback">
            <span className="fallback-q">구글 로그인이 안 되나요?</span>
            <button className="alt-btn" style={{ alignSelf: 'center' }} onClick={() => { setMode('email'); setErr(null); }}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>메일 코드로 시작하기</button>
          </div>
        </div>
      )}
      {mode === 'email' && (
        <form onSubmit={send} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label htmlFor="email" className="small muted">한동대 메일로 인증 코드 받기</label>
          <input id="email" className="field" type="email" inputMode="email" autoComplete="email" placeholder="학번@handong.ac.kr" value={email} onChange={(e) => setEmail(e.target.value)} />
          {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
          <button className="cta" disabled={busy || !email}>{busy ? '보내는 중…' : '인증 코드 받기'}</button>
          <button type="button" className="alt-btn" style={{ alignSelf: 'center' }} onClick={() => { setMode('google'); setErr(null); }}>처음 화면으로 돌아가기</button>
        </form>
      )}
      {mode === 'code' && (
        <form onSubmit={verify} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label htmlFor="code" className="small muted">{email}로 보낸 6자리 코드를 입력하세요</label>
          <input id="code" className="field num" style={{ fontSize: 24, letterSpacing: '0.3em', textAlign: 'center' }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
          <button className="cta" disabled={busy || code.length !== 6}>{busy ? '확인 중…' : '시작하기'}</button>
          <button type="button" className="alt-btn" style={{ alignSelf: 'center' }} onClick={() => { setMode('email'); setCode(''); setErr(null); }}>메일 주소 다시 입력하기</button>
        </form>
      )}
      <div className="login-foot">
        <a href="/privacy" className="quiet-link">개인정보처리방침</a>
      </div>
    </main>
  );
}

/* ─────────── 닉네임 ─────────── */
export function NicknameScreen({ onSave }: { onSave: (n: string) => Promise<string | null> }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = v.trim();
    if (n.length < 2 || n.length > 12) { setErr('닉네임은 2~12자로 정해주세요.'); return; }
    setBusy(true); setErr(null);
    const r = await onSave(n);
    setBusy(false);
    if (r) setErr(r);
  };
  return (
    <main className="app" style={{ justifyContent: 'center', gap: 18 }}>
      <span className="logo">UNIQUE 100</span>
      <p className="head" style={{ margin: 0, fontSize: 26 }}>닉네임을 정해주세요</p>
      <p className="muted" style={{ margin: 0 }}>참가 번호표와 우승자 발표에 이 이름이 나와요.</p>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label htmlFor="nick" className="small muted">닉네임 (2~12자)</label>
        <input id="nick" className="field" maxLength={12} value={v} onChange={(e) => setV(e.target.value)} placeholder="예: 꼭대기사냥꾼" />
        {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
        <button className="cta" disabled={busy || !v.trim()}>{busy ? '저장하는 중…' : '시작하기'}</button>
      </form>
    </main>
  );
}

/* ─────────── 고르기 ─────────── */
export function PickScreen({ round, left, count, lastHour, onSubmit, lastClosed, onShowLast }: {
  round: string; left: number; count: number; lastHour: number;
  onSubmit: (n: number) => Promise<void>;
  lastClosed: string | null; onShowLast: () => void;
}) {
  const [entry, setEntry] = useState('');
  const [err, setErr] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const n = Number(entry);
  const valid = entry !== '' && n >= 1 && n <= MAX_N;
  const press = (k: string) => {
    if (k === 'C') { setEntry(''); setErr(false); return; }
    if (k === 'del') { setEntry(entry.slice(0, -1)); setErr(false); return; }
    const next = entry === '0' ? k : entry + k;
    if (next === '0') return;
    if (Number(next) > MAX_N || next.length > 3) { setErr(true); return; }
    setEntry(next); setErr(false);
  };
  const submit = async () => { setBusy(true); await onSubmit(n); setBusy(false); setConfirm(false); };
  return (
    <main className="app">
      <Header right={shortDate(round)} onLast={lastClosed ? onShowLast : null} />
      <CountdownPanel label="마감까지" left={left} count={count} lastHour={lastHour} />
      <div>
        <p className="head" style={{ margin: 0, fontSize: 23, lineHeight: 1.25, textAlign: 'center' }}>아무와도 안 겹친<br /><span style={{ color: 'var(--yellow)' }}>가장 큰 숫자</span>가 이겨요</p>
      </div>
      <div className="grow" style={{ minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span className={`entry ${entry ? 'on' : 'empty'}`} aria-live="polite">{entry || '1~100'}</span>
        {err && <span className="small" style={{ position: 'absolute', bottom: 0, color: '#FF9CC6' }}>1부터 100까지만 고를 수 있어요</span>}
      </div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} className="key" onClick={() => press(d)}>{d}</button>)}
        <button className="key tool" onClick={() => press('C')} aria-label="전부 지우기">지우기</button>
        <button className="key zero" onClick={() => press('0')}>0</button>
        <button className="key tool" onClick={() => press('del')} aria-label="한 글자 지우기">←</button>
      </div>
      <button className="cta" disabled={!valid} onClick={() => setConfirm(true)}>{valid ? `${withRo(n)} 확정` : '숫자를 고르세요'}</button>
      {confirm && (
        <div className="sheet-bg" onClick={() => !busy && setConfirm(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="숫자 확정" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
              <span className="num" style={{ fontSize: 60, lineHeight: 1, color: 'var(--yellow)', textShadow: '0 0 22px rgba(255,230,0,0.7)' }}>{entry}</span>
              <span className="head" style={{ fontSize: 24 }}>{withRo(n).slice(String(n).length)} 확정할까요?</span>
            </div>
            <p className="muted" style={{ margin: 0 }}>확정하면 오늘은 바꿀 수 없어요.</p>
            <div className="row">
              <button className="ghost" style={{ flex: 1, height: 54 }} disabled={busy} onClick={() => setConfirm(false)}>다시 고르기</button>
              <button className="cta" style={{ flex: 2, height: 54 }} disabled={busy} onClick={submit}>{busy ? '확정하는 중…' : '확정'}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/* ─────────── 확정 후 ─────────── */
export function SealedScreen({ round, left, count, lastHour, mine, nickname, lastClosed, onShowLast, onShare }: {
  round: string; left: number; count: number; lastHour: number; mine: number; nickname: string | null;
  lastClosed: string | null; onShowLast: () => void; onShare: () => void;
}) {
  return (
    <main className="app" style={{ gap: 16 }}>
      <Header right={shortDate(round)} onLast={lastClosed ? onShowLast : null} />
      <CountdownPanel bare label="결과 발표까지" left={left} count={count} lastHour={lastHour} />
      <div className="ticket">
        <div className="ticket-head"><span className="ticket-title">참가 번호표</span><span>{roundLabel(round)}</span></div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2px 0 14px' }}>
          <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.85 }}>내 숫자</span>
          <span className="ticket-num">{mine}</span>
        </div>
        <div className="ticket-foot">
          <span className="ticket-who"><span className="ticket-who-label">참가자</span><span className="ticket-who-name">{nickname ?? '나'}</span></span>
          <span className="ticket-stamp" aria-label="선택 완료">선택 완료</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, marginTop: 6 }}>
        <span className="reveal-note">결과는 <b>밤 12시</b>에 발표돼요</span>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 4 }}>
        <button className="share-btn" onClick={onShare}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 3v12" /><path d="M7 8l5-5 5 5" /></svg>
          친구에게 링크 보내기
        </button>
      </div>
    </main>
  );
}

/* ─────────── 밤 12시 공개 ─────────── */
export function RevealScreen({ summary, mine, onDone }: { summary: Summary; mine: number | null; onDone: () => void }) {
  const reduced = usePrefersReducedMotion();
  const { counts, total } = summary;
  const winner = summary.winnerN;
  const end = winner ? MAX_N - winner : MAX_N - 1; // 마지막으로 확인할 칸까지의 단계
  const [step, setStep] = useState(-1);
  const [done, setDone] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (reduced) { setStep(end); setDone(true); return; }
    // 100부터 한 칸씩. 승리 숫자에 가까워질수록 점점 느려진다 (마지막 7칸)
    const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms));
    const delayFor = (s: number) => {
      const left = end - s; // 이 칸 다음으로 남은 칸 수
      return left > 7 ? 140 : 140 + (8 - left) * 105;
    };
    const tick = (s: number) => {
      setStep(s);
      if (s >= end) {
        if (winner) { try { navigator.vibrate?.([70, 50, 160]); } catch { /* 무시 */ } }
        later(() => setDone(true), 1600);
        return;
      }
      later(() => tick(s + 1), delayFor(s));
    };
    later(() => tick(0), 600);
    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
  }, [reduced, end]);

  const cur = MAX_N - Math.max(0, step);
  const curC = step >= 0 ? counts[cur - 1] : -1;
  const isWin = step >= 0 && curC === 1;
  const isBust = curC >= 2;
  const near = step >= 0 && !isWin && end - step <= 7; // 승리 숫자 직전, 느려지는 구간
  const heroClass = isWin ? 'win' : curC === 0 ? 'faint' : isBust ? 'dim' : '';

  return (
    <main className="app" style={{ gap: 12 }}>
      <div className="reveal-head">
        <span className="episode" style={{ fontSize: 18 }}>{shortDate(summary.round)}</span>
        <span className="reveal-title">결과 발표</span>
      </div>
      <div className={`slot neon-gold ${isBust ? 'lights-off' : ''} ${isWin && !reduced ? 'boom' : ''}`}>
        {isWin && !reduced && <div className="rays" aria-hidden="true" />}
        <span className="small muted" style={{ fontWeight: 700 }}>{isWin ? '승리 숫자' : near ? '두구두구…' : '100부터 하나씩 확인 중'}</span>
        <span key={isWin ? 'win' : isBust ? `b${step}` : 'h'} className={`hero ${heroClass} ${isBust ? 'shake' : ''} ${isWin && !reduced ? 'pop' : ''}`}>{step < 0 ? 100 : cur}</span>
        <div className="winner-slot">
          {isWin && (
            <div className="winner-in">
              <span className="winner-k">오늘의 우승자</span>
              <span className="winner-v">{summary.winnerNickname ?? '익명'}{cur === mine ? ' (나)' : ''}</span>
            </div>
          )}
          {done && !winner && <span className="winner-k" style={{ fontSize: 15 }}>오늘은 우승자가 없어요</span>}
        </div>
      </div>
      <div className="board-head"><span>숫자판</span><span>{total}명 참여</span></div>
      <div className="board" aria-label="숫자판">
        {Array.from({ length: MAX_N }, (_, i) => MAX_N - i).map((k) => {
          const isChecked = step >= 0 && MAX_N - k <= step;
          const c = counts[k - 1];
          const cls = !isChecked ? '' : c === 0 ? 'empty' : c === 1 ? 'win' : 'bust';
          const now = !done && step >= 0 && k === cur && c !== 1;
          return <div key={k} className={`tile ${cls} ${k === mine ? 'mine' : ''} ${now ? 'now' : ''}`}>{k}</div>;
        })}
      </div>
      <div className="legend">
        <span><i style={{ background: 'var(--off)', opacity: 0.6 }} />겹침 (탈락)</span>
        <span><i style={{ border: '1px solid rgba(255,255,255,0.4)' }} />아무도 안 고름</span>
        <span><i style={{ background: 'var(--yellow)' }} />승리 숫자</span>
        <span><i style={{ border: '2px solid #fff' }} />내 숫자</span>
      </div>
      {isWin && !reduced && (
        <div className="celebrate" aria-hidden="true">
          <div className="flash" />
          {Array.from({ length: 40 }, (_, i) => {
            const x = (i * 37) % 100, d = 0.9 + ((i * 53) % 10) / 10, delay = ((i * 29) % 12) / 20, rot = (i * 71) % 360;
            const col = ['var(--yellow)', 'var(--pink)', '#fff', '#2FE08A'][i % 4];
            return <i key={i} style={{ left: `${x}%`, background: col, animationDuration: `${d + 1}s`, animationDelay: `${delay}s`, transform: `rotate(${rot}deg)` }} />;
          })}
        </div>
      )}
      <div className="grow" />
      {done && <button className="cta" onClick={onDone}>{mine ? '내 결과 보기' : '결과 보기'}</button>}
    </main>
  );
}

/* ─────────── 결과 ─────────── */
export function ResultScreen({ summary, mine, onReplay, onBack, onShare }: { summary: Summary; mine: number | null; onReplay: () => void; onBack: () => void; onShare: (d: ShareData) => Promise<void> }) {
  const [sharing, setSharing] = useState(false);
  const reduced = usePrefersReducedMotion();
  const a = useMemo(() => analyze(summary.counts, mine), [summary, mine]);
  const [roll, setRoll] = useState<number | null>(reduced ? null : 0);
  useEffect(() => {
    if (reduced) { setRoll(null); return; }
    const spin = setInterval(() => setRoll(1 + Math.floor(Math.random() * MAX_N)), 45);
    const t = setTimeout(() => { clearInterval(spin); setRoll(null); }, 900);
    return () => { clearInterval(spin); clearTimeout(t); };
  }, [reduced]);
  const stampColor = a.myResult === 'win' ? 'var(--yellow)' : a.myResult === 'alive' ? '#2FE08A' : 'var(--red)';
  const stamp = a.myResult === 'win' ? '우승' : a.myResult === 'alive' ? '생존' : '탈락';
  const mineLine = a.myResult === 'win' ? '아무와도 안 겹쳤어요' : a.myResult === 'alive' ? '더 큰 숫자에 밀렸어요' : `${a.myCount - 1}명과 겹쳤어요`;
  const gl = a.greed !== null ? greedLevel(a.greed) : null;
  // 내 표 가로 위치: 막대 위가 기본, 승리 표와 가까우면 옆으로 비켜서
  const myX = mine ? `${mine - 0.5}%` : '0%';
  const wX = a.winner ? `${a.winner - 0.5}%` : null;
  const myTagLeft = !mine ? undefined
    : `clamp(18px, ${wX && a.winner ? (mine > a.winner ? `max(${myX}, calc(${wX} + 40px))` : `min(${myX}, calc(${wX} - 40px))`) : myX}, calc(100% - 18px))`;
  const maxC = Math.max(1, ...summary.counts);
  const winnerName = `${summary.winnerNickname ?? '익명'}${a.winner && a.winner === mine ? ' (나)' : ''}`;
  return (
    <main className="app">
      <Header right={`${shortDate(summary.round)} 결과`} />
      <div className="win-panel neon-gold">
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="head" style={{ fontSize: 16, color: '#FF8CC4', whiteSpace: 'nowrap' }}>승리 숫자</span>
          <span className="win-num" style={roll !== null ? { filter: 'blur(1px)', opacity: 0.85 } : undefined}>{roll !== null ? roll : a.winner ?? '없음'}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          {a.winner ? (
            <>
              <span className="winner-k">오늘의 우승자</span>
              <span className="winner-v" style={{ fontSize: 24, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{winnerName}</span>
              <span className="small muted">{a.total}명 중 단 한 명만 고른 숫자</span>
            </>
          ) : (
            <>
              <span className="head" style={{ fontSize: 21, lineHeight: 1.25 }}>오늘은 우승자가 없어요</span>
              <span className="small muted">모든 숫자가 누군가와 겹쳤어요</span>
            </>
          )}
        </div>
      </div>
      {mine ? (
        <div className="card">
          <span className="num" style={{ fontSize: 48, lineHeight: 1, color: stampColor }}>{mine}</span>
          <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255, 255, 255, 0.85)' }}>내 숫자</span>
            <span style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.4, whiteSpace: 'nowrap' }}>{mineLine}</span>
          </div>
          <span className="stamp" style={{ color: stampColor }}>{stamp}</span>
        </div>
      ) : (
        <div className="card"><span className="muted">이날은 참여하지 않았어요.</span></div>
      )}
      <div className="sub" style={{ gap: 12 }}>
        <span className="sub-title">오늘의 욕심 지수</span>
        {gl ? (
          <>
            <div className="between" style={{ alignItems: 'center' }}>
              <span className="greed-word">{gl.word}</span>
              <span className="greed-steps" aria-label={`4단계 중 ${gl.step}단계`}>
                {[1, 2, 3, 4].map((i) => <i key={i} className={i <= gl.step ? 'on' : ''} style={{ height: 8 + i * 6 }} />)}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>{gl.desc}</span>
              <span style={{ fontSize: 14, fontWeight: 500, color: 'rgba(255, 255, 255, 0.8)' }}>절반이 {a.median} 이상을 골랐어요</span>
            </div>
          </>
        ) : <span className="muted">참여한 사람이 적어서 계산하지 않았어요</span>}
        {mine && a.myPct !== null && (
          <div className="mypos">
            <div className="between" style={{ alignItems: 'baseline' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255, 255, 255, 0.85)' }}>내 성향</span>
              <span style={{ fontSize: 15, fontWeight: 800 }}>상위 {a.myPct}% · <span style={{ color: 'var(--yellow)' }}>{a.myType}</span></span>
            </div>
            <div className="pos-track"><i style={{ left: `${100 - a.myPct}%` }} /></div>
            <div className="between" style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255, 255, 255, 0.7)' }}><span>안전형</span><span>도전형</span></div>
          </div>
        )}
      </div>
      <div className="sub" style={{ gap: 10 }}>
        <span className="sub-title">숫자별 분포</span>
        <div className="dist">
          {a.winner && <i className="dist-guide" style={{ left: `${a.winner - 0.5}%` }} />}
          {mine && mine !== a.winner && <i className="dist-guide me" style={{ left: `${mine - 0.5}%` }} />}
          <div className="dist-tags">
            {a.winner && <span className="dist-tag win" style={{ left: `clamp(16px, ${a.winner - 0.5}%, calc(100% - 16px))` }}><svg className="crown" viewBox="0 0 24 16" width="22" height="15" aria-hidden="true"><path d="M2 14 L1 3 L7 8 L12 1 L17 8 L23 3 L22 14 Z" fill="currentColor" stroke="#C4167F" strokeWidth="1.2" strokeLinejoin="round" /><circle cx="1" cy="3" r="1.6" fill="currentColor" /><circle cx="12" cy="1.4" r="1.6" fill="currentColor" /><circle cx="23" cy="3" r="1.6" fill="currentColor" /></svg>{a.winner}{mine === a.winner && <span className="my-label">MY</span>}</span>}
            {mine && mine !== a.winner && <span className="dist-tag me" style={{ left: myTagLeft }}><span className="my-label">MY</span>{mine}</span>}
          </div>
          <div className="bars" role="img" aria-label="숫자별로 고른 사람 수">
            {summary.counts.map((c, i) => {
              const k = i + 1;
              const cls = k === a.winner ? 'win' : c === 0 ? 'none' : '';
              return <span key={k} title={`${k}: ${c}명`} className={`${cls} ${k === mine ? 'mine' : ''}`} style={{ height: `${c ? Math.max(6, (c / maxC) * 100) : 3}%` }} />;
            })}
          </div>
          <div className="between" style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255, 255, 255, 0.6)' }}><span>1</span><span>50</span><span>100</span></div>
        </div>
        <div className="legend" style={{ justifyContent: 'flex-start', gap: 16 }}>
          <span><i style={{ background: 'var(--yellow)' }} />승리 숫자</span>
          <span><i style={{ background: 'var(--pink)' }} />내 숫자</span>
        </div>
      </div>
      <button className="share-btn" style={{ flex: 'none', height: 52 }} disabled={sharing} onClick={async () => {
        setSharing(true);
        try {
          await onShare({
            date: shortDate(summary.round), total: a.total, winner: a.winner, winnerNickname: summary.winnerNickname ?? null,
            mine, stamp: mine && a.myResult ? (stamp as ShareData['stamp']) : null, mineLine: mine && a.myResult ? mineLine : null,
            greedWord: gl?.word ?? null, greedDesc: gl?.desc ?? null, myPct: a.myPct, myType: a.myType,
          });
        } finally { setSharing(false); }
      }}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 3v12" /><path d="M7 8l5-5 5 5" /></svg>
        {sharing ? '결과 카드 만드는 중…' : '결과 공유하기'}
      </button>
      <button className="cta" onClick={onBack}>오늘 게임으로 돌아가기</button>
      <button className="linkbtn" style={{ alignSelf: 'center' }} onClick={onReplay}>발표 다시 보기</button>
    </main>
  );
}
