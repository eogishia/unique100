'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getApi, seen, demoSeedYesterday, koreanAuthError, type Summary } from '@/lib/api';
import { makeShareCard, shareText, type ShareData } from '@/lib/shareCard';
import { currentRound, deadline, addDays, roundLabel, withRo, HANDONG_EMAIL } from '@/lib/game';
import { useNow } from '@/components/bits';
import { LoginScreen, NicknameScreen, PickScreen, SealedScreen, RevealScreen, ResultScreen } from '@/components/screens';

type Phase = 'loading' | 'login' | 'nickname' | 'home';
type View = 'play' | 'reveal' | 'result';

export default function Page() {
  const api = getApi();
  const [phase, setPhase] = useState<Phase>('loading');
  const [view, setView] = useState<View>('play');
  const [offset, setOffset] = useState(0); // 서버 시계와의 차이
  const now = useNow(1000) + offset;
  const round = currentRound(now);
  const left = Math.max(0, Math.floor((deadline(round) - now) / 1000));

  const [myPick, setMyPick] = useState<number | null>(null);
  const [stats, setStats] = useState({ total: 0, lastHour: 0 });
  const [shown, setShown] = useState<{ summary: Summary; mine: number | null } | null>(null);
  const [lastClosed, setLastClosed] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const loadedRound = useRef<string | null>(null);

  const say = useCallback((msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2800); }, []);
  // 결과 공유: 결과 카드 이미지 + 문구. 공유창이 안 되면 이미지 저장 + 문구 복사
  const shareResult = useCallback(async (d: ShareData) => {
    const url = window.location.origin;
    const text = shareText(d);
    let blob: Blob | null = null;
    try { blob = await makeShareCard(d); } catch { blob = null; }
    const file = blob ? new File([blob], `unique100-${d.date.replace('.', '')}.png`, { type: 'image/png' }) : null;
    if (file && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text: `${text}\n${url}`, title: 'UNIQUE 100' }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    if (navigator.share && !file) {
      try { await navigator.share({ title: 'UNIQUE 100', text, url }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    if (blob) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file!.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); say(blob ? '결과 카드를 저장하고 문구를 복사했어요' : '결과 문구를 복사했어요'); }
    catch { say(blob ? '결과 카드를 저장했어요' : '공유하지 못했어요'); }
  }, [say]);
  // 친구에게 링크 보내기: 휴대폰 공유창, 안 되면 링크 복사 (내 숫자는 넣지 않음)
  const share = useCallback(async () => {
    const url = window.location.origin;
    const text = '아무와도 안 겹친 가장 큰 숫자를 골라라! 오늘 밤 12시에 결과 발표.';
    if (navigator.share) {
      try { await navigator.share({ title: 'UNIQUE 100', text, url }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); say('링크를 복사했어요. 친구에게 붙여넣어 보내세요'); }
    catch { say(url); }
  }, [say]);

  // 로그인 상태
  const checkAuth = useCallback(async () => {
    const uid = await api.getUserId();
    if (!uid) { setPhase('login'); return; }
    const email = await api.getEmail();
    if (email && !HANDONG_EMAIL.test(email)) {
      await api.signOut();
      setLoginError(koreanAuthError('HANDONG_ONLY'));
      setPhase('login');
      return;
    }
    const nick = await api.getNickname();
    setNickname(nick);
    setPhase(nick ? 'home' : 'nickname');
  }, [api]);
  useEffect(() => {
    // 구글 로그인에서 돌아왔을 때 실패 이유가 주소에 붙어 온다 (예: 한동대 계정이 아님)
    const q = new URLSearchParams(window.location.search + '&' + window.location.hash.replace(/^#/, ''));
    const e = q.get('error_description') || q.get('error');
    if (e) {
      setLoginError(koreanAuthError(e));
      window.history.replaceState(null, '', window.location.pathname);
    }
    const hadCode = q.has('code');
    checkAuth().then(async () => {
      // 구글에서 돌아왔는데 로그인이 안 붙었으면 조용히 넘어가지 말고 알려준다
      if (hadCode && !(await api.getUserId())) {
        const why = await api.authDebug();
        setLoginError('로그인을 마치지 못했어요. 이 문구를 캡처해서 보내주세요. [' + why + ']');
        window.history.replaceState(null, '', window.location.pathname);
      }
    });
    return api.onAuthChange(checkAuth);
  }, [api, checkAuth]);

  const openResult = useCallback(async (r: string, withReveal: boolean) => {
    const [summary, mine] = await Promise.all([api.summary(r), api.getMyPick(r)]);
    if (!summary) { say('아직 결과 발표 전이에요.'); return; }
    setShown({ summary, mine });
    setView(withReveal ? 'reveal' : 'result');
  }, [api, say]);

  // 오늘 판 불러오기 (처음 + 밤 12시에 판이 바뀔 때)
  useEffect(() => {
    if (phase !== 'home') return;
    if (loadedRound.current === round) return;
    const previous = loadedRound.current;
    loadedRound.current = round;
    (async () => {
      setMyPick(await api.getMyPick(round));
      const lc = previous ?? (await api.lastClosedRound());
      setLastClosed(lc);
      if (!lc) return;
      const mineThen = await api.getMyPick(lc);
      if (previous) {
        // 방금 마감된 판: 서버 시계 여유를 두고 결과를 가져온다
        setTimeout(async () => {
          if (mineThen) { seen.set(lc); openResult(lc, true); }
          else say(`${roundLabel(lc)} 결과가 발표됐어요`);
        }, 2500);
      } else if (mineThen && !seen.get(lc)) {
        seen.set(lc);
        openResult(lc, true);
      }
    })();
  }, [phase, round, api, openResult, say]);

  // 참여 인원 새로고침
  useEffect(() => {
    if (phase !== 'home') return;
    let alive = true;
    const pull = async () => {
      const s = await api.stats(round);
      if (!alive) return;
      setStats({ total: s.total, lastHour: s.lastHour });
      setOffset((o) => (o === 0 ? s.serverNow - Date.now() : o));
    };
    pull();
    const t = setInterval(pull, api.demo ? 4000 : 15000);
    return () => { alive = false; clearInterval(t); };
  }, [phase, round, api]);

  const submit = async (n: number) => {
    const r = await api.submitPick(n);
    if (r.ok) { setMyPick(n); setStats((s) => ({ ...s, total: s.total + 1 })); say(`${withRo(n)} 확정했어요. 밤 12시에 만나요!`); return; }
    if (r.reason === 'already') { setMyPick(await api.getMyPick(round)); say('이미 오늘 숫자를 확정했어요.'); return; }
    say('저장하지 못했어요. 다시 눌러주세요.');
  };

  if (phase === 'loading') return <main className="app" />;
  if (phase === 'login') return <LoginScreen key={loginError ?? ''} demo={api.demo} initialError={loginError} onGoogle={api.signInWithGoogle} onSend={api.sendCode} onVerify={api.verifyCode} />;
  if (phase === 'nickname') return <NicknameScreen onSave={async (n) => { const e = await api.saveNickname(n); if (!e) { setNickname(n); setPhase('home'); } return e; }} />;

  return (
    <>
      {view === 'reveal' && shown ? (
        <RevealScreen key={shown.summary.round} summary={shown.summary} mine={shown.mine} onDone={() => setView('result')} />
      ) : view === 'result' && shown ? (
        <ResultScreen summary={shown.summary} mine={shown.mine} onReplay={() => setView('reveal')} onBack={() => setView('play')} onShare={shareResult} />
      ) : myPick ? (
        <SealedScreen round={round} left={left} count={stats.total} lastHour={stats.lastHour} mine={myPick} nickname={nickname} lastClosed={lastClosed} onShowLast={() => lastClosed && openResult(lastClosed, false)} onShare={share} />
      ) : (
        <PickScreen round={round} left={left} count={stats.total} lastHour={stats.lastHour} onSubmit={submit} lastClosed={lastClosed} onShowLast={() => lastClosed && openResult(lastClosed, false)} />
      )}
      {api.demo && view === 'play' && (
        <button
          className="linkbtn"
          style={{ display: 'block', margin: '0 auto 24px', fontSize: 12 }}
          onClick={() => { demoSeedYesterday(myPick ?? 92); openResult(addDays(round, -1), true); }}
        >
          데모: 밤 12시 공개 보기
        </button>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
