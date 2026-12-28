'use client';

/** 앞 화면으로 돌아가기. 이 페이지로 바로 들어왔으면(기록 없음) 첫 화면으로 */
export function BackButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const back = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) window.history.back();
    else window.location.href = '/';
  };
  return <button type="button" className={className} onClick={back}>{children}</button>;
}
