/* 챈카이브 블로그 스튜디오 — 업로드 기록 · 협찬 장부
   홈의 '오늘 올린 글', '업로드·협찬 달력', '이번 달 협찬 금액'이 모두 이 파일 하나를 봅니다.
   기본 데이터는 js/board.js(CS_BOARD.sponsorItems), 이 폰에서 추가·변경한 내용은 localStorage(cs_*)에 남습니다. */
window.CS_DAILY = (function () {
  'use strict';
  const B = window.CS_BOARD || {};
  const P = 'cs_';
  const get = (k, d) => { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} };
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayKey = () => keyOf(new Date());
  const WON = ['당첨', '방문완료', '후기완료'];
  const isWon = st => WON.indexOf(st) >= 0;

  /* ── 업로드 글 (앱에서 직접 입력) ── */
  function uploads() {
    const v = get('uploads', []);
    if (!Array.isArray(v)) return [];
    return v.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  function addUpload(o) {
    const list = get('uploads', []);
    list.unshift({
      id: 'u' + Date.now() + Math.floor(Math.random() * 900 + 100),
      date: o.date || todayKey(),
      title: String(o.title || '').trim(),
      url: String(o.url || '').trim(),
      ts: Date.now()
    });
    set('uploads', list);
    return list;
  }
  function delUpload(id) {
    set('uploads', uploads().filter(x => x.id !== id));
  }

  /* ── 협찬 장부 ── */
  function base() { return (B.sponsorItems || []).map(x => Object.assign({}, x)); }
  function extras() { const v = get('sponsorExtra', []); return Array.isArray(v) ? v : []; }
  function overrides() { const v = get('sponsorSt', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function list() {
    const ov = overrides();
    return base().concat(extras()).map(x => {
      const y = Object.assign({}, x);
      if (ov[y.id]) y.st = ov[y.id];
      return y;
    });
  }
  /* 지원 건의 발표일이 오늘보다 지났는데 당첨이 아니면 자동 '미선정'
     (이 폰에서 상태를 직접 바꾼 건은 그 선택을 그대로 둡니다)
     hold: true 인 건은 발표가 늦어지는 중이라 자동 미선정에서 빼고 그대로 보여줍니다 */
  function statusOf(it) {
    const manual = !!overrides()[it.id];
    if (isWon(it.st)) return it.st;
    if (it.st === '취소' || it.st === '미선정') return '미선정';
    if (!manual && !it.hold && it.announce && it.announce < todayKey()) return '미선정';
    return '지원';
  }
  /* 미선정은 화면에 보여주지 않아요 (홈·달력·협찬 탭 어디에도) — 그래서 all에도 넣지 않습니다 */
  function groups() {
    const raw = list().map(x => Object.assign({}, x, { st: statusOf(x) }));
    const all = raw.filter(x => x.st !== '미선정');
    const byDate = (a, b) => String(a.visit || a.date || '') < String(b.visit || b.date || '') ? 1 : -1;
    return {
      all,
      won: all.filter(x => isWon(x.st)).sort(byDate),
      applied: all.filter(x => x.st === '지원').sort((a, b) => String(a.announce || '9999') < String(b.announce || '9999') ? -1 : 1),
      missed: []
    };
  }
  /* 이번 달 받은 금액 — 체험일(방문일, 없으면 당첨일)이 이 달인 받은 건만 */
  function monthStats(mk) {
    const t = todayKey();
    mk = mk || t.slice(0, 7);
    const won = groups().won.filter(x => String(x.visit || x.date || '').slice(0, 7) === mk);
    const total = won.reduce((a, x) => a + (Number(x.amt) || 0), 0);
    const upcoming = won.filter(x => x.visit && x.visit > t).reduce((a, x) => a + (Number(x.amt) || 0), 0);
    return { mk, total, count: won.length, upcoming, confirmed: total - upcoming, items: won };
  }
  function addSponsor(o) {
    const list = get('sponsorExtra', []);
    list.unshift({
      id: 'e' + Date.now() + Math.floor(Math.random() * 900 + 100),
      n: String(o.n || '').trim(),
      ch: String(o.ch || '').trim(),
      amt: Math.max(0, Number(o.amt) || 0),
      st: o.st || '지원',
      date: o.date || todayKey(),
      announce: o.announce || '',
      visit: o.visit || '',
      due: o.due || '',
      url: String(o.url || '').trim(),
      note: String(o.note || '').trim()
    });
    set('sponsorExtra', list);
  }
  function setStatus(id, st) {
    const ov = overrides();
    ov[id] = st;
    set('sponsorSt', ov);
  }
  function restoreStatus(id) {
    const ov = overrides();
    delete ov[id];
    set('sponsorSt', ov);
  }

  /* ── 네이버 클립 수익 장부 (협찬과 별도 키 cs_clipIncome) ──
     { id, date: 'YYYY-MM-DD', amt: 원, memo, ts } — 블로그 협찬과 따로 쌓고 합계에는 함께 더해요 */
  function clipList() {
    const v = get('clipIncome', []);
    if (!Array.isArray(v)) return [];
    return v.slice().sort((a, b) => {
      const da = String(a.date || ''), db = String(b.date || '');
      if (da !== db) return da < db ? 1 : -1;
      return (Number(b.ts) || 0) - (Number(a.ts) || 0);
    });
  }
  function clipMonth(mk) {
    mk = mk || todayKey().slice(0, 7);
    const items = clipList().filter(x => String(x.date || '').slice(0, 7) === mk);
    const total = items.reduce((a, x) => a + (Number(x.amt) || 0), 0);
    return { mk, total, count: items.length, items };
  }
  function addClip(o) {
    const list = get('clipIncome', []);
    const it = {
      id: 'c' + Date.now() + Math.floor(Math.random() * 900 + 100),
      date: o.date || todayKey(),
      amt: Math.max(0, Math.round(Number(o.amt) || 0)),
      memo: String(o.memo || '').trim(),
      ts: Date.now()
    };
    list.push(it);
    set('clipIncome', list);
    return it;
  }
  function editClip(id, o) {
    const list = get('clipIncome', []);
    const it = list.find(x => x.id === id);
    if (!it) return false;
    if (o.date != null && o.date) it.date = o.date;
    if (o.amt != null) it.amt = Math.max(0, Math.round(Number(o.amt) || 0));
    if (o.memo != null) it.memo = String(o.memo || '').trim();
    if (!it.ts) it.ts = Date.now();
    set('clipIncome', list);
    return true;
  }
  function delClip(id) {
    set('clipIncome', get('clipIncome', []).filter(x => x.id !== id));
  }

  /* 달마다 받은 협찬·클립·기프티콘 — 체험일(없으면 당첨일) 달 기준, 이번 달 포함 최근 n개월 */
  function monthly(n) {
    const t = todayKey(), cur = t.slice(0, 7);
    const map = {};
    const zero = m => ({ m, sp: 0, spN: 0, clip: 0, clipN: 0, gift: 0, giftN: 0 });
    const bump = (m, k, amt) => {
      if (!m) return;
      const o = map[m] = map[m] || zero(m);
      o[k] += amt; o[k + 'N'] += 1;
    };
    list().forEach(it => {
      if (!isWon(statusOf(it))) return;
      const d = it.visit || it.date;
      if (!d) return;
      bump(String(d).slice(0, 7), 'sp', Number(it.amt) || 0);
    });
    clipList().forEach(c => bump(String(c.date || '').slice(0, 7), 'clip', Number(c.amt) || 0));
    (B.giftWins || []).forEach(g => bump(String(g.date).slice(0, 7), 'gift', Number(g.amt) || 0));
    const out = [];
    const y = Number(cur.slice(0, 4)), mo = Number(cur.slice(5, 7));
    for (let i = 0; i < (n || 6); i++) {
      const d = new Date(y, mo - 1 - i, 1);
      const m = d.getFullYear() + '-' + pad(d.getMonth() + 1);
      out.push(map[m] || zero(m));
    }
    return out;
  }

  /* 앞으로 7일 안의 발표·방문·마감 */
  function upcoming(days) {
    const t = todayKey(), out = [];
    list().forEach(it => {
      const st = statusOf(it);
      const add = (date, kind) => {
        if (!date) return;
        const gap = Math.round((new Date(date + 'T00:00:00') - new Date(t + 'T00:00:00')) / 864e5);
        if (gap >= 0 && gap <= (days || 7)) out.push({ date, kind, it, st });
      };
      if (isWon(st)) {
        if (it.visit) add(it.visit, '방문');
        /* 여러 회차 일정은 회차마다 따로 — 금액은 대표 방문일에만 */
        (it.visits || []).forEach(v => { if (v !== it.visit) add(v, '수업'); });
        if (it.due) add(it.due, '리뷰 마감');
      } else if (st === '지원') {
        if (it.announce) add(it.announce, '발표');
        if (it.due) add(it.due, '마감');
      }
    });
    /* 확정된 방문·수업을 먼저 채우고, 발표 대기로 남는 자리를 메꿉니다 */
    const sorted = out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const cap = 8;
    const fixed = sorted.filter(x => x.kind !== '발표');
    const wait = sorted.filter(x => x.kind === '발표');
    const keep = new Set(fixed.slice(0, cap));
    wait.slice(0, Math.max(0, cap - keep.size)).forEach(x => keep.add(x));
    return sorted.filter(x => keep.has(x)).slice(0, cap);
  }

  return {
    todayKey, isWon, uploads, addUpload, delUpload,
    list, statusOf, groups, monthStats, monthly, addSponsor, setStatus, restoreStatus, upcoming,
    clipList, clipMonth, addClip, editClip, delClip
  };
})();
