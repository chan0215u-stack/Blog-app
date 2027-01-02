/* 챈카이브 블로그 스튜디오 — 대시보드 데이터 (방문자·협찬)
   2026-12-09 실데이터 기준. 날짜는 YYYY-MM-DD 로 두고 D-day는 화면에서 계산합니다.
   · visitors     : 일 방문자 (마감 기준, 오늘은 조회 시각 집계 live)
   · visitorGoal  : 일 방문자 목표 (200명)
   · sponsorItems : 협찬 장부 — 지원/당첨/방문완료/후기완료
                    announce(발표일)가 지났는데 당첨이 아니면 화면에서 자동 미선정
   · checklist    : 협찬 필수 체크리스트 기본값
   · sponsoredKw  : 협찬 글 자동 표시용 키워드 조각 */
window.CS_BOARD = (function () {
  'use strict';

  const visitors = [
    { d: '2026-11-18', v: 101, note: '' },
    { d: '2026-11-19', v: 115, note: '' },
    { d: '2026-11-20', v: 164, note: '' },
    { d: '2026-11-21', v: 134, note: '' },
    { d: '2026-11-22', v: 131, note: '일요일 휴식' },
    { d: '2026-11-23', v: 144, note: '' },
    { d: '2026-11-24', v: 115, note: '' },
    { d: '2026-11-25', v: 146, note: '' },
    { d: '2026-11-26', v: 112, note: '' },
    { d: '2026-11-27', v: 113, note: '' },
    { d: '2026-11-28', v: 100, note: '미발행' },
    { d: '2026-11-29', v: 132, note: '온수역 붕어빵 발행' },
    { d: '2026-11-30', v: 183, note: '고구마칩 발행 · 최고치' },
    { d: '2026-12-01', v: 181, note: '고향사랑기부제 발행' },
    { d: '2026-12-02', v: 167, note: '젠브로우 발행 · 마감' },
    { d: '2026-12-03', v: 207, live: false, liveAt: '23:59', note: '살롱더샹델 발행 · 마감' },
    { d: '2026-12-04', v: 201, live: false, liveAt: '23:59', note: '미닉스 더 플렌더 프로 발행 · 마감' },
    { d: '2026-12-05', v: 136, live: false, liveAt: '23:59', note: '토요일 출근 · 마감' },
    { d: '2026-12-06', v: 167, live: false, liveAt: '23:59', note: '일요일 휴식 · 마감' },
    { d: '2026-12-07', v: 157, live: false, liveAt: '23:59', note: '월요일 출근 · 영통철학원 후기 발행 · 마감' },
    { d: '2026-12-08', v: 166, live: false, liveAt: '23:59', note: '화요일 출근 · 다리마티 BR-001 발행 · 마감' },
    { d: '2026-12-09', v: 151, live: false, liveAt: '23:59', note: '수요일 출근 · 23:59 마감' },
    { d: '2026-12-10', v: 118, live: false, liveAt: '23:59', note: '목요일 출근 · 23:59 마감' },
    { d: '2026-12-11', v: 151, live: false, liveAt: '23:59', note: '금요일 출근 · 유명환 닭강정 발행 · 마감 151' },
    { d: '2026-12-12', v: 119, live: false, liveAt: '23:59', note: '토요일 · 23:59 마감 119' },
    { d: '2026-12-13', v: 143, live: false, liveAt: '23:59', note: '일요일 휴식 · 23:59 마감 143' },
    { d: '2026-12-14', v: 152, live: false, liveAt: '23:59', note: '월요일 출근 · 듀이르 댄스 1주차 발행 · 23:59 마감 152' },
    { d: '2026-12-15', v: 141, live: false, liveAt: '23:59', note: '화요일 출근 · 사운드바디 후기 발행 · 23:59 마감 141' },
    { d: '2026-12-16', v: 151, live: false, liveAt: '23:59', note: '수요일 출근 · 23:59 마감 151' },
    { d: '2026-12-17', v: 120, live: false, liveAt: '23:59', note: '목요일 출근 · 23:59 마감 120' },
    { d: '2026-12-18', v: 125, live: false, liveAt: '23:59', note: '금요일 출근 · 23:59 마감 125' },
    { d: '2026-12-19', v: 98, live: false, liveAt: '23:59', note: '토요일 출근 · 23:59 마감 98' },
    { d: '2026-12-20', v: 143, live: false, liveAt: '23:59', note: '일요일 휴식 · 23:59 마감 143' },
    { d: '2026-12-21', v: 105, live: false, liveAt: '23:59', note: '월요일 출근 · 23:59 마감 105' },
    { d: '2026-12-22', v: 151, live: false, liveAt: '23:59', note: '화요일 출근 · 포르투 ALE-HOP 발행 · 23:59 마감 151' },
    { d: '2026-12-23', v: 136, live: false, liveAt: '23:59', note: '수요일 출근 · 23:59 마감 136' },
    { d: '2026-12-24', v: 110, live: false, liveAt: '23:59', note: '목요일 출근 · 23:59 마감 110' },
    { d: '2026-12-25', v: 111, live: false, liveAt: '23:59', note: '금요일 출근 · 23:59 마감 111' },
    { d: '2026-12-26', v: 96, live: false, liveAt: '23:59', note: '토요일 휴무 · 23:59 마감 96' },
    { d: '2026-12-27', v: 124, live: false, liveAt: '23:59', note: '일요일 휴식 · 23:59 마감 124' },
    { d: '2026-12-28', v: 101, live: false, liveAt: '23:59', note: '월요일 출근 · 23:59 마감 101' },
    { d: '2026-12-29', v: 119, live: false, liveAt: '23:59', note: '화요일 출근 · 23:59 마감 119' },
    { d: '2026-12-30', v: 107, live: false, liveAt: '23:59', note: '수요일 출근 · 23:59 마감 107' },
    { d: '2026-12-31', v: 89, live: false, liveAt: '23:59', note: '목요일 출근 · 23:59 마감 89' },
    { d: '2027-01-01', v: 89, live: false, liveAt: '23:59', note: '금요일 신정 출근 · 23:59 마감 89' },
    { d: '2027-01-02', v: 32, live: true, liveAt: '12:00', note: '토요일 출근 · 12:00 실시간 32' }
  ];
  const visitorGoal = 200;

  /* ── 협찬 장부 ──
     st: 지원(발표 대기) | 당첨(예약 완료) | 방문완료(방문 완료) | 후기완료 (미선정은 announce 지나면 자동)
     date: 당첨·확정일(지원이면 신청일) / announce: 발표일 / visit: 방문일 / due: 리뷰 마감
     visits: 여러 회차 일정(예: 4주 8회 수업) — 달력에 회차마다 표시하되 금액은 한 번만 셉니다 */
  const sponsorItems = [
    /* 받은 것 · 12월 */
    { id: 'bibida', n: '비비다네일 (부천 신중동)', ch: '리뷰노트', amt: 60000, st: '당첨',
      date: '2026-12-14', visit: '2026-12-23', time: '18:00', due: '2027-01-01',
      note: '원컬러 / 자석젤 / 파우더 / 그라데이션 중 택1 · 12/14 15:11 알림톡 선정 · 12/23(수) 18:00 네이버 예약 확정 · 파츠 없는 원컬러로 시술 · 젤 제거 비용 추가 · 리뷰 마감 2027-01-01(금) 23:00 권장(리뷰노트 사이트 URL 등록까지) · 필수 키워드 부천 네일·신중동 네일·부천역 네일 · 시술 금액 6만 원 상당(6만 원 정도) · 신중동역 3번 출구 도보 2분(트리플타워B 305호, 왁싱숲 내) · 화~일 11:00~21:00, 월 휴무' },
    { id: 'jeanbrow', n: '젠브로우 (부천)', ch: '포블로그', amt: 90000, st: '후기완료',
      date: '2026-12-02', visit: '2026-12-01', due: '2026-12-10',
      url: 'https://m.blog.naver.com/chan0_0u/224501076232', note: 'LED 연장 · 12/2 후기 발행 완료' },
    { id: 'chandelle', n: '살롱더샹델 (부천 상동)', ch: '포포몬', amt: 150000, st: '후기완료',
      date: '2026-12-02', visit: '2026-12-02', time: '18:30', due: '2026-12-29',
      url: 'https://m.blog.naver.com/chan0_0u/224502359031',
      note: '수진 디자이너 · 12/3 후기 발행 완료 · 예약금 10,000원' },
    { id: 'yeongtong', n: '영통철학원 (광명)', ch: '강남맛집', amt: 50000, st: '후기완료',
      date: '2026-11-30', visit: '2026-12-03', due: '2026-12-21',
      url: 'https://m.blog.naver.com/chan0_0u/224506955238',
      note: '사주·운세 1회 · 12/3 18:00 방문 상담 · 12/7 후기 발행 완료 · 12/8 강남맛집 리뷰 URL 등록 완료 · 리뷰 마감 12/21' },
    { id: 'duir', n: '듀이르 댄스아카데미 (부천)', ch: '강남맛집', amt: 150000, st: '당첨',
      date: '2026-12-01', visit: '2026-12-08', time: '20:40', due: '2026-12-22',
      visits: ['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31'],
      note: '12/8(화)부터 화목 20:40 방송댄스 4주(8회: 12/8~12/31) 확정 · 리뷰 마감 12/22 · 1개월(4주) 단순계산 추정 150,000원 · 12/14 1주차 후기 발행 완료(3편 중 1편)' },
    /* 받은 것 · 11월 */
    { id: 'neil', n: '네일끌레아 (구로)', ch: '강남맛집', amt: 35000, st: '후기완료',
      date: '2026-11-27', visit: '2026-11-27', due: '2026-12-15',
      url: 'https://m.blog.naver.com/chan0_0u/224494564705', note: '6개 키워드 1~2위 · 지도 링크 보완 남음' },
    /* 지원중 · 발표 대기 */
    { id: 'pettit', n: '쁘띠유에스테틱 (광명)', ch: '리뷰노트', amt: 110000, st: '당첨',
      date: '2026-12-09', visit: '2026-12-16', time: '18:00', announce: '2026-12-07', due: '2026-12-20',
      note: '1:1 피부맞춤관리 110,000원 · 12/16(수) 18:00 예약 완료 · 리뷰 마감 12/20' },
    { id: 'song', n: '송윤숙상생약발 (부천)', ch: '리뷰노트', amt: 0, st: '미선정',
      date: '2026-11-28', announce: '2026-12-05', due: '2026-12-19', note: '체형관리 30분 · 경쟁 약 5배 · 12/1 미선정' },
    { id: 'jenny', n: '제이니뷰티 (신중동)', ch: '리뷰노트', amt: 0, st: '미선정',
      date: '2026-11-28', announce: '2026-12-06', due: '2026-12-20', note: '피부관리 · 20~30만 원 상당 · 신청 92/20 · 12/7 미선정' },
    { id: 'greek', n: '그릭씨네요거트 (신중동)', ch: '리뷰노트', amt: 20000, st: '미선정',
      date: '2026-11-28', announce: '2026-12-06', due: '2026-12-20', note: '2만 원 체험권 · 영수증 리뷰+클립 · 신청 96/7 · 12/7 미선정' },
    { id: 'kui', n: '쿠이헤어 (부천)', ch: '포블로그', amt: 0, st: '지원',
      date: '2026-11-30', note: '붙임머리 · 신청 완료 미확인' },
    { id: 'junoh', n: '준오헤어 (광명철산)', ch: '강남맛집', amt: 0, st: '지원',
      date: '2026-12-01', note: '슬릭펌 · 신청 완료 미확인' },
    /* 지원중 · 12/2 신청 화면 캡처로 확인해 추가 */
    { id: 'koukou', n: '쿠우쿠우 골드 부천점', ch: '리뷰노트', amt: 0, st: '지원',
      date: '2026-12-02', announce: '2026-12-02', note: '발표 12/2(발표중) · 신청일 미확인' },
    { id: 'fitpeople', n: '휘트니스피플 우먼 광명점', ch: '강남맛집', amt: 105000, st: '당첨',
      date: '2026-12-03', visit: '2026-12-07', time: '18:00',
      note: 'PT 3회 + 헬스장 15일권 · 12/4(금) 헬스장 15일권 시작(12/4~12/18) · 12/7(월) 18:00 PT 1/3회차 예약 완료 · 리뷰 마감일 미확인' },
    { id: 'soundbody', n: '사운드바디 부천 (더블임팩트)', ch: '강남맛집', amt: 110000, st: '후기완료',
      date: '2026-12-03', visit: '2026-12-09', time: '18:30',
      url: 'https://m.blog.naver.com/chan0_0u/224516879405',
      note: '더블임팩트(부천 상동점) · 12/9(수) 18:30 방문 · 12/15 12:24 후기 발행 완료(캠페인 필수 키워드 부천상동마사지 포함) · 레뷰 URL 등록 여부·리뷰 마감일 미확인' },
    { id: 'phyto', n: '파이토테이블 공방앤에스테틱', ch: '강남맛집', amt: 0, st: '지원',
      date: '2026-12-02', announce: '2026-12-03', note: '발표 1일 전(12/3) · 신청 89/7명' },
    { id: 'allfoot', n: '올풋샵마사지 (부천)', ch: '리뷰노트', amt: 0, st: '지원',
      date: '2026-12-02', announce: '2026-12-04', note: '발표일 12/4 · 신청완료' },
    { id: 'anione', n: '애니원요가 역곡점', ch: '리뷰노트', amt: 60000, st: '당첨',
      date: '2026-12-07', announce: '2026-12-06', visit: '2026-12-14', time: '21:00',
      note: '6만 원 상당 바레 수업 or 매트 요가 1일 체험권 · 12/7 당첨 · 12/14(월) 21:00 바레핏(55분) 예약 완료 · 20:50까지 도착(운동복 지참·스튜디오 내 폰/종이컵 금지·제목 "역곡 요가" 필수) · 리뷰 마감일 미확인' },
    { id: 'davibrow', n: '다비브로우&왁싱', ch: '리뷰노트', amt: 20000, st: '미선정',
      date: '2026-12-02', announce: '2026-12-07', note: '페이스(눈썹 20,000원·헤어라인 등) · 신청 14/10 · 12/3 미선정' },
    { id: 'wishwish', n: '위시위시 부천신중동점', ch: '강남맛집', amt: 0, st: '지원',
      date: '2026-12-07', announce: '2026-12-18', due: '2026-12-31',
      note: '블로그·포장·맛집 · 12/7 신청 · 체험 12/18~12/31 · 발표 12/18 · 리뷰 마감 12/31 · 금액 미확인' },
    { id: 'mebly', n: '미블리 부천점', ch: '강남맛집', amt: 100000, st: '지원',
      date: '2026-12-08', announce: '2026-12-11', due: '2026-12-24',
      note: '피부관리 60분 or 등관리 60분 택1 · 100,000원 상당 · 12/8 신청(모집 11/30~12/10) · 발표 12/11 · 체험 12/11~12/24 · 리뷰 마감 12/24 · 부천 원미구 조마루로291번길 25 센타프라자 302호' },
    { id: 'argente', n: '아르젠떼 헤어 역곡점', ch: '포포몬', amt: 0, st: '지원',
      date: '2026-11-25', announce: '2026-12-08', note: '캠페인 351598 · 모집 11/25~12/08 · 제출 12/23 · 신청 3/10 · 발표일 미확인' },
    /* 발표일 지남 · 미선정 */
    { id: 'gyro', n: '자이로토닉 루마', ch: '리뷰노트', amt: 200000, st: '미선정',
      date: '2026-11-28', announce: '2026-12-01', note: '1:1 레슨 2회 · 경쟁 약 9.3배 · 12/1 미선정' },
    { id: 'drfor', n: '닥터포헤어 (광명)', ch: '리뷰노트', amt: 130000, st: '미선정',
      date: '2026-11-28', announce: '2026-12-01', note: '두피관리 90분 · 12/2 미선정' },
    { id: 'makeup', n: '퍼스널 메이크업 클래스', ch: '구글폼', amt: 170000, st: '지원',
      date: '2026-11-17', announce: '2026-11-30', note: '1:1 90~100분 · 결과 미확인' },
    { id: 'raon', n: '라온제나 에스테틱', ch: '강남맛집', amt: 100000, st: '지원',
      date: '2026-11-19', announce: '2026-11-26' },
    { id: 'jungwoo', n: '정우성 샤브샤브', ch: '디너의여왕', amt: 80000, st: '지원',
      date: '2026-11-19', announce: '2026-11-25' },
    { id: 'patisserie', n: '파티세리 라피네 (부천)', ch: '디너의여왕', amt: 20000, st: '지원',
      date: '2026-11-19', announce: '2026-11-25' },
    { id: 'gomi', n: '고미베이커리카페 (계양)', ch: '디너의여왕', amt: 30000, st: '지원',
      date: '2026-11-19', announce: '2026-11-25' },
    { id: 'hwanggeum', n: '황금비책 (부천)', ch: '레뷰', amt: 0, st: '지원',
      date: '2026-11-19', announce: '2026-11-27' }
  ];

  /* ── 기프티콘·설문 당첨 (구글 시트 '설문·이벤트 기프티콘' 실제 수령액 기준) ── */
  const giftWins = [
    { date: '2026-11-25', org: '한국저작권위원회', item: '네이버 모바일 상품권 5,000원', amt: 5000 },
    { date: '2026-11-26', org: '서울역사박물관', item: '기프티콘 4,700원', amt: 4700 }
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

  const sponsoredKw = ['비비다', '젠브로우', '영통철학원', '네일끌레아', '위시위시', '미블리', '자이로토닉', '닥터포헤어',
    '쁘띠', '제이니', '송윤숙', '그릭씨네', '듀이르', '라온제나', '파티세리', '샹델', '포포몬', '쿠이헤어', '준오헤어'];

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

  return {
    visitors, visitorGoal, sponsorItems, giftWins, checklist, sponsoredKw,
    key, todayKey, parse, dayDiff, dday, ddayLabel, ddayTone, md,
    weekStats, monthDays, monthKeyOf, sponsorMatch
  };
})();
