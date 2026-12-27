# 유니크 100

1~100 중 숫자 하나를 고르고, **아무와도 안 겹친 숫자 중 가장 큰 숫자**를 낸 사람이 이기는 하루 한 판 게임.
매일 밤 10시(한국 시각)에 마감하고 다 같이 결과를 봅니다. 한동대 구글 계정(@handong.ac.kr, @handong.edu)으로만 참여할 수 있어요.

- Next.js 15 (App Router) · Supabase (DB + 구글 로그인) · Vercel 배포
- 디자인: TV 게임쇼 테마 (디자인 시안 A안)

## 1. 먼저 데모로 돌려보기

```bash
npm install
npm run dev
```

http://localhost:3000 을 열면 **데모 모드**로 실행됩니다. Supabase 없이 이 브라우저 안에서만 도는 가짜 데이터예요.
로그인 버튼을 누르면 바로 들어가고, 화면 아래 "데모: 밤 10시 공개 보기"로 공개 연출을 바로 볼 수 있어요.

## 2. Supabase 설정

1. https://supabase.com 에서 새 프로젝트를 만듭니다. 지역은 **Northeast Asia (Seoul)** 추천.
2. **SQL Editor**에 `supabase/schema.sql` 내용을 통째로 붙여넣고 실행합니다.
   한동대 계정(@handong.ac.kr, @handong.edu)이 아니면 가입 자체가 막히도록 DB에 걸려 있어요. 구글 로그인이든 메일 코드든 똑같이 막혀요.

### 구글 로그인 켜기 (메인 로그인)

1. https://console.cloud.google.com 에서 프로젝트를 하나 만듭니다.
2. **Google 인증 플랫폼(OAuth 동의 화면)** 을 설정합니다.
   - 사용자 유형: **외부(External)**. (내부는 학교 관리자만 고를 수 있어요.)
   - 앱 이름 "유니크 100", 지원 메일 입력. 범위는 기본(email, profile, openid)만 쓰면 됩니다.
   - 설정이 끝나면 게시 상태를 **프로덕션(In production)** 으로 바꾸세요. 테스트 상태로 두면 미리 등록한 100명만 로그인할 수 있어요.
3. **클라이언트(사용자 인증 정보) → OAuth 클라이언트 ID 만들기 → 웹 애플리케이션**
   - 승인된 리디렉션 URI: `https://<프로젝트ID>.supabase.co/auth/v1/callback`
     (Supabase의 Google 설정 화면에 이 주소가 그대로 나와 있어요. 복사해서 넣으면 돼요.)
4. 만들어진 **클라이언트 ID / 클라이언트 보안 비밀번호**를 Supabase **Authentication → Sign In / Providers → Google**에 넣고 켭니다.
5. Supabase **Authentication → URL Configuration**
   - Site URL: 배포 주소 (예: `https://unique100.vercel.app`)
   - Redirect URLs에 배포 주소와 `http://localhost:3000` 을 추가합니다.

> 먼저 본인 한동대 계정으로 꼭 로그인해보세요. 학교가 외부 앱 로그인을 막아둔 경우 "관리자가 차단한 앱" 같은 화면이 뜰 수 있어요.
> 그럴 땐 아래 메일 코드 로그인을 같이 켜두면, 로그인 화면의 "메일 코드로 들어가기"로 들어올 수 있어요.

### (선택) 메일 코드 로그인 켜기

구글 로그인이 막히는 학생을 위한 예비 수단이에요. 안 쓸 거면 건너뛰어도 됩니다.

1. **Authentication → Sign In / Providers → Email**을 켜고, Email OTP 길이가 **6자리**인지 확인합니다.
2. **Authentication → Emails → Templates**의 **Magic Link**와 **Confirm signup** 본문에 코드를 넣습니다. 예:
   ```html
   <h2>유니크 100 인증 코드</h2>
   <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   ```
3. Supabase 기본 메일은 시간당 몇 통만 보낼 수 있어요. 많이 쓸 거면 Resend 같은 메일 서비스를 **SMTP Settings**에 연결하세요.

## 3. 환경변수

`.env.example`을 `.env.local`로 복사하고, Supabase **Project Settings → API**의 값을 넣습니다.

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

`npm run dev`로 다시 실행하면 실제 DB에 연결됩니다.

## 4. Vercel 배포

1. 이 폴더를 GitHub 저장소에 올립니다.
2. Vercel에서 그 저장소를 Import하고, 환경변수 두 개를 똑같이 넣습니다.
3. Deploy. 나온 주소를 Supabase Site URL에 넣었는지 다시 확인하세요.

## 게임 규칙이 어디서 지켜지나

화면이 아니라 **DB가** 규칙을 지킵니다. 앱을 조작해도 못 뚫어요.

| 규칙 | 지키는 곳 |
|---|---|
| 한동대 계정만 가입 (구글·메일 모두) | `auth.users` 가입 트리거 `only_handong` |
| 하루 한 번, 확정하면 못 바꿈 | `picks` 기본키 (사람, 날짜) + 수정·삭제 정책 없음 |
| 밤 10시 이후에 낸 숫자는 다음 날 판 | 트리거가 판 날짜를 서버 시각으로 정함 (`current_round()`) |
| 마감 전에는 남의 숫자를 못 봄 | `picks`는 자기 것만 읽힘. 결과는 `round_summary()`가 **마감된 판만** 돌려줌 |
| 참여 인원만 실시간 공개 | `round_stats()`는 인원 수만 돌려줌 |

## 파일

```
app/page.tsx           화면 흐름 (구글 로그인 → 닉네임 → 고르기/확정 후 → 공개 → 결과)
components/screens.tsx 화면들
components/bits.tsx    전광판 시계, 롤업 숫자 등 효과 부품
app/globals.css        테마와 효과 (네온, 마감 임박 심장박동, 플립 등)
lib/game.ts            게임 규칙 계산 (판 날짜, 승자, 욕심 지수, 내 위치)
lib/api.ts             Supabase 연결 + 데모 모드
supabase/schema.sql    DB 스키마
```

`npm test`로 게임 규칙 테스트를 돌릴 수 있어요.

## 다음에 해볼 것

- 매일 생존율을 보고 숫자 범위 조정 (`내일 M = 오늘 M × ln(1/오늘 생존율) × 인원 비율`)
- 며칠치 위치를 모은 '나의 플레이 유형' 공유 카드
- 공개 시각 알림 (웹 푸시)
