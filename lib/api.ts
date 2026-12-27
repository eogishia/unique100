'use client';
// 데이터 연결. Supabase 환경변수가 없으면 데모 모드(이 브라우저 안에서만 도는 가짜 데이터)로 동작한다.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { currentRound, addDays, MAX_N } from './game';

export interface Summary {
  round: string;
  total: number;
  counts: number[];
  winnerN: number | null;
  winnerNickname: string | null;
}
export interface Stats { total: number; lastHour: number; serverNow: number }
export type SubmitResult = { ok: true } | { ok: false; reason: 'already' | 'closed' | 'error'; message?: string };

export interface Api {
  demo: boolean;
  getUserId(): Promise<string | null>;
  getEmail(): Promise<string | null>;
  authDebug(): Promise<string>;
  signInWithGoogle(): Promise<string | null>;
  onAuthChange(cb: () => void): () => void;
  sendCode(email: string): Promise<string | null>;
  verifyCode(email: string, code: string): Promise<string | null>;
  signOut(): Promise<void>;
  getNickname(): Promise<string | null>;
  saveNickname(nickname: string): Promise<string | null>;
  getMyPick(round: string): Promise<number | null>;
  submitPick(n: number): Promise<SubmitResult>;
  stats(round: string): Promise<Stats>;
  summary(round: string): Promise<Summary | null>;
  lastClosedRound(): Promise<string | null>;
}

// Supabase 주소와 공개 키(anon). 브라우저에 원래 보이는 공개용 값이라 코드에 둔다.
// (Vercel 환경변수에 잘못 붙여넣으면 로그인이 깨져서 환경변수는 쓰지 않음)
// 가짜 데이터로 화면만 보려면 NEXT_PUBLIC_DEMO=1
const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
const URL: string | undefined = DEMO ? undefined : 'https://qqlkstbuposjhevnpaci.supabase.co';
const KEY: string | undefined = DEMO ? undefined : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxbGtzdGJ1cG9zamhldm5wYWNpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzNzc2NDMsImV4cCI6MjExMzk1MzY0M30.9ldjLrF-gC8mrXFm1yi34oFK5csHkWSTpmNfHbD7G4o';

export function koreanAuthError(msg: string): string {
  if (/HANDONG_ONLY|Database error saving new user|not allowed/i.test(msg)) return '한동대 계정(@handong.ac.kr, @handong.edu)으로만 들어올 수 있어요. 다른 구글 계정으로 로그인됐다면 한동대 계정을 골라주세요.';
  if (/access_denied|cancel/i.test(msg)) return '로그인을 취소했어요.';
  if (/rate limit|too many/i.test(msg)) return '메일을 너무 자주 요청했어요. 잠시 뒤에 다시 해주세요.';
  if (/expired|invalid/i.test(msg)) return '코드가 맞지 않거나 만료됐어요. 메일의 최신 코드를 입력하세요.';
  return '문제가 생겼어요. 잠시 뒤에 다시 해주세요.';
}

function supabaseApi(sb: SupabaseClient): Api {
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id ?? null;
  return {
    demo: false,
    getUserId: uid,
    async getEmail() { return (await sb.auth.getSession()).data.session?.user.email ?? null; },
    // 로그인이 안 붙었을 때 원인을 짧게 보여주기 위한 점검
    async authDebug() {
      const parts: string[] = [];
      const init = await sb.auth.initialize();
      parts.push('init:' + (init.error ? init.error.message.slice(0, 60) : 'ok'));
      let saved = 0;
      try { saved = Object.keys(localStorage).filter((k) => k.includes('code-verifier')).length; } catch { saved = -1; }
      parts.push('saved:' + saved);
      try {
        const r = await fetch(URL + '/auth/v1/health', { headers: { apikey: KEY! } });
        parts.push('net:' + r.status);
      } catch (e) { parts.push('net:fail ' + String(e).slice(0, 40)); }
      return parts.join(' / ');
    },
    async signInWithGoogle() {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } },
      });
      return error ? koreanAuthError(error.message) : null;
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb());
      return () => data.subscription.unsubscribe();
    },
    async sendCode(email) {
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
      });
      return error ? koreanAuthError(error.message) : null;
    },
    async verifyCode(email, code) {
      const { error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      return error ? koreanAuthError(error.message) : null;
    },
    async signOut() { await sb.auth.signOut(); },
    async getNickname() {
      const id = await uid();
      if (!id) return null;
      const { data } = await sb.from('profiles').select('nickname').eq('id', id).maybeSingle();
      return data?.nickname ?? null;
    },
    async saveNickname(nickname) {
      const id = await uid();
      if (!id) return '로그인이 풀렸어요. 다시 로그인해주세요.';
      const { error } = await sb.from('profiles').upsert({ id, nickname });
      if (!error) return null;
      if (error.code === '23505') return '이미 누가 쓰고 있는 닉네임이에요.';
      if (error.code === '23514') return '닉네임은 2~12자로 정해주세요.';
      return '저장하지 못했어요. 다시 눌러주세요.';
    },
    async getMyPick(round) {
      const id = await uid();
      if (!id) return null;
      const { data } = await sb.from('picks').select('n').eq('user_id', id).eq('round', round).maybeSingle();
      return data?.n ?? null;
    },
    async submitPick(n) {
      const { error } = await sb.from('picks').insert({ n });
      if (!error) return { ok: true };
      if (error.code === '23505') return { ok: false, reason: 'already' };
      return { ok: false, reason: 'error', message: error.message };
    },
    async stats(round) {
      const { data } = await sb.rpc('round_stats', { r: round });
      return { total: data?.total ?? 0, lastHour: data?.last_hour ?? 0, serverNow: data?.now ? Date.parse(data.now) : Date.now() };
    },
    async summary(round) {
      const { data } = await sb.rpc('round_summary', { r: round });
      if (!data) return null;
      return { round, total: data.total, counts: data.counts ?? Array(MAX_N).fill(0), winnerN: data.winner_n, winnerNickname: data.winner_nickname };
    },
    async lastClosedRound() {
      const { data } = await sb.rpc('last_closed_round');
      return data ?? null;
    },
  };
}

// ── 데모 모드 ──────────────────────────────────────
// 가상의 참가자 213명 분포. 화면 시안과 같은 데이터.
const SAMPLE = [0,0,1,0,0,0,2,1,1,1,0,0,0,1,0,1,1,0,1,1,0,1,0,0,1,2,2,0,0,0,0,2,0,0,0,0,0,0,3,2,0,0,0,0,0,2,3,0,1,1,0,0,0,0,0,0,0,0,1,3,2,3,1,3,3,3,2,3,2,6,1,3,3,1,0,2,2,6,6,7,1,2,1,3,4,7,4,7,8,11,7,4,9,8,4,4,6,8,16,5];
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem('u100:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem('u100:' + k, JSON.stringify(v)); } catch { /* 저장 불가: 메모리에서만 */ } },
};

function demoApi(): Api {
  const listeners = new Set<() => void>();
  const fire = () => listeners.forEach((f) => f());
  const picks = () => store.get<Record<string, number>>('picks', {});
  const joined = Date.now();
  return {
    demo: true,
    async getUserId() { return store.get<string | null>('user', null); },
    async getEmail() { return store.get<string | null>('user', null) ? 'demo@handong.ac.kr' : null; },
    async authDebug() { return 'demo'; },
    async signInWithGoogle() { store.set('user', 'demo-user'); fire(); return null; },
    onAuthChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async sendCode(email) { store.set('pendingEmail', email); return null; },
    async verifyCode(_email, code) {
      if (!/^\d{6}$/.test(code)) return '데모 모드에서는 아무 숫자 6자리나 입력하면 돼요.';
      store.set('user', 'demo-user'); fire(); return null;
    },
    async signOut() { store.set('user', null); fire(); },
    async getNickname() { return store.get<string | null>('nickname', null); },
    async saveNickname(nickname) {
      if (nickname.length < 2 || nickname.length > 12) return '닉네임은 2~12자로 정해주세요.';
      store.set('nickname', nickname); return null;
    },
    async getMyPick(round) { return picks()[round] ?? null; },
    async submitPick(n) {
      const r = currentRound(Date.now()), p = picks();
      if (p[r]) return { ok: false, reason: 'already' };
      p[r] = n; store.set('picks', p); return { ok: true };
    },
    async stats() {
      // 데모: 몇 초마다 한 명씩 들어오는 것처럼
      const extra = Math.min(9, Math.floor((Date.now() - joined) / 4000));
      return { total: 204 + extra, lastHour: 37, serverNow: Date.now() };
    },
    async summary(round) {
      if (round >= currentRound(Date.now())) return null;
      const counts = SAMPLE.slice();
      const mine = picks()[round];
      if (mine) counts[mine - 1] += 1;
      const total = counts.reduce((a, b) => a + b, 0);
      let w: number | null = null;
      for (let k = 100; k >= 1; k--) if (counts[k - 1] === 1) { w = k; break; }
      return { round, total, counts, winnerN: w, winnerNickname: w === mine ? store.get('nickname', '나') : '참가자#1472' };
    },
    async lastClosedRound() {
      // 데모: 어제 판은 늘 있었던 것으로
      return addDays(currentRound(Date.now()), -1);
    },
  };
}

let api: Api | null = null;
/** 주소에 ?preview 가 붙으면 실제 기록을 건드리지 않는 미리보기(가짜 데이터)로 처음 화면부터 연다 */
function isPreview(): boolean {
  if (typeof window === 'undefined') return false;
  if (!new URLSearchParams(window.location.search).has('preview')) return false;
  try { Object.keys(localStorage).filter((k) => k.startsWith('u100:')).forEach((k) => localStorage.removeItem(k)); } catch { /* 무시 */ }
  return true;
}

export function getApi(): Api {
  if (!api && isPreview()) api = demoApi();
  if (!api) api = URL && KEY ? supabaseApi(createClient(URL, KEY, {
    // 로그인 표를 주소의 # 뒤가 아니라 ? 뒤(code)로 받는다. 일부 휴대폰 브라우저가 # 뒤를 잃어버림.
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
  })) : demoApi();
  return api;
}

/** 데모 모드에서만: 어제 판에 숫자를 낸 것처럼 만들어 공개 연출을 볼 수 있게 한다 */
export function demoSeedYesterday(n: number) {
  const r = addDays(currentRound(Date.now()), -1);
  const p = store.get<Record<string, number>>('picks', {});
  p[r] = n; store.set('picks', p);
  store.set('seen:' + r, false);
}
export const seen = {
  get: (round: string) => store.get<boolean>('seen:' + round, false),
  set: (round: string) => store.set('seen:' + round, true),
};
