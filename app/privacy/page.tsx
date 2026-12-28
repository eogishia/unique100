import type { Metadata } from 'next';
import { BackButton } from '@/components/BackButton';

export const metadata: Metadata = { title: '개인정보처리방침 · 유니크 100' };

// 문의를 받을 이메일. 바꾸려면 이 값만 고치면 됩니다.
const CONTACT_EMAIL = 'kyongheon35@gmail.com';

const sections: { title: string; body: string[] }[] = [
  {
    title: '1. 모으는 정보',
    body: [
      '구글 로그인을 하면 구글이 전달하는 이메일 주소, 이름, 프로필 사진 주소가 로그인 정보로 저장됩니다. 이 중 서비스가 직접 쓰는 것은 이메일 주소뿐이며, 한동대 계정인지 확인하는 데만 씁니다.',
      '직접 입력한 닉네임, 그리고 매일 낸 숫자와 낸 시각을 저장합니다.',
    ],
  },
  {
    title: '2. 쓰는 목적',
    body: [
      '한 사람이 한 계정으로만 참여하도록 본인을 확인하고, 하루 한 판 게임을 진행하고 결과를 보여주는 데 씁니다. 광고나 마케팅에는 쓰지 않습니다.',
    ],
  },
  {
    title: '3. 다른 사람에게 보이는 정보',
    body: [
      '우승하면 그날 결과 화면에 닉네임이 표시됩니다.',
      '낸 숫자는 마감 뒤 "숫자별로 몇 명이 골랐는지" 집계로만 공개되며, 누가 어떤 숫자를 냈는지는 다른 사람에게 보이지 않습니다. 이메일 주소는 공개되지 않습니다.',
    ],
  },
  {
    title: '4. 보관과 삭제',
    body: [
      '서비스를 운영하는 동안 보관합니다. 계정과 기록 삭제를 원하면 아래 이메일로 요청해 주세요. 확인 후 지체 없이 삭제합니다. 서비스를 종료하면 모든 정보를 삭제합니다.',
    ],
  },
  {
    title: '5. 정보를 다루는 외부 서비스',
    body: [
      'Supabase: 로그인과 데이터 저장 (서울 리전)',
      'Vercel: 웹사이트 호스팅',
      'Google: 구글 로그인',
      '위 목적 외에 다른 곳에 정보를 제공하거나 판매하지 않습니다.',
    ],
  },
];

export default function Privacy() {
  return (
    <main className="app" style={{ gap: 18, paddingBottom: 48 }}>
      <div className="between">
        <BackButton className="pill-btn">‹ 돌아가기</BackButton>
        <span className="logo" style={{ fontSize: 18 }}>UNIQUE 100</span>
      </div>
      <h1 className="head" style={{ margin: 0, fontSize: 28, fontWeight: 400 }}>개인정보처리방침</h1>
      <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>
        유니크 100은 한동대 학생들이 하루 한 번 숫자를 고르는 개인 프로젝트 게임입니다. 꼭 필요한 정보만 모으고, 게임 말고는 쓰지 않습니다.
      </p>
      {sections.map((s) => (
        <section key={s.title} className="sub" style={{ gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>{s.title}</h2>
          {s.body.map((b) => <p key={b} style={{ margin: 0, lineHeight: 1.65, color: 'rgba(255,255,255,0.86)' }}>{b}</p>)}
        </section>
      ))}
      <section className="sub" style={{ gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>6. 문의</h2>
        <p style={{ margin: 0, lineHeight: 1.65 }}>{CONTACT_EMAIL}</p>
      </section>
      <p className="small muted" style={{ margin: 0 }}>시행일: 2026년 12월 28일</p>
      <BackButton className="ghost">돌아가기</BackButton>
    </main>
  );
}
