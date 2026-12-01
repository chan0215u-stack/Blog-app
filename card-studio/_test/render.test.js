/* quickjs 스텁으로 render.js 를 실제로 돌려보는 검사 */
var calls = { fillText: 0 };

function makeCtx() {
  var o = {
    font: '', textAlign: 'left', textBaseline: 'top',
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
    return { width: String(s).length * size * 0.95 };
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
eval(fs.readFileSync('js/render.js', 'utf8'));

var R = globalThis.CardStudioRender;
if (!R) throw new Error('CardStudioRender 없음');

var base = {
  id: 'x', eyebrow: '내집일지 · 고정비',
  title: '매달 새는 돈은 큰 지출이 아니라 작은 구독에서 나온다, 정말로 그럴까',
  body: '한 달에 3만 원, 1년이면 36만 원. 안 쓰는 구독 하나만 정리해도 내집 마련 통장에 남는 돈이 생긴다. 길게 쓰면 이렇게 여러 줄로 접히는지도 같이 본다.',
  num: '36만', unit: '원 / 1년', doodle: 'house',
  table: [{ k: '안 쓰는 구독', v: '월 1.2만' }, { k: '통신 요금제', v: '월 0.8만' }]
};

var results = [];
['note', 'magazine', 'fintech', 'photo'].forEach(function (t) {
  var c = {};
  for (var k in base) c[k] = base[k];
  c.template = t;
  calls.fillText = 0;
  var ctx = makeCtx();
  R.renderCard(ctx, c, { index: 2, total: 4, brand: '99년생 부부의 내집일지', date: '2026.12.01' },
    { img: t === 'photo' ? { width: 1200, height: 1600 } : null });
  results.push(t + ': fillText ' + calls.fillText);
});

// 빈 카드
['note', 'magazine', 'fintech', 'photo'].forEach(function (t) {
  var c = { template: t, title: '', body: '', num: '', unit: '', table: [], doodle: 'none' };
  R.renderCard(makeCtx(), c, { index: 1, total: 1, brand: '', date: '' }, {});
});
results.push('빈 카드 4종 통과');

// 아주 긴 제목 / 긴 표
var long = {
  template: 'note',
  title: '아주 긴 제목을 넣으면 글자가 줄어들면서 겹치지 않고 들어가야 한다 정말로 그런지 확인하는 중이다 계속 길게',
  body: '본문도 아주 길게 넣어 본다. '.repeat(20),
  num: '1234567890', unit: '원', doodle: 'coin',
  table: [{ k: 'a', v: '1' }, { k: 'b', v: '2' }, { k: 'c', v: '3' }, { k: 'd', v: '4' }]
};
R.renderCard(makeCtx(), long, { index: 1, total: 1, brand: '챈log', date: '2026.12.01' }, {});
results.push('긴 제목/긴 본문 통과');

// 낙서 전부
R.DOODLE_KEYS.forEach(function (d) {
  R.drawDoodle(makeCtx(), d, 0, 0, 120, 1);
});
results.push('낙서 ' + R.DOODLE_KEYS.length + '종 통과');

results.join('\n');
