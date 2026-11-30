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
    return { lines: l.slice(0, maxLines), size: minSize };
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

  /* ── 스타일 정의 ── */
  const STYLES = {
    cream: {
      name: '크림 페이퍼 매거진', desc: '맛집 · 카페 · 푸드', topic: 'FOOD',
      bg: '#F7F2E8', ink: '#241F19', sub: '#6B6154', accent: '#C0603A', frame: '#E4D8C4', serif: true,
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
        const b = fit(c, s.body, SZ - 200, 9, 40, 30, 500, false);
        c.fillStyle = '#3F3931'; c.font = font(500, b.size, false);
        drawLines(c, b.lines, 96, top, b.size * 1.78);
        c.fillStyle = this.accent; c.font = font(700, 28, true); c.textAlign = 'left';
        c.fillText('챈카이브', 96, SZ - 96);
        c.fillStyle = this.sub; c.font = font(600, 24, false); c.textAlign = 'right';
        c.fillText(i + ' / ' + (total - 1), SZ - 96, SZ - 96);
      }
    },
    espresso: {
      name: '에스프레소 다크 보드', desc: '베이커리 · 감성', topic: 'BAKERY',
      bg: '#1B110D', ink: '#F4E7D4', sub: '#C4A886', accent: '#D9A05B', frame: '#4A3226', serif: true,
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
        const b = fit(c, s.body, SZ - 200, 9, 40, 30, 500, false);
        c.fillStyle = '#EBDFCD'; c.font = font(500, b.size, false);
        drawLines(c, b.lines, 96, top, b.size * 1.78);
        c.fillStyle = this.sub; c.font = font(600, 24, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 96, SZ - 96);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 96, SZ - 96);
      }
    },
    neon: {
      name: '러닝 네온 스포츠', desc: '운동 · 러닝 · F45', topic: 'RUN',
      bg: '#080B0E', ink: '#FFFFFF', sub: '#A8B3BE', accent: '#C8FF3D', frame: '#1B2229', serif: false,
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
        const b = fit(c, s.body, SZ - 200, 9, 40, 30, 500, false);
        c.fillStyle = '#DCE3EA'; c.font = font(500, b.size, false);
        drawLines(c, b.lines, 96, top, b.size * 1.76);
        c.fillStyle = this.sub; c.font = font(700, 24, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 96, SZ - 96);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 96, SZ - 96);
      }
    },
    white: {
      name: '스튜디오 미니멀 화이트', desc: '가전 · 생활템 · 비교', topic: 'HOME',
      bg: '#FFFFFF', ink: '#101216', sub: '#6A7077', accent: '#101216', frame: '#E9EBEF', serif: false,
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
        const b = fit(c, s.body, SZ - 216, 9, 39, 29, 500, false);
        c.fillStyle = '#4B5058'; c.font = font(500, b.size, false);
        drawLines(c, b.lines, 108, top, b.size * 1.8);
        c.fillStyle = '#9AA0A8'; c.font = font(600, 23, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 108, SZ - 108);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 108, SZ - 108);
      }
    },
    fintech: {
      name: '핀테크 클린 블루', desc: '생활정보 · 절약 · 지원금', topic: 'INFO',
      bg: '#EEF4FF', ink: '#0F172A', sub: '#5A6B85', accent: '#2E6BE6', frame: '#DCE7FB', serif: false,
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
        const b = fit(c, s.body, SZ - 236, 9, 39, 29, 500, false);
        c.fillStyle = '#41536E'; c.font = font(500, b.size, false);
        drawLines(c, b.lines, 112, top, b.size * 1.8);
        c.fillStyle = '#8397B4'; c.font = font(600, 23, false); c.textAlign = 'left';
        c.fillText('CHAN ARCHIVE / ' + state.topic, 112, SZ - 124);
        c.textAlign = 'right'; c.fillText(i + ' / ' + (total - 1), SZ - 112, SZ - 124);
      }
    },
    label: {
      name: '파스텔 라벨 박스', desc: '감성 · 일상 · 정보', topic: 'DAILY',
      bg: '#FCE7ED', ink: '#3A2A30', sub: '#6B5560', accent: '#E06A8B', frame: '#F3CBD6', serif: false,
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
        const b = fit(c, s.body, SZ - 200, 9, 39, 29, 500, false);
        c.fillStyle = '#4A3740'; c.font = font(500, b.size, false); c.textAlign = 'left';
        drawLines(c, b.lines, 100, top, b.size * 1.8);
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
    if (/^[#•\-📍🕒📞💰⭐]/.test(line)) return false;
    if (/[.?!]$/.test(line)) return false;
    if (/(요|다|죠|네|까|군요)$/.test(line) && !/(·|기준|후기|정보|정리)$/.test(line)) return false;
    if (blockLen > 1 && line.length <= 20) return true;
    return /(·|위치|메뉴|가격|후기|정리|정보|비교|기준|방법|혜택|신청|주의|마무리|팁|코스|동선|스펙|관리|세탁|전기|대상|금액|조건|추천|준비)/.test(line);
  }

  function cutSentence(s, max) {
    s = stripEmoji(s);
    if (s.length <= max) return s;
    const slice = s.slice(0, max);
    const i = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('?'), slice.lastIndexOf('!'));
    if (i > max * 0.45) return slice.slice(0, i + 1);
    return slice.replace(/\s+\S*$/, '') + '…';
  }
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
      if (b.length >= 2 && looksHeading(b[0], b.length)) {
        sections.push({ heading: stripEmoji(b[0]).slice(0, 30), body: b.slice(1).join(' ') });
      } else if (!intro) {
        intro = b.join(' ');
      } else if (sections.length) {
        sections[sections.length - 1].body += ' ' + b.join(' ');
      } else {
        intro += ' ' + b.join(' ');
      }
    });

    if (!sections.length) {
      const sents = sentenceSplit(intro || body || '');
      const n = Math.max(1, count - 1);
      const per = Math.ceil(sents.length / n);
      for (let i = 0; i < n; i++) {
        const chunk = sents.slice(i * per, (i + 1) * per);
        if (!chunk.length) break;
        sections.push({ heading: i === 0 ? '핵심' : '이어서', body: chunk.join(' ') });
      }
      intro = sents.slice(0, 1).join(' ') || intro;
    }

    const need = Math.max(1, count - 1);
    while (sections.length > need) {
      let idx = 1;
      for (let i = 1; i < sections.length - 1; i++) {
        if (sections[i].body.length < sections[idx].body.length) idx = i;
      }
      if (sections.length < 3) idx = sections.length - 1;
      const sec = sections[idx];
      const prev = sections[Math.max(0, idx - 1)];
      if (prev && prev !== sec) {
        prev.body += '\n' + sec.heading + ' — ' + sec.body;
        sections.splice(idx, 1);
      } else break;
    }
    while (sections.length < need && sections.length < 6) {
      let bi = 0, max = 0;
      sections.forEach((s, i) => { if (s.body.length > max) { max = s.body.length; bi = i; } });
      const s = sections[bi];
      const parts = sentenceSplit(s.body);
      if (parts.length < 2) break;
      const half = Math.ceil(parts.length / 2);
      sections.splice(bi, 1, { heading: s.heading, body: parts.slice(0, half).join(' ') }, { heading: s.heading + ' 이어서', body: parts.slice(half).join(' ') });
    }

    const titleTxt = cutSentence(title || '', 60) || '제목을 넣어 주세요';
    const introTxt = cutSentence(intro, 96);
    const slides = [{ kind: 'cover', kicker: stripEmoji(state.kicker || state.topic), title: titleTxt, sub: introTxt && introTxt !== titleTxt ? introTxt : '' }];
    sections.slice(0, need).forEach(s => {
      const cleanBody = s.body.replace(/https?:\/\/\S+/g, '').replace(/#\S+/g, '').replace(/\s{2,}/g, ' ').trim();
      slides.push({ kind: 'content', heading: stripEmoji(s.heading).slice(0, 30), body: cutSentence(cleanBody, 190) });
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
    const base = STYLES[state.style] || STYLES.cream;
    const bg = state.bg || { kind: 'theme' };
    let st = base;
    const custom = bg.kind !== 'theme';
    if (custom) {
      st = Object.create(base);
      st.bg = 'rgba(0,0,0,0)';
      st.frame = bg.dark || bg.kind === 'photo' ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.08)';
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

  function paint() {
    const box = $('#slides');
    box.innerHTML = '';
    state.slides.forEach((s, i) => {
      const cv = renderSlide(s, i, state.slides.length);
      const card = document.createElement('div');
      card.className = 'slide-card';
      card.appendChild(cv);
      const info = document.createElement('div');
      info.className = 'slide-info';
      info.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')} / ${state.slides.length}</span>`;
      const dl = document.createElement('button');
      dl.className = 'btn xs ghost'; dl.textContent = 'PNG';
      dl.addEventListener('click', () => downloadCanvas(cv, i));
      info.appendChild(dl);
      card.appendChild(info);

      const edit = document.createElement('div');
      edit.className = 'slide-edit';
      if (s.kind === 'cover') {
        edit.innerHTML = `<input data-f="title" value="${escAttr(s.title)}" placeholder="표지 제목">
          <textarea data-f="sub" placeholder="표지 부제">${escHtml(s.sub)}</textarea>`;
      } else {
        edit.innerHTML = `<input data-f="heading" value="${escAttr(s.heading)}" placeholder="소제목">
          <textarea data-f="body" placeholder="내용">${escHtml(s.body)}</textarea>`;
      }
      edit.addEventListener('input', e => {
        const f = e.target.dataset.f; if (!f) return;
        s[f] = e.target.value;
        const ncv = renderSlide(s, i, state.slides.length);
        const ctx2 = cv.getContext('2d');
        ctx2.clearRect(0, 0, SZ, SZ);
        ctx2.drawImage(ncv, 0, 0);
      });
      card.appendChild(edit);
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
  function downloadCanvas(cv, i) {
    cv.toBlob(blob => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName(i);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      window.CS_APP.toast('PNG 저장 · ' + fileName(i));
    }, 'image/png');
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
    if (topic) { $('#sTopic').value = topic; state.topic = topic; }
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
  }

  /* ── 초기화 ── */
  function init() {
    renderThumbs();
    $('#btnBuildCards').addEventListener('click', () => {
      if (!$('#sTitle').value.trim() && !$('#sBody').value.trim()) { window.CS_APP.toast('제목이나 본문을 먼저 넣어 주세요'); return; }
      ensureFonts().then(() => {
        buildAndPaint();
        window.CS_APP.toast('카드뉴스 ' + state.slides.length + '장을 만들었어요');
        $('#slides').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    $('#btnSaveAll').addEventListener('click', () => {
      const canvases = $$('#slides canvas');
      if (!canvases.length) { window.CS_APP.toast('먼저 카드뉴스를 만들어 주세요'); return; }
      canvases.forEach((cv, i) => setTimeout(() => downloadCanvas(cv, i), i * 420));
      window.CS_APP.toast('PNG ' + canvases.length + '장을 저장할게요');
    });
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
