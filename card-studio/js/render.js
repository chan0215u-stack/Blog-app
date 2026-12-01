/* card-studio — render.js
   1080 × 1080 카드 렌더러. 화면 미리보기·썸네일·PNG 내보내기가 모두 이 함수 하나를 쓴다.
   원칙: 겹치지 않는다(블록을 위에서 아래로 쌓고, 넘치면 글자를 줄이고 자른다).
   글씨체·글자색·배경은 카드마다 지정할 수 있고, 지정이 없으면 템플릿 기본을 쓴다. */
(function (global) {
  'use strict';

  var W = 1080, H = 1080;
  var INK = '#232019', INK_SOFT = '#4B4438', PAPER = '#FAF8F3';

  /* ───────── 글씨체 ─────────
     css: 캔버스에 넘길 font-family 스택 (null 이면 템플릿 기본)
     family: document.fonts.load 에 넘길 패밀리 이름
     wT / wB: 제목 / 본문에 쓸 굵기 (한 굵기만 있는 폰트는 400 으로 둬서 가짜 굵기 방지)
     sizeK: em 대비 작게 그려지는 폰트 보정 배율 */
  var FONTS = {
    auto:          { name: '템플릿 기본', note: '장마다 원래 글씨', css: null },
    pretendard:    { name: '프리텐다드', note: '깔끔한 라인 고딕', css: '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif', family: 'Pretendard Variable', wT: '700', wB: '400', sizeK: 1 },
    notosans:      { name: '본고딕', note: '무난한 본문 고딕', css: '"Noto Sans KR", "Apple SD Gothic Neo", sans-serif', family: 'Noto Sans KR', wT: '700', wB: '400', sizeK: 1 },
    notoserif:     { name: '본명조', note: '단정한 명조', css: '"Noto Serif KR", "AppleMyungjo", serif', family: 'Noto Serif KR', wT: '700', wB: '400', sizeK: 1 },
    gowunbatang:   { name: '고운바탕', note: '부드러운 바탕', css: '"Gowun Batang", "AppleMyungjo", serif', family: 'Gowun Batang', wT: '700', wB: '400', sizeK: 1 },
    gowundodum:    { name: '고운돋움', note: '동글동글 고딕', css: '"Gowun Dodum", "Apple SD Gothic Neo", sans-serif', family: 'Gowun Dodum', wT: '400', wB: '400', sizeK: 1.02 },
    maruburi:      { name: '마루부리', note: '네이버 바탕 계열', css: '"MaruBuri", "AppleMyungjo", serif', family: 'MaruBuri', wT: '700', wB: '400', sizeK: 1 },
    nanummyeongjo: { name: '나눔명조', note: '클래식한 명조', css: '"Nanum Myeongjo", "AppleMyungjo", serif', family: 'Nanum Myeongjo', wT: '800', wB: '400', sizeK: 1 },
    gmkt:          { name: '지마켓 산스', note: '광고 느낌 산스', css: '"GmarketSans", "Apple SD Gothic Neo", sans-serif', family: 'GmarketSans', wT: '700', wB: '500', sizeK: 1 },
    ibmplex:       { name: 'IBM 플렉스', note: '정돈된 영문 겸용', css: '"IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif', family: 'IBM Plex Sans KR', wT: '600', wB: '400', sizeK: 1 },
    nanumpen:      { name: '나눔손글씨 펜', note: '가벼운 손글씨', css: '"Nanum Pen Script", "Apple SD Gothic Neo", cursive', family: 'Nanum Pen Script', wT: '400', wB: '400', sizeK: 1.34 },
    poorstory:     { name: '푸어스토리', note: '삐뚤빼뚤 손글씨', css: '"Poor Story", "Apple SD Gothic Neo", cursive', family: 'Poor Story', wT: '400', wB: '400', sizeK: 1.12 },
    blackhan:      { name: '블랙 한산스', note: '두꺼운 타이틀', css: '"Black Han Sans", "Apple SD Gothic Neo", sans-serif', family: 'Black Han Sans', wT: '400', wB: '400', sizeK: 1 },
    jua:           { name: '주아', note: '동글동글 제목', css: 'Jua, "Apple SD Gothic Neo", sans-serif', family: 'Jua', wT: '400', wB: '400', sizeK: 1.04 },
    wildgag:       { name: '와일드각', note: '각진 장식체', css: '"WILDgag", "Apple SD Gothic Neo", sans-serif', family: 'WILDgag', wT: '400', wB: '400', sizeK: 1 },
    chosungu:      { name: '조선굴림', note: '조선일보 굴림', css: '"ChosunGu", "Apple SD Gothic Neo", sans-serif', family: 'ChosunGu', wT: '400', wB: '400', sizeK: 1 },
    kkubulim:      { name: '꾸불림체', note: '배민 꾸불꾸불', css: '"KkuBulLim", "Apple SD Gothic Neo", cursive', family: 'KkuBulLim', wT: '400', wB: '400', sizeK: 1.04 }
  };
  var FONT_ORDER = ['auto', 'pretendard', 'notosans', 'notoserif', 'gowunbatang', 'gowundodum', 'maruburi',
    'nanummyeongjo', 'gmkt', 'ibmplex', 'nanumpen', 'poorstory', 'blackhan', 'jua', 'wildgag', 'chosungu', 'kkubulim'];

  var F = {
    batang: '"Gowun Batang", "AppleMyungjo", "Nanum Myeongjo", serif',
    serif: '"Nanum Myeongjo", "AppleMyungjo", serif',
    dodum: '"Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    sans: '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    hand: '"Poor Story", "Apple SD Gothic Neo", cursive',
    gag: '"WILDgag", "Black Han Sans", "Apple SD Gothic Neo", sans-serif',
    chosun: '"ChosunGu", "Gowun Dodum", "Apple SD Gothic Neo", sans-serif',
    num: '"Inter", "Helvetica Neue", Arial, sans-serif'
  };

  /* 템플릿이 기본으로 쓰는 폰트(미리 받아 둘 목록) */
  var TEMPLATE_FONTS = {
    poster: [['WILDgag', '400'], ['ChosunGu', '400']],
    note: [['Gowun Batang', '400'], ['Gowun Batang', '700'], ['Gowun Dodum', '400'], ['Poor Story', '400']],
    magazine: [['Nanum Myeongjo', '400'], ['Nanum Myeongjo', '700'], ['IBM Plex Sans KR', '400'], ['IBM Plex Sans KR', '500']],
    fintech: [['IBM Plex Sans KR', '400'], ['IBM Plex Sans KR', '500'], ['IBM Plex Sans KR', '600'], ['IBM Plex Sans KR', '700'], ['Inter', '400'], ['Inter', '700']],
    photo: [['Gowun Batang', '700'], ['Gowun Dodum', '400'], ['IBM Plex Sans KR', '400'], ['IBM Plex Sans KR', '500'], ['IBM Plex Sans KR', '700']]
  };

  /* ───────── 배경 ───────── */
  var BACKGROUNDS = [
    { id: 'auto', name: '템플릿 기본', sw: 'linear-gradient(140deg,#FAF8F3,#EDE6D7)' },
    { id: 'forest', name: '포레스트 그레인', img: 'assets/bg-forest.jpg', dark: true, scrim: 0.14,
      sw: 'linear-gradient(140deg,#4F7A48,#2A3226 60%,#8C8B72)' },
    { id: 'slate', name: '슬레이트 오라', img: 'assets/bg-slate.jpg', dark: true, scrim: 0.10,
      sw: 'linear-gradient(140deg,#8DA5A6,#7E9A9E 60%,#A9BEBB)' },
    { id: 'butter', name: '버터 오라', img: 'assets/bg-butter.jpg', dark: false, scrim: 0.04,
      sw: 'linear-gradient(140deg,#F3EDC9,#E6E2C8 55%,#C9C7B6)' },
    { id: 'linen', name: '린넨 별밤', img: 'assets/bg-linen.jpg', dark: true, scrim: 0.10,
      sw: 'linear-gradient(140deg,#4A322C,#2E1E1B 60%,#8FA9D8)' },
    { id: 'white', name: '빈 화이트', fill: '#FFFFFF', sw: '#FFFFFF' },
    { id: 'cream', name: '미색 종이', fill: '#FBF6EB', sw: '#FBF6EB' },
    { id: 'grid', name: '모눈노트', fill: '#FDFBF3', grid: true,
      sw: 'linear-gradient(#E5DFD0 1px, transparent 1px) 0 0/9px 9px, linear-gradient(90deg,#E5DFD0 1px, transparent 1px) 0 0/9px 9px, #FDFBF3' },
    { id: 'kraft', name: '크라프트지', fill: '#CBA97B', speckle: true, kraft: true,
      sw: 'radial-gradient(#B08E60 1.2px, transparent 1.3px) 0 0/6px 6px, #CBA97B' },
    { id: 'charcoal', name: '딥 차콜', fill: '#262725', dark: true,
      sw: 'linear-gradient(150deg,#302F2C,#1C1D1B)' },
    { id: 'navy', name: '딥 네이비', fill: '#1B2432', dark: true,
      sw: 'linear-gradient(150deg,#22304A,#151C27)' },
    { id: 'sunset', name: '선셋', grad: ['#F9DFCE', '#FBF0E3', '#F3F6F3'],
      sw: 'linear-gradient(150deg,#F9DFCE,#FBF0E3 52%,#F3F6F3)' },
    { id: 'lavender', name: '라벤더', grad: ['#E7E3F2', '#E4ECF5', '#F6F4EF'],
      sw: 'linear-gradient(150deg,#E7E3F2,#E4ECF5 52%,#F6F4EF)' },
    { id: 'sage', name: '세이지', grad: ['#DFE7D9', '#EEF1E4', '#FAF7EE'],
      sw: 'linear-gradient(150deg,#DFE7D9,#EEF1E4 52%,#FAF7EE)' },
    { id: 'dots', name: '도트', fill: '#FBF8F1', dots: true,
      sw: 'radial-gradient(#D8D1C0 1.3px, transparent 1.4px) 0 0/8px 8px, #FBF8F1' },
    { id: 'speckle', name: '스톤', fill: '#F0EBE1', speckle: true,
      sw: 'radial-gradient(#DED6C5 1.2px, transparent 1.3px) 0 0/5px 5px, #F0EBE1' },
    { id: 'dark', name: '다크', fill: '#191816', dark: true, sw: '#191816' },
    { id: 'photo', name: '내 사진', photo: true, dark: true,
      sw: 'linear-gradient(135deg,#CFC7B8,#8B8474)' }
  ];
  var BG_MAP = {};
  BACKGROUNDS.forEach(function (b) { BG_MAP[b.id] = b; });

  /* 배경 이미지(정적 파일) 캐시 — app.js 가 setBgImages 로 넣어 준다 */
  var bgImages = {};
  function setBgImages(map) { bgImages = map || {}; }
  function imagePresets() {
    return BACKGROUNDS.filter(function (b) { return !!b.img; });
  }

  var TEMPLATES = [
    { id: 'poster', name: '포스터 · 감성', desc: '감성 배경 위 큰 제목, 테두리 없음' },
    { id: 'note', name: '노트 · 펜선', desc: '미색 종이에 얇은 검정 펜선' },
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

  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return { r: 255, g: 255, b: 255 };
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }

  function isDarkHex(hex) {
    var c = hexToRgb(hex);
    return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255 < 0.55;
  }

  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  }

  /* ───────── 배경 그리기 ───────── */

  function drawCover(ctx, img) {
    var s = Math.max(W / img.width, H / img.height);
    var dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(12,11,9,.30)');
    g.addColorStop(0.26, 'rgba(12,11,9,.04)');
    g.addColorStop(0.5, 'rgba(12,11,9,.16)');
    g.addColorStop(0.76, 'rgba(10,9,7,.66)');
    g.addColorStop(1, 'rgba(10,9,8,.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawCoverFlat(ctx, img) {
    var s = Math.max(W / img.width, H / img.height);
    var dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function drawDots(ctx, hex) {
    var r = rng(77);
    ctx.fillStyle = rgba(hex, 0.16);
    for (var y = 26; y < H; y += 34) {
      for (var x = 26 + ((y / 34) % 2 ? 17 : 0); x < W; x += 34) {
        ctx.beginPath();
        ctx.arc(x, y, 2.1 + r() * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSpeckle(ctx, dark) {
    var r = rng(941);
    for (var i = 0; i < 5200; i++) {
      var a = 0.03 + r() * 0.07;
      ctx.fillStyle = dark ? 'rgba(60,45,28,' + a.toFixed(3) + ')' : 'rgba(120,106,78,' + a.toFixed(3) + ')';
      var s = 0.8 + r() * 2.2;
      ctx.fillRect(r() * W, r() * H, s, s);
    }
    for (var j = 0; j < 120; j++) {
      var x = r() * W, y = r() * H, len = 24 + r() * 120;
      ctx.strokeStyle = dark ? 'rgba(80,60,38,.05)' : 'rgba(120,106,78,.05)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * (r() - 0.5), y + len * (r() - 0.5) * 0.3);
      ctx.stroke();
    }
  }

  function drawGrid(ctx, hex) {
    ctx.strokeStyle = rgba(hex, 0.1);
    ctx.lineWidth = 1;
    for (var x = 54; x < W; x += 54) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
    }
    for (var y = 54; y < H; y += 54) {
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
    }
  }

  function resolveBg(card) {
    var id = card.bg || 'auto';
    if (id === 'custom') id = card.bgColor || '#FFFFFF';
    if (id === 'photo' && !card.photo) id = 'auto';
    if (String(id).charAt(0) === '#') {
      return { id: id, hex: id, fill: id, dark: isDarkHex(id), custom: true };
    }
    return BG_MAP[id] || BG_MAP.auto;
  }

  /* 템플릿 기본 배경도 여기서 칠한다. 사진 풀블리드는 renderPhoto 가 직접 그린다. */
  function paintBg(ctx, bg, tpl, img) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    if (bg.id === 'auto') {
      if (tpl === 'magazine') { ctx.fillStyle = '#FDFCF9'; ctx.fillRect(0, 0, W, H); return; }
      if (tpl === 'fintech') return;
      if (tpl === 'photo') {
        if (img) { drawCover(ctx, img); return; }
        ctx.fillStyle = '#EFE7D8'; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(paperTexture(), 0, 0, W, H);
        return;
      }
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(paperTexture(), 0, 0, W, H);
      return;
    }

    if (bg.photo) {
      if (img) { drawCover(ctx, img); return; }
      ctx.fillStyle = '#F1EADC'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(paperTexture(), 0, 0, W, H);
      return;
    }

    if (bg.img) {
      var bi = bgImages[bg.id];
      if (bi && bi.width) {
        drawCoverFlat(ctx, bi);
        if (bg.scrim) {
          ctx.fillStyle = 'rgba(0,0,0,' + bg.scrim + ')';
          ctx.fillRect(0, 0, W, H);
        }
        return;
      }
      ctx.fillStyle = bg.dark ? '#2A2B27' : '#EFE9DC';
      ctx.fillRect(0, 0, W, H);
      return;
    }

    if (bg.grad) {
      var g = ctx.createLinearGradient(0, 0, W * 0.55, H);
      g.addColorStop(0, bg.grad[0]);
      g.addColorStop(0.52, bg.grad[1]);
      g.addColorStop(1, bg.grad[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      return;
    }

    ctx.fillStyle = bg.fill;
    ctx.fillRect(0, 0, W, H);
    if (bg.dots) drawDots(ctx, bg.dark ? '#FFFFFF' : '#5C5445');
    if (bg.grid) drawGrid(ctx, bg.dark ? '#FFFFFF' : '#6B6152');
    if (bg.speckle) drawSpeckle(ctx, !!bg.kraft);
    if (bg.kraft) {
      var v = ctx.createLinearGradient(0, 0, W * 0.4, H);
      v.addColorStop(0, 'rgba(255,255,255,.10)');
      v.addColorStop(0.6, 'rgba(120,90,50,.06)');
      v.addColorStop(1, 'rgba(90,65,35,.12)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ───────── 색 결정 ───────── */

  var DEFAULT_PAL = {
    note: { ink: INK, soft: INK_SOFT, mute: 'rgba(35,32,25,.52)', line: 'rgba(35,32,25,.18)', frame: 'rgba(35,32,25,.34)', point: INK },
    magazine: { ink: '#1F1D19', soft: '#33312B', mute: '#7C7870', line: 'rgba(35,32,25,.18)', frame: 'rgba(35,32,25,.35)', point: '#1F1D19' },
    fintech: { ink: '#0F0F0E', soft: '#5E5E58', mute: '#9A9A94', line: 'rgba(15,15,14,.12)', frame: 'rgba(15,15,14,.22)', point: '#0F0F0E' },
    photo: { ink: '#232019', soft: INK_SOFT, mute: 'rgba(35,32,25,.5)', line: 'rgba(35,32,25,.2)', frame: 'rgba(35,32,25,.24)', point: '#232019' }
  };
  var DARK_PAL = { ink: '#FFFFFF', soft: 'rgba(255,255,255,.8)', mute: 'rgba(255,255,255,.6)', line: 'rgba(255,255,255,.22)', frame: 'rgba(255,255,255,.32)', point: '#FFFFFF' };

  /* 포스터는 배경 사진에 맞춰 종이색 글자 + 포인트 색을 쓴다 */
  var POSTER_ACCENT = {
    forest: { ink: '#F5EEE2', soft: 'rgba(245,238,226,.94)', mute: 'rgba(245,238,226,.74)', point: '#FCE38A' },
    butter: { ink: '#2A2B22', soft: 'rgba(42,43,34,.94)', mute: 'rgba(42,43,34,.62)', point: '#B91C1C' },
    slate: { ink: '#F4EDE0', soft: 'rgba(244,237,224,.96)', mute: 'rgba(244,237,224,.72)', point: '#FDE68A' },
    linen: { ink: '#F4EAD9', soft: 'rgba(243,233,215,.96)', mute: 'rgba(243,233,215,.72)', point: '#93C5FD' }
  };

  function paletteOf(card, hasImg) {
    var bg = resolveBg(card);
    var tpl = card.template || 'note';
    var dark = !!bg.dark || (bg.id === 'auto' && tpl === 'photo' && hasImg);
    var d;
    if (dark) d = DARK_PAL;
    else if (bg.id === 'auto') d = DEFAULT_PAL[tpl] || DEFAULT_PAL.note;
    else {
      d = { ink: INK, soft: INK_SOFT, mute: 'rgba(35,32,25,.55)', line: 'rgba(35,32,25,.18)', frame: 'rgba(35,32,25,.32)', point: INK };
    }

    if (tpl === 'poster') {
      var acc = POSTER_ACCENT[bg.id];
      if (acc) {
        d = { ink: acc.ink, soft: acc.soft, mute: acc.mute, line: rgba(acc.ink, 0.34), frame: rgba(acc.ink, 0.34), point: acc.point };
      } else {
        d = { ink: d.ink, soft: d.soft, mute: d.mute, line: d.line, frame: d.frame, point: dark ? '#F8DF9B' : '#B3472A' };
      }
    }

    return {
      bg: bg,
      tpl: tpl,
      dark: dark,
      ink: card.colorTitle || d.ink,
      soft: card.colorBody || d.soft,
      point: card.colorPoint || d.point,
      eyebrow: card.colorPoint || d.mute,
      mute: d.mute,
      line: d.line,
      frame: d.frame
    };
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

  function drawDoodle(ctx, name, x, y, size, seed, color) {
    if (!name || name === 'none') return;
    var paths = DOODLES[name];
    if (!paths) return;
    var col = color || INK;
    var k = size / 100;
    var r = rng((seed || 1) * 97 + 13);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    paths.forEach(function (pts) {
      var closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
      strokeSketch(ctx, pts, { rnd: r, jit: 1.7 / k, width: 2.5 / k, alpha: 0.7, close: closed, color: col });
    });
    if (name === 'key') {
      ctx.beginPath();
      ctx.arc(30, 50, 18, 0, Math.PI * 2);
      ctx.lineWidth = 2.2 / k;
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (name === 'coin') {
      ctx.fillStyle = col;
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

  /* ───────── 텍스트 ─────────
     줄바꿈 규칙: 사용자가 넣은 Enter 는 무조건 그 줄에서 끊고, 한 줄이 폭보다 길 때만 자동으로 접는다. */

  var CLOSE = '.,!?·:;)]}”’…%';
  var OPEN = '([{“‘';

  function normText(text) {
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  }

  function countParas(text) {
    return normText(text).split('\n').length;
  }

  function wrapText(ctx, text, maxW) {
    var out = [];
    normText(text).split('\n').forEach(function (raw) {
      var para = raw.replace(/\s+$/, '');
      if (!para.trim()) { out.push(''); return; }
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

  function scaleSizes(sizes, k) {
    if (!k || k === 1) return sizes;
    return sizes.map(function (s) { return Math.round(s * k); });
  }

  /* opt: { minLines: 자동 줄바꿈 기본 허용 줄 수, maxLines: 최대 줄 수, hardMax: 이 높이까지만 }
     1순위는 사용자가 넣은 줄 수를 그대로 지키는 크기(글자를 조금 줄여서라도),
     2순위는 높이에 맞는 크기, 그것도 없으면 가장 작은 크기로 그린 뒤 자른다. */
  function fitBlock(ctx, text, maxW, maxH, sizes, lineH, weight, family, opt) {
    opt = opt || {};
    var want = countParas(text);
    var maxL = opt.maxLines || 99;
    var hardMax = Math.min(opt.hardMax || maxH, H);
    var minSize = sizes[sizes.length - 1];
    var need = Math.min(Math.max(want, opt.minLines || 1), maxL) * minSize * lineH;
    var eff = Math.max(maxH, Math.min(need, hardMax));
    var exact = null, wrapped = null, smallest = null;
    for (var i = 0; i < sizes.length; i++) {
      var s = sizes[i];
      ctx.font = font(s, weight, family);
      var lines = wrapText(ctx, text, maxW);
      var lh = s * lineH;
      var f = { size: s, lines: lines, lh: lh, h: lines.length * lh, weight: weight, family: family, lineH: lineH, maxLines: maxL, want: want };
      smallest = f;
      if (f.h <= eff) {
        if (!wrapped) wrapped = f;
        if (!exact && lines.length <= want) { exact = f; break; }
      }
    }
    return exact || wrapped || smallest;
  }

  function clipFit(fit, maxL) {
    if (!fit || !fit.lines || !fit.lines.length) return fit;
    var cap = maxL == null ? fit.maxLines : Math.min(maxL, fit.maxLines);
    if (cap == null) cap = fit.lines.length;
    if (!cap || fit.lines.length <= cap) return fit;
    var lines = fit.lines.slice(0, cap);
    var last = (lines[cap - 1] || '').replace(/\s+$/, '');
    lines[cap - 1] = (last.length > 6 ? last.slice(0, last.length - 1) : last) + '…';
    fit.lines = lines;
    fit.h = cap * fit.lh;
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
    var prevAlign = ctx.textAlign;
    ctx.textAlign = align || 'left';
    var supported = ('letterSpacing' in ctx);
    if (supported) ctx.letterSpacing = Math.max(0, track) + 'px';
    ctx.fillText(text, x, y);
    if (supported) ctx.letterSpacing = '0px';
    ctx.textAlign = prevAlign;
    return 0;
  }

  function measureNum(ctx, num, unit, maxW, base, weight, family, unitFamily, unitRatio) {
    var ns = base;
    ctx.font = font(ns, weight, family);
    var nw = ctx.measureText(num).width;
    var us = Math.round(ns * unitRatio);
    var uw = 0;
    if (unit) { ctx.font = font(us, '400', unitFamily); uw = ctx.measureText(unit).width; }
    var total = nw + (unit ? Math.round(ns * 0.34) + uw : 0);
    if (total > maxW) {
      var k = maxW / total;
      ns = Math.round(ns * k);
      ctx.font = font(ns, weight, family);
      nw = ctx.measureText(num).width;
      us = Math.max(20, Math.round(us * k));
    }
    return { size: ns, width: nw, unitSize: us, unitWidth: uw, gap: Math.round(ns * 0.34), totalHeight: ns * 1.06 };
  }

  /* 카드에 고른 글씨체를 반영한 폰트 묶음. 제목/본문을 따로 고를 수 있다. */
  function famOf(card) {
    var base = FONTS[card.font] || FONTS.auto;
    var tf = (card.fontTitle && FONTS[card.fontTitle]) || base;
    var bf = (card.fontBody && FONTS[card.fontBody]) || base;
    var k = base.sizeK || 1;
    return {
      key: card.font && FONTS[card.font] ? card.font : 'auto',
      on: !!(tf.css || bf.css),
      title: tf.css || null,
      body: bf.css || null,
      wT: tf.wT || '700',
      wB: bf.wB || '400',
      k: k,
      kT: tf.sizeK || 1,
      kB: bf.sizeK || 1
    };
  }

  /* ───────── 0. 포스터 · 감성 ─────────
     테두리·박스 없이 감성 배경 위에 큰 제목과 본문만 앉힌다.
     제목·본문에서 [ ] 로 감싼 글자는 포인트 색으로 나온다. */

  function posterFam(fa) {
    return {
      t: fa.title || F.gag, tW: fa.title ? (fa.wT || '400') : '400', kT: fa.kT || 1,
      b: fa.body || F.chosun, bW: fa.body ? (fa.wB || '400') : '400', kB: fa.kB || 1
    };
  }

  /* [ ] → 포인트 색 구간 */
  function posterRuns(text) {
    var s = normText(text), out = [], p = false, buf = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '[' || ch === ']') {
        if (buf) { out.push({ t: buf, p: p }); buf = ''; }
        p = ch === '[';
        continue;
      }
      buf += ch;
    }
    if (buf) out.push({ t: buf, p: p });
    return out;
  }

  function posterChars(text) {
    var chars = [];
    posterRuns(text).forEach(function (r) {
      for (var i = 0; i < r.t.length; i++) {
        var ch = r.t.charAt(i);
        chars.push(ch === '\n' ? { br: true } : { ch: ch, p: r.p });
      }
    });
    return chars;
  }

  function wrapPoster(ctx, text, maxW) {
    var chars = posterChars(text || ''), lines = [], line = [], w = 0;
    function reweigh() { w = 0; for (var i = 0; i < line.length; i++) w += line[i].w; }
    function cut() {
      for (var j = line.length - 1; j >= 0; j--) {
        if (line[j].ch === ' ') {
          if (j >= 1 && j >= line.length * 0.3) {
            var tail = line.splice(j + 1);
            while (line.length && line[line.length - 1].ch === ' ') line.pop();
            lines.push(line);
            while (tail.length && tail[0].ch === ' ') tail.shift();
            line = tail; reweigh();
            return;
          }
          break;
        }
      }
      lines.push(line); line = []; w = 0;
    }
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i];
      if (c.br) { while (line.length && line[line.length - 1].ch === ' ') line.pop(); lines.push(line); line = []; w = 0; continue; }
      c.w = ctx.measureText(c.ch).width;
      if (!line.length && c.ch === ' ') continue;
      if (w + c.w > maxW && line.length && CLOSE.indexOf(c.ch) < 0) cut();
      line.push(c); w += c.w;
    }
    while (line.length && line[line.length - 1].ch === ' ') line.pop();
    lines.push(line);
    return lines;
  }

  function drawPosterLine(ctx, line, x, y, color, point) {
    var cx = x, i = 0;
    while (i < line.length) {
      var p = line[i].p, s = '';
      while (i < line.length && line[i].p === p) { s += line[i].ch; i++; }
      if (s.trim()) {
        ctx.fillStyle = p ? point : color;
        ctx.fillText(s, cx, y);
      }
      cx += ctx.measureText(s).width;
    }
    return cx;
  }

  function drawPosterLines(ctx, fit, lines, x, y, color, point) {
    ctx.font = font(fit.size, fit.weight, fit.family);
    var yy = y;
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].length) drawPosterLine(ctx, lines[i], x, yy, color, point);
      yy += fit.lh;
    }
    return yy;
  }

  function posterFitTitle(ctx, text, maxW, maxH, sizes, lineH, weight, family, maxLines) {
    var cap = maxLines || 3, best = null;
    for (var i = 0; i < sizes.length; i++) {
      var s = sizes[i];
      ctx.font = font(s, weight, family);
      var lines = wrapPoster(ctx, text, maxW);
      var lh = s * lineH;
      best = { size: s, lines: lines, lh: lh, h: lines.length * lh, weight: weight, family: family };
      if (lines.length <= cap && best.h <= maxH) return best;
    }
    if (best.lines.length > cap) {
      best.lines = best.lines.slice(0, cap);
      best.h = cap * best.lh;
    }
    return best;
  }

  function posterItems(text) {
    return normText(text).split('\n').map(function (s) {
      return s.replace(/^\s+/, '').replace(/\s+$/, '');
    }).filter(function (s) { return !!s.trim(); }).map(function (s) {
      var dash = /^[—–\-·•]\s*/.test(s);
      return { text: s.replace(/^[—–\-·•]\s*/, ''), dash: dash };
    });
  }

  /* 제목은 한 줄로 들어가면 한 줄로(임계 크기 이상일 때), 아니면 여러 줄로 */
  function posterTitleFit(ctx, text, maxW, maxH, sizes, lineH, weight, family, maxLines, oneLineFloor) {
    var floor = oneLineFloor || 54;
    var one = posterOnlyOneLine(ctx, text, maxW, sizes, lineH, weight, family, floor);
    if (one) return one;
    return posterFitTitle(ctx, text, maxW, maxH, sizes, lineH, weight, family, maxLines);
  }

  /* 한 줄에 드는 가장 큰 크기 (실패하면 null) */
  function posterOnlyOneLine(ctx, text, maxW, sizes, lineH, weight, family, floor) {
    for (var i = 0; i < sizes.length; i++) {
      var s = sizes[i];
      if (s < floor) return null;
      ctx.font = font(s, weight, family);
      var lines = wrapPoster(ctx, text, maxW);
      if (lines.length === 1) return { size: s, lines: lines, lh: s * lineH, h: s * lineH, weight: weight, family: family };
    }
    return null;
  }

  function posterFitItems(ctx, items, maxW, maxH, sizes, lineH, weight, family, gap) {
    var chosen = null;
    for (var si = 0; si < sizes.length; si++) {
      var s = sizes[si], lh = s * lineH, acc = [], h = 0;
      for (var i = 0; i < items.length; i++) {
        ctx.font = font(s, weight, family);
        var lines = wrapPoster(ctx, items[i].text, maxW - (items[i].dash ? 56 : 0));
        var add = lines.length * lh + (acc.length ? gap : 0);
        if (h + add > maxH) break;
        acc.push({ lines: lines, dash: items[i].dash });
        h += add;
      }
      chosen = { size: s, lh: lh, items: acc, h: h, weight: weight, family: family };
      if (acc.length === items.length) break;
    }
    return chosen;
  }

  function drawPosterItems(ctx, fit, x, y, color, point, line, gap) {
    var yy = y;
    fit.items.forEach(function (it, i) {
      if (i) yy += gap;
      if (it.dash) {
        ctx.fillStyle = line;
        ctx.fillRect(x + 2, yy + fit.size * 0.66, 26, 1.5);
      }
      drawPosterLines(ctx, fit, it.lines, x + (it.dash ? 56 : 0), yy, color, point);
      yy += it.lines.length * fit.lh;
    });
    return yy;
  }

  function drawPosterFoot(ctx, m, p, fm, y) {
    if (m.brand) drawTracked(ctx, m.brand, 94, y, 21, '400', fm.b, 2.2, p.mute);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - 94, y, 20, '400', fm.b, 1.6, p.mute, 'right');
  }

  function posterShadow(ctx, on) {
    ctx.shadowColor = on ? 'rgba(10,14,10,.30)' : 'transparent';
    ctx.shadowBlur = on ? 18 : 0;
    ctx.shadowOffsetY = on ? 2 : 0;
  }

  /* 표지·마무리: 제목 + (작은 앞줄) + 본문 목록 */
  function renderPosterHero(ctx, c, m, p, fm) {
    var M = 94, CW = W - M * 2;
    var items = posterItems(c.body);
    var pre = (c.num || '') + (c.unit ? (c.num ? ' ' : '') + c.unit : '');
    var preSize = Math.round(54 * fm.kT);
    var preH = pre ? Math.round(preSize * 1.18) + 14 : 0;

    var avail = 604 - preH;
    var one = posterOnlyOneLine(ctx, c.title || '', CW,
      scaleSizes([120, 110, 100, 92, 84, 76, 68], fm.kT), 1.16, fm.tW, fm.t, Math.round(68 * fm.kT));
    var tf = one || posterFitTitle(ctx, c.title || '', CW, Math.round(avail * 0.52),
      scaleSizes([80, 74, 68, 62, 56, 50], fm.kT), 1.02, fm.tW, fm.t, 3);

    var bodyFit = null;
    var bodyAvail = avail - tf.h - 92;
    if (items.length && bodyAvail >= 64) {
      bodyFit = posterFitItems(ctx, items, CW, bodyAvail,
        scaleSizes([40, 37, 34, 31, 28], fm.kB), 1.52, fm.bW, fm.b, 26);
      if (bodyFit && !bodyFit.items.length) bodyFit = null;
    }

    var blockH = preH + tf.h + (bodyFit ? 92 + bodyFit.h : 0);
    var y = Math.max(288, (H - 192) - blockH);

    if (c.eyebrow) drawTracked(ctx, c.eyebrow, M, 92, 23, '400', fm.b, 4, p.mute);

    posterShadow(ctx, p.dark);
    if (pre) {
      drawTracked(ctx, pre, M, y, preSize, '400', fm.t, 2.6, rgba(p.ink, 0.76));
      y += preH;
    }
    drawPosterLines(ctx, tf, tf.lines, M, y, p.ink, p.point);
    y += tf.h;

    if (bodyFit) {
      posterShadow(ctx, false);
      ctx.fillStyle = p.line;
      ctx.fillRect(M, y + 34, 330, 1.5);
      y += 92;
      posterShadow(ctx, p.dark && bodyFit.size >= 34);
      drawPosterItems(ctx, bodyFit, M, y, p.soft, p.point, p.line, 26);
    }
    posterShadow(ctx, false);

    drawPosterFoot(ctx, m, p, fm, H - 96);
  }

  /* 목록: 제목 + 표(날짜·숫자) — 2단 격자 또는 큰 숫자 줄 */
  function renderPosterList(ctx, c, m, p, fm, rows) {
    var M = 94, CW = W - M * 2;
    var y = 148;

    if (c.eyebrow) {
      drawTracked(ctx, c.eyebrow, M, 92, 23, '400', fm.b, 4, p.mute);
      y = 172;
    }

    var tf = posterTitleFit(ctx, c.title || '', CW, 230,
      scaleSizes([80, 74, 68, 62, 56, 50], fm.kT), 1.18, fm.tW, fm.t, 2, Math.round(54 * fm.kT));
    posterShadow(ctx, p.dark);
    drawPosterLines(ctx, tf, tf.lines, M, y, p.ink, p.point);
    posterShadow(ctx, false);

    var ruleY = y + tf.h + 34;
    ctx.fillStyle = p.line;
    ctx.fillRect(M, ruleY, CW, 1.5);

    var top = ruleY + 42, bot = H - 176;
    var grid = rows.length >= 3 && rows.every(function (r) {
      return (r.k || '').length <= 8 && (r.v || '').length <= 18;
    });
    if (grid) drawPosterGrid(ctx, rows, M, top, bot, CW, p, fm);
    else drawPosterRows(ctx, rows, M, top, bot, CW, p, fm);

    drawPosterFoot(ctx, m, p, fm, H - 96);
  }

  function drawPosterGrid(ctx, rows, M, top, bot, CW, p, fm) {
    var colW = (CW - 56) / 2;
    var nRows = Math.ceil(rows.length / 2);
    var cellH = Math.min(rows.length <= 4 ? 214 : 168, Math.floor((bot - top) / nRows));
    var slack = Math.max(0, bot - top - cellH * nRows);
    var startY = top + Math.min(88, Math.floor(slack / 2));

    rows.forEach(function (r, i) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = M + col * (colW + 56), y = startY + row * cellH;

      var ks = Math.round(46 * fm.kT);
      ctx.font = font(ks, fm.tW, fm.t);
      while (ks > 22 && ctx.measureText(r.k || '').width > colW) { ks -= 2; ctx.font = font(ks, fm.tW, fm.t); }
      var kFit = { size: ks, weight: fm.tW, family: fm.t, lh: ks * 1.2 };
      ctx.fillStyle = p.point;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      if (r.k) drawPosterLines(ctx, kFit, wrapPoster(ctx, r.k, colW), x, y + 14, p.point, p.point);

      if (r.v) {
        var vs = Math.round(30 * fm.kB);
        var vFit = { size: vs, weight: fm.bW, family: fm.b, lh: vs * 1.4 };
        ctx.font = font(vs, fm.bW, fm.b);
        var lines = wrapPoster(ctx, r.v, colW);
        drawPosterLines(ctx, vFit, lines.slice(0, 2), x, y + 74, p.soft, p.point);
      }

      ctx.fillStyle = p.line;
      ctx.fillRect(x, y + cellH - 12, colW, 1.4);
    });
  }

  function drawPosterRows(ctx, rows, M, top, bot, CW, p, fm) {
    var n = rows.length;
    var rowH = Math.min(236, Math.floor((bot - top) / n));
    var numW = 224, textX = M + 252, textW = CW - 252;

    rows.forEach(function (r, i) {
      var y = top + i * rowH;
      if (i) { ctx.fillStyle = p.line; ctx.fillRect(M, y, CW, 1.6); }

      var ks = Math.round(92 * fm.kT);
      ctx.font = font(ks, fm.tW, fm.t);
      while (ks > 30 && ctx.measureText(r.k || '').width > numW) { ks -= 2; ctx.font = font(ks, fm.tW, fm.t); }
      var kFit = { size: ks, weight: fm.tW, family: fm.t, lh: ks * 1.2 };
      if (r.k) drawPosterLines(ctx, kFit, wrapPoster(ctx, r.k, numW), M, y + (rowH - ks) / 2 - 6, p.point, p.point);

      if (r.v) {
        var vs = Math.round(31 * fm.kB);
        var vFit = { size: vs, weight: fm.bW, family: fm.b, lh: vs * 1.42 };
        ctx.font = font(vs, fm.bW, fm.b);
        var lines = wrapPoster(ctx, r.v, textW);
        var vh = Math.min(2, lines.length) * vs * 1.42;
        drawPosterLines(ctx, vFit, lines.slice(0, 2), textX, y + (rowH - vh) / 2 + 2, p.soft, p.point);
      }
    });
  }

  function renderPoster(ctx, c, m, p, fa) {
    var fm = posterFam(fa);
    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });

    if (rows.length) renderPosterList(ctx, c, m, p, fm, rows);
    else renderPosterHero(ctx, c, m, p, fm);
  }

  /* ───────── 1. 노트 · 펜선 ───────── */

  function renderNote(ctx, c, m, p, fa) {
    var M = 96, CW = W - M * 2;
    var r = rng(1000 + m.index * 13);
    var tFam = fa.title || F.batang, tW = fa.title ? fa.wT : '700';
    var bFam = fa.body || F.dodum, bW = fa.body ? fa.wB : '400';
    var hFam = fa.on ? bFam : F.hand;

    strokeSketch(ctx, [[46, 58], [1032, 50], [1026, 1032], [52, 1026]],
      { close: true, rnd: r, jit: 1.0, width: 1.6, alpha: 0.34, color: p.frame });

    drawTracked(ctx, 'no.' + pad(m.index), M, 118, 34, '400', hFam, 1.6, p.mute);
    if (m.date) drawTracked(ctx, m.date, W - M, 122, 30, '400', hFam, 1.4, p.mute, 'right');

    var hasDoodle = c.doodle && c.doodle !== 'none';
    if (hasDoodle) drawDoodle(ctx, c.doodle, W - M - 124, 138, 124, m.index * 5 + 1, p.ink);

    var y = 196;
    if (c.eyebrow) {
      drawTracked(ctx, c.eyebrow, M, y, 36, '400', hFam, 1.8, p.eyebrow);
      y += 62;
    }

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });

    /* 아래에 숫자·본문·표가 있으면 제목에 쓸 수 있는 높이가 줄어든다 */
    var more = !!(rows.length || c.num || c.body);
    var titleMax = more ? 300 : 400;
    var titleHard = more ? 340 : 470;

    var tf = fitBlock(ctx, c.title || '', CW, titleMax, scaleSizes([96, 90, 84, 78, 72, 66, 60, 54, 48], fa.k), 1.3, tW, tFam,
      { minLines: 2, maxLines: 6, hardMax: titleHard });
    clipFit(tf, Math.max(1, Math.floor(titleHard / tf.lh)));
    if (tf.lines.join('')) drawFit(ctx, tf, M, y, p.ink);
    var tb = y + tf.h;

    var uw = Math.min(CW * 0.6, 540);
    strokeSketch(ctx, [[M - 2, tb + 34], [M + uw * 0.5, tb + 27], [M + uw, tb + 35]],
      { rnd: r, jit: 1.7, width: 2.6, alpha: 0.5, color: p.frame });

    var footY = H - 196;
    var contentTop = tb + 100;

    /* 본문이 쓸 높이를 먼저 어림하고, 그만큼을 남기고 숫자 크기를 정한다 */
    var bodyProbe = null;
    if (c.body) {
      bodyProbe = fitBlock(ctx, c.body, CW, 200, scaleSizes([33, 31, 29, 27, 25], fa.k), 1.9, bW, bFam,
        { minLines: 3, maxLines: 8, hardMax: 320 });
    }
    var bodyTarget = bodyProbe ? Math.min(bodyProbe.h, bodyProbe.lh * 6) : 0;
    var bodyWant = Math.min(bodyTarget, 175);

    var rowH = rows.length ? 72 : 0;
    var tableH = rows.length * rowH;
    var tableY = footY - tableH;
    var innerBot = rows.length ? tableY - 46 : footY;

    var plan = null;
    for (var ns = 126; ns >= 56; ns -= 6) {
      var num = c.num ? measureNum(ctx, c.num, c.unit, CW * 0.72, ns, fa.on ? fa.wT : '700', fa.on ? tFam : F.batang, bFam, 0.3) : null;
      var numH = num ? num.totalHeight + 34 : 0;
      var bodyTop = contentTop + numH;
      var avail = innerBot - bodyTop;
      plan = { num: num, rowH: rowH, tableY: tableY, tableH: tableH, bodyTop: bodyTop, avail: avail };
      if (!c.body || avail >= bodyWant || ns <= 56) break;
    }

    if (!rows.length && c.num && c.body && plan.num) {
      /* 숫자 + 본문을 아래에 묶어 둔다(본문이 실제로 그려질 만큼만 자리를 잡는다) */
      var keep = Math.min(bodyTarget || 120, Math.max(plan.avail, 0) || 120);
      var blockH = plan.num.totalHeight + 40 + keep;
      var blockTop = Math.max(contentTop, footY - blockH);
      plan.numTop = blockTop;
      plan.bodyTop = blockTop + plan.num.totalHeight + 40;
      plan.avail = footY - plan.bodyTop;
    }

    if (c.num && plan.num) {
      var ny = plan.numTop == null ? contentTop : plan.numTop;
      sketchCircle(ctx, M + plan.num.width / 2, ny + plan.num.size * 0.5,
        plan.num.width / 2 + 26, plan.num.size * 0.54,
        { rnd: r, jit: 2.4, width: 2.6, alpha: 0.4, color: p.frame });
      ctx.font = font(plan.num.size, fa.on ? fa.wT : '700', fa.on ? tFam : F.batang);
      ctx.fillStyle = p.point;
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, ny);
      if (c.unit) {
        ctx.font = font(plan.num.unitSize, '400', bFam);
        ctx.fillStyle = p.mute;
        ctx.fillText(c.unit, M + plan.num.width + plan.num.gap, ny + plan.num.size * 0.55);
      }
    }

    if (c.body && plan.avail >= 46) {
      var bf = fitBlock(ctx, c.body, CW, plan.avail, scaleSizes([37, 35, 33, 31, 29, 27, 25], fa.k), 1.9, bW, bFam,
        { minLines: 5, maxLines: 10, hardMax: plan.avail });
      var room = Math.max(1, Math.floor(plan.avail / bf.lh));
      clipFit(bf, rows.length ? Math.min(room, 6) : room);
      if (bf.h <= plan.avail + 1) drawFit(ctx, bf, M, plan.bodyTop, p.soft);
    }

    if (rows.length) drawNoteTable(ctx, rows, M, plan.tableY, CW, plan.rowH, r, p, fa);

    strokeSketch(ctx, [[M, H - 168], [M + 112, H - 172]], { rnd: r, jit: 1.1, width: 2, alpha: 0.42, color: p.frame });
    if (m.brand) drawTracked(ctx, m.brand, M, H - 150, 36, '400', hFam, 1.4, p.mute);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 144, 30, '400', hFam, 1.4, p.mute, 'right');
  }

  function drawNoteTable(ctx, rows, x, y, w, rowH, r, p, fa) {
    var bFam = fa.body || F.dodum, bW = fa.body ? fa.wB : '400';
    var tFam = fa.title || F.batang, tW = fa.title ? fa.wT : '700';
    rows.forEach(function (row, i) {
      var ry = y + i * rowH + (rowH - 32) / 2;
      strokeSketch(ctx, [[x, ry], [x + 28, ry - 2], [x + 30, ry + 30], [x + 1, ry + 31]],
        { close: true, rnd: r, jit: 0.9, width: 1.7, alpha: 0.45, color: p.frame });
      strokeSketch(ctx, [[x + 7, ry + 17], [x + 13, ry + 24], [x + 24, ry + 7]],
        { rnd: r, jit: 0.7, width: 2.1, alpha: 0.55, color: p.frame });

      ctx.font = font(30, bW, bFam);
      ctx.fillStyle = p.soft;
      ctx.textAlign = 'left';
      ctx.fillText(row.k || '', x + 52, ry + 1);

      if (row.v) {
        ctx.font = font(32, tW, tFam);
        ctx.fillStyle = p.ink;
        ctx.textAlign = 'right';
        ctx.fillText(row.v, x + w, ry);
        ctx.textAlign = 'left';
      }
    });
  }

  /* ───────── 2. 매거진 ───────── */

  function renderMagazine(ctx, c, m, p, fa) {
    var M = 96, CW = W - M * 2;
    var tFam = fa.title || F.serif, tW = fa.title ? fa.wT : '700';
    var bFam = fa.body || F.sans, bW = fa.body ? fa.wB : '400';
    var strong = p.dark ? 'rgba(255,255,255,.8)' : 'rgba(35,32,25,.8)';

    drawTracked(ctx, c.eyebrow || 'CARD', M, 62, 20, '500', bFam, 3.2, p.eyebrow);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total) + (m.date ? '   ·   ' + m.date : ''),
      W - M, 62, 18, '400', bFam, 2.2, p.mute, 'right');

    ctx.fillStyle = strong;
    ctx.fillRect(M, 108, CW, 1);

    var y = 180;
    var tf = fitBlock(ctx, c.title || '', CW, 360, scaleSizes([86, 78, 70, 63, 56, 50, 46], fa.k), 1.34, tW, tFam,
      { minLines: 2, maxLines: 6, hardMax: 440 });
    clipFit(tf, Math.max(1, Math.floor(440 / tf.lh)));
    if (tf.lines.join('')) drawFit(ctx, tf, M, y, p.ink);
    var tb = y + tf.h;

    var ruleY = tb + 44;
    ctx.fillStyle = p.line;
    ctx.fillRect(M, ruleY, CW, 1);

    var after = ruleY + 58;
    if (c.num) {
      var num = measureNum(ctx, c.num, c.unit, CW * 0.8, 118, fa.on ? fa.wT : '900', fa.on ? tFam : F.serif, bFam, 0.26);
      ctx.font = font(num.size, fa.on ? fa.wT : '900', fa.on ? tFam : F.serif);
      ctx.fillStyle = p.point;
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, after);
      if (c.unit) {
        ctx.font = font(num.unitSize, '400', bFam);
        ctx.fillStyle = p.mute;
        ctx.fillText(c.unit, M + num.width + num.gap, after + num.size * 0.55);
      }
      after += num.size * 1.02;
      ctx.fillStyle = p.line;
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
      var bf = fitBlock(ctx, c.body, CW, avail, scaleSizes([33, 31, 29, 27, 25], fa.k), 1.95, bW, bFam,
        { minLines: 4, maxLines: 10, hardMax: avail });
      var room = Math.max(1, Math.floor(avail / bf.lh));
      clipFit(bf, rows.length ? Math.min(room, 6) : room);
      if (bf.h <= avail + 1) drawFit(ctx, bf, M, after, p.soft);
    }

    if (rows.length) drawMagTable(ctx, rows, M, tableY, CW, rowH, p, fa);

    ctx.fillStyle = strong;
    ctx.fillRect(M, footRule, CW, 1);
    if (m.brand) drawTracked(ctx, m.brand, M, footRule + 32, 19, '500', bFam, 3.4, p.eyebrow);
    drawTracked(ctx, pad(m.index) + ' — ' + pad(m.total), W - M, footRule + 32, 18, '400', bFam, 2.4, p.mute, 'right');
  }

  function drawMagTable(ctx, rows, x, y, w, rowH, p, fa) {
    var tFam = fa.title || F.serif, tW = fa.title ? fa.wT : '400';
    var bFam = fa.body || F.sans;
    var strong = p.dark ? 'rgba(255,255,255,.75)' : 'rgba(35,32,25,.75)';
    ctx.fillStyle = strong;
    ctx.fillRect(x, y, w, 1.6);
    rows.forEach(function (row, i) {
      var ry = y + i * rowH;
      drawTracked(ctx, row.k || '', x, ry + 26, 22, '400', bFam, 1.6, p.mute);
      if (row.v) {
        ctx.font = font(31, tW, tFam);
        ctx.fillStyle = p.ink;
        ctx.textAlign = 'right';
        ctx.fillText(row.v, x + w, ry + 19);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = p.line;
      ctx.fillRect(x, ry + rowH - 1, w, 1);
    });
    ctx.fillStyle = strong;
    ctx.fillRect(x, y + rows.length * rowH, w, 1.6);
  }

  /* ───────── 3. 클린 숫자 ───────── */

  function renderFintech(ctx, c, m, p, fa) {
    var M = 96, CW = W - M * 2;
    var tFam = fa.title || F.sans, tW = fa.title ? fa.wT : '700';
    var bFam = fa.body || F.sans, bW = fa.body ? fa.wB : '400';
    var nFam = fa.on ? tFam : F.num;

    drawTracked(ctx, c.eyebrow || 'SUMMARY', M, 90, 19, '500', bFam, 4, p.eyebrow);

    var y = 168;
    if (c.num) {
      var num = measureNum(ctx, c.num, c.unit, CW, 196, fa.on ? fa.wT : '700', nFam, bFam, 0.26);
      ctx.font = font(num.size, fa.on ? fa.wT : '700', nFam);
      ctx.fillStyle = p.point;
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, y);
      if (c.unit) {
        ctx.font = font(num.unitSize, '500', bFam);
        ctx.fillStyle = p.mute;
        ctx.fillText(c.unit, M + num.width + num.gap, y + num.size * 0.62);
      }
      y += num.size * 1.02 + 40;
    }

    var tf = fitBlock(ctx, c.title || '', CW, 260, scaleSizes([50, 46, 42, 38, 34, 30, 27], fa.k), 1.32, tW, tFam,
      { minLines: 2, maxLines: 5, hardMax: 330 });
    clipFit(tf, Math.max(1, Math.floor(330 / tf.lh)));
    if (tf.lines.join('')) drawFit(ctx, tf, M, y, p.ink);
    var tb = y + tf.h;

    var rows = (c.table || []).filter(function (x) { return (x.k && x.k.trim()) || (x.v && x.v.trim()); });
    var footY = H - 168;
    var rowH = rows.length > 3 ? 70 : 80;
    var tableH = rows.length * rowH;
    var tableY = footY - tableH;

    var bodyTop = tb + 34;
    var avail = (rows.length ? tableY - 40 : footY) - bodyTop;
    if (c.body && avail > 46) {
      var bf = fitBlock(ctx, c.body, CW, avail, scaleSizes([29, 27, 25, 23], fa.k), 1.72, bW, bFam,
        { minLines: 3, maxLines: 8, hardMax: avail });
      var room = Math.max(1, Math.floor(avail / bf.lh));
      clipFit(bf, Math.min(room, 5));
      if (bf.h <= avail + 1) drawFit(ctx, bf, M, bodyTop, p.soft);
    }

    if (rows.length) {
      ctx.fillStyle = p.ink;
      ctx.fillRect(M, tableY, CW, 2.5);
      rows.forEach(function (row, i) {
        var ry = tableY + i * rowH;
        ctx.font = font(26, bW, bFam);
        ctx.fillStyle = p.mute;
        ctx.textAlign = 'left';
        ctx.fillText(row.k || '', M, ry + (rowH - 30) / 2 + 2);
        if (row.v) {
          ctx.font = font(34, fa.on ? fa.wT : '600', fa.on ? tFam : bFam);
          ctx.fillStyle = p.ink;
          ctx.textAlign = 'right';
          ctx.fillText(row.v, W - M, ry + (rowH - 30) / 2 - 1);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = p.line;
        ctx.fillRect(M, ry + rowH - 1, CW, 1);
      });
      ctx.fillStyle = p.ink;
      ctx.fillRect(M, tableY + rows.length * rowH, CW, 2.5);
    }

    if (m.brand) drawTracked(ctx, m.brand, M, H - 118, 19, '500', bFam, 2.6, p.mute);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 118, 18, '400', bFam, 1.6, p.mute, 'right');
  }

  /* ───────── 4. 사진 풀블리드 ───────── */

  function renderPhoto(ctx, c, m, p, fa, hasImg) {
    var M = 88, CW = W - M * 2;
    var tFam = fa.title || F.sans, tW = fa.title ? fa.wT : '700';
    var bFam = fa.body || F.sans, bW = fa.body ? fa.wB : '400';

    if (!hasImg) return renderPhotoType(ctx, c, m, p, fa);

    if (c.eyebrow) drawTracked(ctx, c.eyebrow, M, 94, 21, '500', bFam, 3.6, p.eyebrow);

    var brandY = H - 90;
    if (m.brand) drawTracked(ctx, m.brand, M, brandY, 22, '500', bFam, 2.4, p.mute);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, brandY, 20, '400', bFam, 1.6, p.mute, 'right');

    var bottom = brandY - 48;
    var tf = fitBlock(ctx, c.title || '', CW, 380, scaleSizes([94, 86, 78, 70, 62, 56], fa.k), 1.26, tW, tFam,
      { minLines: 2, maxLines: 5, hardMax: 470 });
    clipFit(tf, Math.max(1, Math.floor(470 / tf.lh)));
    var titleH = tf.lines.length ? tf.h : 0;
    var titleTop = bottom - titleH;

    var bf = null;
    if (c.body) {
      bf = fitBlock(ctx, c.body, CW, 220, scaleSizes([31, 29, 27, 25, 23], fa.k), 1.62, bW, bFam,
        { minLines: 3, maxLines: 7, hardMax: 300 });
      clipFit(bf, Math.max(1, Math.floor(240 / bf.lh)));
    }
    var bodyTop = titleTop - (bf ? bf.h + 24 : 0);

    if (c.num) {
      var num = measureNum(ctx, c.num, c.unit, CW, 56, fa.on ? fa.wT : '700', fa.on ? tFam : bFam, bFam, 0.62);
      ctx.font = font(num.size, fa.on ? fa.wT : '700', fa.on ? tFam : bFam);
      ctx.fillStyle = p.point;
      ctx.textAlign = 'left';
      ctx.fillText(c.num, M, bodyTop - 60);
      if (c.unit) {
        ctx.font = font(num.unitSize, '400', bFam);
        ctx.fillText(c.unit, M + num.width + 10, bodyTop - 60);
      }
    }

    if (p.bg.id === 'auto') {
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 4;
    }
    if (bf && bf.h) drawFit(ctx, bf, M, bodyTop, p.soft);
    if (titleH) drawFit(ctx, tf, M, titleTop, p.ink);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  /* 사진이 없을 때: 활자 카드로 쓴다(빈 배경 위 가운데 정렬) */
  function renderPhotoType(ctx, c, m, p, fa) {
    var M = 88, CW = W - M * 2;
    var tFam = fa.title || F.batang, tW = fa.title ? fa.wT : '700';
    var bFam = fa.body || F.dodum, bW = fa.body ? fa.wB : '400';
    var r = rng(4242);

    if (p.bg.id === 'auto') {
      strokeSketch(ctx, [[58, 66], [1022, 58], [1016, 1022], [64, 1016]],
        { close: true, rnd: r, jit: 1.2, width: 1.8, alpha: 0.22, color: p.frame });
    }

    if (c.eyebrow) drawTracked(ctx, c.eyebrow, M, 96, 21, '500', bFam, 3.6, p.eyebrow);
    if (m.brand) drawTracked(ctx, m.brand, M, H - 116, 22, '500', bFam, 2.4, p.mute);
    drawTracked(ctx, pad(m.index) + ' / ' + pad(m.total), W - M, H - 116, 20, '400', bFam, 1.6, p.mute, 'right');

    var tf = fitBlock(ctx, c.title || '', CW, 520, scaleSizes([96, 88, 80, 72, 64, 58, 52], fa.k), 1.3, tW, tFam,
      { minLines: 2, maxLines: 6, hardMax: 620 });
    clipFit(tf, Math.max(1, Math.floor(620 / tf.lh)));
    var bf = null;
    if (c.body) {
      bf = fitBlock(ctx, c.body, CW, 210, scaleSizes([34, 32, 30, 28, 26], fa.k), 1.78, bW, bFam,
        { minLines: 2, maxLines: 6, hardMax: 300 });
      clipFit(bf, Math.max(1, Math.floor(230 / bf.lh)));
    }
    var gap = bf ? 44 : 0;
    var total = tf.h + gap + (bf ? bf.h : 0);
    var top = Math.max(300, 548 - total / 2);

    drawFit(ctx, tf, M, top, p.ink);
    if (bf && bf.h) {
      ctx.fillStyle = p.line;
      ctx.fillRect(M, top + tf.h + 22, 96, 1);
      drawFit(ctx, bf, M, top + tf.h + gap, p.soft);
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
    var img = opt.img || null;
    var tpl = card.template || 'note';

    /* [ ] 는 포스터에서만 포인트 색 표시다. 다른 템플릿에서는 글자만 남긴다. */
    if (tpl !== 'poster' && (String(card.title || '').indexOf('[') >= 0 || String(card.body || '').indexOf('[') >= 0)) {
      var copy = {};
      for (var k in card) copy[k] = card[k];
      copy.title = String(card.title || '').replace(/[[\]]/g, '');
      copy.body = String(card.body || '').replace(/[[\]]/g, '');
      card = copy;
    }

    var p = paletteOf(card, !!img);
    var fa = famOf(card);

    ctx.save();
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.letterSpacing = '0px';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    paintBg(ctx, p.bg, tpl, img);

    switch (tpl) {
      case 'poster': renderPoster(ctx, card, m, p, fa); break;
      case 'magazine': renderMagazine(ctx, card, m, p, fa); break;
      case 'fintech': renderFintech(ctx, card, m, p, fa); break;
      case 'photo': renderPhoto(ctx, card, m, p, fa, !!img); break;
      default: renderNote(ctx, card, m, p, fa);
    }
    ctx.restore();
  }

  /* 지금 카드가 쓰는 폰트 스펙(미리 로드용) */
  function fontSpecs(card) {
    card = card || {};
    var out = [];
    var seen = {};
    function add(family, weight) {
      if (!family) return;
      var spec = weight + ' 40px "' + family + '"';
      if (seen[spec]) return;
      seen[spec] = 1;
      out.push({ spec: spec, family: family, weight: weight });
    }
    (TEMPLATE_FONTS[card.template || 'note'] || []).forEach(function (x) { add(x[0], x[1]); });
    [card.font, card.fontTitle, card.fontBody].forEach(function (id) {
      var f = FONTS[id];
      if (f && f.family) { add(f.family, f.wT || '400'); add(f.family, f.wB || '400'); }
    });
    return out;
  }

  global.CardStudioRender = {
    W: W, H: H, TEMPLATES: TEMPLATES, DOODLE_KEYS: DOODLE_KEYS,
    FONTS: FONTS, FONT_ORDER: FONT_ORDER, BACKGROUNDS: BACKGROUNDS,
    renderCard: renderCard, drawDoodle: drawDoodle, paperTexture: paperTexture,
    fontSpecs: fontSpecs, resolveBg: resolveBg, paletteOf: paletteOf, isDarkHex: isDarkHex,
    setBgImages: setBgImages, imagePresets: imagePresets,
    _util: { wrapText: wrapText, fitBlock: fitBlock, pad: pad, countParas: countParas, paintBg: paintBg }
  };
})(typeof window !== 'undefined' ? window : globalThis);
