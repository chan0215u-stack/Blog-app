/* 챈카이브 블로그 스튜디오 — 대시보드 데이터 (방문자·협찬·일정)
   2026-12-01 실데이터 기준. 날짜는 YYYY-MM-DD 로 두고 D-day는 화면에서 계산합니다.
   · visitors : 요일별 방문자(마감 기준, 오늘은 점심 집계)
   · sponsors : 월별 당첨·완료 / 예정·진행 협찬 (금액 단위 원)
   · deadlines: 발표·신청마감·리뷰마감
   · visits   : 확정 방문 일정
   · checklist: 협찬 필수 체크리스트 기본값
   · sponsoredKw : 협찬 글 자동 표시용 키워드 조각 */
window.CS_BOARD = (function () {
  'use strict';

  const visitors = [
    { d: '2026-11-24', v: 115, note: '' },
    { d: '2026-11-25', v: 146, note: '' },
    { d: '2026-11-26', v: 112, note: '' },
    { d: '2026-11-27', v: 113, note: '' },
    { d: '2026-11-28', v: 100, note: '' },
    { d: '2026-11-29', v: 132, note: '온수역 붕어빵 발행' },
    { d: '2026-11-30', v: 183, note: '고구마칩 발행 · 최고치' },
    { d: '2026-12-01', v: 69, live: true, note: '점심 집계 중' }
  ];

  const sponsors = {
    '2026-11': {
      label: '11월',
      caption: '당첨·완료 기준',
      items: [
        { n: '네일끌레아 (구로)', ch: '강남맛집', amt: 35000, st: '후기 완료', date: '2026-11-27', dateLabel: '11/27 후기', due: '2026-12-15', note: '지도 위치 링크 보완 남음' },
        { n: '무신사 버블토너', ch: '무신사', amt: 25200, st: '후기 대기', date: '2026-11-20', dateLabel: '11/20 수령', due: '2026-12-04', note: '마이페이지 사진+텍스트 후기' },
        { n: '영통철학원 (광명)', ch: '강남맛집', amt: 50000, st: '당첨', date: '2026-11-30', dateLabel: '11/30 당첨', due: '2026-12-21', note: '12/3 방문 · 사주·운세 1회' }
      ]
    },
    '2026-12': {
      label: '12월',
      caption: '예정·진행 기준',
      items: [
        { n: '젠브로우 (부천)', ch: '포블로그', amt: 90000, st: '방문 예정', date: '2026-12-01', dateLabel: '12/1 19:00', due: '2026-12-10', note: 'LED 연장·펌 택1 · 예약금 2만 원 환급' },
        { n: '영통철학원 (광명)', ch: '강남맛집', amt: 50000, st: '방문 예정', date: '2026-12-03', dateLabel: '12/3 18:00', due: '2026-12-21', note: '11월 당첨 건 · 2~3일 전 전화 예약' }
      ]
    }
  };

  const deadlines = [
    { n: '듀이르 댄스아카데미', ch: '강남맛집', kind: '발표', date: '2026-12-01' },
    { n: '자이로토닉 루마', ch: '리뷰노트', kind: '신청 마감', date: '2026-12-01', amt: 200000 },
    { n: '닥터포헤어 (광명)', ch: '리뷰노트', kind: '신청 마감', date: '2026-12-01', amt: 130000 },
    { n: '무신사 버블토너', ch: '무신사', kind: '후기 마감', date: '2026-12-04', amt: 25200 },
    { n: '송윤숙상생약발 (부천)', ch: '리뷰노트', kind: '신청 마감', date: '2026-12-05' },
    { n: '제이니뷰티 (신중동)', ch: '리뷰노트', kind: '신청 마감', date: '2026-12-06' },
    { n: '그릭씨네요거트 (신중동)', ch: '리뷰노트', kind: '신청 마감', date: '2026-12-06', amt: 20000 },
    { n: '쁘띠유에스테틱 (광명)', ch: '리뷰노트', kind: '발표', date: '2026-12-07', amt: 110000 }
  ];

  const visits = [
    { n: '젠브로우 (부천)', date: '2026-12-01', time: '19:00', due: '2026-12-10', ch: '포블로그' },
    { n: '영통철학원 (광명)', date: '2026-12-03', time: '18:00', due: '2026-12-21', ch: '강남맛집' }
  ];

  const checklist = [
    '제목에 지정 키워드 포함',
    '사진 조건 충족 (업체 지정 장수)',
    '동영상·클립 조건 확인',
    '네이버 지도 · 플레이스 링크',
    '스폰서 배너 · 공정위 문구',
    '영업시간 · 주차 · 예약 안내',
    '업체명 · 지점 정확히 표기',
    '해시태그 10개 이상',
    '리뷰 링크 · 캡처 제출',
    '제출 마감일 확인'
  ];

  const sponsoredKw = ['젠브로우', '영통철학원', '네일끌레아', '버블토너', '자이로토닉', '닥터포헤어', '쁘띠', '제이니', '송윤숙', '그릭씨네', '듀이르', '라온제나', '파티세리'];

  /* ── 날짜 도우미 ── */
  const pad = n => String(n).padStart(2, '0');
  function key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayKey() { return key(new Date()); }
  function parse(s) {
    const p = String(s || '').split('-').map(Number);
    return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
  }
  function dayDiff(from, to) {
    const a = parse(from), b = parse(to);
    return Math.round((b - a) / 86400000);
  }
  /* 오늘 기준 D-day: 0이면 오늘, 3이면 D-3, -1이면 D+1 */
  function dday(dateStr, base) {
    return dayDiff(base || todayKey(), dateStr);
  }
  function ddayLabel(n) {
    if (n === 0) return '오늘';
    return n > 0 ? 'D-' + n : 'D+' + (-n);
  }
  function ddayTone(n) {
    if (n < 0) return 'past';
    if (n === 0) return 'today';
    if (n <= 2) return 'soon';
    return 'later';
  }
  function md(dateStr) {
    const d = parse(dateStr);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  /* 이번 주(월~일) / 지난 주 합계·평균 — 오늘까지 집계된 날만 평균에 넣습니다 */
  function weekStats(base) {
    const t = parse(base || todayKey());
    const dow = t.getDay();                 // 0=일
    const monday = new Date(t); monday.setDate(t.getDate() - (dow === 0 ? 6 : dow - 1));
    const thisKey = key(monday);
    const lastMon = new Date(monday); lastMon.setDate(monday.getDate() - 7);
    const lastKey = key(lastMon);
    const inRange = (d, from, to) => d >= from && d <= to;
    const sum = arr => arr.reduce((a, x) => a + (Number(x.v) || 0), 0);
    const thisWeek = visitors.filter(x => inRange(x.d, thisKey, key(t)));
    const lastWeek = visitors.filter(x => inRange(x.d, lastKey, key(new Date(lastMon.getTime() + 6 * 86400000))));
    const stat = arr => ({
      days: arr.length,
      total: sum(arr),
      avg: arr.length ? Math.round(sum(arr) / arr.length) : 0
    });
    /* 홈 막대그래프는 최대 7칸 — 최근 7일과 그 앞 7일 */
    const recent7 = visitors.slice(-7);
    const prev7 = visitors.slice(-14, -7);
    return {
      thisWeek: stat(thisWeek), lastWeek: stat(lastWeek),
      thisRange: thisKey + '~' + key(t), lastRange: lastKey,
      recent: recent7, prev7: prev7,
      recentTotal: sum(recent7), recentAvg: stat(recent7).avg, prevAvg: stat(prev7).avg,
      recentRange: recent7.length ? recent7[0].d + '~' + recent7[recent7.length - 1].d : ''
    };
  }

  /* 발행 달력용: 2026-12 같은 월 키로 그 달 1일~말일 */
  function monthDays(monthKey) {
    const p = String(monthKey).split('-').map(Number);
    const first = new Date(p[0], p[1] - 1, 1);
    const last = new Date(p[0], p[1], 0);
    const out = [];
    for (let d = 1; d <= last.getDate(); d++) out.push(key(new Date(p[0], p[1] - 1, d)));
    return { first, days: out, label: p[1] + '월' };
  }
  function monthKeyOf(dateStr) { return String(dateStr).slice(0, 7); }

  function sponsorMatch(text) {
    const t = String(text || '');
    return sponsoredKw.some(n => t.indexOf(n) >= 0);
  }
  function monthTotal(monthKey) {
    const m = sponsors[monthKey];
    if (!m) return { total: 0, count: 0, rangeOnly: [] };
    const fixed = m.items.filter(x => Number(x.amt) > 0);
    return {
      total: fixed.reduce((a, x) => a + Number(x.amt), 0),
      count: m.items.length,
      rangeOnly: m.items.filter(x => !(Number(x.amt) > 0)).map(x => x.n)
    };
  }

  return {
    visitors, sponsors, deadlines, visits, checklist, sponsoredKw,
    key, todayKey, parse, dayDiff, dday, ddayLabel, ddayTone, md,
    weekStats, monthDays, monthKeyOf, sponsorMatch, monthTotal
  };
})();
