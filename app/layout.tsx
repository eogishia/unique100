import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://unique100.vercel.app'),
  title: '유니크 100',
  description: '1~100 중 아무와도 안 겹친 가장 큰 숫자가 이긴다. 매일 밤 12시 결과 발표.',
  openGraph: {
    title: 'UNIQUE 100 · 아무와도 안 겹친 가장 큰 숫자를 골라라',
    description: '한동대 하루 한 판 숫자 게임. 매일 밤 12시 결과 발표.',
    url: 'https://unique100.vercel.app',
    siteName: 'UNIQUE 100',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'UNIQUE 100 · 아무와도 안 겹친 가장 큰 숫자를 골라라' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#2E0B6B',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Bungee&family=Noto+Sans+KR:wght@400;500;700;900&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
