-- 유니크 100 · Supabase 스키마
-- Supabase 대시보드 > SQL Editor에 통째로 붙여넣고 실행하세요. 여러 번 실행해도 안전합니다.

-- ─────────────────────────────────────────────
-- 1. 라운드 규칙
--    매일 밤 10시(KST) 마감. 밤 10시가 지나면 다음 날 판이 열린다.
--    한국 시각에 2시간을 더한 날짜 = 지금 열려 있는 판의 날짜.
-- ─────────────────────────────────────────────
create or replace function public.current_round()
returns date
language sql stable
as $$
  select ((now() at time zone 'Asia/Seoul') + interval '2 hours')::date;
$$;

-- ─────────────────────────────────────────────
-- 2. 한동대 메일만 가입 허용 (@handong.ac.kr, @handong.edu)
-- ─────────────────────────────────────────────
create or replace function public.only_handong()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.email is null or new.email !~* '@(handong\.ac\.kr|handong\.edu)$' then
    raise exception 'HANDONG_ONLY';
  end if;
  return new;
end;
$$;

drop trigger if exists only_handong on auth.users;
create trigger only_handong
  before insert on auth.users
  for each row execute function public.only_handong();

-- ─────────────────────────────────────────────
-- 3. 프로필 (결과 화면에 보일 닉네임)
-- ─────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 12),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_nickname_key on public.profiles (lower(nickname));

alter table public.profiles enable row level security;
drop policy if exists "profiles: read own" on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: read own" on public.profiles for select using (id = auth.uid());
create policy "profiles: insert own" on public.profiles for insert with check (id = auth.uid());
create policy "profiles: update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- ─────────────────────────────────────────────
-- 4. 낸 숫자
--    한 사람당 하루 한 번. 수정·삭제 정책이 없으므로 확정하면 못 바꾼다.
--    판 날짜와 사람은 서버가 정한다(마감 뒤에 낸 숫자는 다음 날 판으로 들어감).
-- ─────────────────────────────────────────────
create table if not exists public.picks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round date not null default public.current_round(),
  n int not null check (n between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, round)
);
create index if not exists picks_round_idx on public.picks (round, n);

create or replace function public.picks_fix_fields()
returns trigger
language plpgsql
as $$
begin
  new.user_id := auth.uid();
  new.round := public.current_round();
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists picks_fix_fields on public.picks;
create trigger picks_fix_fields
  before insert on public.picks
  for each row execute function public.picks_fix_fields();

alter table public.picks enable row level security;
drop policy if exists "picks: read own" on public.picks;
drop policy if exists "picks: insert own" on public.picks;
-- 다른 사람의 숫자는 테이블에서 직접 읽을 수 없다. 공개는 아래 round_summary로만, 마감 뒤에만.
create policy "picks: read own" on public.picks for select using (user_id = auth.uid());
create policy "picks: insert own" on public.picks for insert with check (user_id = auth.uid());

-- ─────────────────────────────────────────────
-- 5. 진행 중인 판의 참여 인원 (숫자는 안 보여줌)
-- ─────────────────────────────────────────────
create or replace function public.round_stats(r date)
returns jsonb
language sql stable
security definer set search_path = public
as $$
  select jsonb_build_object(
    'total', (select count(*) from picks where round = r),
    'last_hour', (select count(*) from picks where round = r and created_at > now() - interval '1 hour'),
    'now', now()
  );
$$;

-- ─────────────────────────────────────────────
-- 6. 마감된 판의 결과. 마감 전에는 아무것도 돌려주지 않는다.
--    counts: 1~100 각 숫자를 고른 사람 수 (100칸 배열)
-- ─────────────────────────────────────────────
create or replace function public.round_summary(r date)
returns jsonb
language plpgsql stable
security definer set search_path = public
as $$
declare
  w int;
begin
  if r >= public.current_round() then
    return null;
  end if;
  select max(n) into w from (
    select n from picks where round = r group by n having count(*) = 1
  ) u;
  return jsonb_build_object(
    'round', r,
    'total', (select count(*) from picks where round = r),
    'counts', (
      select jsonb_agg(coalesce(c.cnt, 0) order by g)
      from generate_series(1, 100) g
      left join (select n, count(*) cnt from picks where round = r group by n) c on c.n = g
    ),
    'winner_n', w,
    'winner_nickname', (
      select p.nickname from picks k join profiles p on p.id = k.user_id
      where k.round = r and k.n = w limit 1
    )
  );
end;
$$;

-- 가장 최근에 마감된(참여자가 있었던) 판
create or replace function public.last_closed_round()
returns date
language sql stable
security definer set search_path = public
as $$
  select max(round) from picks where round < public.current_round();
$$;

-- ─────────────────────────────────────────────
-- 7. 권한 정리: 결과·인원 함수는 로그인한 사람만, 가입 검사 함수는 아무도 직접 못 부름
-- ─────────────────────────────────────────────
alter function public.current_round() set search_path = public;
alter function public.picks_fix_fields() set search_path = public;
revoke execute on function public.only_handong() from public, anon, authenticated;
revoke execute on function public.round_stats(date) from public, anon;
revoke execute on function public.round_summary(date) from public, anon;
revoke execute on function public.last_closed_round() from public, anon;
grant execute on function public.current_round() to anon, authenticated;
grant execute on function public.round_stats(date) to authenticated;
grant execute on function public.round_summary(date) to authenticated;
grant execute on function public.last_closed_round() to authenticated;
