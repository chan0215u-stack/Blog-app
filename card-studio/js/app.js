/* card-studio — app.js
   카드 상태, 편집 UI, PNG 내보내기(공유 시트 → 길게 눌러 저장 뷰어). */
(function () {
  'use strict';

  var R = window.CardStudioRender;
  var STORE = 'cardStudio.v1';
  var W = R.W, H = R.H;

  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function pad(n) { return ('0' + n).slice(-2); }
  function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  }

  var preview = $('#preview');
  var pctx = preview.getContext('2d');

  /* ───────── 초기 카드 ───────── */

  function blankCard(tpl) {
    return {
      id: uid(), template: tpl || 'poster', eyebrow: '', title: '', body: '',
      num: '', unit: '', table: [], doodle: 'none', photo: null,
      font: 'auto', fontTitle: null, fontBody: null,
      colorTitle: null, colorBody: null, colorPoint: null, bg: 'auto', bgColor: '#F6F1E6'
    };
  }

  function seedState() {
    return {
      brand: '99년생 부부의 내집일지',
      date: todayStr(),
      bulk: false,
      cards: [
        {
          id: uid(), template: 'note', doodle: 'house',
          eyebrow: '내집일지 · 고정비',
          title: '매달 새는 돈은\n작은 구독에서 나온다',
          body: '안 쓰는 구독 하나만 정리해도 1년에 이만큼이 남는다.',
          num: '36만', unit: '원 / 1년',
          table: [],
          photo: null
        },
        {
          id: uid(), template: 'magazine', doodle: 'none',
          eyebrow: 'COLUMN',
          title: '적금보다 먼저\n정리해야 할 것',
          body: '저축은 남은 돈으로 하는 게 아니다.\n고정비를 먼저 손보면 같은 월급에서\n남는 금액이 달라진다.',
          num: '', unit: '',
          table: [{ k: '월 저축', v: '80만 원' }, { k: '월 고정비', v: '54만 원' }],
          photo: null
        },
        {
          id: uid(), template: 'fintech', doodle: 'none',
          eyebrow: '12월 고정지출',
          title: '지난달보다 3만 원 줄었다',
          body: '구독 두 개를 정리하고 요금제를 바꾼 결과.\n다음 달 목표는 50만 원.',
          num: '54', unit: '만 원',
          table: [{ k: '주거 · 관리비', v: '18만' }, { k: '통신 · 구독', v: '7만' }, { k: '보험 · 교통', v: '29만' }],
          photo: null
        },
        {
          id: uid(), template: 'photo', doodle: 'none',
          eyebrow: 'WEEKEND',
          title: '온수역 골목,\n겨울 저녁 산책',
          body: '붕어빵 집 앞에서 잠깐 멈추는 시간.',
          num: '', unit: '', table: [], photo: null
        }
      ]
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.cards || !s.cards.length) return null;
      return s;
    } catch (e) { return null; }
  }

  var state = loadState() || seedState();
  var idx = 0;
  var imgs = {};
  var tab = 'content';
  var busy = false;

  /* ───────── 저장 ───────── */

  var saveTimer = null;
  var quotaWarned = false;
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(STORE, JSON.stringify(state)); }
      catch (e) {
        if (!quotaWarned) {
          quotaWarned = true;
          toast('사진이 커서 자동 저장이 안 됐어요. 사진을 빼거나 줄여 주세요.');
        }
      }
    }, 380);
  }

  /* ───────── 폰트 ───────── */

  function textOf(card) {
    var t = state.brand + '0123456789.,%/·— ' + state.date;
    if (card) {
      t += ' ' + (card.eyebrow || '') + ' ' + (card.title || '') + ' ' + (card.body || '') + ' ' + (card.num || '') + ' ' + (card.unit || '');
      (card.table || []).forEach(function (r) { t += ' ' + (r.k || '') + ' ' + (r.v || ''); });
    }
    return t;
  }

  /* 카드에 쓰인 폰트를 실제로 받아 온 뒤에 그린다(바꾼 글씨체가 캔버스에 바로 반영되도록) */
  function ensureFonts(card) {
    var target = card || state.cards[idx];
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var text = textOf(target);
    var jobs = R.fontSpecs(target).map(function (s) {
      try { return document.fonts.load(s.spec, text); } catch (e) { return Promise.resolve(); }
    });
    return Promise.all(jobs).catch(function () { });
  }

  /* ───────── 이미지 ───────── */

  function loadImg(card) {
    if (!card || !card.photo) return Promise.resolve(null);
    if (imgs[card.id]) return Promise.resolve(imgs[card.id]);
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { imgs[card.id] = im; res(im); };
      im.onerror = function () { res(null); };
      im.src = card.photo;
    });
  }

  function compressImage(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var max = 1400;
          var k = Math.min(1, max / Math.max(im.width, im.height));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * k));
          c.height = Math.max(1, Math.round(im.height * k));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.85));
        };
        im.onerror = function () { rej(new Error('사진을 읽지 못했어요')); };
        im.src = fr.result;
      };
      fr.onerror = function () { rej(new Error('사진을 읽지 못했어요')); };
      fr.readAsDataURL(file);
    });
  }

  /* ───────── 그리기 ───────── */

  var paintTimer = null;
  function schedule() {
    clearTimeout(paintTimer);
    paintTimer = setTimeout(function () { ensureFonts().then(paint); }, 55);
  }

  /* 폰트·색·배경을 바꾼 직후: 폰트 로드를 기다렸다가 곧바로 다시 그린다 */
  function paintNow() {
    clearTimeout(paintTimer);
    var card = state.cards[idx];
    return ensureFonts(card).then(function () { paint(); });
  }

  function meta(i) {
    return { index: i + 1, total: state.cards.length, brand: state.brand, date: state.date };
  }

  function paint() {
    var card = state.cards[idx];
    if (!card) return;
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    R.renderCard(pctx, card, meta(idx), { img: imgs[card.id] || null });
    $('#idxNow').textContent = pad(idx + 1);
    $('#idxTotal').textContent = pad(state.cards.length);
    var tpl = R.TEMPLATES.filter(function (t) { return t.id === card.template; })[0];
    $('#tplName').textContent = tpl ? tpl.name : '';
    $('#saveAllLabel').textContent = '전체 ' + state.cards.length + '장 저장';
    warm();
  }

  function paintThumbs() {
    var card = state.cards[idx];
    if (!card) return;
    $$('.tpl').forEach(function (row) {
      var cv = $('.tpl-canvas', row);
      var ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.scale(cv.width / W, cv.height / W);
      var card2 = {};
      for (var k in card) card2[k] = card[k];
      card2.template = row.dataset.tpl;
      R.renderCard(ctx, card2, meta(idx), { img: imgs[card.id] || null });
      row.classList.toggle('on', card.template === row.dataset.tpl);
    });
  }

  function paintDoodleThumbs() {
    $$('.doodle-btn').forEach(function (btn) {
      var cv = $('canvas', btn);
      var ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(0, 0, cv.width, cv.height);
      var name = btn.dataset.doodle;
      if (name === 'none') {
        ctx.strokeStyle = 'rgba(35,32,25,.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cv.width * 0.3, cv.height * 0.5);
        ctx.lineTo(cv.width * 0.7, cv.height * 0.5);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.scale(cv.width / 100, cv.height / 100);
        R.drawDoodle(ctx, name, 8, 8, 84, 3);
        ctx.restore();
      }
      var card = state.cards[idx];
      btn.classList.toggle('on', (card.doodle || 'none') === name);
    });
  }

  /* ───────── 편집 UI ───────── */

  var composing = false;

  function bindField(el, key) {
    function apply(v) {
      var card = state.cards[idx];
      if (!card) return;
      card[key] = v;
      updateCounts();
      saveSoon();
    }
    el.addEventListener('compositionstart', function () { composing = true; });
    el.addEventListener('compositionend', function () { composing = false; apply(el.value); schedule(); });
    el.addEventListener('input', function (e) {
      if (composing || e.isComposing) return;
      apply(el.value);
      schedule();
    });
  }

  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.max(el.scrollHeight, 40) + 'px';
  }

  function updateCounts() {
    var card = state.cards[idx];
    if (!card) return;
    var n = (card.title || '').replace(/\n/g, ' ').length;
    $('#titleCount').textContent = n ? n + '자' : '';
  }

  function syncFields() {
    var card = state.cards[idx];
    if (!card) return;
    $('#fBrand').value = state.brand || '';
    $('#fDate').value = state.date || '';
    $('#fEyebrow').value = card.eyebrow || '';
    $('#fTitle').value = card.title || '';
    $('#fBody').value = card.body || '';
    $('#fNum').value = card.num || '';
    $('#fUnit').value = card.unit || '';
    $$('.preset').forEach(function (b) { b.classList.toggle('on', b.dataset.brand === state.brand); });
    autoGrow($('#fTitle'));
    autoGrow($('#fBody'));
    updateCounts();
    renderTableEditor();
    paintDoodleThumbs();
    updateFieldVisibility();
    syncStyle();
  }

  function updateFieldVisibility() {
    var card = state.cards[idx];
    if (!card) return;
    $('#fieldDoodle').hidden = card.template !== 'note';
    var usesPhoto = card.template === 'photo' || card.bg === 'photo';
    $('#fieldPhoto').hidden = !usesPhoto;
    $('#clearPhoto').hidden = !card.photo;
    $('#bgPhotoClear').hidden = !card.photo;
  }

  /* 표 편집 */
  function renderTableEditor() {
    var card = state.cards[idx];
    var wrap = $('#tableRows');
    wrap.innerHTML = '';
    (card.table || []).forEach(function (row, i) {
      var line = document.createElement('div');
      line.className = 'trow';

      var ik = document.createElement('input');
      ik.className = 'in';
      ik.type = 'text';
      ik.placeholder = '항목';
      ik.value = row.k || '';
      ik.setAttribute('aria-label', '표 항목 ' + (i + 1));

      var iv = document.createElement('input');
      iv.className = 'in';
      iv.type = 'text';
      iv.placeholder = '값';
      iv.value = row.v || '';
      iv.setAttribute('aria-label', '표 값 ' + (i + 1));

      var del = document.createElement('button');
      del.className = 'x';
      del.type = 'button';
      del.textContent = '×';
      del.setAttribute('aria-label', '행 삭제');
      del.addEventListener('click', function () {
        card.table.splice(i, 1);
        renderTableEditor();
        saveSoon();
        schedule();
      });

      [ik, iv].forEach(function (el, col) {
        var key = col ? 'v' : 'k';
        var localCompose = false;
        el.addEventListener('compositionstart', function () { localCompose = true; });
        el.addEventListener('compositionend', function () {
          localCompose = false;
          row[key] = el.value; saveSoon(); schedule();
        });
        el.addEventListener('input', function (e) {
          if (localCompose || e.isComposing) return;
          row[key] = el.value; saveSoon(); schedule();
        });
      });

      line.appendChild(ik);
      line.appendChild(iv);
      line.appendChild(del);
      wrap.appendChild(line);
    });
    if (!(card.table || []).length) {
      var empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = '표가 필요 없으면 비워 두세요.';
      wrap.appendChild(empty);
    }
  }

  /* 낙서 선택 */
  var DOODLE_LABEL = {
    none: '낙서 없음', house: '집', key: '열쇠', star: '별', check: '체크',
    arrow: '화살표', heart: '하트', pin: '핀', book: '책', coin: '동전', bulb: '전구'
  };

  function buildDoodles() {
    var row = $('#doodleRow');
    row.innerHTML = '';
    R.DOODLE_KEYS.forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'doodle-btn';
      b.dataset.doodle = name;
      b.setAttribute('aria-label', '낙서: ' + (DOODLE_LABEL[name] || name));
      b.title = DOODLE_LABEL[name] || name;
      var cv = document.createElement('canvas');
      cv.width = 44; cv.height = 44;
      b.appendChild(cv);
      b.addEventListener('click', function () {
        state.cards[idx].doodle = name;
        paintDoodleThumbs();
        saveSoon();
        schedule();
      });
      row.appendChild(b);
    });
  }

  /* ───────── 스타일: 글씨체 · 글자색 · 배경 ───────── */

  var SWATCHES = [
    ['#232019', '먹색'], ['#FFFFFF', '화이트'], ['#1E2B45', '네이비'],
    ['#7C2F3C', '와인레드'], ['#5B6B3B', '올리브그린'], ['#6D4F39', '브라운'],
    ['#8C8578', '그레이'], ['#C2643F', '테라코타']
  ];

  var COLOR_ROWS = [
    { key: 'colorTitle', label: '제목', dflt: '#232019' },
    { key: 'colorBody', label: '본문', dflt: '#4B4438' },
    { key: 'colorPoint', label: '포인트', dflt: '#232019' }
  ];

  function currentCard() { return state.cards[idx]; }

  function eachCard(fn) {
    if (state.bulk) state.cards.forEach(fn);
    else { var c = currentCard(); if (c) fn(c); }
  }

  function setStyle(key, value) {
    eachCard(function (c) { c[key] = value; });
    saveSoon();
    updateFieldVisibility();
    syncStyle();
    paintNow();
  }

  function buildFonts() {
    var wrap = $('#fontList');
    wrap.innerHTML = '';
    R.FONT_ORDER.forEach(function (id) {
      var f = R.FONTS[id];
      if (!f) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'font-btn';
      b.dataset.font = id;
      var sample = document.createElement('b');
      sample.textContent = '가나다 Aa';
      sample.style.fontFamily = f.css || '"Gowun Batang", serif';
      var nm = document.createElement('span');
      nm.textContent = f.name;
      b.appendChild(sample);
      b.appendChild(nm);
      b.title = f.name + (f.note ? ' · ' + f.note : '');
      b.addEventListener('click', function () {
        eachCard(function (c) { c.font = id; c.fontTitle = null; c.fontBody = null; });
        saveSoon();
        syncStyle();
        paintNow().then(function () {
          if (!f.family) return;
          var ok = false;
          try { ok = document.fonts.check('400 40px "' + f.family + '"'); } catch (e) { ok = false; }
          if (!ok) toast(f.name + ' 글씨체를 못 불러왔어요. 잠시 뒤 다시 확인해 주세요.');
        });
      });
      wrap.appendChild(b);
    });
  }

  function buildColors() {
    COLOR_ROWS.forEach(function (row) {
      var host = $('#' + row.key);
      host.innerHTML = '';

      var head = document.createElement('div');
      head.className = 'cg-head';
      var lab = document.createElement('span');
      lab.className = 'cg-lbl';
      lab.textContent = row.label;
      var reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'cg-reset';
      reset.textContent = '기본';
      reset.addEventListener('click', function () { setStyle(row.key, null); });
      head.appendChild(lab);
      head.appendChild(reset);
      host.appendChild(head);

      var strip = document.createElement('div');
      strip.className = 'cg-row';
      SWATCHES.forEach(function (s) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sw' + (s[0] === '#FFFFFF' ? ' light' : '');
        b.dataset.color = s[0];
        b.title = s[1];
        b.setAttribute('aria-label', row.label + ' ' + s[1]);
        b.style.background = s[0];
        b.addEventListener('click', function () { setStyle(row.key, s[0]); });
        strip.appendChild(b);
      });

      var pick = document.createElement('label');
      pick.className = 'sw pick';
      pick.title = row.label + ' 색 직접 고르기';
      var inp = document.createElement('input');
      inp.type = 'color';
      inp.value = row.dflt;
      inp.dataset.key = row.key;
      inp.addEventListener('input', function () { setStyle(row.key, inp.value); });
      pick.appendChild(inp);
      strip.appendChild(pick);
      host.appendChild(strip);
    });
  }

  function buildBgs() {
    var wrap = $('#bgList');
    wrap.innerHTML = '';
    R.BACKGROUNDS.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bg-sw';
      btn.dataset.bg = b.id;
      var chip = document.createElement('i');
      if (b.img) {
        chip.style.background = '#ddd url(' + b.img + ') center/cover no-repeat';
      } else {
        chip.style.background = b.sw || '#eee';
      }
      var nm = document.createElement('span');
      nm.textContent = b.name;
      btn.appendChild(chip);
      btn.appendChild(nm);
      btn.addEventListener('click', function () {
        var card = currentCard();
        if (b.id === 'photo' && (!card.photo || !state.bulk)) {
          $('#filePhoto').click();
          return;
        }
        eachCard(function (c) { c.bg = b.id; });
        saveSoon();
        updateFieldVisibility();
        syncStyle();
        paintNow();
      });
      wrap.appendChild(btn);
    });
  }

  function syncStyle() {
    var card = currentCard();
    if (!card) return;
    var hasImg = !!(card.photo && imgs[card.id]);
    var pal = R.paletteOf(card, hasImg);

    $$('.font-btn').forEach(function (b) {
      b.classList.toggle('on', (card.fontTitle || card.font || 'auto') === b.dataset.font);
    });

    var eff = { colorTitle: pal.ink, colorBody: pal.soft, colorPoint: pal.point };
    COLOR_ROWS.forEach(function (row) {
      var host = $('#' + row.key);
      var cur = String(eff[row.key] || '').toUpperCase();
      var matched = false;
      $$('.sw[data-color]', host).forEach(function (b) {
        var m = b.dataset.color.toUpperCase() === cur;
        b.classList.toggle('on', m);
        if (m) matched = true;
      });
      var pick = $('.sw.pick', host);
      if (pick) {
        pick.style.background = matched ? '' : cur;
        pick.classList.toggle('filled', !matched && !!cur);
      }
      var inp = $('input[type="color"]', host);
      if (inp && /^#[0-9a-f]{6}$/i.test(cur)) inp.value = cur.toLowerCase();
    });

    var bgId = card.bg || 'auto';
    var custom = String(bgId).charAt(0) === '#';
    $$('.bg-sw').forEach(function (b) {
      b.classList.toggle('on', !custom && b.dataset.bg === bgId);
    });
    var bc = $('#bgColor');
    if (bc) {
      if (custom) bc.value = bgId.toLowerCase();
      else if (pal.bg && pal.bg.fill) bc.value = pal.bg.fill.toLowerCase();
    }
    $('#bgPhotoClear').hidden = !card.photo;
  }

  function preloadBgImages() {
    var map = {};
    var jobs = R.imagePresets().map(function (b) {
      return new Promise(function (res) {
        var im = new Image();
        im.decoding = 'async';
        im.onload = function () { map[b.id] = im; res(); };
        im.onerror = function () { res(); };
        im.src = b.img;
      });
    });
    return Promise.all(jobs).then(function () { R.setBgImages(map); });
  }

  /* 템플릿 목록 */
  function buildTemplates() {
    var list = $('#tplList');
    list.innerHTML = '';
    R.TEMPLATES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tpl';
      b.dataset.tpl = t.id;

      var cv = document.createElement('canvas');
      cv.width = 168; cv.height = 168;
      cv.className = 'tpl-canvas';

      var info = document.createElement('div');
      info.className = 'tpl-info';
      var nm = document.createElement('b');
      nm.textContent = t.name;
      var ds = document.createElement('span');
      ds.textContent = t.desc;
      info.appendChild(nm);
      info.appendChild(ds);

      b.appendChild(cv);
      b.appendChild(info);
      b.addEventListener('click', function () {
        if (state.bulk) {
          state.cards.forEach(function (c) { c.template = t.id; });
        } else {
          state.cards[idx].template = t.id;
        }
        updateFieldVisibility();
        paintThumbs();
        saveSoon();
        schedule();
      });
      list.appendChild(b);
    });
  }

  /* 장 목록 */
  function renderCardList() {
    var list = $('#cardList');
    list.innerHTML = '';
    state.cards.forEach(function (card, i) {
      var row = document.createElement('div');
      row.className = 'crow' + (i === idx ? ' on' : '');

      var num = document.createElement('button');
      num.className = 'cnum';
      num.type = 'button';
      num.textContent = pad(i + 1);
      num.addEventListener('click', function () { select(i); });

      var title = document.createElement('button');
      title.className = 'ctitle';
      title.type = 'button';
      var t = (card.title || '').replace(/\n/g, ' ').trim();
      title.textContent = t || '(제목 없음)';
      title.addEventListener('click', function () { select(i); });

      var up = document.createElement('button');
      up.className = 'cbtn';
      up.type = 'button';
      up.textContent = '↑';
      up.setAttribute('aria-label', '위로');
      up.disabled = i === 0;
      up.addEventListener('click', function () { move(i, -1); });

      var down = document.createElement('button');
      down.className = 'cbtn';
      down.type = 'button';
      down.textContent = '↓';
      down.setAttribute('aria-label', '아래로');
      down.disabled = i === state.cards.length - 1;
      down.addEventListener('click', function () { move(i, 1); });

      var del = document.createElement('button');
      del.className = 'cbtn del';
      del.type = 'button';
      del.textContent = '×';
      del.setAttribute('aria-label', '이 장 삭제');
      del.addEventListener('click', function () {
        if (state.cards.length === 1) { toast('마지막 한 장은 지울 수 없어요'); return; }
        state.cards.splice(i, 1);
        if (idx >= state.cards.length) idx = state.cards.length - 1;
        renderCardList();
        syncFields();
        saveSoon();
        schedule();
      });

      row.appendChild(num);
      row.appendChild(title);
      row.appendChild(up);
      row.appendChild(down);
      row.appendChild(del);
      list.appendChild(row);
    });
    $('#saveAllLabel').textContent = '전체 ' + state.cards.length + '장 저장';
  }

  function move(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= state.cards.length) return;
    var tmp = state.cards[i];
    state.cards[i] = state.cards[j];
    state.cards[j] = tmp;
    if (idx === i) idx = j; else if (idx === j) idx = i;
    renderCardList();
    saveSoon();
    schedule();
  }

  function select(i) {
    if (i < 0 || i >= state.cards.length) return;
    idx = i;
    renderCardList();
    syncFields();
    syncStyle();
    schedule();
    if (state.cards[idx].photo) loadImg(state.cards[idx]).then(schedule);
  }

  /* ───────── 내보내기 ───────── */

  function makePNG(card, i, img) {
    return new Promise(function (res, rej) {
      ensureFonts(card).then(function () {
        var c = document.createElement('canvas');
        c.width = W; c.height = H;
        var ctx = c.getContext('2d');
        R.renderCard(ctx, card, meta(i), { img: img });
        if (c.toBlob) {
          c.toBlob(function (b) { b ? res(b) : rej(new Error('PNG를 만들지 못했어요')); }, 'image/png');
        } else {
          var url = c.toDataURL('image/png');
          res(dataURLtoBlob(url));
        }
      });
    });
  }

  function dataURLtoBlob(url) {
    var parts = url.split(',');
    var mime = parts[0].match(/:(.*?);/)[1];
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function showViewer(files) {
    var body = $('#viewerBody');
    body.innerHTML = '';
    viewerUrls = [];
    files.forEach(function (f, i) {
      var url = URL.createObjectURL(f);
      viewerUrls.push(url);
      var block = document.createElement('div');
      block.className = 'vblock';
      var im = document.createElement('img');
      im.alt = '카드 ' + (i + 1);
      /* 아이폰에서 길게 눌러 '사진에 저장'이 되도록 blob 대신 data URL을 쓴다 */
      var fr = new FileReader();
      fr.onload = function () { im.src = fr.result; };
      fr.readAsDataURL(f);
      var a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.textContent = f.name + ' · 내려받기';
      block.appendChild(im);
      block.appendChild(a);
      body.appendChild(block);
    });
    $('#viewer').hidden = false;
    document.body.classList.add('viewing');
  }

  var viewerUrls = [];
  function closeViewer() {
    $('#viewer').hidden = true;
    document.body.classList.remove('viewing');
    viewerUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    viewerUrls = [];
    $('#viewerBody').innerHTML = '';
  }

  /* 만든 PNG를 미리 만들어 둔다. 아이폰은 탭 순간(제스처 안)에만 공유 시트를 열 수 있어서,
     누를 때 곧바로 share()를 부를 수 있어야 공유 시트가 뜬다. */
  var pngCache = {};
  var warmTimer = null;

  function sig(card) {
    return [card.id, card.template, card.eyebrow, card.title, card.body, card.num, card.unit,
      (card.table || []).map(function (r) { return r.k + '\u0001' + r.v; }).join('\u0002'),
      card.doodle, (card.photo || '').length, state.brand, state.cards.length, state.date,
      card.font || 'auto', card.colorTitle || '', card.colorBody || '', card.colorPoint || '',
      card.bg || 'auto', card.bgColor || ''].join('\u0003');
  }

  function warm() {
    clearTimeout(warmTimer);
    warmTimer = setTimeout(function () {
      var card = state.cards[idx];
      if (!card) return;
      var s = sig(card);
      if (pngCache[idx] && pngCache[idx].sig === s) return;
      loadImg(card).then(function (img) {
        return makePNG(card, idx, img);
      }).then(function (blob) {
        pngCache[idx] = { sig: s, blob: blob };
      }).catch(function () { });
    }, 850);
  }

  function readyFiles(list) {
    var files = [];
    for (var k = 0; k < list.length; k++) {
      var i = list[k];
      var card = state.cards[i];
      if (!card || !pngCache[i] || pngCache[i].sig !== sig(card)) return null;
      files.push(new File([pngCache[i].blob], 'card-' + pad(i + 1) + '.png', { type: 'image/png' }));
    }
    return files.length ? files : null;
  }

  function canShareFiles(files) {
    try { return !!(navigator.canShare && navigator.canShare({ files: files })); }
    catch (e) { return false; }
  }

  function generateAll(list) {
    var files = [];
    var chain = Promise.resolve();
    list.forEach(function (i) {
      chain = chain.then(function () {
        var card = state.cards[i];
        var s = sig(card);
        return loadImg(card).then(function (img) {
          return makePNG(card, i, img).then(function (blob) {
            pngCache[i] = { sig: s, blob: blob };
            files.push(new File([blob], 'card-' + pad(i + 1) + '.png', { type: 'image/png' }));
          });
        });
      });
    });
    return chain.then(function () { return files; });
  }

  function saveCards(list) {
    if (busy) return;

    /* 1) 이미 만들어 둔 PNG가 있으면 탭한 그 자리에서 공유 시트를 연다 */
    var ready = readyFiles(list);
    var calledShare = false;
    if (ready && navigator.share && canShareFiles(ready)) {
      busy = true;
      try {
        var p = navigator.share({ files: ready, title: '카드뉴스' });
        calledShare = true;
        if (p && p.then) {
          p.then(function () { busy = false; toast(ready.length + '장 저장했어요'); })
            .catch(function (err) {
              busy = false;
              if (err && err.name === 'AbortError') return;
              showViewer(ready);
            });
        } else { busy = false; toast(ready.length + '장 저장했어요'); }
      } catch (e) {
        busy = false;
        calledShare = false;
      }
      if (calledShare) return;
    }

    /* 2) 아니면 만들어서 크게 보기(길게 눌러 저장)로 */
    busy = true;
    var label = $('#saveAllLabel').textContent;
    $('#saveOne').disabled = true;
    $('#saveAll').disabled = true;
    $('#saveAllLabel').textContent = '만드는 중…';

    generateAll(list).then(function (files) {
      showViewer(files);
    }).catch(function (e) {
      toast('저장하지 못했어요. ' + ((e && e.message) || ''));
    }).then(function () {
      busy = false;
      $('#saveOne').disabled = false;
      $('#saveAll').disabled = false;
      $('#saveAllLabel').textContent = label;
    });
  }

  /* ───────── 토스트 ───────── */

  var toastTimer = null;
  function toast(msg, act) {
    var el = $('#toast');
    el.innerHTML = '';
    var span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (act && act.label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'toast-act';
      b.textContent = act.label;
      b.addEventListener('click', function () {
        el.hidden = true;
        clearTimeout(toastTimer);
        act.fn();
      });
      el.appendChild(b);
    }
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, act ? 5200 : 2200);
  }

  /* ───────── 블로그 글 통째로 → 4장 자동 ───────── */

  var AG_STORE = 'cardStudio.blogDraft';
  var agSetIdx = 0;

  function saveDraft() {
    try {
      localStorage.setItem(AG_STORE, JSON.stringify({
        title: $('#agTitle').value, body: $('#agBody').value,
        style: $('#agStyle').checked, set: agSetIdx
      }));
    } catch (e) { }
  }

  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(AG_STORE) || 'null');
      if (!d) return;
      if (typeof d.title === 'string') $('#agTitle').value = d.title;
      if (typeof d.body === 'string') $('#agBody').value = d.body;
      if (typeof d.style === 'boolean') $('#agStyle').checked = d.style;
      if (typeof d.set === 'number') agSetIdx = d.set;
    } catch (e) { }
    syncAgCount();
  }

  function syncAgCount() {
    var v = $('#agBody').value.trim();
    var n = v.replace(/\s/g, '').length;
    var paras = v ? (v.split(/\n\s*\n/).filter(function (s) { return s.trim(); }).length) : 0;
    $('#agCount').textContent = n ? n.toLocaleString('ko-KR') + '자 · 문단 ' + paras : '';
  }

  function scrollToStage() {
    var el = $('.stage');
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    catch (e) { window.scrollTo(0, 0); }
  }

  function makeAutoCards() {
    var AC = window.CardStudioAuto;
    var body = $('#agBody').value;
    if (!AC) { toast('자동 생성기를 불러오지 못했어요. 새로고침 해 주세요'); return; }
    if (body.replace(/\s/g, '').length < 30) {
      toast('블로그 본문을 먼저 붙여넣어 주세요');
      $('#agBody').focus();
      return;
    }

    var styleOn = $('#agStyle').checked;
    var set = AC.FONT_SETS[agSetIdx % AC.FONT_SETS.length];
    var out;
    try {
      out = AC.build({ title: $('#agTitle').value, body: body, styleOn: styleOn, fontSet: set });
    } catch (e) {
      toast('글을 나누지 못했어요. 본문을 조금 바꿔 다시 해주세요');
      return;
    }
    if (!out || !out.cards || out.cards.length !== 4) {
      toast('글을 나누지 못했어요. 본문을 조금 바꿔 다시 해주세요');
      return;
    }

    /* 본문 첫 줄을 제목으로 썼으면 제목칸에도 올려 다음에 고칠 수 있게 */
    if (out.analysis && out.analysis.fromBody) $('#agTitle').value = out.analysis.title;

    var prev = JSON.parse(JSON.stringify(state.cards));
    var prevIdx = idx;

    state.cards = out.cards.map(function (c) {
      var card = blankCard('poster');
      for (var k in c) if (c[k] !== undefined) card[k] = c[k];
      card.id = uid();
      card.table = (c.table || []).map(function (r) { return { k: r.k || '', v: r.v || '' }; });
      card.photo = null;
      return card;
    });
    idx = 0;
    pngCache = {};

    if (styleOn) agSetIdx = (agSetIdx + 1) % AC.FONT_SETS.length;

    renderCardList();
    syncFields();
    syncStyle();
    paintNow();
    saveSoon();
    saveDraft();

    $$('.tab').forEach(function (x) { x.classList.toggle('on', x.dataset.tab === 'content'); });
    $$('.panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === 'content'); });
    tab = 'content';

    scrollToStage();
    syncAgCount();
    toast('4장을 만들었어요 · ' + (styleOn ? set.name : '기본 글씨'), {
      label: '되돌리기',
      fn: function () {
        state.cards = prev;
        idx = prevIdx;
        pngCache = {};
        renderCardList();
        syncFields();
        syncStyle();
        paintNow();
        saveSoon();
        toast('되돌렸어요');
      }
    });
  }

  /* ───────── 이벤트 연결 ───────── */

  function bind() {
    bindField($('#fEyebrow'), 'eyebrow');
    bindField($('#fTitle'), 'title');
    bindField($('#fBody'), 'body');
    bindField($('#fNum'), 'num');
    bindField($('#fUnit'), 'unit');

    /* 블로그 글 통째로 */
    $('#agMake').addEventListener('click', makeAutoCards);
    $('#agBody').addEventListener('input', function () { syncAgCount(); saveDraft(); });
    $('#agTitle').addEventListener('input', saveDraft);
    $('#agStyle').addEventListener('change', saveDraft);
    $('#agClear').addEventListener('click', function () {
      $('#agBody').value = '';
      $('#agTitle').value = '';
      syncAgCount();
      saveDraft();
      $('#agBody').focus();
    });

    ['#fTitle', '#fBody'].forEach(function (sel) {
      var el = $(sel);
      el.addEventListener('input', function () { autoGrow(el); });
    });

    $('#fBrand').addEventListener('input', function (e) {
      state.brand = e.target.value;
      $$('.preset').forEach(function (b) { b.classList.toggle('on', b.dataset.brand === state.brand); });
      saveSoon();
      schedule();
    });

    $('#fDate').addEventListener('input', function (e) {
      state.date = e.target.value;
      saveSoon();
      schedule();
    });

    $$('.preset').forEach(function (b) {
      b.addEventListener('click', function () {
        state.brand = b.dataset.brand;
        $('#fBrand').value = state.brand;
        $$('.preset').forEach(function (x) { x.classList.toggle('on', x === b); });
        saveSoon();
        schedule();
      });
    });

    $('#addRow').addEventListener('click', function () {
      var card = state.cards[idx];
      card.table = card.table || [];
      card.table.push({ k: '', v: '' });
      renderTableEditor();
      saveSoon();
      schedule();
    });

    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        tab = t.dataset.tab;
        $$('.tab').forEach(function (x) { x.classList.toggle('on', x === t); });
        $$('.panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === tab); });
        if (tab === 'style') { paintThumbs(); syncStyle(); }
        if (tab === 'cards') renderCardList();
      });
    });

    $$('.switch button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.bulk = b.dataset.bulk === '1';
        $$('.switch button').forEach(function (x) { x.classList.toggle('on', x === b); });
        saveSoon();
        syncStyle();
      });
    });

    $('#fontReset').addEventListener('click', function () { setStyle('font', 'auto'); });
    $('#bgReset').addEventListener('click', function () { setStyle('bg', 'auto'); });

    $('#bgColor').addEventListener('input', function (e) {
      var hex = e.target.value;
      eachCard(function (c) { c.bg = hex; });
      saveSoon();
      $$('.bg-sw').forEach(function (b) { b.classList.remove('on'); });
      paintNow();
    });

    $('#bgPhotoPick').addEventListener('click', function () { $('#filePhoto').click(); });
    $('#bgPhotoClear').addEventListener('click', function () {
      eachCard(function (c) { c.photo = null; delete imgs[c.id]; });
      if (currentCard().bg === 'photo') currentCard().bg = 'auto';
      saveSoon();
      updateFieldVisibility();
      syncStyle();
      schedule();
    });

    $('#prevCard').addEventListener('click', function () {
      select(idx === 0 ? state.cards.length - 1 : idx - 1);
    });
    $('#nextCard').addEventListener('click', function () {
      select(idx === state.cards.length - 1 ? 0 : idx + 1);
    });

    $('#addCard').addEventListener('click', function () {
      var src = state.cards[idx];
      var tpl = src.template;
      var card = blankCard(tpl);
      ['font', 'colorTitle', 'colorBody', 'colorPoint', 'bg'].forEach(function (k) { card[k] = src[k]; });
      state.cards.splice(idx + 1, 0, card);
      idx = idx + 1;
      renderCardList();
      syncFields();
      saveSoon();
      schedule();
      $$('.tab').forEach(function (x) { x.classList.toggle('on', x.dataset.tab === 'content'); });
      $$('.panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === 'content'); });
      tab = 'content';
      $('#fTitle').focus();
    });

    $('#pickPhoto').addEventListener('click', function () { $('#filePhoto').click(); });
    $('#filePhoto').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      compressImage(f).then(function (data) {
        var card = state.cards[idx];
        card.photo = data;
        card.bg = 'photo';
        delete imgs[card.id];
        updateFieldVisibility();
        loadImg(card).then(function () { saveSoon(); syncStyle(); schedule(); });
      }).catch(function (err) { toast((err && err.message) || '사진을 넣지 못했어요'); });
      e.target.value = '';
    });
    $('#clearPhoto').addEventListener('click', function () {
      var card = state.cards[idx];
      card.photo = null;
      delete imgs[card.id];
      updateFieldVisibility();
      saveSoon();
      schedule();
    });

    /* 미리보기를 누르면 크게 보기(길게 눌러 저장) */
    preview.addEventListener('click', function () {
      if (busy) return;
      var card = state.cards[idx];
      var cached = pngCache[idx];
      if (cached && cached.sig === sig(card)) {
        showViewer([new File([cached.blob], 'card-' + pad(idx + 1) + '.png', { type: 'image/png' })]);
        return;
      }
      busy = true;
      loadImg(card).then(function (img) { return makePNG(card, idx, img); }).then(function (blob) {
        showViewer([new File([blob], 'card-' + pad(idx + 1) + '.png', { type: 'image/png' })]);
      }).catch(function (e) {
        toast('크게 보기를 열지 못했어요. ' + ((e && e.message) || ''));
      }).then(function () { busy = false; });
    });

    $('#saveOne').addEventListener('click', function () { saveCards([idx]); });    $('#saveAll').addEventListener('click', function () {
      var all = state.cards.map(function (_, i) { return i; });
      saveCards(all);
    });

    $('#viewerClose').addEventListener('click', closeViewer);

    $('#btnReset').addEventListener('click', function () {
      if (!window.confirm('지금 만든 카드를 모두 지우고 처음 상태로 돌아갈까요?')) return;
      state = seedState();
      idx = 0;
      imgs = {};
      try { localStorage.removeItem(STORE); } catch (e) { }
      renderCardList();
      syncFields();
      saveSoon();
      schedule();
      toast('새로 시작했어요');
    });
  }

  /* ───────── 시작 ───────── */

  function init() {
    buildTemplates();
    buildDoodles();
    buildFonts();
    buildColors();
    buildBgs();
    bind();
    loadDraft();
    $$('.switch button').forEach(function (b) {
      b.classList.toggle('on', (b.dataset.bulk === '1') === !!state.bulk);
    });
    renderCardList();
    syncFields();
    syncStyle();
    paint();
    paintDoodleThumbs();

    /* 폰트는 늦게 도착해서 처음에만 다른 글씨로 그려지는 일이 있다. 도착할 때마다 다시 그린다. */
    preloadBgImages().then(function () { return ensureFonts(); }).then(paint);
    if (document.fonts) {
      if (document.fonts.ready) document.fonts.ready.then(function () { paint(); syncStyle(); });
      if (document.fonts.addEventListener) {
        document.fonts.addEventListener('loadingdone', function () { paint(); });
      }
    }
    if (state.cards[0] && state.cards[0].photo) loadImg(state.cards[0]).then(paint);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 검증·디버깅용 최소 핸들(화면에는 영향 없음) */
  window.__cs = {
    get state() { return state; },
    get idx() { return idx; },
    select: function (i) { select(i); },
    paint: function () { return paintNow(); },
    auto: function (title, body, styleOn) {
      $('#agTitle').value = title || '';
      $('#agBody').value = body || '';
      $('#agStyle').checked = styleOn !== false;
      syncAgCount();
      makeAutoCards();
    },
    set: function (i, key, value) {
      if (!state.cards[i]) return;
      state.cards[i][key] = value;
      syncFields();
      paintNow();
    }
  };
})();
