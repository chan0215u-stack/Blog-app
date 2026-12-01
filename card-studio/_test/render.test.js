/* quickjs/노드 스텁으로 render.js 를 실제로 돌려보는 검사
   node _test/render.test.js  (실패하면 exit 1) */
var calls = { fillText: 0 };
var fail = 0;
function ok(name, cond, extra) {
  if (cond) { console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

function makeCtx() {
  var o = {
    font: '', textAlign: 'left', textBaseline: 'top', letterSpacing: '0px',
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
    shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
    lineCap: '', lineJoin: ''
  };
  ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'fill', 'fillRect',
    'clearRect', 'drawImage', 'translate', 'scale', 'arc', 'setTransform',
    'strokeRect', 'rect', 'closePath'].forEach(function (k) {
    o[k] = function () { };
  });
  o.createLinearGradient = function () { return { addColorStop: function () { } }; };
  o.measureText = function (s) {
    var m = /(\d+)px/.exec(o.font);
    var size = m ? +m[1] : 16;
    // 한글은 1em, 영문·숫자는 0.55em 로 흉내
    var w = 0;
    String(s).split('').forEach(function (ch) {
      w += (/[a-zA-Z0-9]/.test(ch) ? 0.55 : 1) * size;
    });
    return { width: w };
  };
  o.fillText = function (s) { calls.fillText++; };
  return o;
}

globalThis.document = {
  createElement: function () {
    return { width: 0, height: 0, getContext: function () { return makeCtx(); } };
  }
};

var fs = require('fs');
eval(fs.readFileSync(__dirname + '/../js/render.js', 'utf8'));

var R = globalThis.CardStudioRender;
if (!R) throw new Error('CardStudioRender 없음');

console.log('# 등록 정보');
ok('템플릿 5종(포스터 포함)', R.TEMPLATES.length === 5, R.TEMPLATES.map(function (t) { return t.id; }).join(','));
ok('템플릿 1번이 포스터', R.TEMPLATES[0].id === 'poster', R.TEMPLATES[0].id);
ok('글씨체 16종 이상', R.FONT_ORDER.length >= 16, R.FONT_ORDER.length);
ok('배경 10종 이상', R.BACKGROUNDS.length >= 10, R.BACKGROUNDS.length);
ok('사진·이미지 배경 4종', R.imagePresets().length === 4, R.imagePresets().map(function (b) { return b.id; }).join(','));
ok('글씨체 모두 css 또는 auto', R.FONT_ORDER.every(function (id) { return !!R.FONTS[id]; }));

console.log('# 줄바꿈 (Enter 우선)');
var ctx = makeCtx();
ctx.font = '400 40px x';
var w3 = R._util.wrapText(ctx, '짧은줄\n다른 줄\n셋째 줄', 10000);
ok('엔터 2개 → 3줄', w3.length === 3, JSON.stringify(w3));
var wBlank = R._util.wrapText(ctx, '위\n\n아래', 10000);
ok('빈 줄도 한 줄로 보존', wBlank.length === 3 && wBlank[1] === '', JSON.stringify(wBlank));
var wLong = R._util.wrapText(ctx, '아주 긴 한 줄을 넣으면 폭에 맞춰 자동으로 접혀야 한다는 것을 확인하는 문장입니다', 400);
ok('긴 한 줄은 자동 접힘', wLong.length > 1, wLong.length);
var wMix = R._util.wrapText(ctx, '한 줄\n두 번째 줄은 아주 길어서 접혀야 한다는 것을 확인하는 문장입니다 마지막', 400);
ok('엔터 + 자동 줄바꿈 혼합', wMix.length > 2 && wMix[0] === '한 줄', JSON.stringify(wMix.slice(0, 3)));
var crlf = R._util.wrapText(ctx, 'a\r\nb', 10000);
ok('CRLF 도 두 줄', crlf.length === 2, JSON.stringify(crlf));

console.log('# 렌더 (템플릿 × 글씨체 × 배경 × 글자색)');
var base = {
  id: 'x', eyebrow: '내집일지 · 고정비',
  title: '매달 새는 돈은\n작은 구독에서 나온다',
  body: '한 달에 3만 원,\n1년이면 36만 원.\n안 쓰는 구독 하나만 정리해도 남는 돈이 생긴다.',
  num: '36만', unit: '원 / 1년', doodle: 'house',
  table: [{ k: '안 쓰는 구독', v: '월 1.2만' }, { k: '통신 요금제', v: '월 0.8만' }]
};
var errors = [];
['poster', 'note', 'magazine', 'fintech', 'photo'].forEach(function (t) {
  R.FONT_ORDER.forEach(function (fid) {
    R.BACKGROUNDS.forEach(function (bg) {
      var c = {};
      for (var k in base) c[k] = base[k];
      c.template = t; c.font = fid; c.bg = bg.id;
      c.colorTitle = '#7C2F3C'; c.colorBody = '#5B6B3B'; c.colorPoint = '#1E2B45';
      try {
        R.renderCard(makeCtx(), c, { index: 2, total: 4, brand: '99년생 부부의 내집일지', date: '2026.12.01' },
          { img: t === 'photo' || bg.id === 'photo' ? { width: 1200, height: 1600 } : null });
      } catch (e) {
        errors.push(t + '/' + fid + '/' + bg.id + ': ' + e.message);
      }
    });
  });
});
ok('템플릿×글씨체×배경 전 조합 렌더', errors.length === 0, errors.slice(0, 3).join(' | '));

console.log('# 엔터 줄 수가 캔버스에 살아남는지');
function countDrawn(card) {
  var drawn = [];
  var c = makeCtx();
  var orig = c.fillText;
  c.fillText = function (s, x, y) { drawn.push(String(s)); orig(s, x, y); };
  R.renderCard(c, card, { index: 1, total: 1, brand: 'b', date: '' }, {});
  return drawn;
}
var three = { template: 'note', title: '첫째 줄\n둘째 줄\n셋째 줄', body: '', num: '', unit: '', table: [], doodle: 'none', font: 'auto' };
var d3 = countDrawn(three);
ok('제목 3줄이 모두 그려짐', ['첫째 줄', '둘째 줄', '셋째 줄'].every(function (s) { return d3.indexOf(s) >= 0; }), JSON.stringify(d3));
var five = { template: 'note', title: '1\n2\n3\n4\n5', body: '', num: '', unit: '', table: [], doodle: 'none', font: 'auto' };
var d5 = countDrawn(five);
ok('제목 5줄도 잘리지 않음', ['1', '2', '3', '4', '5'].every(function (s) { return d5.indexOf(s) >= 0; }), JSON.stringify(d5));

/* 제목이 길어도 숫자·본문이 사라지지 않아야 한다 */
var heavy = {
  template: 'note', font: 'gowunbatang', doodle: 'none', unit: '원 / 1년', num: '36만', table: [],
  title: '구독 하나 정리하고\n요금제 바꾸고\n남은 돈은\n적금으로 넘겼다',
  body: '줄바꿈을 넣은 본문입니다.\n엔터를 친 자리에서 그대로 끊겨요.\n자동으로 접히는 건 한 줄이 너무 길 때뿐입니다.'
};
var dh = countDrawn(heavy);
var bodyDrawn = dh.filter(function (s) { return s.indexOf('줄바꿈') >= 0 || s.indexOf('엔터를') >= 0 || s.indexOf('자동으로') >= 0; });
ok('긴 제목에서도 본문이 그려짐', bodyDrawn.length >= 2, JSON.stringify(dh));
ok('긴 제목에서도 숫자가 그려짐', dh.indexOf('36만') >= 0, JSON.stringify(dh));

console.log('# 빈 카드 / 긴 카드');
['poster', 'note', 'magazine', 'fintech', 'photo'].forEach(function (t) {
  try {
    R.renderCard(makeCtx(), { template: t, title: '', body: '', num: '', unit: '', table: [], doodle: 'none' },
      { index: 1, total: 1, brand: '', date: '' }, {});
  } catch (e) { errors.push('empty ' + t + ': ' + e.message); }
});
ok('빈 카드 5종', errors.length === 0, errors.join(' | '));

var long = {
  template: 'note',
  title: '아주 긴 제목을 넣으면 글자가 줄어들면서 겹치지 않고 들어가야 한다 정말로 그런지 확인하는 중이다 계속 길게',
  body: '본문도 아주 길게 넣어 본다. '.repeat(20),
  num: '1234567890', unit: '원', doodle: 'coin',
  table: [{ k: 'a', v: '1' }, { k: 'b', v: '2' }, { k: 'c', v: '3' }, { k: 'd', v: '4' }]
};
try { R.renderCard(makeCtx(), long, { index: 1, total: 1, brand: '챈log', date: '2026.12.01' }, {}); ok('긴 제목/긴 본문', true); }
catch (e) { ok('긴 제목/긴 본문', false, e.message); }

R.DOODLE_KEYS.forEach(function (d) { R.drawDoodle(makeCtx(), d, 0, 0, 120, 1); });
ok('낙서 ' + R.DOODLE_KEYS.length + '종', true);

console.log('# 폰트 스펙');
var specs = R.fontSpecs({ template: 'note', font: 'maruburi' });
ok('마루부리 스펙 포함', specs.some(function (s) { return s.family === 'MaruBuri' && s.weight === '700'; }), JSON.stringify(specs));
var specs2 = R.fontSpecs({ template: 'note', font: 'auto' });
ok('auto 는 템플릿 폰트만', specs2.every(function (s) { return s.family !== 'MaruBuri'; }));

console.log('# 어두운 배경 자동 글자색');
var darkPal = R.paletteOf({ template: 'note', bg: 'charcoal' }, false);
ok('딥 차콜 → 흰 글씨', darkPal.ink === '#FFFFFF', darkPal.ink);
var lightPal = R.paletteOf({ template: 'note', bg: 'cream' }, false);
ok('미색 → 먹색 글씨', lightPal.ink === '#232019', lightPal.ink);
var over = R.paletteOf({ template: 'note', bg: 'charcoal', colorTitle: '#7C2F3C' }, false);
ok('직접 고른 색이 우선', over.ink === '#7C2F3C', over.ink);

console.log(fail ? '\n실패 ' + fail + '건' : '\n전부 통과');
process.exit(fail ? 1 : 0);
