/* 챈카이브 블로그 스튜디오 — 카드뉴스 · 클립 렌더러 */
window.CS_STUDIO = (function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const SZ = 1080;

  const state = {
    style: 'cream', slides: [], title: '', body: '', topic: 'FOOD', font: 'auto', bg: { kind: 'theme' },
    photos: [], videoUrl: null, videoExt: 'webm', recording: false,
    built: 0
  };

  /* ── 공통 유틸 ── */
  function stripEmoji(s) {
    let out = String(s || '');
    try { out = out.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ''); }
    catch (e) { out = out.replace(/[\uD800-\uDFFF\u2600-\u27BF]/g, ''); }
    return out.replace(/\s+/g, ' ').trim();
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  const SERIF = '"Noto Serif KR", "Nanum Myeongjo", Georgia, serif';
  const SANS = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif';
  const FONTS = {
    pretendard: SANS,
    serif: SERIF,
    black: '"Black Han Sans", ' + SANS,
    jua: 'Jua, ' + SANS,
    gowun: '"Gowun Dodum", ' + SANS,
    pen: '"Nanum Pen Script", ' + SANS
  };
  function font(weight, size, serif, family) {
    let fam = family;
    if (!fam) fam = (state.font && state.font !== 'auto' && FONTS[state.font]) ? FONTS[state.font] : (serif ? SERIF : SANS);
    return weight + ' ' + size + 'px ' + fam;
  }
  function lines(ctx, text, maxW) {
    const out = [];
    String(text || '').split('\n').forEach(par => {
      par = par.trim();
      if (!par) return;
      let cur = '';
      for (const ch of par) {
        const test = cur + ch;
        if (ctx.measureText(test).width > maxW && cur) {
          if (',.;:!?、。·)]}」』…~%'.indexOf(ch) >= 0 && out.length) {
            out[out.length - 1] = out[out.length - 1] + ch;
            continue;
          }
          if (ch === ' ') { out.push(cur.trim()); cur = ''; continue; }
          out.push(cur.trim());
          cur = ch;
        } else cur = test;
      }
      if (cur.trim()) out.push(cur.trim());
    });
    return out;
  }
  function fit(ctx, text, maxW, maxLines, size, minSize, weight, serif, family) {
    let s = size;
    const strong = size >= 60;
    while (s >= minSize) {
      ctx.font = font(weight, s, serif, family);
      const l = lines(ctx, text, maxW);
      const orphan = l.length > 1 && l[l.length - 1].replace(/\s/g, '').length <= 2;
      if (l.length <= maxLines && (!strong || !orphan || s <= minSize + 4)) return { lines: l, size: s };
      s -= 3;
    }
    ctx.font = font(weight, minSize, serif, family);
    const l = lines(ctx, text, maxW);
    const cut = l.slice(0, maxLines);
    if (l.length > maxLines && cut.length) cut[cut.length - 1] = cut[cut.length - 1].replace(/\s*$/, '') + '…';
    return { lines: cut, size: minSize };
  }
  function drawLines(ctx, arr, x, y, lh, align, lastEllipsis) {
    arr.forEach((l, i) => {
      let t = l;
      if (lastEllipsis && i === arr.length - 1) t = l;
      ctx.textAlign = align || 'left';
      ctx.fillText(t, x, y + i * lh);
    });
  }
  function tracked(ctx, text, x, y, sp) {
    try { ctx.letterSpacing = sp + 'px'; ctx.fillText(text, x, y); ctx.letterSpacing = '0px'; }
    catch (e) { ctx.fillText(text, x, y); }
  }

  /* ══════════ 카드 성격별 레이아웃 ══════════
     모든 카드를 같은 흰 글줄 박스로 그리지 않고, 내용에 맞춰 그립니다.
     - vs    : | 비교표 좌·우 2단 + 가운데 VS 뱃지
     - table : | 마크다운 표를 실제 행/열 표로
     - note  : 주의·함정·아쉬운 점 → 포인트 컬러 강조 박스 + ! 배지 + 핵심 문장 하이라이트
     - check : 번호/체크 뱃지가 붙은 한 줄 항목 리스트
     - plain : 기존 문단 */
  const LAYOUTS = [
    { id: 'auto', name: '자동' },
    { id: 'plain', name: '일반' },
    { id: 'vs', name: 'VS 비교' },
    { id: 'note', name: '주의·강조' },
    { id: 'check', name: '체크리스트' },
    { id: 'table', name: '표' }
  ];
  const LAYOUT_NAME = { auto: '자동', plain: '일반', vs: 'VS 비교', note: '주의·강조', check: '체크리스트', table: '표' };
  const WARN_STRONG = /(주의|함정|꼭 확인|확인 필요|놓치|조심|까먹|위험|단점|주의할)/;
  const WARN_START = /^(다만|아쉽|아쉬|단점|불편|걱정|주의|조심|놓치|꼭)/;
  const WARN_RE = WARN_STRONG;

  function rgba(hex, a) {
    const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || ''));
    if (!m) return 'rgba(0,0,0,' + a + ')';
    const n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function lum(hex) {
    const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || ''));
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
  }
  const onColor = hex => (lum(hex) > 0.62 ? '#17181C' : '#FFFFFF');

  function splitCells(line) {
    return String(line || '').split('|').map(s => s.trim());
  }
  function tableRows(body, minParts) {
    const need = minParts || 3;
    return String(body || '').split('\n').map(l => l.trim()).filter(Boolean)
      .filter(l => l.split('|').length >= need)
      .map(splitCells)
      .filter(r => r.some(c => c));
  }
  function hasTable(body) { return tableRows(body).length >= 2; }
  function proseOnly(body) {
    return String(body || '').split('\n').map(l => l.trim()).filter(Boolean)
      .filter(l => l.split('|').length < 3).join(' ');
  }
  function detectLayout(heading, body) {
    const rows = tableRows(body);
    if (rows.length >= 2) {
      const cols = rows[0].length;
      if (cols >= 3) {
        const cells = rows.slice(1).reduce((acc, r) => acc.concat(r.slice(1)), []);
        const short = cells.length > 0 && cells.every(x => x.length <= 14);
        if (short && rows[0][1] && rows[0][2]) return 'vs';
      }
      return 'table';
    }
    const h = String(heading || '');
    const ls = String(body || '').split('\n').map(l => l.trim()).filter(Boolean);
    const bullets = ls.filter(l => /^([0-9]+[.)]|[-•·✓✔□]|[①-⑩])/.test(l));
    if (bullets.length >= 2 && bullets.length >= ls.length - 1) return 'check';
    const sents = sentenceSplit(proseOnly(body)).filter(Boolean);
    const strong = sents.filter(t => WARN_STRONG.test(t)).length;
    const opensWithWarn = sents.some(t => WARN_START.test(t.trim()));
    const closing = /(마무리|총평|추천 대상|한 줄 평)/.test(h);
    if (!closing && sents.length && (opensWithWarn || strong >= 2)) return 'note';
    if (ls.length >= 3 && ls.every(l => l.length <= 44) && /(순서|방법|체크|준비|단계|리스트|기준|세 가지|네 가지)/.test(h)) return 'check';
    return 'plain';
  }
  function prepSlide(s) {
    if (!s || s.kind !== 'content') return s;
    const want = s.layout || 'auto';
    s.lt = want === 'auto' ? detectLayout(s.heading, s.body) : want;
    if (s.lt === 'table' || s.lt === 'vs') {
      s.rows = tableRows(s.body, want === 'auto' ? 3 : 2);
      if (!s.rows || s.rows.length < 2) { s.lt = 'plain'; s.rows = null; }
      else if (s.lt === 'vs' && s.rows[0].length < 3) s.lt = 'table';
    } else s.rows = null;
    return s;
  }
  function fitOne(c, text, maxW, size, minSize, weight, serif) {
    let sz = size;
    while (sz > minSize) {
      c.font = font(weight, sz, serif);
      if (c.measureText(text).width <= maxW) break;
      sz -= 2;
    }
    c.font = font(weight, sz, serif);
    return sz;
  }
  function ellipsis(c, text, maxW, weight, size, serif) {
    c.font = font(weight, size, serif);
    if (c.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 2 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function panelBox(c, st, x, y, w, h, r, fill, border) {
    c.save();
    c.shadowColor = st.dark ? 'rgba(0,0,0,.42)' : 'rgba(18,20,24,.10)';
    c.shadowBlur = 26; c.shadowOffsetY = 9;
    c.fillStyle = fill || (st.dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.72)');
    rr(c, x, y, w, h, r); c.fill();
    c.restore();
    if (border) {
      c.strokeStyle = border; c.lineWidth = 2.5;
      rr(c, x + 1, y + 1, w - 2, h - 2, r); c.stroke();
    }
  }
  function badgeDot(c, x, y, r, fill, label, size, color) {
    c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    if (label) {
      c.fillStyle = color || onColor(fill); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = font(900, size || Math.round(r * 0.95), false);
      c.fillText(label, x, y + 1);
      c.textBaseline = 'alphabetic';
    }
  }

  /* VS 비교 — 좌·우 2단 + 가운데 VS */
  function drawVs(c, st, s, area) {
    const rows = (s.rows || []).filter(r => r.length >= 2);
    if (rows.length < 2) return drawNote(c, st, s, area);
    const accent = st.accent || '#17181C';
    const head = rows[0];
    const body = rows.slice(1).slice(0, 5);
    const x = area.x, w = area.w, y = area.y, h = area.h;
    panelBox(c, st, x, y, w, h, 26);
    const pad = 26;
    const gap = 70;
    const colW = (w - pad * 2 - gap) / 2;
    const cx1 = x + pad + colW / 2;
    const cx2 = x + w - pad - colW / 2;
    const headH = 74;
    [[cx1, head[1] || 'A', 0.13], [cx2, head[2] || 'B', 0.26]].forEach(function (it) {
      const cxp = it[0], label = it[1], a = it[2];
      c.fillStyle = rgba(accent, a);
      rr(c, cxp - colW / 2, y + pad, colW, headH, headH / 2); c.fill();
      const fs = fitOne(c, label, colW - 40, 38, 20, 800);
      c.fillStyle = it[0] === cx2 ? accent : st.ink;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, cxp, y + pad + headH / 2 + 1);
      c.textBaseline = 'alphabetic';
    });
    badgeDot(c, x + w / 2, y + pad + headH / 2, 31, accent, 'VS', 20, onColor(accent));

    const top = y + pad + headH + 14;
    const avail = (y + h - pad) - top;
    const rowH = Math.max(70, Math.min(138, avail / Math.max(body.length, 1)));
    body.forEach(function (r, k) {
      const ry = top + k * rowH;
      if (k) {
        c.strokeStyle = rgba(st.ink, 0.13); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x + pad, ry); c.lineTo(x + w - pad, ry); c.stroke();
      }
      const lSize = Math.max(15, Math.min(27, Math.round(rowH * 0.23)));
      const vSize = Math.max(20, Math.min(42, Math.round(rowH * 0.34)));
      c.fillStyle = st.sub; c.textAlign = 'left';
      c.font = font(700, lSize, false);
      c.fillText(ellipsis(c, r[0] || '', colW * 1.7, 700, lSize), x + pad, ry + lSize + 8);
      const vy = ry + rowH - Math.max(12, rowH * 0.14);
      [[cx1, r[1], st.ink], [cx2, r[2], accent]].forEach(function (v) {
        const txt = String(v[1] || '');
        const fs2 = fitOne(c, txt, colW - 8, vSize, 16, 800);
        c.fillStyle = v[2]; c.textAlign = 'center'; c.font = font(800, fs2, false);
        c.fillText(txt, v[0], vy);
      });
    });
    c.textAlign = 'left';
  }

  /* 표 — 실제 행/열 구분 */
  function drawTable(c, st, s, area) {
    const rows = (s.rows || []);
    if (rows.length < 2) return drawNote(c, st, s, area);
    const accent = st.accent || '#17181C';
    const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
    const norm = rows.map(function (r) { const o = r.slice(0, cols); while (o.length < cols) o.push(''); return o; });
    const head = norm[0];
    const body = norm.slice(1).slice(0, 7);
    const x = area.x, w = area.w, y = area.y, h = area.h;
    panelBox(c, st, x, y, w, h, 24);
    const headH = 80;
    c.save();
    c.beginPath(); rr(c, x, y, w, h, 24); c.clip();
    c.fillStyle = accent; c.fillRect(x, y, w, headH);
    c.restore();
    const padX = 26;
    const usable = w - padX * 2;
    let widths;
    if (cols <= 2) widths = [usable * 0.42, usable * 0.58];
    else if (cols === 3) widths = [usable * 0.34, usable * 0.33, usable * 0.33];
    else {
      const first = usable * 0.3;
      const rest = (usable - first) / (cols - 1);
      widths = [first].concat(new Array(cols - 1).fill(rest));
    }
    const colX = [];
    let acc = x + padX;
    widths.forEach(function (cw) { colX.push(acc); acc += cw; });
    const headColor = onColor(accent);
    c.fillStyle = headColor; c.textAlign = 'left';
    head.forEach(function (cell, k) {
      const fs = fitOne(c, cell, widths[k] - 14, 30, 17, 800);
      c.fillStyle = headColor; c.font = font(800, fs, false);
      c.fillText(ellipsis(c, cell, widths[k] - 14, 800, fs), colX[k], y + headH / 2 + fs * 0.35);
    });
    const top = y + headH;
    const rowH = Math.max(52, Math.min(112, (h - headH - 12) / Math.max(body.length, 1)));
    body.forEach(function (r, k) {
      const ry = top + k * rowH;
      if (k) {
        c.strokeStyle = rgba(st.ink, 0.12); c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(x + padX, ry); c.lineTo(x + w - padX, ry); c.stroke();
      }
      const isKey = k === body.length - 1 && body.length > 2;
      const fs = Math.max(18, Math.min(34, Math.round(rowH * 0.42)));
      r.forEach(function (cell, j) {
        let color = j === 0 ? st.sub : st.ink;
        if (isKey) color = j === 0 ? st.ink : accent;
        c.fillStyle = color; c.textAlign = 'left';
        const weight = (j === 0 || isKey) ? 800 : 700;
        const useFs = fitOne(c, cell, widths[j] - 14, fs, 15, weight);
        c.font = font(weight, useFs, false);
        c.fillText(ellipsis(c, cell, widths[j] - 14, weight, useFs), colX[j], ry + rowH / 2 + useFs * 0.35);
      });
    });
    c.textAlign = 'left';
  }

  /* 주의·강조 — 포인트 컬러 박스 + ! 배지 + 핵심 문장 하이라이트 */
  function drawNote(c, st, s, area) {
    const accent = st.accent || '#17181C';
    const sents = sentenceSplit(proseOnly(s.body)).map(function (t) { return t.trim(); }).filter(Boolean);
    if (!sents.length) return drawCheck(c, st, s, area);
    let keyIdx = sents.findIndex(function (t) { return WARN_STRONG.test(t) || WARN_START.test(t.trim()); });
    if (keyIdx < 0) keyIdx = 0;
    const key = sents[keyIdx];
    const rest = sents.filter(function (_, i) { return i !== keyIdx; });
    const x = area.x, w = area.w, y = area.y, h = area.h;
    const fill = st.dark ? rgba(accent, 0.18) : rgba(accent, 0.10);
    panelBox(c, st, x, y, w, h, 26, fill, rgba(accent, 0.55));
    /* 왼쪽 강조 바 */
    c.fillStyle = accent;
    rr(c, x + 2, y + 22, 10, h - 44, 5); c.fill();
    /* ! 배지 */
    badgeDot(c, x + 54, y + 50, 27, accent, '!', 34, onColor(accent));

    const padX = 96, padR = 46;
    const maxW = w - padX - padR;
    const top = y + 96;
    const keyFit = fit(c, key, maxW, 4, 46, 26, 800, false);
    /* 핵심 문장 하이라이트 */
    const lh = keyFit.size * 1.42;
    const hlH = keyFit.lines.length * lh + 16;
    c.fillStyle = rgba(accent, 0.16);
    rr(c, x + padX - 14, top - keyFit.size * 0.95, maxW + 20, hlH + 8, 14); c.fill();
    c.fillStyle = st.ink;
    c.font = font(800, keyFit.size, false);
    drawLines(c, keyFit.lines, x + padX, top + keyFit.size * 0.15, lh);
    if (rest.length) {
      const bodyText = rest.join(' ');
      const restTop = top + lh * keyFit.lines.length + 34;
      const room = (y + h - 44) - restTop;
      const linesMax = Math.max(1, Math.floor(room / 52));
      if (linesMax >= 1) {
        const b = fit(c, bodyText, maxW, Math.min(5, linesMax), 33, 26, 500, false);
        c.fillStyle = st.sub; c.font = font(500, b.size, false);
        drawLines(c, b.lines, x + padX, restTop, b.size * 1.6);
      }
    }
  }

  /* 체크리스트 — 번호·체크 뱃지 한 줄 리스트 */
  function drawCheck(c, st, s, area) {
    const accent = st.accent || '#17181C';
    let items = String(s.body || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (items.length < 2) items = sentenceSplit(proseOnly(s.body));
    items = items.map(function (t) {
      return t.replace(/^([0-9]+[.)]|[-•·✓✔□]|[①-⑩])\s*/, '').trim();
    }).filter(Boolean).slice(0, 6);
    if (!items.length) return drawNote(c, st, s, area);
    const x = area.x, w = area.w, y = area.y, h = area.h;
    panelBox(c, st, x, y, w, h, 26);
    const pad = 26;
    const rowH = Math.max(64, Math.min(126, (h - pad * 2) / items.length));
    const r = Math.min(24, Math.round(rowH * 0.28));
    items.forEach(function (t, k) {
      const ry = y + pad + k * rowH + rowH / 2;
      if (k) {
        c.strokeStyle = rgba(st.ink, 0.10); c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(x + pad + r * 2 + 26, ry - rowH / 2); c.lineTo(x + w - pad, ry - rowH / 2); c.stroke();
      }
      badgeDot(c, x + pad + r, ry, r, rgba(accent, 0.16), String(k + 1), Math.round(r * 1.05), accent);
      const tx = x + pad + r * 2 + 26;
      const maxW = w - (tx - x) - pad;
      const fs = Math.max(19, Math.min(36, Math.round(rowH * 0.40)));
      const useFs = fitOne(c, t, maxW, fs, 16, 700);
      c.fillStyle = st.ink; c.textAlign = 'left';
      c.font = font(700, useFs, false);
      c.fillText(ellipsis(c, t, maxW, 700, useFs), tx, ry + useFs * 0.35);
    });
    c.textAlign = 'left';
  }

  function drawBlock(c, st, s, area) {
    if (!s.lt || s.lt === 'plain') return false;
    if (area.h < 120) return false;
    if (s.lt === 'vs') drawVs(c, st, s, area);
    else if (s.lt === 'table') drawTable(c, st, s, area);
    else if (s.lt === 'note') drawNote(c, st, s, area);
    else if (s.lt === 'check') drawCheck(c, st, s, area);
    else return false;
    return true;
  }

  /* ── 스타일 정의 ── */
  const STYLES = {
    cream: {
      name: '크림 페이퍼 매거진', desc: '맛집 · 카페 · 푸드', topic: 'FOOD',
      bg: '#F7F2E8', ink: '#241F19', sub: '#6B6154', accent: '#C0603A', frame: '#E4D8C4', serif: true, dark: false,
      cover(c, s) {
        c.fillStyle = this.bg; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = this.frame; c.lineWidth = 2; c.strokeRect(40, 40, SZ - 80, SZ - 80);
        c.fillStyle = this.accent;
        tracked(c, 'CHAN ARCHIVE / ' + String(s.kicker || this.topic).toUpperCase(), 96, 140, 4); c.font = font(700, 26, false); c.textAlign = 'left';
        c.fillStyle = this.ink; c.font = font(600, 30, false);
        c.fillText(String(s.kicker || '').slice(0, 26), 96, 192);
        c.fillStyle = this.accent; c.fillRect(96, 300, 74, 8);
        const t = fit(c, s.title, SZ - 192, 3, 86, 54, 900, true);
        c.fillStyle = this.ink; c.font = font(900, t.size, true);
        drawLines(c, t.lines, 96, 400, t.size * 1.22);
        if (s.sub) {
          c.fillStyle = this.sub; const b = fit(c, s.sub, SZ - 200, 2, 34, 26, 500, false);
          c.font = font(500, b.size, false);
          const startY = 400 + t.lines.length * t.size * 1.22 + 34;
          drawLines(c, b.lines, 96, startY, b.size * 1.5);
        }
        c.fillStyle = this.accent; c.font = font(700, 30, true); c.textAlign = 'left';
        c.fillText('챈카이브', 96, SZ - 100);
      },
      content(c, s, i, total) {
        c.fillStyle = this.bg; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = this.frame; c.lineWidth = 2; c.strokeRect(40, 40, SZ - 80, SZ - 80);
        c.fillStyle = this.accent; c.font = font(900, 40, true); c.textAlign = 'left';
        c.fillText(String(i).padStart(2, '0'), 96, 156);
        c.fillStyle = this.accent; c.fillRect(150, 128, 56, 4);
        const h = fit(c, s.heading, SZ - 192, 2, 68, 44, 700, true);
        c.fillStyle = '#8A5A3B'; c.font = font(700, h.size, true);
        drawLines(c, h.lines, 96, 268, h.size * 1.25);
        const top = 268 + h.lines.length * h.size * 1.25 + 40;
        if (!drawBlock(c, this, s, { x: 96, y: top - 20, w: SZ - 200, h: 950 - (top - 20) })) {
          const ml = Math.max(4, Math.floor((950 - top - 40) / 71));
          const b = fit(c, s.body, SZ - 200, ml, 40, 30, 500, false);
          c.fillStyle = '#3F3931'; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 96, top, b.size * 1.78);
        }
        c.fillStyle = this.accent; c.font = font(700, 28, true); c.textAlign = 'left';
        c.fillText('챈카이브', 96, SZ - 96);
        c.fillStyle = this.sub; c.font = font(600, 24, false); c.textAlign = 'right';
        c.fillText(i + ' / ' + (total - 1), SZ - 96, SZ - 96);
      }
    },
    espresso: {
      name: '에스프레소 다크 보드', desc: '베이커리 · 감성', topic: 'BAKERY',
      bg: '#1B110D', ink: '#F4E7D4', sub: '#C4A886', accent: '#D9A05B', frame: '#4A3226', serif: true, dark: true,
      cover(c, s) {
        const g = c.createRadialGradient(SZ * .3, SZ * .2, 80, SZ * .5, SZ * .5, SZ * .8);
        g.addColorStop(0, '#2C1B15'); g.addColorStop(1, '#150D0A');
        c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = this.frame; c.lineWidth = 2; c.strokeRect(44, 44, SZ - 88, SZ - 88);
        c.fillStyle = this.accent; c.font = font(700, 24, false); c.textAlign = 'left';
        tracked(c, 'CHAN ARCHIVE', 96, 132, 8);
        c.fillStyle = this.sub; c.font = font(600, 26, false);
        c.fillText(String(s.kicker || this.topic).slice(0, 26), 96, 176);
        c.strokeStyle = this.accent; c.lineWidth = 2; c.beginPath(); c.moveTo(96, 300); c.lineTo(240, 300); c.stroke();
        const t = fit(c, s.title, SZ - 192, 3, 88, 54, 900, true);
        c.fillStyle = this.ink; c.font = font(900, t.size, true);
        drawLines(c, t.lines, 96, 400, t.size * 1.2);
        if (s.sub) {
          const b = fit(c, s.sub, SZ - 210, 2, 34, 26, 500, false);
          c.fillStyle = this.sub; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 96, 400 + t.lines.length * t.size * 1.2 + 30, b.size * 1.5);
        }
        c.fillStyle = this.accent; c.font = font(700, 26, false); c.textAlign = 'left';
        c.fillText('챈카이브', 96, SZ - 100);
      },
      content(c, s, i, total) {
        const g = c.createLinearGradient(0, 0, 0, SZ);
        g.addColorStop(0, '#24160F'); g.addColorStop(1, '#160E0B');
        c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = this.frame; c.lineWidth = 2; c.strokeRect(44, 44, SZ - 88, SZ - 88);
        c.fillStyle = 'rgba(217,160,91,0.16)'; c.beginPath(); c.arc(SZ - 150, 150, 74, 0, Math.PI * 2); c.fill();
        c.fillStyle = this.accent; c.font = font(800, 34, false); c.textAlign = 'center';
        c.fillText(String(i).padStart(2, '0'), SZ - 150, 162);
        const h = fit(c, s.heading, SZ - 300, 2, 64, 42, 800, true);
        c.fillStyle = this.accent; c.font = font(800, h.size, true); c.textAlign = 'left';
        drawLines(c, h.lines, 96, 262, h.size * 1.24);
        const top = 262 + h.lines.length * h.size * 1.24 + 42;
        if (!drawBlock(c, this, s, { x: 96, y: top - 20, w: SZ - 200, h: 950 - (top - 20) })) {
          const ml = Math.max(4, Math.floor((950 - top - 40) / 71));
          const b = fit(c, s.body, SZ - 200, ml, 40, 30, 500, false);
          c.fillStyle = '#EBDFCD'; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 96, top, b.size * 1.78);
        }
        c.fillStyle = this.sub; c.font = font(600, 24, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 96, SZ - 96);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 96, SZ - 96);
      }
    },
    neon: {
      name: '러닝 네온 스포츠', desc: '운동 · 러닝 · F45', topic: 'RUN',
      bg: '#080B0E', ink: '#FFFFFF', sub: '#A8B3BE', accent: '#C8FF3D', frame: '#1B2229', serif: false, dark: true,
      cover(c, s) {
        c.fillStyle = this.bg; c.fillRect(0, 0, SZ, SZ);
        c.save();
        c.strokeStyle = 'rgba(200,255,61,0.10)'; c.lineWidth = 22;
        for (let i = -2; i < 8; i++) { c.beginPath(); c.moveTo(SZ - 40 + i * 92, 0); c.lineTo(SZ - 300 + i * 92, SZ); c.stroke(); }
        c.restore();
        c.fillStyle = this.accent; c.fillRect(96, 120, 68, 6);
        c.font = font(800, 30, false); c.textAlign = 'left'; tracked(c, (s.kicker || 'RUN').toUpperCase(), 96, 178, 4);
        const t = fit(c, s.title, SZ - 192, 3, 96, 58, 900, false);
        c.fillStyle = this.ink; c.font = font(900, t.size, false);
        drawLines(c, t.lines, 96, 340, t.size * 1.14);
        c.fillStyle = this.accent; c.fillRect(96, 340 + t.lines.length * t.size * 1.14 + 6, 120, 10);
        if (s.sub) {
          const b = fit(c, s.sub, SZ - 200, 2, 34, 26, 600, false);
          c.fillStyle = this.sub; c.font = font(600, b.size, false);
          c.fillText(b.lines[0] || '', 96, 340 + t.lines.length * t.size * 1.14 + 70);
          if (b.lines[1]) c.fillText(b.lines[1], 96, 340 + t.lines.length * t.size * 1.14 + 70 + b.size * 1.5);
        }
        c.fillStyle = this.accent; c.font = font(800, 26, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE', 96, SZ - 96);
        c.fillStyle = this.sub; c.textAlign = 'right'; c.font = font(700, 24, false);
        c.fillText(state.topic, SZ - 96, SZ - 96);
      },
      content(c, s, i, total) {
        c.fillStyle = this.bg; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = this.frame; c.lineWidth = 2; c.strokeRect(44, 44, SZ - 88, SZ - 88);
        c.font = font(900, 150, false); c.textAlign = 'left'; c.fillStyle = 'rgba(200,255,61,0.16)';
        c.fillText(String(i).padStart(2, '0'), 80, 250);
        const h = fit(c, s.heading, SZ - 192, 2, 66, 44, 900, false);
        c.fillStyle = this.accent; c.font = font(900, h.size, false); c.textAlign = 'left';
        drawLines(c, h.lines, 96, 320, h.size * 1.2);
        c.fillStyle = '#2A3138'; c.fillRect(96, 320 + h.lines.length * h.size * 1.2 + 2, 84, 6);
        const top = 320 + h.lines.length * h.size * 1.2 + 50;
        if (!drawBlock(c, this, s, { x: 96, y: top - 20, w: SZ - 200, h: 950 - (top - 20) })) {
          const ml = Math.max(4, Math.floor((950 - top - 40) / 70));
          const b = fit(c, s.body, SZ - 200, ml, 40, 30, 500, false);
          c.fillStyle = '#DCE3EA'; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 96, top, b.size * 1.76);
        }
        c.fillStyle = this.sub; c.font = font(700, 24, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 96, SZ - 96);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 96, SZ - 96);
      }
    },
    white: {
      name: '스튜디오 미니멀 화이트', desc: '가전 · 생활템 · 비교', topic: 'HOME',
      bg: '#FFFFFF', ink: '#101216', sub: '#6A7077', accent: '#101216', frame: '#E9EBEF', serif: false, dark: false,
      cover(c, s) {
        c.fillStyle = this.bg; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = '#F1F2F5'; c.lineWidth = 1;
        for (let x = 60; x < SZ - 40; x += 56) for (let y = 60; y < 260; y += 56) {
          c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fillStyle = '#E3E6EB'; c.fill();
        }
        c.strokeStyle = this.frame; c.lineWidth = 2; rr(c, 60, 60, SZ - 120, SZ - 120, 30); c.stroke();
        c.fillStyle = '#9AA0A8'; c.font = font(700, 25, false); c.textAlign = 'left';
        tracked(c, (s.kicker || this.topic).toUpperCase(), 108, 196, 5);
        c.fillStyle = this.accent; c.fillRect(108, 320, 56, 6);
        const t = fit(c, s.title, SZ - 216, 3, 82, 52, 800, false);
        c.fillStyle = this.ink; c.font = font(800, t.size, false);
        drawLines(c, t.lines, 108, 412, t.size * 1.2);
        if (s.sub) {
          const b = fit(c, s.sub, SZ - 230, 2, 33, 25, 500, false);
          c.fillStyle = this.sub; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 108, 412 + t.lines.length * t.size * 1.2 + 28, b.size * 1.55);
        }
        c.fillStyle = this.ink; c.font = font(800, 28, false); c.textAlign = 'left';
        c.fillText('챈카이브', 108, SZ - 118);
        c.fillStyle = '#B4B9C0'; c.font = font(600, 23, false); c.textAlign = 'right';
        c.fillText('CHAN ARCHIVE / ' + state.topic, SZ - 108, SZ - 118);
      },
      content(c, s, i, total) {
        c.fillStyle = this.bg; c.fillRect(0, 0, SZ, SZ);
        c.strokeStyle = this.frame; c.lineWidth = 2; rr(c, 60, 60, SZ - 120, SZ - 120, 30); c.stroke();
        c.fillStyle = '#101216'; rr(c, 108, 150, 74, 40, 12); c.fill();
        c.fillStyle = '#fff'; c.font = font(800, 22, false); c.textAlign = 'center';
        c.fillText(String(i).padStart(2, '0'), 145, 178);
        const h = fit(c, s.heading, SZ - 216, 2, 62, 42, 800, false);
        c.fillStyle = this.ink; c.font = font(800, h.size, false); c.textAlign = 'left';
        drawLines(c, h.lines, 108, 292, h.size * 1.22);
        c.strokeStyle = '#E9EBEF'; c.lineWidth = 1.5; c.beginPath();
        c.moveTo(108, 292 + h.lines.length * h.size * 1.22 + 2); c.lineTo(SZ - 108, 292 + h.lines.length * h.size * 1.22 + 2); c.stroke();
        const top = 292 + h.lines.length * h.size * 1.22 + 56;
        if (!drawBlock(c, this, s, { x: 108, y: top - 20, w: SZ - 216, h: 938 - (top - 20) })) {
          const ml = Math.max(4, Math.floor((938 - top - 40) / 70));
          const b = fit(c, s.body, SZ - 216, ml, 39, 29, 500, false);
          c.fillStyle = '#4B5058'; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 108, top, b.size * 1.8);
        }
        c.fillStyle = '#9AA0A8'; c.font = font(600, 23, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 108, SZ - 108);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 108, SZ - 108);
      }
    },
    fintech: {
      name: '핀테크 클린 블루', desc: '생활정보 · 절약 · 지원금', topic: 'INFO',
      bg: '#EEF4FF', ink: '#0F172A', sub: '#5A6B85', accent: '#2E6BE6', frame: '#DCE7FB', serif: false, dark: false,
      cover(c, s) {
        const g = c.createLinearGradient(0, 0, SZ, SZ);
        g.addColorStop(0, '#EAF1FF'); g.addColorStop(1, '#F7FAFF');
        c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
        c.save();
        c.shadowColor = 'rgba(46,107,230,0.16)'; c.shadowBlur = 50; c.shadowOffsetY = 18;
        c.fillStyle = '#FFFFFF'; rr(c, 64, 64, SZ - 128, SZ - 128, 40); c.fill();
        c.restore();
        const kk = (s.kicker || this.topic).slice(0, 14);
        c.font = font(800, 24, false);
        const pillW = Math.min(SZ - 260, c.measureText(kk).width + 56);
        c.fillStyle = '#2E6BE6'; rr(c, 112, 132, pillW, 52, 26); c.fill();
        c.fillStyle = '#fff'; c.textAlign = 'center';
        c.fillText(kk, 112 + pillW / 2, 166);
        const t = fit(c, s.title, SZ - 240, 3, 80, 52, 800, false);
        c.fillStyle = this.ink; c.font = font(800, t.size, false); c.textAlign = 'left';
        drawLines(c, t.lines, 112, 300, t.size * 1.2);
        if (s.sub) {
          const b = fit(c, s.sub, SZ - 260, 2, 33, 25, 500, false);
          c.fillStyle = this.sub; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 112, 300 + t.lines.length * t.size * 1.2 + 30, b.size * 1.55);
        }
        c.fillStyle = '#B9C8DE'; c.fillRect(112, SZ - 210, SZ - 224, 1.5);
        c.fillStyle = this.ink; c.font = font(800, 28, false); c.textAlign = 'left';
        c.fillText('챈카이브', 112, SZ - 150);
        c.fillStyle = '#7E93B3'; c.font = font(600, 23, false); c.textAlign = 'right';
        c.fillText('CHAN ARCHIVE / ' + state.topic, SZ - 112, SZ - 150);
      },
      content(c, s, i, total) {
        const g = c.createLinearGradient(0, 0, 0, SZ);
        g.addColorStop(0, '#F0F5FF'); g.addColorStop(1, '#FBFDFF');
        c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
        c.save();
        c.shadowColor = 'rgba(46,107,230,0.12)'; c.shadowBlur = 46; c.shadowOffsetY = 14;
        c.fillStyle = '#fff'; rr(c, 64, 64, SZ - 128, SZ - 128, 40); c.fill();
        c.restore();
        c.fillStyle = '#E8F0FF'; c.beginPath(); c.arc(152, 168, 40, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2E6BE6'; c.font = font(800, 30, false); c.textAlign = 'center';
        c.fillText(String(i).padStart(2, '0'), 152, 179);
        const h = fit(c, s.heading, SZ - 250, 2, 60, 40, 800, false);
        c.fillStyle = this.ink; c.font = font(800, h.size, false); c.textAlign = 'left';
        drawLines(c, h.lines, 112, 300, h.size * 1.22);
        const top = 300 + h.lines.length * h.size * 1.22 + 44;
        if (!drawBlock(c, this, s, { x: 112, y: top - 20, w: SZ - 236, h: 924 - (top - 20) })) {
          const ml = Math.max(4, Math.floor((924 - top - 40) / 70));
          const b = fit(c, s.body, SZ - 236, ml, 39, 29, 500, false);
          c.fillStyle = '#41536E'; c.font = font(500, b.size, false);
          drawLines(c, b.lines, 112, top, b.size * 1.8);
        }
        c.fillStyle = '#8397B4'; c.font = font(600, 23, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 112, SZ - 124);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 112, SZ - 124);
      }
    },
    label: {
      name: '파스텔 라벨 박스', desc: '감성 · 일상 · 정보', topic: 'DAILY',
      bg: '#FCE7ED', ink: '#3A2A30', sub: '#6B5560', accent: '#E06A8B', frame: '#F3CBD6', serif: false, dark: false,
      cover(c, s) {
        const g = c.createLinearGradient(0, 0, SZ, SZ);
        g.addColorStop(0, '#FDE9EF'); g.addColorStop(1, '#F8D9E4');
        c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
        c.fillStyle = 'rgba(255,255,255,.72)';
        let row = 0;
        for (let y = 64; y < SZ; y += 54, row++) {
          for (let x = (row % 2 ? 70 : 97); x < SZ; x += 54) { c.beginPath(); c.arc(x, y, 3.2, 0, Math.PI * 2); c.fill(); }
        }
        const kw = stripEmoji(s.kicker || this.topic).slice(0, 18);
        c.font = font(700, 30, false); c.textAlign = 'center';
        const kwW = Math.min(SZ - 220, c.measureText(kw).width + 70);
        c.save(); c.shadowColor = 'rgba(160,90,110,.18)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
        c.fillStyle = '#FFFFFF'; rr(c, (SZ - kwW) / 2, 140, kwW, 62, 31); c.fill(); c.restore();
        c.fillStyle = this.accent; c.fillText(kw, SZ / 2, 182);

        const t = fit(c, s.title, SZ - 340, 3, 76, 46, 800, false);
        c.font = font(800, t.size, false);
        let maxW = 0;
        t.lines.forEach(l => { maxW = Math.max(maxW, c.measureText(l).width); });
        const boxW = Math.min(SZ - 120, maxW + 108);
        const lh = t.size * 1.34;
        const boxH = t.lines.length * lh + 66;
        const boxY = 250;
        c.save(); c.shadowColor = 'rgba(160,90,110,.22)'; c.shadowBlur = 34; c.shadowOffsetY = 12;
        c.fillStyle = '#FFFFFF'; rr(c, (SZ - boxW) / 2, boxY, boxW, boxH, 34); c.fill(); c.restore();
        c.fillStyle = this.ink; c.textAlign = 'center';
        t.lines.forEach((l, i) => c.fillText(l, SZ / 2, boxY + 52 + t.size * 0.86 + i * lh));

        if (s.sub) {
          const b = fit(c, s.sub, SZ - 260, 2, 33, 24, 500, false);
          c.fillStyle = this.sub; c.font = font(500, b.size, false);
          const sy = boxY + boxH + 60;
          b.lines.forEach((l, i) => c.fillText(l, SZ / 2, sy + i * b.size * 1.6));
        }
        c.textAlign = 'left'; c.fillStyle = this.accent; c.font = font(800, 28, false);
        c.fillText('챈카이브', 84, SZ - 86);
        c.textAlign = 'right'; c.fillStyle = this.sub; c.font = font(600, 23, false);
        c.fillText('CHAN ARCHIVE / ' + state.topic, SZ - 84, SZ - 86);
      },
      content(c, s, i, total) {
        const g = c.createLinearGradient(0, 0, 0, SZ);
        g.addColorStop(0, '#FDEAF0'); g.addColorStop(1, '#F9DEE7');
        c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
        c.fillStyle = 'rgba(255,255,255,.66)';
        let row = 0;
        for (let y = 50; y < SZ; y += 54, row++) {
          for (let x = (row % 2 ? 62 : 89); x < SZ; x += 54) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
        }
        c.font = font(800, 34, false); c.textAlign = 'center';
        const num = String(i).padStart(2, '0');
        const nw = c.measureText(num).width + 60;
        c.fillStyle = this.accent; rr(c, 96, 112, nw, 58, 29); c.fill();
        c.fillStyle = '#fff'; c.fillText(num, 96 + nw / 2, 152);

        const h = fit(c, s.heading, SZ - 340, 2, 62, 40, 800, false);
        c.font = font(800, h.size, false);
        let hw = 0; h.lines.forEach(l => { hw = Math.max(hw, c.measureText(l).width); });
        const hBoxW = Math.min(SZ - 150, hw + 96);
        const hBoxH = h.lines.length * h.size * 1.3 + 56;
        const hY = 236;
        c.save(); c.shadowColor = 'rgba(160,90,110,.2)'; c.shadowBlur = 28; c.shadowOffsetY = 10;
        c.fillStyle = '#FFFFFF'; rr(c, 96, hY, hBoxW, hBoxH, 30); c.fill(); c.restore();
        c.fillStyle = this.ink; c.textAlign = 'center';
        h.lines.forEach((l, k) => c.fillText(l, 96 + hBoxW / 2, hY + 40 + h.size * 0.8 + k * h.size * 1.3));

        const top = hY + hBoxH + 52;
        if (!drawBlock(c, this, s, { x: 100, y: top - 20, w: SZ - 200, h: 946 - (top - 20) })) {
          const ml = Math.max(4, Math.floor((946 - top - 40) / 70));
          const b = fit(c, s.body, SZ - 200, ml, 39, 29, 500, false);
          c.fillStyle = '#4A3740'; c.font = font(500, b.size, false); c.textAlign = 'left';
          drawLines(c, b.lines, 100, top, b.size * 1.8);
        }
        c.fillStyle = this.sub; c.font = font(600, 23, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 100, SZ - 82);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 100, SZ - 82);
      }
    }
  };

  /* ── 슬라이드 조립 ── */
  function sentenceSplit(t) {
    return String(t || '').replace(/([.!?])\s+/g, '$1\n').split('\n').map(s => s.trim()).filter(Boolean);
  }
  function looksHeading(line, blockLen) {
    if (!line || line.length > 24) return false;
    if (line.indexOf('|') >= 0) return false;           /* 표 행은 소제목이 아니에요 */
    if (/^[#•\-📍🕒📞💰⭐]/.test(line)) return false;
    if (/[.?!]$/.test(line)) return false;
    if (/(요|다|죠|네|까|군요)$/.test(line) && !/(·|기준|후기|정보|정리)$/.test(line)) return false;
    if (/^[0-9]{1,2}[.)]\s*\S/.test(line)) return true;   /* '1. 제도 한 줄 정리' 같은 번호 소제목 */
    if (blockLen > 1 && line.length <= 20) return true;
    return /(·|위치|메뉴|가격|후기|정리|정보|비교|기준|방법|혜택|신청|주의|마무리|팁|코스|동선|스펙|관리|세탁|전기|대상|금액|조건|추천|준비|계산|마감|공제)/.test(line);
  }

  function cutSentence(s, max) {
    s = stripEmoji(s);
    if (s.length <= max) return s;
    const slice = s.slice(0, max);
    const i = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('?'), slice.lastIndexOf('!'));
    if (i > max * 0.45) return slice.slice(0, i + 1);
    return slice.replace(/\s+\S*$/, '') + '…';
  }
  function cleanHeading(t) {
    return stripEmoji(String(t || '')).replace(/^[0-9]+[.)]\s*/, '').replace(/^[①-⑩]\s*/, '').slice(0, 30);
  }
  function cleanLines(lines) {
    return (lines || []).map(l => stripEmoji(l).replace(/https?:\/\/\S+/g, '').replace(/#\S+/g, '').trim())
      .filter(Boolean)
      .filter(l => !/^[QA]\s*[.)]/.test(l))          /* 카드에는 Q&A를 넣지 않아요 */
      .filter(l => l.split('|').length >= 3 || !/[|]/.test(l));
  }
  function isTableLine(l) { return String(l || '').split('|').length >= 3; }

  function buildSlides(title, body, count) {
    const raw = String(body || '').replace(/\r/g, '').split('\n');
    const blocks = []; let cur = [];
    raw.forEach(l => {
      const t = l.trim();
      if (!t) { if (cur.length) { blocks.push(cur); cur = []; } }
      else cur.push(t);
    });
    if (cur.length) blocks.push(cur);

    let intro = '', sections = [];
    blocks.forEach(b => {
      if (b.length >= 1 && looksHeading(b[0], b.length)) {
        sections.push({ heading: cleanHeading(b[0]), lines: b.slice(1) });
      } else if (!sections.length && hasTable(b.join('\n'))) {
        sections.push({ heading: '한눈에 보기', lines: b });        /* 표가 먼저 오면 그 자체로 카드 */
      } else if (!intro && !sections.length) {
        intro = b.join(' ');
      } else if (sections.length) {
        const last = sections[sections.length - 1];
        last.lines = last.lines.concat(b);
      } else {
        intro += ' ' + b.join(' ');
      }
    });

    if (!sections.length) {
      const sents = sentenceSplit(intro || body || '');
      const n = Math.max(1, count - 1);
      const per = Math.ceil(sents.length / n) || 1;
      for (let i = 0; i < n; i++) {
        const chunk = sents.slice(i * per, (i + 1) * per);
        if (!chunk.length) break;
        sections.push({ heading: i === 0 ? '핵심' : '이어서', lines: chunk });
      }
      intro = sents.slice(0, 1).join(' ') || intro;
    }

    const need = Math.max(1, count - 1);
    const hasTableLines = sec => (sec.lines || []).filter(isTableLine).length >= 2;

    /* 표가 든 카드는 합치지 않아요 (표가 뭉개지니까) */
    while (sections.length > need) {
      let idx = -1;
      for (let i = 1; i < sections.length; i++) {
        if (hasTableLines(sections[i])) continue;
        if (idx < 0 || sections[i].lines.join(' ').length < sections[idx].lines.join(' ').length) idx = i;
      }
      if (idx < 0) break;
      if (idx === 0 && sections.length > 1) idx = 1;
      const sec = sections[idx];
      const prev = sections[idx - 1];
      if (!prev) break;
      const first = sec.lines[0] || '';
      prev.lines = prev.lines.concat([sec.heading + (first ? ' — ' + first : '')]).concat(sec.lines.slice(1));
      sections.splice(idx, 1);
    }
    while (sections.length < need && sections.length < 6) {
      let bi = -1, max = 0;
      sections.forEach((s, i) => {
        if (hasTableLines(s)) return;
        const len = s.lines.join(' ').length;
        if (len > max) { max = len; bi = i; }
      });
      if (bi < 0) break;
      const sec = sections[bi];
      const parts = sentenceSplit(sec.lines.join(' '));
      if (parts.length < 2) break;
      const half = Math.ceil(parts.length / 2);
      sections.splice(bi, 1,
        { heading: sec.heading, lines: parts.slice(0, half) },
        { heading: sec.heading + ' 이어서', lines: parts.slice(half) });
    }

    /* 카드 만들기 — 표는 표 카드로, 나머지 설명은 따로. 카드 한 장은 240자 안쪽으로 */
    const budget = (arr, max, keepWarn) => {
      const out = []; let n = 0;
      for (const l of arr) {
        if (out.length && n + l.length > max) break;
        out.push(l); n += l.length;
      }
      /* 경고 문장(다만·주의·아쉬운 점)은 잘리지 않게 마지막 줄과 바꿔 넣어요 */
      if (keepWarn) {
        const warned = arr.filter(l => WARN_STRONG.test(l) || WARN_START.test(l.trim()));
        if (warned.length && out.length && !out.some(l => warned.indexOf(l) >= 0)) {
          out[out.length - 1] = warned[warned.length - 1];
        }
      }
      return out;
    };
    const cards = [];
    sections.forEach(sec => {
      const lines = cleanLines(sec.lines);
      const table = lines.filter(isTableLine);
      const allProse = lines.filter(l => !isTableLine(l));
      /* 일반 카드는 글씨가 작아지지 않게 짧게, 주의·강조 카드만 문장을 조금 더 담아요 */
      const prose = budget(allProse, 155, true);
      let lay = allProse.length ? detectLayout(sec.heading, prose.join('\n')) : 'plain';
      if (lay === 'note' && prose.join('').length < 200) {
        const longer = budget(allProse, 270, true);
        if (detectLayout(sec.heading, longer.join('\n')) === 'note') lay = 'note';
      }
      if (table.length >= 2) {
        cards.push({ heading: sec.heading, body: table.join('\n'), table: true });
        if (prose.join(' ').replace(/\s/g, '').length >= 40) {
          const warnHead = lay === 'note';
          cards.push({ heading: warnHead ? '놓치기 쉬운 점' : sec.heading + ' 이어서', body: prose.join('\n') });
        }
      } else if (prose.length) {
        cards.push({ heading: sec.heading, body: prose.join('\n') });
      }
    });
    while (cards.length > need + 2) cards.pop();

    const titleTxt = cutSentence(title || '', 60) || '제목을 넣어 주세요';
    const introTxt = cutSentence(intro, 96);
    const slides = [{ kind: 'cover', kicker: stripEmoji(state.kicker || state.topic), title: titleTxt, sub: introTxt && introTxt !== titleTxt ? introTxt : '' }];
    (cards.length ? cards : [{ heading: '핵심', body: intro }]).forEach(c => {
      const text = c.table ? c.body : c.body.split('\n').map(l => cutSentence(l, 170)).join('\n');
      slides.push({ kind: 'content', heading: String(c.heading || '').slice(0, 30) || '내용', body: text });
    });
    return slides;
  }

  /* ── 렌더 ── */
  const BGS = {
    cream: { from: '#F7F2E8', to: '#EFE6D6', dark: false },
    midnight: { from: '#14161B', to: '#242A33', dark: true },
    blue: { from: '#E9F1FF', to: '#FBFDFF', dark: false },
    sage: { from: '#EDF3EC', to: '#FBFDF9', dark: false }
  };
  function paintBg(c, bg) {
    if (!bg || bg.kind === 'theme') return;
    if (bg.kind === 'preset') {
      const p = BGS[bg.id]; if (!p) return;
      const g = c.createLinearGradient(0, 0, SZ * .7, SZ);
      g.addColorStop(0, p.from); g.addColorStop(1, p.to);
      c.fillStyle = g; c.fillRect(0, 0, SZ, SZ);
    } else if (bg.kind === 'photo' && bg.img) {
      c.fillStyle = '#0B0C0E'; c.fillRect(0, 0, SZ, SZ);
      drawCover(c, bg.img, 0, 0, SZ, SZ, 1);
      c.fillStyle = 'rgba(8,10,13,0.46)'; c.fillRect(0, 0, SZ, SZ);
    }
  }
  function renderSlide(slide, i, total) {
    prepSlide(slide);
    const base = STYLES[state.style] || STYLES.cream;
    const bg = state.bg || { kind: 'theme' };
    let st = base;
    const custom = bg.kind !== 'theme';
    if (custom) {
      st = Object.create(base);
      st.bg = 'rgba(0,0,0,0)';
      st.frame = bg.dark || bg.kind === 'photo' ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.08)';
      st.dark = !!(bg.dark || bg.kind === 'photo');
      if (bg.dark || bg.kind === 'photo') { st.ink = '#FFFFFF'; st.sub = 'rgba(255,255,255,.78)'; }
    }
    const cv = document.createElement('canvas');
    cv.width = SZ; cv.height = SZ;
    const c = cv.getContext('2d');
    c.textBaseline = 'alphabetic';
    paintBg(c, bg);
    if (slide.kind === 'cover') st.cover(c, slide, i, total);
    else st.content(c, slide, i, total);
    return cv;
  }

  async function ensureFonts() {
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.all([
          document.fonts.load('700 40px "Pretendard Variable"'),
          document.fonts.load('900 40px "Pretendard Variable"'),
          document.fonts.load('700 40px "Noto Serif KR"'),
          document.fonts.load('900 40px "Noto Serif KR"'),
          document.fonts.load('400 40px "Black Han Sans"'),
          document.fonts.load('400 40px "Jua"'),
          document.fonts.load('400 40px "Gowun Dodum"'),
          document.fonts.load('400 40px "Nanum Pen Script"')
        ]).catch(() => {});
        await document.fonts.ready;
      }
    } catch (e) {}
  }

  /* ── 스타일 썸네일 ── */
  function renderThumbs() {
    const grid = $('#styleGrid');
    if (!grid || grid.dataset.done === '1') return;
    grid.innerHTML = Object.keys(STYLES).map(id => {
      const st = STYLES[id];
      return `<button class="style-opt${id === state.style ? ' on' : ''}" data-style="${id}">
        <div class="style-thumb" data-thumb="${id}" style="background:${st.bg}"><span class="tt" style="color:${st.accent};font-family:${st.serif ? 'Georgia,serif' : 'inherit'}">Aa 챈카이브</span></div>
        <div class="style-name">${st.name}</div>
        <div class="style-desc">${st.desc}</div>
      </button>`;
    }).join('');
    grid.dataset.done = '1';
    grid.addEventListener('click', e => {
      const b = e.target.closest('[data-style]'); if (!b) return;
      state.style = b.dataset.style;
      $$('.style-opt').forEach(x => x.classList.toggle('on', x === b));
      if (state.slides.length) buildAndPaint();
    });
    // 실제 미니 렌더
    ensureFonts().then(() => {
      Object.keys(STYLES).forEach(id => {
        const holder = $('[data-thumb="' + id + '"]');
        if (!holder) return;
        const prev = state.style; state.style = id;
        const cv = renderSlide({ kind: 'cover', kicker: STYLES[id].topic, title: '챈카이브 스튜디오', sub: '' }, 0, 1);
        state.style = prev;
        cv.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;border-radius:9px';
        holder.innerHTML = ''; holder.appendChild(cv);
      });
    });
  }

  /* ── 카드 빌드 & 표시 ── */
  function buildAndPaint() {
    const count = parseInt($('#sCount').value, 10) || 5;
    state.title = $('#sTitle').value;
    state.body = $('#sBody').value;
    if (!$('#sTitle').value.trim()) { /* 제목 비어 있으면 본문 첫 줄 */ }
    state.topic = ($('#sTopic').value || STYLES[state.style].topic || 'INFO').toUpperCase();
    state.slides = buildSlides(state.title, state.body, count);
    paint();
    state.built = Date.now();
    try { window.CS_APP.LS.set('cardsMade', dataCount()); } catch (e) {}
    $('#btnSaveAll').disabled = false;
    $('#btnCardsToVideo').disabled = false;
    $('#slideHint').textContent = state.slides.length + '장 · ' + STYLES[state.style].name;
  }
  function dataCount() { return (parseInt(window.CS_APP.LS.get('cardsMade', 0), 10) || 0) + 1; }

  /* 카드 한 장 다시 그리기 — 입력한 즉시 캔버스(미리보기·PNG 공통)에 반영 */
  function repaintCard(cv, s, i) {
    const ncv = renderSlide(s, i, state.slides.length);
    const c2 = cv.getContext('2d');
    c2.clearRect(0, 0, SZ, SZ);
    c2.drawImage(ncv, 0, 0);
    cv.dataset.edited = '1';
    dropPng(cv);
    primePng(cv, 420);
  }
  function currentCanvas(i) {
    const s = state.slides[i];
    return s ? renderSlide(s, i, state.slides.length) : null;
  }
  function layLabel(s) {
    const now = LAYOUT_NAME[s.lt] || '일반';
    return (s.layout && s.layout !== 'auto' ? '레이아웃 · ' : '자동 · ') + now;
  }
  function paint() {
    const box = $('#slides');
    box.innerHTML = '';
    state.slides.forEach((s, i) => {
      prepSlide(s);
      const cv = renderSlide(s, i, state.slides.length);
      const card = document.createElement('div');
      card.className = 'slide-card';
      card.dataset.i = String(i);
      card.appendChild(cv);

      const info = document.createElement('div');
      info.className = 'slide-info';
      info.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')} / ${state.slides.length}</span>`;
      const acts = document.createElement('div');
      acts.className = 'slide-acts';
      const view = document.createElement('button');
      view.className = 'btn xs ghost'; view.textContent = '크게 보기';
      view.addEventListener('click', () => {
        const blob = pngCache.get(cv);
        if (blob) { openAlbumViewer([{ blob, name: fileName(i) }]); return; }
        cv.toBlob(b => { if (b) openAlbumViewer([{ blob: b, name: fileName(i) }]); }, 'image/png');
      });
      const dl = document.createElement('button');
      dl.className = 'btn xs ghost'; dl.textContent = saveLabel;
      dl.addEventListener('click', () => saveCard(cv, i));
      acts.appendChild(view);
      acts.appendChild(dl);
      info.appendChild(acts);
      card.appendChild(info);
      primePng(cv, 160 + i * 40);

      const edit = document.createElement('div');
      edit.className = 'slide-edit';
      if (s.kind === 'cover') {
        edit.innerHTML = `<input data-f="title" value="${escAttr(s.title)}" placeholder="표지 제목" autocomplete="off" spellcheck="false">
          <textarea data-f="sub" placeholder="표지 부제" autocomplete="off" spellcheck="false">${escHtml(s.sub)}</textarea>`;
      } else {
        edit.innerHTML = `<input data-f="heading" value="${escAttr(s.heading)}" placeholder="소제목" autocomplete="off" spellcheck="false">
          <textarea data-f="body" placeholder="내용" autocomplete="off" spellcheck="false">${escHtml(s.body)}</textarea>`;
      }
      card.appendChild(edit);

      const readEdit = e => {
        const f = e.target && e.target.dataset ? e.target.dataset.f : '';
        if (!f) return;
        s[f] = e.target.value;
        prepSlide(s);
        repaintCard(cv, s, i);
        const lab = card.querySelector('.lay-now');
        if (lab) lab.textContent = layLabel(s);
      };
      ['input', 'change', 'compositionend', 'keyup'].forEach(ev => card.addEventListener(ev, readEdit));

      if (s.kind === 'content') {
        const bar = document.createElement('div');
        bar.className = 'slide-lay';
        bar.innerHTML = '<span class="lay-now">' + layLabel(s) + '</span>' +
          LAYOUTS.map(l => `<button class="chip${(s.layout || 'auto') === l.id ? ' on' : ''}" data-lay="${l.id}">${l.name}</button>`).join('');
        bar.addEventListener('click', e => {
          const b = e.target.closest('[data-lay]'); if (!b) return;
          s.layout = b.dataset.lay;
          prepSlide(s);
          repaintCard(cv, s, i);
          if (b.dataset.lay !== 'auto' && b.dataset.lay !== 'plain' && s.lt === 'plain' && window.CS_APP && window.CS_APP.toast) {
            window.CS_APP.toast('이 카드에는 | 표가 없어서 일반으로 그려요');
          }
          Array.from(bar.querySelectorAll('[data-lay]')).forEach(x => x.classList.toggle('on', x === b));
          const lab = bar.querySelector('.lay-now');
          if (lab) lab.textContent = layLabel(s);
        });
        card.appendChild(bar);
      }

      box.appendChild(card);
    });
  }
  function escAttr(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  function escHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function fileName(i) {
    const t = (state.topic || 'CARD').replace(/[^A-Za-z0-9]/g, '') || 'CARD';
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `chan-card-${t}-${p(d.getMonth() + 1)}${p(d.getDate())}-${String(i + 1).padStart(2, '0')}.png`;
  }
  /* ── PNG 저장 · 아이폰 사진 앨범 직행 ──
     아이폰 사파리는 <a download>로는 '파일' 앱에 들어가요.
     그래서 공유 시트(navigator.share)를 먼저 띄워 '이미지 저장' 한 번으로 사진 앨범에 넣고,
     공유가 없는 환경(데스크톱 등)에서만 예전처럼 파일로 내려받아요. */
  const UA = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isTouch = (() => { try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } })();
  const shareReady = (() => { try { return !!(navigator.share && navigator.canShare && window.File); } catch (e) { return false; } })();
  /* 폰에서만 공유 시트를 써요 — 데스크톱에서 갑자기 공유 창이 뜨면 번거로워서요 */
  const useShareSheet = shareReady && (isIOS || isTouch);
  const saveLabel = useShareSheet ? '사진 저장' : 'PNG';

  /* 공유 시트는 '탭' 안에서 바로 열려야 해서(아이폰은 미루면 막혀요) PNG를 미리 만들어 둬요 */
  const pngCache = new WeakMap();
  const pngTimer = new WeakMap();
  const pngGen = new WeakMap();
  function primePng(cv, delay) {
    if (!cv || !cv.toBlob) return;
    clearTimeout(pngTimer.get(cv));
    pngTimer.set(cv, setTimeout(() => {
      const g = pngGen.get(cv) || 0;
      try { cv.toBlob(b => { if (b && (pngGen.get(cv) || 0) === g) pngCache.set(cv, b); }, 'image/png'); } catch (e) {}
    }, delay == null ? 160 : delay));
  }
  /* 글이 바뀌면 캐시를 버려요 — 글자 몇 개 고치고 바로 저장해도 지금 화면 그대로 저장되게 */
  function dropPng(cv) {
    pngGen.set(cv, (pngGen.get(cv) || 0) + 1);
    pngCache.delete(cv);
  }

  function toFile(blob, name) { return new File([blob], name, { type: 'image/png' }); }
  function canShareFiles(files) {
    try { return useShareSheet && navigator.canShare({ files }); } catch (e) { return false; }
  }
  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /* items: [{ blob, name }] — 한 장이든 여러 장이든 같은 길로 저장해요 */
  function savePng(items) {
    if (!items || !items.length) return;
    const files = items.map(it => toFile(it.blob, it.name));
    const label = items.length > 1 ? '카드뉴스 ' + items.length + '장' : '카드뉴스';
    if (canShareFiles(files)) {
      let p = null;
      try { p = navigator.share({ files, title: '챈카이브 ' + label }); }
      catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).catch(err => {
        const name = (err && err.name) || '';
        if (name === 'AbortError') return;                 // 사용자가 공유 시트를 닫음 — 조용히 끝내요
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          /* 탭 흐름이 끊겨 공유가 막힌 경우 → 길게 눌러 저장하는 뷰어로 안내 */
          openAlbumViewer(items);
          return;
        }
        items.forEach((it, k) => setTimeout(() => downloadBlob(it.blob, it.name), k * 300));
        window.CS_APP.toast('공유가 안 돼서 파일로 내려받아요');
      });
      return;
    }
    items.forEach((it, k) => setTimeout(() => downloadBlob(it.blob, it.name), k * 300));
    window.CS_APP.toast(items.length > 1 ? 'PNG ' + items.length + '장을 내려받아요' : 'PNG 저장 · ' + items[0].name);
  }

  /* 카드 한 장 저장 */
  function saveCard(cv, i) {
    if (!cv) return;
    const name = fileName(i);
    const cached = pngCache.get(cv);
    if (cached) { savePng([{ blob: cached, name }]); return; }
    cv.toBlob(blob => {
      if (!blob) { window.CS_APP.toast('PNG를 만들지 못했어요 — 다시 눌러 주세요'); return; }
      pngCache.set(cv, blob);
      savePng([{ blob, name }]);
    }, 'image/png');
  }

  /* 카드 전체 저장 */
  function saveAllCards() {
    const canvases = $$('#slides .slide-card canvas');
    if (!canvases.length) { window.CS_APP.toast('먼저 카드뉴스를 만들어 주세요'); return; }
    const items = [];
    let left = canvases.length;
    const done = () => {
      if (--left > 0) return;
      items.sort((a, b) => a.order - b.order);
      savePng(items.map(({ blob, name }) => ({ blob, name })));
    };
    canvases.forEach((cv, i) => {
      const name = fileName(i);
      const cached = pngCache.get(cv);
      if (cached) { items.push({ order: i, blob: cached, name }); done(); return; }
      cv.toBlob(blob => {
        if (blob) { pngCache.set(cv, blob); items.push({ order: i, blob, name }); }
        done();
      }, 'image/png');
    });
  }

  /* 앨범용 크게 보기 — 아이폰에서 이미지를 길게 눌러 '사진에 저장'하는 마지막 수단 */
  let albumEl = null;
  let albumUrls = [];
  function albumViewer() {
    if (albumEl) return albumEl;
    albumEl = document.createElement('div');
    albumEl.className = 'album-view';
    albumEl.innerHTML =
      '<div class="av-bar"><b id="avTitle">카드 이미지</b>' +
      '<span class="av-btns"><button type="button" data-av="share">공유·저장</button>' +
      '<button type="button" data-av="close">닫기</button></span></div>' +
      '<p class="av-tip">이미지를 <b>길게 눌러</b> ‘사진에 저장’을 고르면 아이폰 사진 앨범에 들어가요. 위 <b>공유·저장</b>을 눌러 공유 시트에서 저장할 수도 있어요.</p>' +
      '<div class="av-list"></div>';
    document.body.appendChild(albumEl);
    albumEl.addEventListener('click', e => {
      const b = e.target.closest('[data-av]');
      if (!b) { if (e.target === albumEl) closeAlbumViewer(); return; }
      if (b.dataset.av === 'close') closeAlbumViewer();
      if (b.dataset.av === 'share' && albumEl._items) savePng(albumEl._items);
    });
    return albumEl;
  }
  function openAlbumViewer(items) {
    if (!items || !items.length) return;
    const el = albumViewer();
    const list = el.querySelector('.av-list');
    albumUrls.forEach(u => URL.revokeObjectURL(u));
    albumUrls = [];
    el._items = items;
    el.querySelector('#avTitle').textContent = items.length > 1 ? '카드 ' + items.length + '장' : '카드 이미지';
    list.innerHTML = '';
    items.forEach(it => {
      const u = URL.createObjectURL(it.blob);
      albumUrls.push(u);
      const img = document.createElement('img');
      img.src = u;
      img.alt = it.name;
      list.appendChild(img);
    });
    el.classList.add('on');
    document.documentElement.style.overflow = 'hidden';
  }
  function closeAlbumViewer() {
    if (!albumEl) return;
    albumEl.classList.remove('on');
    albumEl.querySelector('.av-list').innerHTML = '';
    albumUrls.forEach(u => URL.revokeObjectURL(u));
    albumUrls = [];
    document.documentElement.style.overflow = '';
  }

  /* ── 영상 ── */
  let lastBlob = null;

  const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent || '');
  function pickMime(audio) {
    if (typeof MediaRecorder === 'undefined') return '';
    const fmt = ($('#vidFmt') && $('#vidFmt').value) || 'auto';
    const mp4 = audio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
    const webm = audio
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const cands = fmt === 'mp4' ? mp4.concat(webm)
      : fmt === 'webm' ? webm.concat(mp4)
      : (isSafari ? mp4.concat(webm) : webm.concat(mp4));
    for (const c of cands) { try { if (MediaRecorder.isTypeSupported(c)) return c; } catch (e) {} }
    return '';
  }

  /* ── 효과음 · 읽어주기 ── */
  function startAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      const master = ctx.createGain(); master.gain.value = 1;
      const dest = ctx.createMediaStreamDestination();
      master.connect(dest);
      return { ctx, master, dest, track: dest.stream.getAudioTracks()[0] };
    } catch (e) { return null; }
  }
  function sfxPop(a, at) {
    const { ctx, master } = a;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(620, at);
    o.frequency.exponentialRampToValueAtTime(980, at + 0.09);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.32, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + 0.24);
  }
  function sfxTok(a, at) {
    const { ctx, master } = a;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1180, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.28, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + 0.09);
  }
  function sfxPpyak(a, at) {
    const { ctx, master } = a;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1500, at);
    o.frequency.exponentialRampToValueAtTime(760, at + 0.1);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.3, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.115);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + 0.14);
  }
  function sfxSweep(a, at) {
    const { ctx, master } = a;
    const len = Math.floor(ctx.sampleRate * 0.34);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(900, at); bp.frequency.exponentialRampToValueAtTime(2600, at + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.22, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.33);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(at); src.stop(at + 0.35);
  }
  let ttsTimer = null;
  function stopTTS() {
    clearTimeout(ttsTimer);
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
  }
  function speak(text) {
    try {
      if (!window.speechSynthesis || !text) return;
      const u = new SpeechSynthesisUtterance(text.slice(0, 90));
      u.lang = 'ko-KR'; u.rate = 1.02; u.pitch = 1;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  async function collectFrames() {
    const mode = $('#vidSrcTabs .on').dataset.vsrc;
    const out = [];
    if (mode === 'cards') {
      if (!state.slides.length && !$('#sTitle').value.trim() && !$('#sBody').value.trim()) {
        const t = ($('#eTitle') && $('#eTitle').value) || ($('#dTitle') && $('#dTitle').value) || '';
        const b = ($('#eBody') && $('#eBody').value) || '';
        if (b.trim()) { $('#sTitle').value = t; $('#sBody').value = b; }
      }
      if (!state.slides.length) buildAndPaint();
      state.slides.forEach((s, i) => {
        const cv = renderSlide(s, i, state.slides.length);
        const firstSent = s.kind === 'cover' ? '' : (String(s.body || '').replace(/([.!?])\s+/, '$1|').split('|')[0] || '');
        const cap = s.kind === 'cover' ? (s.kicker || s.title) : (firstSent.length >= 6 ? firstSent : s.heading);
        out.push({ canvas: cv, caption: stripEmoji(cap), bg: STYLES[state.style].bg });
      });
    } else {
      for (const ph of state.photos) {
        out.push({ img: ph.img, caption: ph.caption, bg: '#0B0C0E' });
      }
    }
    return out;
  }

  function drawCover(c, img, x, y, w, h, zoom) {
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    const scale = Math.max(w / iw, h / ih) * zoom;
    const dw = iw * scale, dh = ih * scale;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /* 한 컷을 9:16 캔버스 한 장으로 미리 합성 (매 프레임 재계산 방지) */
  function composeFrame(frame, W, H) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = frame.bg || '#0B0C0E'; c.fillRect(0, 0, W, H);
    if (frame.canvas) {
      c.save(); c.globalAlpha = .55;
      drawCover(c, frame.canvas, 0, 0, W, H, 1.06);
      c.restore();
      c.fillStyle = 'rgba(6,7,9,0.62)'; c.fillRect(0, 0, W, H);
      const cw = W * 0.9, chh = cw;
      const cy = (H - chh) / 2 - H * 0.02;
      c.save();
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 40; c.shadowOffsetY = 12;
      c.fillStyle = '#fff'; rr(c, (W - cw) / 2, cy, cw, chh, W * 0.02); c.fill();
      c.restore();
      c.save(); rr(c, (W - cw) / 2, cy, cw, chh, W * 0.02); c.clip();
      c.drawImage(frame.canvas, (W - cw) / 2, cy, cw, chh);
      c.restore();
    } else {
      drawCover(c, frame.img, 0, 0, W, H, 1.06);
      const g = c.createLinearGradient(0, H * 0.55, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.72)');
      c.fillStyle = g; c.fillRect(0, H * 0.55, W, H * 0.45);
      c.fillStyle = 'rgba(255,255,255,.7)'; c.font = font(800, W * 0.028, false); c.textAlign = 'left';
      tracked(c, 'CHAN ARCHIVE', W * 0.07, H * 0.09, 3);
    }
    return cv;
  }

  function captionSegments(text) {
    const t = stripEmoji(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    const raw = t.replace(/([.?!,])\s+/g, '$1|').split('|').map(x => x.trim()).filter(Boolean);
    let out = [];
    raw.forEach(p => {
      if (p.length <= 18) { out.push(p); return; }
      let cur = '';
      p.split(' ').forEach(w => {
        if ((cur + ' ' + w).trim().length > 18 && cur) { out.push(cur.trim()); cur = w; }
        else cur = (cur + ' ' + w).trim();
      });
      if (cur) out.push(cur.trim());
    });
    const fin = [];
    out.forEach(p => {
      let rest = p;
      while (rest.length > 22) {
        const cut = rest.lastIndexOf(' ', 20);
        const at = cut > 8 ? cut : 20;
        fin.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      if (rest) fin.push(rest);
    });
    return fin.slice(0, 8);
  }
  /* 릴스 감성: 작은 흰색 고딕 + 얇은 검정 테두리, 배경 박스 없이 하단 중앙 */
  function drawCaption(c, text, W, H, mode) {
    if (!text) return;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (mode === 'label') {
      /* 감성 라벨 박스형: 파스텔/화이트 둥근 박스 + 진한 글씨 */
      let fs = Math.round(W * 0.048);
      c.font = font(800, fs, false);
      let l = lines(c, text, W * 0.74).slice(0, 2);
      while (l.join('').length > 60 && fs > 20) { fs -= 2; c.font = font(800, fs, false); l = lines(c, text, W * 0.74).slice(0, 2); }
      let mw = 0; l.forEach(x => { mw = Math.max(mw, c.measureText(x).width); });
      const bw = Math.min(W * 0.9, mw + W * 0.09);
      const bh = l.length * fs * 1.34 + W * 0.05;
      const by = H * 0.13;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.22)'; c.shadowBlur = W * 0.02; c.shadowOffsetY = W * 0.006;
      c.fillStyle = 'rgba(255,255,255,0.94)';
      rr(c, (W - bw) / 2, by, bw, bh, W * 0.028); c.fill();
      c.restore();
      c.fillStyle = '#2B2327';
      const mm2 = /^(.*?)\s*(\([^)]*\))\s*$/.exec(text);
      l.forEach((t, i) => c.fillText(t, W / 2, by + W * 0.025 + fs * 0.7 + i * fs * 1.34));
      if (mm2 && mm2[2] && l.length === 1) {
        c.font = font(600, Math.round(fs * 0.72), false);
        c.fillStyle = 'rgba(43,35,39,.62)';
        c.fillText(mm2[2], W / 2, by + bh - W * 0.012);
      }
      return;
    }
    if (mode === 'box') {
      let fs = Math.round(W * 0.05);
      c.font = font(800, fs, false);
      while (c.measureText(text).width > W * 0.84 && fs > 16) { fs -= 2; c.font = font(800, fs, false); }
      const tw = c.measureText(text).width;
      const bh = fs * 1.9, by = H * 0.83 - bh / 2;
      c.fillStyle = 'rgba(10,11,13,0.62)';
      rr(c, W / 2 - tw / 2 - W * 0.035, by, tw + W * 0.07, bh, bh / 2); c.fill();
      c.fillStyle = '#fff';
      c.fillText(text, W / 2, H * 0.83);
      return;
    }
    /* 메인 자막 + (괄호 속마음) 서브줄 */
    const mm = /^(.*?)\s*(\([^)]*\))\s*$/.exec(text);
    const main = mm && mm[1] ? mm[1].trim() : (mm ? '' : text);
    const sub = mm ? mm[2] : '';
    let fs = Math.round(W * 0.042);
    c.font = font(600, fs, false);
    const fitOne = (t, size) => { while (c.measureText(t).width > W * 0.86 && size > 14) { size -= 1; c.font = font(600, size, false); } return size; };
    if (main) fs = fitOne(main, fs);
    const y = H * 0.795;
    c.save();
    c.lineJoin = 'round';
    c.lineWidth = Math.max(2.5, W * 0.0075);
    c.strokeStyle = 'rgba(0,0,0,0.52)';
    c.shadowColor = 'rgba(0,0,0,0.4)';
    c.shadowBlur = W * 0.012;
    c.shadowOffsetY = W * 0.004;
    if (main) c.strokeText(main, W / 2, y);
    c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.fillStyle = '#FFFFFF';
    if (main) c.fillText(main, W / 2, y);
    if (sub) {
      const sfs = Math.round(fs * 0.82);
      c.font = font(500, sfs, false);
      const sy = main ? y + fs * 1.32 : y;
      c.lineWidth = Math.max(2, W * 0.006);
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.strokeText(sub, W / 2, sy);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillText(sub, W / 2, sy);
    }
    c.restore();
  }

  function drawZoom(c, img, W, H, zoom) {
    const dw = W * zoom, dh = H * zoom;
    c.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function paintFrame(c, composed, W, H, local, next, caption, subMode) {
    const zoom = 1 + 0.06 * local;
    c.fillStyle = '#0B0C0E'; c.fillRect(0, 0, W, H);
    drawZoom(c, composed, W, H, zoom);
    if (next && local > 0.8) {
      c.save(); c.globalAlpha = (local - 0.8) / 0.2;
      drawZoom(c, next, W, H, 1);
      c.restore();
    }
    if (subMode !== '0' && caption) drawCaption(c, caption, W, H, subMode === '2' ? 'label' : 'reel');
  }

  async function record() {
    if (state.recording) return;
    const bar = $('#recBar'), status = $('#recStatus');
    const frames = await collectFrames();
    if (!frames.length) { window.CS_APP.toast('카드뉴스나 사진을 먼저 넣어 주세요'); return; }
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      status.textContent = '이 브라우저는 영상 녹화를 지원하지 않아요. 아이폰 사파리는 화면 녹화로 저장해 주세요.';
      return;
    }
    const res = parseInt($('#vidRes').value, 10) || 720;
    const W = res, H = Math.round(res * 16 / 9);
    const per = (parseFloat($('#vidSec').value) || 2.5) * 1000;
    const subMode = ($('#vidSub') && $('#vidSub').value) || '1';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const canvasStream = cv.captureStream(30);
    const sfx = ($('#vidSfx') && $('#vidSfx').value) || 'none';
    const ttsOn = ($('#vidTts') && $('#vidTts').value) === '1';
    let audio = null;
    if (sfx !== 'none' || ttsOn) {
      audio = startAudio();
      if (!audio) window.CS_APP.toast('이 브라우저에서 오디오를 만들 수 없어 무음으로 진행해요');
    }
    const stream = new MediaStream();
    canvasStream.getVideoTracks().forEach(t => stream.addTrack(t));
    if (audio && sfx !== 'none' && audio.track) stream.addTrack(audio.track);
    const mime = pickMime(!!(audio && sfx !== 'none'));
    let rec;
    try {
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: Math.round(W * H * 4.5) } : { videoBitsPerSecond: Math.round(W * H * 4.5) });
    } catch (e) {
      status.textContent = '녹화를 시작할 수 없어요: ' + e.message;
      return;
    }
    state.recording = true;
    $('#btnRecord').disabled = true; $('#btnStop').disabled = false;
    status.textContent = '녹화 중… ' + frames.length + '컷 · 약 ' + Math.round(frames.length * per / 1000) + '초';
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      state.recording = false;
      $('#btnRecord').disabled = false; $('#btnStop').disabled = true;
      const type = rec.mimeType || mime || 'video/webm';
      const blob = new Blob(chunks, { type });
      lastBlob = blob;
      if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
      state.videoUrl = URL.createObjectURL(blob);
      state.videoExt = type.includes('mp4') ? 'mp4' : 'webm';
      const stage = $('#videoStage');
      stage.innerHTML = '<video controls autoplay loop muted playsinline src="' + state.videoUrl + '"></video>';
      const a = $('#btnDownloadVideo');
      a.href = state.videoUrl;
      a.download = 'chan-clip-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.' + state.videoExt;
      a.style.pointerEvents = 'auto'; a.style.opacity = '1';
      a.textContent = '영상 저장 (' + (blob.size / 1024 / 1024).toFixed(1) + 'MB)';
      $('#btnShareVideo').disabled = false;
      bar.style.width = '100%';
      stopTTS();
      try { if (audio && audio.ctx) audio.ctx.close(); } catch (e) {}
      const elapsed = (performance.now() - (state.startedAt || performance.now())) / 1000;
      state.lastElapsed = elapsed;
      status.textContent = '완성! ' + state.videoExt.toUpperCase() + ' · ' + Math.round(blob.size / 1024) + 'KB · 녹화 ' + elapsed.toFixed(1) + '초 · 미리보기에서 확인하세요';
      // 저장된 파일 길이 검증
      try {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.src = state.videoUrl;
        probe.onloadedmetadata = () => {
          const d = probe.duration;
          state.lastDuration = d;
          if (isFinite(d) && d > 0 && d < elapsed * 0.8) {
            status.innerHTML = '완성! ' + state.videoExt.toUpperCase() + ' · ' + Math.round(blob.size / 1024) + 'KB · <b style="color:var(--red)">파일이 ' + d.toFixed(1) + '초로 짧게 저장됐어요 — 형식을 WebM으로 바꿔 한 번 더 만들어 주세요</b>';
          }
        };
      } catch (e) {}
    };
    rec.start(120);
    state.rec = rec;
    state.startedAt = performance.now();
    // 효과음 예약 (컷 전환마다)
    if (audio && sfx !== 'none') {
      const t0 = audio.ctx.currentTime + 0.08;
      frames.forEach((f, i) => {
        if (i === 0) return;
        const at = t0 + (i * per) / 1000;
        try {
          if (sfx === 'pop') sfxPop(audio, at);
          else if (sfx === 'tok') sfxTok(audio, at);
          else if (sfx === 'ppyak') sfxPpyak(audio, at);
          else if (sfx === 'sweep') sfxSweep(audio, at);
        } catch (e) {}
      });
    }
    // 읽어주기: 컷마다 자막을 소리로 (파일에는 담기지 않는 미리보기)
    if (ttsOn) {
      frames.forEach((f, i) => {
        if (!f.caption) return;
        setTimeout(() => { if (state.recording) speak(f.caption); }, i * per);
      });
    }
    const composed = frames.map(f => composeFrame(f, W, H));
    const segs = frames.map(f => captionSegments(f.caption));
    const t0 = performance.now();
    const total = frames.length * per;
    function step() {
      if (!state.recording) return;
      const t = performance.now() - t0;
      if (t >= total) {
        const li = composed.length - 1;
        const ls = segs[li] || [];
        paintFrame(c, composed[li], W, H, 1, null, ls[ls.length - 1] || '', subMode);
        try { rec.stop(); } catch (e) {}
        stream.getTracks().forEach(tr => { try { tr.stop(); } catch (e) {} });
        return;
      }
      const idx = Math.min(frames.length - 1, Math.floor(t / per));
      const local = (t - idx * per) / per;
      const seg = segs[idx] || [];
      const cur = seg.length ? seg[Math.min(seg.length - 1, Math.floor(local * seg.length))] : '';
      paintFrame(c, composed[idx], W, H, local, idx + 1 < composed.length ? composed[idx + 1] : null, cur, subMode);
      bar.style.width = Math.min(99, t / total * 100) + '%';
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ── 사진 업로드 ── */
  function handlePhotos(files) {
    state.photos = [];
    const list = Array.from(files || []).slice(0, 10);
    let left = list.length;
    const caps = $('#photoCaptions').value.split('\n');
    list.forEach((f, i) => {
      const img = new Image();
      const url = URL.createObjectURL(f);
      img.onload = () => {
        state.photos[i] = { img, caption: (caps[i] || '').trim() };
        left--;
        if (left === 0) {
          state.photos = state.photos.filter(Boolean);
          const th = $('#photoThumbs');
          th.innerHTML = state.photos.map(p => `<img src="${p.img.src}" alt="">`).join('');
          $('#videoStage').innerHTML = '<div class="ph">사진 ' + state.photos.length + '장 준비됨<br>클립 생성을 눌러 주세요</div>';
          window.CS_APP.toast('사진 ' + state.photos.length + '장을 불러왔어요');
        }
      };
      img.onerror = () => { left--; };
      img.src = url;
    });
    if (!list.length) $('#photoThumbs').innerHTML = '';
  }

  /* ── 소스 연동 ── */
  function setSource(title, body, topic, keyword) {
    $('#sTitle').value = title || '';
    $('#sBody').value = body || '';
    state.kicker = (keyword || '').trim();
    // 유형 추정으로 스타일 추천
    const guess = /러닝|운동|F45|하이록스|스트레칭/.test((title || '') + (body || '')) ? 'neon'
      : /카페|빵|베이커리|디저트/.test((title || '') + (body || '')) ? 'espresso'
      : /맛집|국물|양꼬치|식당|파스타/.test((title || '') + (body || '')) ? 'cream'
      : /지원금|할인|세액|제도|공휴일|신청/.test((title || '') + (body || '')) ? 'fintech' : 'white';
    state.style = guess;
    try {
      $$('.style-opt').forEach(x => x.classList.toggle('on', x.dataset.style === guess));
      const st = STYLES[guess];
      if (st) $('#sTopic').value = st.topic;
    } catch (e) {}
    // 넘겨받은 푸터 주제(INFO·RUN·FOOD·LIFE …)는 스타일 기본값보다 우선해요
    if (topic) { state.topic = String(topic).toUpperCase(); $('#sTopic').value = state.topic; }
  }

  /* ── 초기화 ── */
  function init() {
    renderThumbs();
    /* 저장 버튼 글자·힌트를 기기에 맞춰 바꿔요 */
    try {
      const all = $('#btnSaveAll');
      if (all) all.textContent = useShareSheet ? '전체 사진 저장' : '전체 PNG 저장';
      const hint = $('#slideSaveHint');
      if (hint) hint.textContent = useShareSheet
        ? '카드의 [사진 저장]을 누르면 공유 시트가 열려요 — 거기서 ‘이미지 저장’(여러 장은 ‘N개 이미지 저장’)을 누르면 아이폰 사진 앨범에 바로 들어가요.'
        : 'PNG 파일로 내려받아요. 폰에서 사진 앨범에 넣으려면 공유 시트가 열리는 브라우저(사파리·크롬)로 열어 주세요.';
    } catch (e) {}
    $('#btnBuildCards').addEventListener('click', () => {
      if (!$('#sTitle').value.trim() && !$('#sBody').value.trim()) { window.CS_APP.toast('제목이나 본문을 먼저 넣어 주세요'); return; }
      ensureFonts().then(() => {
        buildAndPaint();
        window.CS_APP.toast('카드뉴스 ' + state.slides.length + '장을 만들었어요');
        $('#slides').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    $('#btnSaveAll').addEventListener('click', saveAllCards);
    $('#btnCardsToVideo').addEventListener('click', () => {
      $('#vidSrcTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.vsrc === 'cards'));
      $('#vidPhotos').classList.add('hidden');
      if (window.CS_APP && window.CS_APP.setWriteView) window.CS_APP.setWriteView('clip');
      setTimeout(() => $('#btnRecord').scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      window.CS_APP.toast('클립 생성 버튼을 눌러 주세요');
    });
    $('#vidSrcTabs').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $('#vidSrcTabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('#vidPhotos').classList.toggle('hidden', b.dataset.vsrc !== 'photos');
    });
    $('#fontSel').addEventListener('change', e => {
      state.font = e.target.value;
      ensureFonts().then(() => { if (state.slides.length) paint(); window.CS_APP.toast('글씨체를 바꿨어요'); });
    });
    $('#bgSel').addEventListener('change', e => {
      const v = e.target.value;
      $('#bgPhotoDrop').style.display = v === 'photo' ? 'block' : 'none';
      if (v === 'theme') state.bg = { kind: 'theme' };
      else if (v === 'photo') { state.bg = state.bg.kind === 'photo' ? state.bg : { kind: 'photo', img: null }; }
      else state.bg = { kind: 'preset', id: v };
      if (state.slides.length && (v !== 'photo' || state.bg.img)) paint();
    });
    $('#bgPhoto').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => {
        state.bg = { kind: 'photo', img };
        if (state.slides.length) paint();
        window.CS_APP.toast('배경 사진을 깔았어요');
      };
      img.src = URL.createObjectURL(f);
    });
    $('#photoInput').addEventListener('change', e => handlePhotos(e.target.files));
    $('#photoCaptions').addEventListener('input', () => {
      const caps = $('#photoCaptions').value.split('\n');
      state.photos.forEach((p, i) => { p.caption = (caps[i] || '').trim(); });
    });
    $('#btnRecord').addEventListener('click', record);
    $('#btnStop').addEventListener('click', () => {
      state.recording = false;
      stopTTS();
      try { if (state.rec && state.rec.state !== 'inactive') state.rec.stop(); } catch (e) {}
      $('#recStatus').textContent = '녹화를 멈췄어요. 만든 데까지 저장됩니다.';
    });
    $('#btnShareVideo').addEventListener('click', async () => {
      if (!lastBlob) return;
      const file = new File([lastBlob], 'chan-clip.' + state.videoExt, { type: lastBlob.type });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: '챈카이브 클립' });
        else window.CS_APP.toast('이 브라우저는 공유를 지원하지 않아요. 영상 저장을 눌러 주세요');
      } catch (e) { /* 취소 */ }
    });
    window.CS_STUDIO_STATE = { get slides() { return state.slides.length; }, get videoUrl() { return state.videoUrl; }, get videoSize() { return lastBlob ? lastBlob.size : 0; }, get built() { return state.built; }, state, STYLES };
  }

  return { init, setSource, buildAndPaint, state, STYLES, _record: record };
})();
