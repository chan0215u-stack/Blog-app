/* card-studio — render.js
   1080 × 1080 카드 렌더러. 모든 출력은 이 한 함수(renderCard)에서 그린다.
   화면 미리보기·썸네일·PNG 내보내기가 같은 그림을 쓰므로 보이는 그대로 저장된다. */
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
      [[30, 50], [30, 50]],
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
    var r = rng((seed || 1) * 97 + 13);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    paths.forEach(function (pts) {
      var closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
      strokeSketch(ctx, pts, { rnd: r, jit: 1.9 / (size / 100), width: 2.6 / (size / 100), alpha: 0.72, close: closed });
    });
    if (name === 'key') {
      ctx.beginPath();
      ctx.arc(30, 50, 18, 0, Math.PI * 2);
      ctx.lineWidth = 2.4 / (size / 100);
      ctx.strokeStyle = INK;
      ctx.globalAlpha = 0.72;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (name === 'coin') {
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.75;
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
      res = { size: s, lines: lines, lh: lh, h: lines.length * lh };
      if (res.h <= maxH) return res;
    }
    return res;
  }

  function drawLines(ctx, lines, x, y, size, lh, color) {
    ctx.fillStyle = color || INK;
    ctx.textAlign = 'left';
    var yy = y;
    for (var i = 0; i < lines.length; i++) {
      if (lines[i]) ctx.fillText(lines[i], x, yy);
      yy += lh;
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

  /* ───────── 1. 노트 · 펜선 ───────── */

  function renderNote(ctx, c, m) {
    var M = 96, CW = W - M * 2;
    var r = rng(1000 + m.index * 13);

    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(paperTexture(), 0, 0, W, H);

    strokeSketch(ctx, [[46, 58], [1032, 50], [1026, 1032], [52, 1026]],
      { close: true, rnd: r, jit: 1.0, width: 1.6, alpha: 0.36 });

    drawTracked(ctx, 'no.' + pad(m.index), M, 126, 30, '400', F.hand, 1.2, 'rgba(35,32,25,.5)');
    if (m.date) drawTracked(ctx, m.date, W - M, 132, 26, '400', F.hand, 1.2, 'rgba(35,32,25,.32)', 'right');

    var y = 212;
    var hasDoodle = c.doodle && c.doodle !== 'none';
    if (hasDoodle) drawDoodle(ctx, c.doodle, W - M - 126, 194, 126, m.index * 5 + 1);

    if (c.eyebrow) {
      drawTracked(ctx, c.eyebrow, M, y, 30, '400', F.hand, 1.4, 'rgba(35,32,25,.55)');
      y += 50;
    }

    var tw = hasDoodle ? CW - 186 : CW;
    var tf = fitBlock(ctx, c.title || '', tw, 400, [96, 88, 80, 72, 64, 58, 52], 1.34, '700', F.batang);
    if (tf.lines.length && tf.lines.join('')) drawLines(ctx, tf.lines, M, y, tf.size, tf.lh, INK);
    var tb = y + tf.h;

    var uw = Math.min(tw * 0.66, 540);
    strokeSketch(ctx, [[M - 2, tb + 36], [M + uw * 0.5, tb + 29], [M + uw, tb + 37]],
      { rnd: r, jit: 1.7, width: 2.6, alpha: 0.6 });

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footY = H - 198;
    var tableH = rows.length ? rows.length * 74 : 0;
    var tableY = footY - tableH;

    var ny = tb + 120;
    var numH = 0;
    if (c.num) numH = drawNoteNum(ctx, c, M, ny, CW, r);

    var bodyTop = ny + (numH ? numH + 40 : 0) + (c.num ? 0 : -34);
    var bodyLimit = rows.length ? tableY - 42 : footY;
    var avail = bodyLimit - bodyTop;
    if (c.body && avail > 64) {
      var bf = fitBlock(ctx, c.body, CW, avail, [38, 36, 34, 32, 30, 28, 26], 1.92, '400', F.dodum);
      if (bf.h > avail) {
        var maxL = Math.max(1, Math.floor(avail / bf.lh));
        bf.lines = bf.lines.slice(0, maxL);
        if (bf.lines.length === maxL) {
          var last = bf.lines[maxL - 1];
          bf.lines[maxL - 1] = last.replace(/\s*\S{0,4}$/, '') + ' …';
        }
        bf.h = bf.lines.length * bf.lh;
      }
      drawLines(ctx, bf.lines, M, bodyTop, bf.size, bf.lh, INK_SOFT);
    }

    if (rows.length) drawNoteTable(ctx, rows, M, tableY, CW, r);

    strokeSketch(ctx, [[M, H - 168], [M + 112, H - 172]], { rnd: r, jit: 1.1, width: 2, alpha: 0.45 });
    if (m.brand) drawTracked(ctx, m.brand, M, H - 142, 32, '400', F.hand, 1.0, 'rgba(35,32,25,.7)');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 136, 26, '400', F.hand, 1.0, 'rgba(35,32,25,.33)', 'right');
  }

  function drawNoteNum(ctx, c, x, y, w, r) {
    var ns = 148;
    ctx.font = font(ns, '700', F.batang);
    var nw = ctx.measureText(c.num).width;
    while (nw > w * 0.6 && ns > 80) {
      ns -= 6;
      ctx.font = font(ns, '700', F.batang);
      nw = ctx.measureText(c.num).width;
    }
    var unitS = Math.round(ns * 0.3);
    var unitW = 0;
    if (c.unit) {
      ctx.font = font(unitS, '400', F.dodum);
      unitW = ctx.measureText(c.unit).width;
    }
    var total = nw + (c.unit ? 46 + unitW : 0);
    if (total > w) {
      var k = w / total;
      ns = Math.max(64, Math.round(ns * k));
      ctx.font = font(ns, '700', F.batang);
      nw = ctx.measureText(c.num).width;
      unitS = Math.round(ns * 0.3);
    }

    sketchCircle(ctx, x + nw / 2, y + ns * 0.44, nw / 2 + 32, ns * 0.56,
      { rnd: r, jit: 2.6, width: 2.7, alpha: 0.42 });

    ctx.font = font(ns, '700', F.batang);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(c.num, x, y);
    if (c.unit) {
      ctx.font = font(unitS, '400', F.dodum);
      ctx.fillStyle = 'rgba(35,32,25,.58)';
      ctx.fillText(c.unit, x + nw + 46, y + ns * 0.55);
    }
    return ns * 1.24;
  }

  function drawNoteTable(ctx, rows, x, y, w, r) {
    rows.forEach(function (row, i) {
      var ry = y + i * 74 + 10;
      strokeSketch(ctx, [[x, ry], [x + 28, ry - 2], [x + 30, ry + 30], [x + 1, ry + 31]],
        { close: true, rnd: r, jit: 0.9, width: 1.7, alpha: 0.45 });
      strokeSketch(ctx, [[x + 7, ry + 17], [x + 13, ry + 24], [x + 24, ry + 7]],
        { rnd: r, jit: 0.7, width: 2.1, alpha: 0.55 });

      ctx.font = font(30, '400', F.dodum);
      ctx.fillStyle = INK_SOFT;
      ctx.textAlign = 'left';
      ctx.fillText(row.k || '', x + 52, ry + 2);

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

    var meta = c.eyebrow || 'CARD';
    drawTracked(ctx, meta, M, 62, 20, '500', F.sans, 3.2, '#3B3933');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total) + (m.date ? '   ·   ' + m.date : ''),
      W - M, 62, 18, '400', F.sans, 2.2, '#6E6B64', 'right');

    ctx.fillStyle = 'rgba(35,32,25,.8)';
    ctx.fillRect(M, 108, CW, 1);

    var y = 182;
    var tf = fitBlock(ctx, c.title || '', CW, 420, [88, 80, 72, 64, 58, 52], 1.36, '700', F.serif);
    if (tf.lines.length && tf.lines.join('')) drawLines(ctx, tf.lines, M, y, tf.size, tf.lh, '#1F1D19');
    var tb = y + tf.h;

    ctx.fillStyle = 'rgba(35,32,25,.18)';
    ctx.fillRect(M, tb + 46, CW, 1);

    var cy = tb + 46;
    if (c.num) cy = drawMagNum(ctx, c, M, cy + 56, CW);

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footRule = H - 152;
    var tableH = rows.length ? rows.length * 76 : 0;
    var tableY = footRule - tableH - 34;

    var bodyTop = cy + (c.num ? 54 : 68) + 30;
    var avail = (rows.length ? tableY - 40 : footRule - 34) - bodyTop;
    if (c.body && avail > 60) {
      var bf = fitBlock(ctx, c.body, CW, avail, [33, 31, 29, 27, 25], 1.98, '400', F.sans);
      if (bf.h > avail) {
        var maxL = Math.max(1, Math.floor(avail / bf.lh));
        bf.lines = bf.lines.slice(0, maxL);
        bf.h = bf.lines.length * bf.lh;
      }
      drawLines(ctx, bf.lines, M, bodyTop, bf.size, bf.lh, '#33312B');
    }

    if (rows.length) drawMagTable(ctx, rows, M, tableY, CW);

    ctx.fillStyle = 'rgba(35,32,25,.8)';
    ctx.fillRect(M, footRule, CW, 1);
    if (m.brand) drawTracked(ctx, m.brand, M, footRule + 32, 19, '500', F.sans, 3.4, '#3B3933');
    drawTracked(ctx, pad(m.index) + ' — ' + pad(m.total), W - M, footRule + 32, 18, '400', F.sans, 2.4, '#8A867C', 'right');
  }

  function drawMagNum(ctx, c, x, y, w) {
    var ns = 132;
    ctx.font = font(ns, '900', F.serif);
    var nw = ctx.measureText(c.num).width;
    var us = 30, uw = 0;
    if (c.unit) { ctx.font = font(us, '400', F.sans); uw = ctx.measureText(c.unit).width; }
    var total = nw + (c.unit ? 30 + uw : 0);
    if (total > w * 0.8) {
      var k = (w * 0.8) / total;
      ns = Math.round(ns * k);
      ctx.font = font(ns, '900', F.serif);
      nw = ctx.measureText(c.num).width;
      us = Math.max(22, Math.round(us * k));
    }
    ctx.font = font(ns, '900', F.serif);
    ctx.fillStyle = '#1F1D19';
    ctx.textAlign = 'left';
    ctx.fillText(c.num, x, y);
    if (c.unit) {
      ctx.font = font(us, '400', F.sans);
      ctx.fillStyle = '#6E6B64';
      ctx.fillText(c.unit, x + nw + 30, y + ns * 0.55);
    }
    ctx.fillStyle = 'rgba(35,32,25,.18)';
    ctx.fillRect(x, y + ns * 1.02, w, 1);
    return y + ns * 1.02;
  }

  function drawMagTable(ctx, rows, x, y, w) {
    ctx.fillStyle = 'rgba(35,32,25,.75)';
    ctx.fillRect(x, y, w, 1.6);
    rows.forEach(function (row, i) {
      var ry = y + i * 76;
      drawTracked(ctx, row.k || '', x, ry + 26, 22, '400', F.sans, 1.6, '#6E6B64');
      if (row.v) {
        ctx.font = font(31, '400', F.serif);
        ctx.fillStyle = '#1F1D19';
        ctx.textAlign = 'right';
        ctx.fillText(row.v, x + w, ry + 20);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = 'rgba(35,32,25,.12)';
      ctx.fillRect(x, ry + 75, w, 1);
    });
    ctx.fillStyle = 'rgba(35,32,25,.75)';
    ctx.fillRect(x, y + rows.length * 76, w, 1.6);
  }

  /* ───────── 3. 클린 숫자 ───────── */

  function renderFintech(ctx, c, m) {
    var M = 96, CW = W - M * 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    drawTracked(ctx, c.eyebrow || 'SUMMARY', M, 92, 20, '500', F.sans, 4, '#8C8B86');

    var y = 172;
    if (c.num) {
      var ns = 210;
      ctx.font = font(ns, '700', F.num);
      var nw = ctx.measureText(c.num).width;
      var us = 52, uw = 0;
      if (c.unit) { ctx.font = font(us, '400', F.sans); uw = ctx.measureText(c.unit).width; }
      var total = nw + (c.unit ? 34 + uw : 0);
      if (total > CW) {
        var k = CW / total;
        ns = Math.round(ns * k);
        us = Math.max(28, Math.round(us * k));
        ctx.font = font(ns, '700', F.num);
        nw = ctx.measureText(c.num).width;
      }
      ctx.fillStyle = '#0F0F0E';
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, y);
      if (c.unit) {
        ctx.font = font(us, '400', F.sans);
        ctx.fillStyle = '#6E6E68';
        ctx.fillText(c.unit, M + nw + 34, y + ns * 0.6);
      }
      y += ns * 1.06 + 44;
    } else {
      y = 176;
    }

    var tf = fitBlock(ctx, c.title || '', CW, 260, [46, 42, 38, 34, 30], 1.4, '700', F.sans);
    if (tf.lines.length && tf.lines.join('')) drawLines(ctx, tf.lines, M, y, tf.size, tf.lh, '#0F0F0E');
    var tb = y + tf.h;

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footY = H - 168;
    var tableH = rows.length ? rows.length * 80 : 0;
    var tableY = footY - tableH;

    var bodyTop = tb + 36;
    var avail = (rows.length ? tableY - 44 : footY) - bodyTop;
    if (c.body && avail > 56) {
      var bf = fitBlock(ctx, c.body, CW, avail, [29, 27, 25, 23], 1.75, '400', F.sans);
      if (bf.h > avail) {
        var maxL = Math.max(1, Math.floor(avail / bf.lh));
        bf.lines = bf.lines.slice(0, maxL);
        bf.h = bf.lines.length * bf.lh;
      }
      drawLines(ctx, bf.lines, M, bodyTop, bf.size, bf.lh, '#6E6E68');
    }

    if (rows.length) {
      ctx.fillStyle = '#0F0F0E';
      ctx.fillRect(M, tableY, CW, 2.5);
      rows.forEach(function (row, i) {
        var ry = tableY + i * 80;
        ctx.font = font(26, '400', F.sans);
        ctx.fillStyle = '#6E6E68';
        ctx.textAlign = 'left';
        ctx.fillText(row.k || '', M, ry + 26);
        if (row.v) {
          ctx.font = font(34, '600', F.sans);
          ctx.fillStyle = '#0F0F0E';
          ctx.textAlign = 'right';
          ctx.fillText(row.v, W - M, ry + 22);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = '#EAEAE7';
        ctx.fillRect(M, ry + 79, CW, 1);
      });
      ctx.fillStyle = '#0F0F0E';
      ctx.fillRect(M, tableY + rows.length * 80, CW, 2.5);
    }

    if (m.brand) drawTracked(ctx, m.brand, M, H - 118, 19, '500', F.sans, 2.6, '#9A9A94');
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 118, 18, '400', F.sans, 1.6, '#9A9A94', 'right');
  }

  /* ───────── 4. 사진 풀블리드 ───────── */

  function renderPhoto(ctx, c, m, img) {
    var M = 88, CW = W - M * 2;

    if (img) {
      var s = Math.max(W / img.width, H / img.height);
      var dw = img.width * s, dh = img.height * s;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(12,11,9,.34)');
      g.addColorStop(0.28, 'rgba(12,11,9,.06)');
      g.addColorStop(0.52, 'rgba(12,11,9,.20)');
      g.addColorStop(0.78, 'rgba(12,11,9,.66)');
      g.addColorStop(1, 'rgba(10,9,8,.9)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else {
      var bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#EDE6D7');
      bg.addColorStop(0.55, '#E3DACA');
      bg.addColorStop(1, '#D8CDB9');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      var r = rng(4242);
      strokeSketch(ctx, [[58, 66], [1022, 58], [1016, 1022], [64, 1016]],
        { close: true, rnd: r, jit: 1.2, width: 1.8, alpha: 0.22 });
    }

    var onPhoto = !!img;
    var fg = onPhoto ? '#FFFFFF' : INK;
    var fgSoft = onPhoto ? 'rgba(255,255,255,.82)' : 'rgba(35,32,25,.62)';

    if (c.eyebrow) drawTracked(ctx, c.eyebrow, M, 92, 21, '500', F.sans, 3.6, onPhoto ? 'rgba(255,255,255,.9)' : fgSoft);

    var brandY = H - 92;
    if (m.brand) drawTracked(ctx, m.brand, M, brandY, 22, '500', F.sans, 2.4, onPhoto ? 'rgba(255,255,255,.86)' : fgSoft);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, brandY, 20, '400', F.sans, 1.6,
      onPhoto ? 'rgba(255,255,255,.6)' : 'rgba(35,32,25,.4)', 'right');

    var bottom = brandY - 46;
    var tf = fitBlock(ctx, c.title || '', CW, 420, [92, 84, 76, 68, 60], 1.24, '700', F.sans);
    var titleH = tf.lines.length ? tf.h : 0;
    var titleTop = bottom - titleH;

    var bf = null;
    if (c.body) {
      bf = fitBlock(ctx, c.body, CW, 200, [31, 29, 27, 25], 1.6, '400', F.sans);
      if (bf.lines.length > 3) { bf.lines = bf.lines.slice(0, 3); bf.h = bf.lines.length * bf.lh; }
    }
    var bodyTop = titleTop - (bf ? bf.h + 26 : 0);

    if (onPhoto) {
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 4;
    }
    if (bf) drawLines(ctx, bf.lines, M, bodyTop, bf.size, bf.lh, fgSoft);
    if (titleH) drawLines(ctx, tf.lines, M, titleTop, tf.size, tf.lh, fg);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    if (c.num) {
      ctx.font = font(30, '700', F.sans);
      ctx.fillStyle = fgSoft;
      ctx.fillText(c.num + (c.unit ? ' ' + c.unit : ''), M, bodyTop - 44);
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
