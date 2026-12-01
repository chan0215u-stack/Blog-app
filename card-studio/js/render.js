/* card-studio — render.js
   1080 × 1080 카드 렌더러. 화면 미리보기·썸네일·PNG 내보내기가 모두 이 함수 하나를 쓴다.
   원칙: 겹치지 않는다(블록을 위에서 아래로 쌓고, 넘치면 글자를 줄이고 자른다). */
(function (global) {
  'use strict';

  var W = 1080, H = 1080;
  var INK = '#232019', INK_SOFT = '#4B4438', PAPER = '#FAF8F3';

  var F = {
    batang: '"Gowun Batang", "AppleMyungjo", "Nanum Myeongjo", serif',
    serif: '"Noto Serif KR", "AppleMyungjo", serif',
    dodum: '"Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    sans: '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    hand: '"Gaegu", "Nanum Pen Script", "Segoe Script", cursive',
    num: '"Inter", "Helvetica Neue", Arial, sans-serif'
  };

  var TEMPLATES = [
    { id: 'note', name: '노트 · 펜선', desc: '미색 종이에 얇은 검정 펜선. 기본' },
    { id: 'magazine', name: '매거진', desc: '헤어라인과 명조. 킨포크 느낌' },
    { id: 'fintech', name: '클린 숫자', desc: '흰 바탕에 굵은 숫자 하나' },
    { id: 'photo', name: '사진 풀블리드', desc: '사진 위에 큰 흰 글씨' }
  ];

  /* ───────── 기본 유틸 ───────── */

  function pad(n) { n = String(n || 1); return n.length < 2 ? '0' + n : n; }

  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function font(size, weight, family) {
    return (weight ? weight + ' ' : '') + Math.round(size) + 'px ' + family;
  }

  var grain = null;
  function paperTexture() {
    if (grain) return grain;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    var r = rng(20261201);
    for (var i = 0; i < 6400; i++) {
      var a = 0.014 + r() * 0.05;
      g.fillStyle = 'rgba(104,92,64,' + a.toFixed(3) + ')';
      g.fillRect(r() * W, r() * H, 1.3, 1.3);
    }
    for (var j = 0; j < 90; j++) {
      var x = r() * W, y = r() * H, len = 20 + r() * 90;
      g.strokeStyle = 'rgba(120,106,78,' + (0.02 + r() * 0.035).toFixed(3) + ')';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len * (r() - 0.5), y + len * (r() - 0.5) * 0.3);
      g.stroke();
    }
    grain = c;
    return c;
  }

  /* ───────── 손그림 펜선 ───────── */

  function strokeSketch(ctx, pts, o) {
    o = o || {};
    var jit = o.jit == null ? 1.2 : o.jit;
    var r = o.rnd || rng(7);
    var passes = o.passes == null ? 2 : o.passes;
    var width = o.width == null ? 2.2 : o.width;
    var alpha = o.alpha == null ? 0.9 : o.alpha;
    var list = o.close ? pts.concat([pts[0]]) : pts;

    for (var p = 0; p < passes; p++) {
      ctx.beginPath();
      var first = true;
      for (var i = 0; i < list.length - 1; i++) {
        var a = list[i], b = list[i + 1];
        var d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        var n = Math.max(1, Math.round(d / 32));
        for (var k = (i === 0 ? 0 : 1); k <= n; k++) {
          var t = k / n;
          var x = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * jit;
          var y = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * jit;
          if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
        }
      }
      ctx.globalAlpha = alpha * (p ? 0.45 : 1);
      ctx.lineWidth = width * (p ? 0.72 : 1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = o.color || INK;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function sketchCircle(ctx, cx, cy, rx, ry, o) {
    o = o || {};
    var r = o.rnd || rng(11);
    var pts = [];
    var n = 40;
    var a0 = -0.55, a1 = Math.PI * 2 - 0.12;
    for (var i = 0; i <= n; i++) {
      var a = a0 + (a1 - a0) * (i / n);
      var wob = 1 + (r() - 0.5) * 0.045;
      pts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
    }
    strokeSketch(ctx, pts, o);
  }

  var DOODLES = {
    house: [
      [[12, 48], [50, 14], [88, 48]],
      [[22, 46], [22, 88], [78, 88], [78, 46]],
      [[43, 88], [43, 63], [58, 63], [58, 88]],
      [[72, 26], [72, 12], [80, 12], [80, 22]]
    ],
    key: [
      [[50, 50], [88, 50]],
      [[70, 50], [70, 66]],
      [[80, 50], [80, 62]]
    ],
    star: [[[50, 10], [62, 40], [94, 44], [70, 64], [77, 92], [50, 76], [23, 92], [30, 64], [6, 44], [38, 40]]],
    check: [[[14, 52], [40, 80], [88, 20]]],
    arrow: [[[14, 76], [50, 40], [88, 30]], [[72, 18], [90, 29], [78, 46]]],
    heart: [
      [[50, 86], [16, 52], [8, 34], [20, 16], [36, 18], [50, 34], [64, 18], [80, 16], [92, 34], [84, 52], [50, 86]]
    ],
    pin: [
      [[50, 86], [34, 56], [24, 38], [34, 18], [50, 12], [66, 18], [76, 38], [66, 56], [50, 86]]
    ],
    book: [
      [[14, 26], [50, 34], [86, 26], [86, 76], [50, 84], [14, 76], [14, 26]],
      [[50, 34], [50, 84]]
    ],
    coin: [
      [[50, 18], [70, 26], [82, 50], [70, 74], [50, 82], [30, 74], [18, 50], [30, 26], [50, 18]]
    ],
    bulb: [
      [[50, 12], [72, 26], [74, 48], [58, 66], [58, 76], [42, 76], [42, 66], [26, 48], [28, 26], [50, 12]],
      [[42, 84], [58, 84]],
      [[44, 24], [44, 44]]
    ]
  };

  var DOODLE_KEYS = ['none', 'house', 'key', 'star', 'check', 'arrow', 'heart', 'pin', 'book', 'coin', 'bulb'];

  function drawDoodle(ctx, name, x, y, size, seed) {
    if (!name || name === 'none') return;
    var paths = DOODLES[name];
    if (!paths) return;
    var k = size / 100;
    var r = rng((seed || 1) * 97 + 13);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    paths.forEach(function (pts) {
      var closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
      strokeSketch(ctx, pts, { rnd: r, jit: 1.7 / k, width: 2.5 / k, alpha: 0.7, close: closed });
    });
    if (name === 'key') {
      ctx.beginPath();
      ctx.arc(30, 50, 18, 0, Math.PI * 2);
      ctx.lineWidth = 2.2 / k;
      ctx.strokeStyle = INK;
      ctx.globalAlpha = 0.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (name === 'coin') {
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.72;
      ctx.font = font(38, '700', F.hand);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('₩', 50, 52);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ───────── 텍스트 ───────── */

  var CLOSE = '.,!?·:;)]}”’…%';
  var OPEN = '([{“‘';

  function wrapText(ctx, text, maxW) {
    var out = [];
    String(text == null ? '' : text).split('\n').forEach(function (raw) {
      var para = raw.replace(/\s+$/, '');
      if (!para) { out.push(''); return; }
      var line = '';
      for (var i = 0; i < para.length; i++) {
        var ch = para.charAt(i);
        if (!line) { line = ch; continue; }
        var t = line + ch;
        if (ctx.measureText(t).width <= maxW) { line = t; continue; }
        if (CLOSE.indexOf(ch) >= 0) { line = t; continue; }
        if (OPEN.indexOf(line.charAt(line.length - 1)) >= 0 && line.length > 1) { line = t; continue; }
        var sp = line.lastIndexOf(' ');
        if (sp > 0 && sp > line.length * 0.45 && line.length - sp < 26) {
          out.push(line.slice(0, sp));
          line = line.slice(sp + 1) + ch;
        } else {
          out.push(line);
          line = ch;
        }
      }
      out.push(line);
    });
    return out;
  }

  function fitBlock(ctx, text, maxW, maxH, sizes, lineH, weight, family) {
    var res = null;
    for (var i = 0; i < sizes.length; i++) {
      var s = sizes[i];
      ctx.font = font(s, weight, family);
      var lines = wrapText(ctx, text, maxW);
      var lh = s * lineH;
      res = { size: s, lines: lines, lh: lh, h: lines.length * lh, weight: weight, family: family, lineH: lineH };
      if (res.h <= maxH) return res;
    }
    return res;
  }

  function clipFit(fit, maxL) {
    if (!fit || !fit.lines || fit.lines.length <= maxL) return fit;
    var lines = fit.lines.slice(0, maxL);
    var last = lines[maxL - 1].replace(/\s+$/, '');
    lines[maxL - 1] = (last.length > 6 ? last.slice(0, last.length - 1) : last) + '…';
    fit.lines = lines;
    fit.h = maxL * fit.lh;
    return fit;
  }

  function drawFit(ctx, fit, x, y, color) {
    if (!fit || !fit.lines || !fit.lines.length) return y;
    ctx.font = font(fit.size, fit.weight, fit.family);
    ctx.fillStyle = color || INK;
    ctx.textAlign = 'left';
    var yy = y;
    for (var i = 0; i < fit.lines.length; i++) {
      if (fit.lines[i]) ctx.fillText(fit.lines[i], x, yy);
      yy += fit.lh;
    }
    return yy;
  }

  function drawTracked(ctx, text, x, y, size, weight, family, track, color, align) {
    if (!text) return 0;
    ctx.font = font(size, weight, family);
    ctx.fillStyle = color || INK;
    var chars = String(text).split('');
    var widths = chars.map(function (c) { return ctx.measureText(c).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + track * (chars.length - 1);
    var xx = align === 'right' ? x - total : (align === 'center' ? x - total / 2 : x);
    ctx.textAlign = 'left';
    for (var i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], xx, y);
      xx += widths[i] + track;
    }
    return total;
  }

  /* 숫자 한 덩어리(숫자 + 단위)의 폭·높이 계산 */
  function measureNum(ctx, num, unit, maxW, base, weight, family, unitFamily, unitRatio) {
    var ns = base;
    ctx.font = font(ns, weight, family);
    var nw = ctx.measureText(num).width;
    var us = Math.round(ns * unitRatio);
    var uw = 0;
    if (unit) { ctx.font = font(us, '400', unitFamily); uw = ctx.measureText(unit).width; }
    var total = nw + (unit ? Math.round(ns * 0.22) + uw : 0);
    if (total > maxW) {
      var k = maxW / total;
      ns = Math.round(ns * k);
      ctx.font = font(ns, weight, family);
      nw = ctx.measureText(num).width;
      us = Math.max(20, Math.round(us * k));
    }
    return { size: ns, width: nw, unitSize: us, unitWidth: uw, gap: Math.round(ns * 0.22), totalHeight: ns * 1.06 };
  }

  /* ───────── 1. 노트 · 펜선 ───────── */

  function renderNote(ctx, c, m) {
    var M = 96, CW = W - M * 2;
    var r = rng(1000 + m.index * 13);

    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(paperTexture(), 0, 0, W, H);

    strokeSketch(ctx, [[46, 58], [1032, 50], [1026, 1032], [52, 1026]],
      { close: true, rnd: r, jit: 1.0, width: 1.6, alpha: 0.34 });

    drawTracked(ctx, 'no.' + pad(m.index), M, 124, 30, '400', F.hand, 1.2, 'rgba(35,32,25,.5)');
    if (m.date) drawTracked(ctx, m.date, W - M, 130, 26, '400', F.hand, 1.2, 'rgba(35,32,25,.32)', 'right');

    var hasDoodle = c.doodle && c.doodle !== 'none';
    if (hasDoodle) drawDoodle(ctx, c.doodle, W - M - 124, 138, 124, m.index * 5 + 1);

    var y = 196;
    if (c.eyebrow) {
      drawTracked(ctx, c.eyebrow, M, y, 30, '400', F.hand, 1.4, 'rgba(35,32,25,.55)');
      y += 50;
    }

    var tf = fitBlock(ctx, c.title || '', CW, 336, [96, 90, 84, 78, 72, 66, 60, 54], 1.3, '700', F.batang);
    clipFit(tf, 3);
    if (tf.lines.join('')) drawFit(ctx, tf, M, y, INK);
    var tb = y + tf.h;

    var uw = Math.min(CW * 0.6, 540);
    strokeSketch(ctx, [[M - 2, tb + 34], [M + uw * 0.5, tb + 27], [M + uw, tb + 35]],
      { rnd: r, jit: 1.7, width: 2.6, alpha: 0.58 });

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footY = H - 196;
    var contentTop = tb + 100;

    /* 밀도(d)를 낮춰 가며 숫자·표·본문이 겹치지 않는 조합을 찾는다 */
    var d = 1, plan = null;
    for (var step = 0; step < 7; step++) {
      var ns = Math.max(78, Math.round(126 * d));
      var rowH = Math.max(58, Math.round(72 * d));
      var tableH = rows.length * rowH;
      var tableY = footY - tableH;
      var innerBot = rows.length ? tableY - 46 : footY;
      var num = null;
      if (c.num) num = measureNum(ctx, c.num, c.unit, CW * 0.72, ns, '700', F.batang, F.dodum, 0.3);
      var numH = num ? num.totalHeight + 34 : 0;
      var bodyTop = contentTop + numH;
      var avail = innerBot - bodyTop;
      plan = { num: num, rowH: rowH, tableY: tableY, tableH: tableH, bodyTop: bodyTop, avail: avail };
      if (!c.body || avail >= 96 || step === 6) break;
      d -= 0.07;
    }

    /* 표가 없고 숫자가 있으면 숫자+본문을 아래쪽에 묶어 둔다(페이지가 비어 보이지 않게) */
    if (!rows.length && c.num && c.body && plan.num) {
      var probe = fitBlock(ctx, c.body, CW, 210, [36, 34, 32, 30, 28, 26], 1.9, '400', F.dodum);
      clipFit(probe, 3);
      var blockH = plan.num.totalHeight + 40 + probe.h;
      var blockTop = Math.max(contentTop, footY - blockH);
      plan.numTop = blockTop;
      plan.bodyTop = blockTop + plan.num.totalHeight + 40;
      plan.avail = footY - plan.bodyTop;
    }

    if (c.num && plan.num) {
      var ny = plan.numTop == null ? contentTop : plan.numTop;
      sketchCircle(ctx, M + plan.num.width / 2, ny + plan.num.size * 0.5,
        plan.num.width / 2 + 30, plan.num.size * 0.54,
        { rnd: r, jit: 2.4, width: 2.6, alpha: 0.42 });
      ctx.font = font(plan.num.size, '700', F.batang);
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, ny);
      if (c.unit) {
        ctx.font = font(plan.num.unitSize, '400', F.dodum);
        ctx.fillStyle = 'rgba(35,32,25,.58)';
        ctx.fillText(c.unit, M + plan.num.width + plan.num.gap, ny + plan.num.size * 0.55);
      }
    }

    if (c.body && plan.avail >= 52) {
      var bf = fitBlock(ctx, c.body, CW, plan.avail, [37, 35, 33, 31, 29, 27, 25], 1.9, '400', F.dodum);
      var maxL = Math.max(1, Math.floor(plan.avail / bf.lh));
      clipFit(bf, rows.length ? Math.min(maxL, 3) : maxL);
      if (bf.h <= plan.avail + 1) drawFit(ctx, bf, M, plan.bodyTop, INK_SOFT);
    }

    if (rows.length) drawNoteTable(ctx, rows, M, plan.tableY, CW, plan.rowH, r);

    strokeSketch(ctx, [[M, H - 168], [M + 112, H - 172]], { rnd: r, jit: 1.1, width: 2, alpha: 0.42 });
    if (m.brand) drawTracked(ctx, m.brand, M, H - 142, 32, '400', F.hand, 1.0, 'rgba(35,32,25,.68)');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 136, 26, '400', F.hand, 1.0, 'rgba(35,32,25,.33)', 'right');
  }

  function drawNoteTable(ctx, rows, x, y, w, rowH, r) {
    rows.forEach(function (row, i) {
      var ry = y + i * rowH + (rowH - 32) / 2;
      strokeSketch(ctx, [[x, ry], [x + 28, ry - 2], [x + 30, ry + 30], [x + 1, ry + 31]],
        { close: true, rnd: r, jit: 0.9, width: 1.7, alpha: 0.45 });
      strokeSketch(ctx, [[x + 7, ry + 17], [x + 13, ry + 24], [x + 24, ry + 7]],
        { rnd: r, jit: 0.7, width: 2.1, alpha: 0.55 });

      ctx.font = font(30, '400', F.dodum);
      ctx.fillStyle = INK_SOFT;
      ctx.textAlign = 'left';
      ctx.fillText(row.k || '', x + 52, ry + 1);

      if (row.v) {
        ctx.font = font(32, '700', F.batang);
        ctx.fillStyle = INK;
        ctx.textAlign = 'right';
        ctx.fillText(row.v, x + w, ry);
        ctx.textAlign = 'left';
      }
    });
  }

  /* ───────── 2. 매거진 ───────── */

  function renderMagazine(ctx, c, m) {
    var M = 96, CW = W - M * 2;

    ctx.fillStyle = '#FDFCF9';
    ctx.fillRect(0, 0, W, H);

    drawTracked(ctx, c.eyebrow || 'CARD', M, 62, 20, '500', F.sans, 3.2, '#3B3933');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total) + (m.date ? '   ·   ' + m.date : ''),
      W - M, 62, 18, '400', F.sans, 2.2, '#6E6B64', 'right');

    ctx.fillStyle = 'rgba(35,32,25,.8)';
    ctx.fillRect(M, 108, CW, 1);

    var y = 180;
    var tf = fitBlock(ctx, c.title || '', CW, 300, [86, 78, 70, 63, 56, 50], 1.34, '700', F.serif);
    clipFit(tf, 3);
    if (tf.lines.join('')) drawFit(ctx, tf, M, y, '#1F1D19');
    var tb = y + tf.h;

    var ruleY = tb + 44;
    ctx.fillStyle = 'rgba(35,32,25,.18)';
    ctx.fillRect(M, ruleY, CW, 1);

    var after = ruleY + 58;
    if (c.num) {
      var num = measureNum(ctx, c.num, c.unit, CW * 0.8, 118, '900', F.serif, F.sans, 0.26);
      ctx.font = font(num.size, '900', F.serif);
      ctx.fillStyle = '#1F1D19';
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, after);
      if (c.unit) {
        ctx.font = font(num.unitSize, '400', F.sans);
        ctx.fillStyle = '#6E6B64';
        ctx.fillText(c.unit, M + num.width + num.gap, after + num.size * 0.55);
      }
      after += num.size * 1.02;
      ctx.fillStyle = 'rgba(35,32,25,.18)';
      ctx.fillRect(M, after + 26, CW, 1);
      after += 76;
    }

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footRule = H - 152;
    var rowH = Math.max(64, Math.min(78, Math.round((footRule - after - 60) / Math.max(1, rows.length + 2))));
    var tableH = rows.length * rowH;
    var tableY = footRule - tableH - 34;

    var avail = (rows.length ? tableY - 44 : footRule - 40) - after;
    if (c.body && avail > 50) {
      var bf = fitBlock(ctx, c.body, CW, avail, [33, 31, 29, 27, 25], 1.95, '400', F.sans);
      var maxL = Math.max(1, Math.floor(avail / bf.lh));
      clipFit(bf, rows.length ? Math.min(maxL, 4) : maxL);
      if (bf.h <= avail + 1) drawFit(ctx, bf, M, after, '#33312B');
    }

    if (rows.length) drawMagTable(ctx, rows, M, tableY, CW, rowH);

    ctx.fillStyle = 'rgba(35,32,25,.8)';
    ctx.fillRect(M, footRule, CW, 1);
    if (m.brand) drawTracked(ctx, m.brand, M, footRule + 32, 19, '500', F.sans, 3.4, '#3B3933');
    drawTracked(ctx, pad(m.index) + ' — ' + pad(m.total), W - M, footRule + 32, 18, '400', F.sans, 2.4, '#8A867C', 'right');
  }

  function drawMagTable(ctx, rows, x, y, w, rowH) {
    ctx.fillStyle = 'rgba(35,32,25,.75)';
    ctx.fillRect(x, y, w, 1.6);
    rows.forEach(function (row, i) {
      var ry = y + i * rowH;
      drawTracked(ctx, row.k || '', x, ry + 26, 22, '400', F.sans, 1.6, '#6E6B64');
      if (row.v) {
        ctx.font = font(31, '400', F.serif);
        ctx.fillStyle = '#1F1D19';
        ctx.textAlign = 'right';
        ctx.fillText(row.v, x + w, ry + 19);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = 'rgba(35,32,25,.12)';
      ctx.fillRect(x, ry + rowH - 1, w, 1);
    });
    ctx.fillStyle = 'rgba(35,32,25,.75)';
    ctx.fillRect(x, y + rows.length * rowH, w, 1.6);
  }

  /* ───────── 3. 클린 숫자 ───────── */

  function renderFintech(ctx, c, m) {
    var M = 96, CW = W - M * 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    drawTracked(ctx, c.eyebrow || 'SUMMARY', M, 90, 19, '500', F.sans, 4, '#8C8B86');

    var y = 168;
    if (c.num) {
      var num = measureNum(ctx, c.num, c.unit, CW, 196, '700', F.num, F.sans, 0.26);
      ctx.font = font(num.size, '700', F.num);
      ctx.fillStyle = '#0F0F0E';
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, y);
      if (c.unit) {
        ctx.font = font(num.unitSize, '400', F.sans);
        ctx.fillStyle = '#6E6E68';
        ctx.fillText(c.unit, M + num.width + num.gap, y + num.size * 0.62);
      }
      y += num.size * 1.02 + 40;
    }

    var tf = fitBlock(ctx, c.title || '', CW, 230, [50, 46, 42, 38, 34, 30], 1.32, '700', F.sans);
    clipFit(tf, 3);
    if (tf.lines.join('')) drawFit(ctx, tf, M, y, '#0F0F0E');
    var tb = y + tf.h;

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footY = H - 168;
    var rowH = rows.length > 3 ? 70 : 80;
    var tableH = rows.length * rowH;
    var tableY = footY - tableH;

    var bodyTop = tb + 34;
    var avail = (rows.length ? tableY - 40 : footY) - bodyTop;
    if (c.body && avail > 46) {
      var bf = fitBlock(ctx, c.body, CW, avail, [29, 27, 25, 23], 1.72, '400', F.sans);
      var maxL = Math.max(1, Math.floor(avail / bf.lh));
      clipFit(bf, Math.min(maxL, 3));
      if (bf.h <= avail + 1) drawFit(ctx, bf, M, bodyTop, '#6E6E68');
    }

    if (rows.length) {
      ctx.fillStyle = '#0F0F0E';
      ctx.fillRect(M, tableY, CW, 2.5);
      rows.forEach(function (row, i) {
        var ry = tableY + i * rowH;
        ctx.font = font(26, '400', F.sans);
        ctx.fillStyle = '#6E6E68';
        ctx.textAlign = 'left';
        ctx.fillText(row.k || '', M, ry + (rowH - 30) / 2 + 2);
        if (row.v) {
          ctx.font = font(34, '600', F.sans);
          ctx.fillStyle = '#0F0F0E';
          ctx.textAlign = 'right';
          ctx.fillText(row.v, W - M, ry + (rowH - 30) / 2 - 1);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = '#EAEAE7';
        ctx.fillRect(M, ry + rowH - 1, CW, 1);
      });
      ctx.fillStyle = '#0F0F0E';
      ctx.fillRect(M, tableY + rows.length * rowH, CW, 2.5);
    }

    if (m.brand) drawTracked(ctx, m.brand, M, H - 118, 19, '500', F.sans, 2.6, '#9A9A94');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 118, 18, '400', F.sans, 1.6, '#9A9A94', 'right');
  }

  /* ───────── 4. 사진 풀블리드 ───────── */

  function renderPhoto(ctx, c, m, img) {
    if (!img) return renderPhotoType(ctx, c, m);

    var M = 88, CW = W - M * 2;
    var s = Math.max(W / img.width, H / img.height);
    var dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);

    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(12,11,9,.30)');
    g.addColorStop(0.26, 'rgba(12,11,9,.04)');
    g.addColorStop(0.5, 'rgba(12,11,9,.16)');
    g.addColorStop(0.76, 'rgba(12,11,9,.62)');
    g.addColorStop(1, 'rgba(10,9,8,.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    if (c.eyebrow) drawTracked(ctx, c.eyebrow, M, 94, 21, '500', F.sans, 3.6, 'rgba(255,255,255,.92)');

    var brandY = H - 90;
    if (m.brand) drawTracked(ctx, m.brand, M, brandY, 22, '500', F.sans, 2.4, 'rgba(255,255,255,.86)');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, brandY, 20, '400', F.sans, 1.6, 'rgba(255,255,255,.6)', 'right');

    var bottom = brandY - 48;
    var tf = fitBlock(ctx, c.title || '', CW, 380, [94, 86, 78, 70, 62], 1.26, '700', F.sans);
    clipFit(tf, 3);
    var titleH = tf.lines.length ? tf.h : 0;
    var titleTop = bottom - titleH;

    var bf = null;
    if (c.body) {
      bf = fitBlock(ctx, c.body, CW, 190, [31, 29, 27, 25], 1.62, '400', F.sans);
      clipFit(bf, 3);
    }
    var bodyTop = titleTop - (bf ? bf.h + 24 : 0);

    if (c.num) {
      var num = measureNum(ctx, c.num, c.unit, CW, 56, '700', F.sans, F.sans, 0.62);
      ctx.font = font(num.size, '700', F.sans);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, bodyTop - 60);
      if (c.unit) {
        ctx.font = font(num.unitSize, '400', F.sans);
        ctx.fillText(c.unit, M + num.width + 10, bodyTop - 60);
      }
    }

    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 4;
    if (bf && bf.h) drawFit(ctx, bf, M, bodyTop, 'rgba(255,255,255,.85)');
    if (titleH) drawFit(ctx, tf, M, titleTop, '#FFFFFF');
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  /* 사진이 없을 때: 활자 카드로 쓴다(빈 배경 위 가운데 정렬) */
  function renderPhotoType(ctx, c, m) {
    var M = 88, CW = W - M * 2;

    ctx.fillStyle = '#EFE7D8';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(paperTexture(), 0, 0, W, H);
    strokeSketch(ctx, [[58, 66], [1022, 58], [1016, 1022], [64, 1016]],
      { close: true, rnd: rng(4242), jit: 1.2, width: 1.8, alpha: 0.22 });

    if (c.eyebrow) drawTracked(ctx, c.eyebrow, M, 96, 21, '500', F.sans, 3.6, 'rgba(35,32,25,.5)');

    if (m.brand) drawTracked(ctx, m.brand, M, H - 90, 22, '500', F.sans, 2.4, 'rgba(35,32,25,.6)');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 90, 20, '400', F.sans, 1.6, 'rgba(35,32,25,.4)', 'right');

    var tf = fitBlock(ctx, c.title || '', CW, 520, [96, 88, 80, 72, 64, 58], 1.3, '700', F.batang);
    clipFit(tf, 3);
    var bf = null;
    if (c.body) {
      bf = fitBlock(ctx, c.body, CW, 210, [34, 32, 30, 28], 1.78, '400', F.dodum);
      clipFit(bf, 2);
    }
    var gap = bf ? 44 : 0;
    var total = tf.h + gap + (bf ? bf.h : 0);
    var top = Math.max(300, 486 - total / 2);

    drawFit(ctx, tf, M, top, INK);
    if (bf && bf.h) {
      ctx.fillStyle = 'rgba(35,32,25,.28)';
      ctx.fillRect(M, top + tf.h + 22, 96, 1);
      drawFit(ctx, bf, M, top + tf.h + gap, INK_SOFT);
    }
  }

  /* ───────── 공통 진입점 ───────── */

  function renderCard(ctx, card, meta, opt) {
    opt = opt || {};
    card = card || {};
    var m = {
      index: (meta && meta.index) || 1,
      total: (meta && meta.total) || 1,
      date: (meta && meta.date) || '',
      brand: (meta && meta.brand) || ''
    };
    ctx.save();
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    switch (card.template) {
      case 'magazine': renderMagazine(ctx, card, m); break;
      case 'fintech': renderFintech(ctx, card, m); break;
      case 'photo': renderPhoto(ctx, card, m, opt.img || null); break;
      default: renderNote(ctx, card, m);
    }
    ctx.restore();
  }

  global.CardStudioRender = {
    W: W, H: H, TEMPLATES: TEMPLATES, DOODLE_KEYS: DOODLE_KEYS,
    renderCard: renderCard, drawDoodle: drawDoodle, paperTexture: paperTexture,
    _util: { wrapText: wrapText, fitBlock: fitBlock, pad: pad }
  };
})(typeof window !== 'undefined' ? window : globalThis);
