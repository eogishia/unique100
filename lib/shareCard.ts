'use client';

/** 결과 공유 카드: 브라우저 캔버스로 1080×1350 PNG를 그린다 (인스타 피드·카톡에 잘 맞는 4:5) */
export type ShareData = {
  date: string;              // 12.28
  total: number;
  winner: number | null;
  winnerNickname: string | null;
  mine: number | null;
  stamp: '우승' | '생존' | '탈락' | null;
  mineLine: string | null;   // 8명과 겹쳤어요
  greedWord: string | null;  // 높음
  greedDesc: string | null;
  myPct: number | null;
  myType: string | null;
};

const W = 1080, H = 1350;
const YELLOW = '#FFE600', PINK = '#FF2E93', INK = '#1A0644';
const HEAD = '"Black Han Sans", "Noto Sans KR", sans-serif';
const NUM = '"Bungee", Impact, sans-serif';
const BODY = '"Noto Sans KR", sans-serif';

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function shadowText(c: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, shadow: string, off = 5) {
  c.fillStyle = shadow;
  c.fillText(text, x + off, y + off);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

export async function makeShareCard(d: ShareData): Promise<Blob> {
  // 글꼴이 다 불러와진 뒤에 그려야 캔버스에 게임쇼 글꼴이 들어간다
  try {
    await Promise.all([
      document.fonts.load(`80px ${HEAD}`), document.fonts.load(`80px ${NUM}`),
      document.fonts.load(`700 40px ${BODY}`), document.fonts.load(`500 40px ${BODY}`),
    ]);
  } catch { /* 글꼴이 없으면 기본 글꼴로 */ }

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;

  // 바탕: 진한 보라 그라데이션 + 빛줄기
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#5A1FCF'); bg.addColorStop(0.55, '#2A0D72'); bg.addColorStop(1, '#14063A');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, 470); c.globalAlpha = 0.09; c.fillStyle = YELLOW;
  for (let i = 0; i < 18; i++) { c.rotate(Math.PI / 9); c.beginPath(); c.moveTo(0, 0); c.lineTo(-40, -900); c.lineTo(40, -900); c.closePath(); c.fill(); }
  c.restore();

  c.textBaseline = 'alphabetic';

  // 머리: 로고 + 날짜
  c.font = `64px ${NUM}`; c.textAlign = 'left';
  shadowText(c, 'UNIQUE 100', 80, 150, YELLOW, PINK, 6);
  c.font = `56px ${HEAD}`; c.textAlign = 'right';
  shadowText(c, `${d.date} 결과`, W - 80, 148, YELLOW, '#C4167F', 4);

  // 승리 카드
  const px = 80, py = 210, pw = W - 160, ph = 470;
  c.save();
  c.shadowColor = 'rgba(255, 230, 0, 0.7)'; c.shadowBlur = 50;
  roundRect(c, px, py, pw, ph, 44); c.fillStyle = '#1C0848'; c.fill();
  c.restore();
  roundRect(c, px, py, pw, ph, 44); c.lineWidth = 8; c.strokeStyle = YELLOW; c.stroke();
  c.textAlign = 'center';
  if (d.winner) {
    c.font = `700 38px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillText('승리 숫자', W / 2, py + 82);
    c.save(); c.shadowColor = 'rgba(255, 230, 0, 0.9)'; c.shadowBlur = 40;
    c.font = `230px ${NUM}`; c.fillStyle = YELLOW; c.fillText(String(d.winner), W / 2, py + 320);
    c.restore();
    c.font = `500 34px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fillText('오늘의 우승자', W / 2, py + 385);
    c.font = `52px ${HEAD}`;
    let name = d.winnerNickname ?? '익명';
    while (c.measureText(name).width > pw - 120 && name.length > 2) name = name.slice(0, -2) + '…';
    shadowText(c, name, W / 2, py + 445, '#fff', '#C4167F', 3);
  } else {
    c.font = `72px ${HEAD}`; shadowText(c, '오늘은 우승자가 없어요', W / 2, py + 250, '#fff', '#C4167F', 4);
    c.font = `500 38px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillText('모든 숫자가 누군가와 겹쳤어요', W / 2, py + 320);
  }

  // 내 숫자 줄
  const my = 730;
  roundRect(c, px, my, pw, 200, 36); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fill();
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke();
  if (d.mine && d.stamp) {
    const col = d.stamp === '우승' ? YELLOW : d.stamp === '생존' ? '#2FE08A' : PINK;
    c.textAlign = 'left';
    c.font = `120px ${NUM}`; c.fillStyle = col; c.fillText(String(d.mine), px + 50, my + 145);
    const nx = px + 50 + c.measureText(String(d.mine)).width + 40;
    c.font = `700 34px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillText('내 숫자', nx, my + 85);
    c.font = `700 42px ${BODY}`; c.fillStyle = '#fff'; c.fillText(d.mineLine ?? '', nx, my + 140);
    // 도장
    c.save(); c.translate(px + pw - 130, my + 100); c.rotate(-8 * Math.PI / 180);
    c.font = `56px ${HEAD}`; c.textAlign = 'center';
    const sw = c.measureText(d.stamp).width + 56;
    roundRect(c, -sw / 2, -50, sw, 96, 16); c.lineWidth = 7; c.strokeStyle = col; c.stroke();
    c.fillStyle = col; c.fillText(d.stamp, 0, 20);
    c.restore();
  } else {
    c.textAlign = 'center'; c.font = `500 40px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fillText('이날은 구경만 했어요', W / 2, my + 115);
  }

  // 욕심 지수 + 내 성향
  const gy = 990;
  c.textAlign = 'left';
  if (d.greedWord) {
    c.font = `600 34px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillText('오늘의 욕심 지수', px + 10, gy);
    c.font = `76px ${HEAD}`; shadowText(c, d.greedWord, px + 10, gy + 86, YELLOW, '#C4167F', 4);
  }
  if (d.myPct !== null && d.myType) {
    c.textAlign = 'right';
    c.font = `600 34px ${BODY}`; c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillText('내 성향', W - px - 10, gy);
    c.font = `76px ${HEAD}`;
    const typeW = c.measureText(d.myType).width;
    shadowText(c, d.myType, W - px - 10, gy + 86, YELLOW, '#C4167F', 4);
    c.font = `700 40px ${BODY}`; c.fillStyle = '#fff'; c.fillText(`상위 ${d.myPct}%`, W - px - 10 - typeW - 24, gy + 80);
  }

  // 아래: 초대 문구 + 주소
  c.textAlign = 'center';
  c.font = `46px ${HEAD}`; c.fillStyle = '#fff';
  c.fillText('아무와도 안 겹친 가장 큰 숫자를 골라라', W / 2, 1210);
  c.font = `700 34px ${BODY}`; c.fillStyle = YELLOW;
  c.fillText('unique100.vercel.app', W / 2, 1270);

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
}

/** 공유 문구 (이미지와 같이 보내거나, 이미지가 안 될 때 복사) */
export function shareText(d: ShareData) {
  const head = d.winner ? `${d.date} 승리 숫자는 ${d.winner}` : `${d.date}은 우승자 없음`;
  const me = d.mine && d.stamp ? ` · 나는 ${d.mine}, ${d.stamp}` : '';
  return `UNIQUE 100 ${head}${me}! 아무와도 안 겹친 가장 큰 숫자를 골라라`;
}
